import crypto from "node:crypto";
import { Clock } from "../core/ports/clock.js";
import {
  HouseholdProfileRepository,
  MembershipRepository,
  MembershipRecord,
  SessionRepository,
  UserRecord,
  UserRepository,
} from "../repositories/ports/householdRepo.js";
import { AuditRepository } from "../repositories/ports/auditRepo.js";
import {
  AccountLockedError,
  AuthenticationError,
  ConflictError,
  ValidationError,
} from "./errors.js";
import { hashScryptPassword, hashSha256Token, verifyScryptPassword } from "./passwordCrypto.js";
import { AuthSessionResponse, UserLoginRequest, UserRegisterRequest } from "shared";

/** Minimal ISP repository contract required by AuthService. */
export type AuthRepoPort = HouseholdProfileRepository &
  UserRepository &
  SessionRepository &
  MembershipRepository;

const COMMON_PASSWORDS = new Set([
  "password",
  "password123",
  "12345678",
  "123456789",
  "qwerty123",
  "welcome1",
  "admin123",
  "letmein1",
]);

const OWNER_SCOPES = ["READ", "CREATE", "UPDATE", "DELETE", "INVITE", "REVOKE", "AUDIT"];
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Manages user registration, authentication, lockout hardening, and bearer sessions.
 */
export class AuthService {
  constructor(
    private repo: AuthRepoPort,
    private auditRepo: AuditRepository,
    private clock: Clock,
  ) {}

  /** Hashes a password with scrypt. */
  hashPassword(password: string): string {
    return hashScryptPassword(password);
  }

  /** Verifies a password against its stored scrypt hash in constant time. */
  verifyPassword(password: string, storedHash: string): boolean {
    return verifyScryptPassword(password, storedHash);
  }

  /** Hashes a session token using SHA-256. */
  hashToken(token: string): string {
    return hashSha256Token(token);
  }

  /** Registers a new household owner account and starts a 30-day session. */
  async register(req: UserRegisterRequest, correlationId = "system"): Promise<AuthSessionResponse> {
    this.validateNewPassword(req.password);
    if (await this.repo.getUserByEmail(req.email)) {
      throw new ConflictError("An account with this email already exists");
    }

    const userId = crypto.randomUUID();
    const householdId = crypto.randomUUID();
    await this.repo.createUser({
      id: userId,
      email: req.email,
      passwordHash: this.hashPassword(req.password),
      displayName: req.displayName,
    });

    const household = await this.repo.createHousehold(
      this.buildDefaultHousehold(householdId, req),
      userId,
    );
    const token = await this.issueSession(userId, householdId);
    await this.recordAudit(
      householdId,
      userId,
      "AUTH_REGISTER",
      userId,
      {
        email: req.email,
        displayName: req.displayName,
      },
      correlationId,
    );

    return {
      token,
      user: { id: userId, email: req.email, displayName: req.displayName },
      household: { id: household.id, name: household.name, role: "OWNER", scopes: OWNER_SCOPES },
    };
  }

  /** Authenticates a user, enforcing 5-failure temporary lockout. */
  async login(req: UserLoginRequest, correlationId = "system"): Promise<AuthSessionResponse> {
    const user = await this.repo.getUserByEmail(req.email);
    if (!user) throw new AuthenticationError("Invalid email or password");

    const now = this.clock.now();
    this.ensureNotLocked(
      user.lockoutUntil,
      now,
      "Account temporarily locked due to multiple failed attempts",
    );
    await this.verifyCredentialsOrLock(user, req.password, now);

    const activeMembership = await this.resolveLoginMembership(user.id, req.householdId);
    const household = await this.repo.getHousehold(activeMembership.householdId);
    if (!household) throw new AuthenticationError("Household not found");

    const token = await this.issueSession(user.id, household.id);
    await this.recordAudit(
      household.id,
      user.id,
      "AUTH_LOGIN",
      user.id,
      { email: user.email },
      correlationId,
    );

    return {
      token,
      user: { id: user.id, email: user.email, displayName: user.displayName },
      household: {
        id: household.id,
        name: household.name,
        role: activeMembership.role,
        scopes: activeMembership.scopes,
      },
    };
  }

  /** Validates an opaque bearer session token and checks active membership. */
  async validateSession(token: string): Promise<{
    user: { id: string; email: string; displayName: string };
    household: { id: string; name: string; role: "OWNER" | "MEMBER"; scopes: string[] };
  }> {
    const tokenHash = this.hashToken(token);
    const session = await this.repo.getSession(tokenHash);
    if (!session) throw new AuthenticationError("Session expired or invalid");

    const user = await this.repo.getUserById(session.userId);
    if (!user) throw new AuthenticationError("User not found");

    const membership = await this.repo.getMembership(session.householdId, session.userId);
    if (!membership || membership.status !== "ACTIVE") {
      await this.repo.deleteSession(tokenHash);
      throw new AuthenticationError("Membership has been revoked or is inactive");
    }

    const household = await this.repo.getHousehold(session.householdId);
    if (!household) throw new AuthenticationError("Household not found");

    return {
      user: { id: user.id, email: user.email, displayName: user.displayName },
      household: {
        id: household.id,
        name: household.name,
        role: membership.role,
        scopes: membership.scopes,
      },
    };
  }

