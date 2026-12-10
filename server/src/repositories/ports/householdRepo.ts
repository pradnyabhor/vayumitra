import { HouseholdProfile, InvitationDto, AlertPreferenceDto } from "shared";

/** Persisted user account record. */
export interface UserRecord {
  id: string;
  email: string;
  passwordHash: string;
  displayName: string;
  failedLoginAttempts: number;
  lockoutUntil: Date | null;
  createdAt: Date;
}

/** Persisted opaque bearer session record (token stored strictly as SHA-256 hash). */
export interface SessionRecord {
  tokenHash: string;
  userId: string;
  householdId: string;
  expiresAt: Date;
  createdAt: Date;
}

/** Household membership and derived permission scopes. */
export interface MembershipRecord {
  userId: string;
  householdId: string;
  role: "OWNER" | "MEMBER";
  scopes: string[];
  status: "ACTIVE" | "REVOKED";
  invitedBy?: string;
  createdAt: Date;
  revokedAt?: Date;
}

/** Daily action completion ledger record. */
export interface ActionLogRecord {
  id: string;
  householdId: string;
  memberId: string;
  cardId: string;
  date: string; // YYYY-MM-DD
  completed: boolean;
  timestamp: Date;
}

/** ISP Port 1: Household profile persistence. */
export interface HouseholdProfileRepository {
  createHousehold(profile: HouseholdProfile, ownerUserId: string): Promise<HouseholdProfile>;
  getHousehold(householdId: string): Promise<HouseholdProfile | null>;
  updateHousehold(
    householdId: string,
    updates: Partial<HouseholdProfile>,
  ): Promise<HouseholdProfile>;
  deleteHousehold(householdId: string): Promise<void>;
}

/** ISP Port 2: User identity and lockout persistence. */
export interface UserRepository {
  createUser(
    user: Omit<UserRecord, "failedLoginAttempts" | "lockoutUntil" | "createdAt">,
  ): Promise<UserRecord>;
  getUserByEmail(email: string): Promise<UserRecord | null>;
  getUserById(id: string): Promise<UserRecord | null>;
  updateUserPassword(userId: string, newPasswordHash: string): Promise<void>;
  recordLoginAttempt(
    userId: string,
    success: boolean,
    lockoutDurationMinutes?: number,
  ): Promise<UserRecord>;
}

/** ISP Port 3: Bearer session lifecycle persistence. */
export interface SessionRepository {
  createSession(session: Omit<SessionRecord, "createdAt">): Promise<SessionRecord>;
  getSession(tokenHash: string): Promise<SessionRecord | null>;
  deleteSession(tokenHash: string): Promise<void>;
  deleteUserSessions(userId: string): Promise<void>;
  deleteHouseholdSessions(householdId: string): Promise<void>;
}

/** ISP Port 4: Household membership & revocation persistence. */
export interface MembershipRepository {
  getMembership(householdId: string, userId: string): Promise<MembershipRecord | null>;
  createMembership(record: Omit<MembershipRecord, "createdAt">): Promise<MembershipRecord>;
  revokeMembership(householdId: string, userId: string): Promise<void>;
  listMemberships(householdId: string): Promise<MembershipRecord[]>;
  getUserMemberships(userId: string): Promise<MembershipRecord[]>;
}

/** ISP Port 5: Scoped invitation persistence. */
export interface InvitationRepository {
  createInvitation(invite: InvitationDto & { tokenHash: string }): Promise<void>;
  getInvitationByTokenHash(
    tokenHash: string,
  ): Promise<(InvitationDto & { tokenHash: string }) | null>;
  getInvitationById(id: string): Promise<(InvitationDto & { tokenHash: string }) | null>;
  updateInvitationStatus(
    id: string,
    status: "ACCEPTED" | "REVOKED" | "EXPIRED",
    revokedAt?: string,
  ): Promise<void>;
  listInvitations(householdId: string): Promise<InvitationDto[]>;
}

/** ISP Port 6: Daily action completion log persistence. */
export interface ActionLogRepository {
  logAction(log: ActionLogRecord): Promise<void>;
  getActionLogs(householdId: string, date: string): Promise<ActionLogRecord[]>;
}

/** ISP Port 7: Household smog alert preference persistence. */
export interface AlertPreferenceRepository {
  getAlertPreference(householdId: string): Promise<AlertPreferenceDto | null>;
  setAlertPreference(pref: AlertPreferenceDto): Promise<void>;
}

/**
 * Composite HouseholdRepository interface aggregating all 7 segregated sub-ports.
 */
export interface HouseholdRepository
  extends
    HouseholdProfileRepository,
    UserRepository,
    SessionRepository,
    MembershipRepository,
    InvitationRepository,
    ActionLogRepository,
    AlertPreferenceRepository {}
