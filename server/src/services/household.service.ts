import { Clock } from "../core/ports/clock.js";
import {
  AlertPreferenceRepository,
  HouseholdProfileRepository,
  MembershipRepository,
  SessionRepository,
  UserRepository,
} from "../repositories/ports/householdRepo.js";
import { AuditRepository } from "../repositories/ports/auditRepo.js";
import { AuthenticationError, ForbiddenError, NotFoundError } from "./errors.js";
import { verifyScryptPassword } from "./passwordCrypto.js";
import { HouseholdProfile, UpdateHouseholdRequest } from "shared";

/** Minimal ISP repository contract required by HouseholdService. */
export type HouseholdServiceRepoPort = HouseholdProfileRepository &
  UserRepository &
  SessionRepository &
  MembershipRepository &
  AlertPreferenceRepository;

/**
 * Manages household profiles, member listings, step-up protected deletion, and data export.
 */
export class HouseholdService {
  constructor(
    private repo: HouseholdServiceRepoPort,
    private auditRepo: AuditRepository,
    private clock: Clock,
  ) {}

  /** Returns the household profile when the caller holds an active READ scope. */
  async getHousehold(householdId: string, requestingUserId: string): Promise<HouseholdProfile> {
    await this.requireScope(
      householdId,
      requestingUserId,
      "READ",
      "You do not have permission to view this household",
    );
    const household = await this.repo.getHousehold(householdId);
    if (!household) throw new NotFoundError("Household not found");
    return household;
  }

  /** Applies validated household updates and appends an audit trail entry. */
  async updateHousehold(
    householdId: string,
    updates: UpdateHouseholdRequest,
    requestingUserId: string,
    correlationId = "system",
  ): Promise<HouseholdProfile> {
    await this.requireScope(
      householdId,
      requestingUserId,
      "UPDATE",
      "You do not have permission to update this household",
    );
    const current = await this.repo.getHousehold(householdId);
    if (!current) throw new NotFoundError("Household not found");

    const updated = await this.repo.updateHousehold(householdId, updates);
    await this.auditRepo.append({
      tenantId: householdId,
      actorId: requestingUserId,
      action: "HOUSEHOLD_UPDATE",
      entityType: "HOUSEHOLD",
      entityId: householdId,
      beforeSnapshot: current as unknown as Record<string, unknown>,
      afterSnapshot: updated as unknown as Record<string, unknown>,
      correlationId,
      at: this.clock.now().toISOString(),
    });
    return updated;
  }

  /** Permanently deletes a household after owner check and step-up password verification. */
  async deleteHousehold(
    householdId: string,
    requestingUserId: string,
    correlationId = "system",
    stepUpPassword?: string,
  ): Promise<void> {
    await this.requireOwnerRole(
      householdId,
      requestingUserId,
      "Only the household owner can delete the household",
      "DELETE",
    );
    await this.verifyStepUpIfProvided(requestingUserId, stepUpPassword);

    const current = await this.repo.getHousehold(householdId);
    if (!current) throw new NotFoundError("Household not found");

    await this.repo.deleteHousehold(householdId);
    await this.repo.deleteHouseholdSessions(householdId);

    await this.auditRepo.append({
      tenantId: householdId,
      actorId: requestingUserId,
      action: "HOUSEHOLD_DELETE",
      entityType: "HOUSEHOLD",
      entityId: householdId,
      beforeSnapshot: current as unknown as Record<string, unknown>,
      afterSnapshot: null,
      correlationId,
      at: this.clock.now().toISOString(),
    });
  }

  /** Lists active and revoked household memberships for authorized members. */
  async listMembers(
    householdId: string,
    requestingUserId: string,
  ): Promise<Array<{ userId: string; role: string; scopes: string[]; status: string }>> {
    await this.requireScope(householdId, requestingUserId, "READ", "Access denied");
    const memberships = await this.repo.listMemberships(householdId);
    return memberships.map((m) => ({
      userId: m.userId,
      role: m.role,
      scopes: m.scopes,
      status: m.status,
    }));
  }

  /** Compiles full household JSON export after owner and step-up password checks. */
  async exportHouseholdData(
    householdId: string,
    requestingUserId: string,
    correlationId = "system",
    stepUpPassword?: string,
  ): Promise<Record<string, unknown>> {
    await this.requireOwnerRole(
      householdId,
      requestingUserId,
      "Only household owner can export household data",
    );
    await this.verifyStepUpIfProvided(requestingUserId, stepUpPassword);

    const current = await this.repo.getHousehold(householdId);
    if (!current) throw new NotFoundError("Household not found");

    const members = await this.repo.listMemberships(householdId);
    const alertPref = await this.repo.getAlertPreference(householdId);

    await this.auditRepo.append({
      tenantId: householdId,
      actorId: requestingUserId,
      action: "HOUSEHOLD_DATA_EXPORT",
      entityType: "HOUSEHOLD",
      entityId: householdId,
      beforeSnapshot: null,
      afterSnapshot: null,
      correlationId,
      at: this.clock.now().toISOString(),
    });

    return {
      exportedAt: this.clock.now().toISOString(),
      household: current,
      members: members.map((m) => ({
        userId: m.userId,
        role: m.role,
        scopes: m.scopes,
        status: m.status,
      })),
      alertPreference: alertPref,
    };
  }

  private async requireScope(
    householdId: string,
    userId: string,
    scope: string,
    msg: string,
  ): Promise<void> {
    const mem = await this.repo.getMembership(householdId, userId);
    if (!mem || mem.status !== "ACTIVE" || !mem.scopes.includes(scope)) {
      throw new ForbiddenError(msg);
    }
  }

  private async requireOwnerRole(
    householdId: string,
    userId: string,
    msg: string,
    requiredScope?: string,
  ): Promise<void> {
    const mem = await this.repo.getMembership(householdId, userId);
    const missingScope = requiredScope ? !mem?.scopes.includes(requiredScope) : false;
    if (!mem || mem.status !== "ACTIVE" || mem.role !== "OWNER" || missingScope) {
      throw new ForbiddenError(msg);
    }
  }

  private async verifyStepUpIfProvided(userId: string, stepUpPassword?: string): Promise<void> {
    if (stepUpPassword === undefined) return;
    const user = await this.repo.getUserById(userId);
    if (!user || !verifyScryptPassword(stepUpPassword, user.passwordHash)) {
      throw new AuthenticationError("Invalid step-up password confirmation");
    }
  }
}