  /** Revokes a single bearer session token. */
  async logout(token: string): Promise<void> {
    await this.repo.deleteSession(this.hashToken(token));
  }

  /** Rotates a user's password after current password verification and revokes all sessions. */
  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
    correlationId = "system",
  ): Promise<void> {
    const user = await this.repo.getUserById(userId);
    if (!user) throw new AuthenticationError("User not found");
    if (!this.verifyPassword(currentPassword, user.passwordHash)) {
      throw new AuthenticationError("Current password is incorrect");
    }
    this.validateNewPassword(newPassword);

    await this.repo.updateUserPassword(user.id, this.hashPassword(newPassword));
    await this.repo.deleteUserSessions(user.id);
    await this.recordAudit(
      user.id,
      user.id,
      "AUTH_PASSWORD_CHANGE",
      user.id,
      { changedAt: this.clock.now().toISOString() },
      correlationId,
    );
  }

  private validateNewPassword(password: string): void {
    if (password.length < 8) {
      throw new ValidationError("Password must be at least 8 characters");
    }
    if (COMMON_PASSWORDS.has(password.toLowerCase())) {
      throw new ValidationError("Password is too common or easily guessed");
    }
  }

  private ensureNotLocked(lockoutUntil: Date | null, now: Date, prefix: string): void {
    if (lockoutUntil && lockoutUntil.getTime() > now.getTime()) {
      const remainingSeconds = Math.ceil((lockoutUntil.getTime() - now.getTime()) / 1000);
      throw new AccountLockedError(
        `${prefix}. Try again in ${remainingSeconds} seconds.`,
        remainingSeconds,
      );
    }
  }

  private async verifyCredentialsOrLock(
    user: UserRecord,
    password: string,
    now: Date,
  ): Promise<void> {
    if (!this.verifyPassword(password, user.passwordHash)) {
      const updated = await this.repo.recordLoginAttempt(user.id, false);
      this.ensureNotLocked(
        updated.lockoutUntil,
        now,
        "Account locked after 5 failed login attempts",
      );
      throw new AuthenticationError("Invalid email or password");
    }
    await this.repo.recordLoginAttempt(user.id, true);
  }

  private async resolveLoginMembership(
    userId: string,
    targetHouseholdId?: string,
  ): Promise<MembershipRecord> {
    const memberships = await this.repo.getUserMemberships(userId);
    const active = targetHouseholdId
      ? memberships.find((m) => m.householdId === targetHouseholdId)
      : memberships[memberships.length - 1];
    if (!active) {
      throw new AuthenticationError("User is not associated with any active household");
    }
    return active;
  }

  private async issueSession(userId: string, householdId: string): Promise<string> {
    const token = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(this.clock.now().getTime() + SESSION_TTL_MS);
    await this.repo.createSession({
      tokenHash: this.hashToken(token),
      userId,
      householdId,
      expiresAt,
    });
    return token;
  }

  private buildDefaultHousehold(householdId: string, req: UserRegisterRequest) {
    return {
      id: householdId,
      name: req.householdName,
      location: req.location,
      members: [
        {
          id: crypto.randomUUID(),
          name: req.displayName,
          ageGroup: "adult" as const,
          sensitiveFlags: {
            child: false,
            olderAdult: false,
            respiratoryCondition: false,
            pregnancy: false,
          },
          commuteMode: "metro",
          commuteDistanceKm: 10,
        },
      ],
      rooms: [
        {
          id: crypto.randomUUID(),
          name: "Living Room",
          volumeM3: 45,
          hasPurifier: true,
          purifierCadrM3h: 300,
          windowsHabit: "closed" as const,
        },
      ],
      cookingFuel: "lpg" as const,
      aiPersonalizationConsent: true,
      shareWithCommunityConsent: false,
      preferredLanguage: "en" as const,
    };
  }

  private async recordAudit(
    tenantId: string,
    actorId: string,
    action: string,
    entityId: string,
    afterSnapshot: Record<string, unknown>,
    correlationId: string,
  ): Promise<void> {
    await this.auditRepo.append({
      tenantId,
      actorId,
      action,
      entityType: action === "AUTH_LOGIN" ? "SESSION" : "USER",
      entityId,
      beforeSnapshot: null,
      afterSnapshot,
      correlationId,
      at: this.clock.now().toISOString(),
    });
  }
}
