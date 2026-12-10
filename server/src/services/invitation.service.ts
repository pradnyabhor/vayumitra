import crypto from "node:crypto";
import { Clock } from "../core/ports/clock.js";
import {
  HouseholdProfileRepository,
  InvitationRepository,
  MembershipRepository,
} from "../repositories/ports/householdRepo.js";
import { AuditRepository } from "../repositories/ports/auditRepo.js";
import { ConflictError, ForbiddenError, NotFoundError } from "./errors.js";
import { hashSha256Token } from "./passwordCrypto.js";
import { INVITATION_SCOPE_MAP, InvitationDto, InvitationScopeType } from "shared";

/** Narrow ISP repository contract required by InvitationService. */
export type InvitationRepoPort = HouseholdProfileRepository &
  MembershipRepository &
  InvitationRepository;

/**
 * Manages scoped single-use household invitations and immediate member revocation.
 */
export class InvitationService {
  constructor(
    private repo: InvitationRepoPort,
    private auditRepo: AuditRepository,
    private clock: Clock,
  ) {}

  /** Creates a SHA-256 hashed invitation token with scoped permissions. */
  async createInvitation(
    householdId: string,
    inviterUserId: string,
    scopes: InvitationScopeType[],
    expiresInDays = 7,
    recipientEmail?: string,
    correlationId = "system",
  ): Promise<{ invitation: InvitationDto; token: string }> {
    await this.requireActiveScope(
      householdId,
      inviterUserId,
      "INVITE",
      "You do not have permission to invite members to this household",
    );
    const household = await this.repo.getHousehold(householdId);
    if (!household) throw new NotFoundError("Household not found");

    const rawToken = crypto.randomBytes(24).toString("hex");
    const now = this.clock.now();
    const invitation = this.buildInvitationRecord(
      householdId,
      household.name,
      inviterUserId,
      scopes,
      rawToken,
      expiresInDays,
      now,
      recipientEmail,
    );

    await this.repo.createInvitation(invitation);
    await this.appendAudit(
      householdId,
      inviterUserId,
      "INVITATION_CREATE",
      "INVITATION",
      invitation.id,
      null,
      { scopes, recipientEmail, expiresAt: invitation.expiresAt },
      correlationId,
      now,
    );

    const dto = { ...invitation };
    delete (dto as { tokenHash?: string }).tokenHash;
    return { invitation: { ...dto, invitationToken: rawToken }, token: rawToken };
  }

  private buildInvitationRecord(
    householdId: string,
    householdName: string,
    inviterUserId: string,
    scopes: InvitationScopeType[],
    rawToken: string,
    expiresInDays: number,
    now: Date,
    recipientEmail?: string,
  ): InvitationDto & { tokenHash: string } {
    const expiresAt = new Date(now.getTime() + expiresInDays * 24 * 60 * 60 * 1000);
    return {
      id: crypto.randomUUID(),
      householdId,
      householdName,
      role: "MEMBER",
      scopes,
      tokenHash: hashSha256Token(rawToken),
      inviterUserId,
      recipientEmail,
      status: "PENDING",
      expiresAt: expiresAt.toISOString(),
      createdAt: now.toISOString(),
    };
  }

  /** Validates and consumes a single-use invitation, creating scoped household membership. */
  async acceptInvitation(
    token: string,
    acceptingUserId: string,
    correlationId = "system",
  ): Promise<{ householdId: string; role: string; scopes: string[] }> {
    const invitation = await this.repo.getInvitationByTokenHash(hashSha256Token(token));
    const now = this.clock.now();
    const validInvite = await this.validateInvitationState(invitation, acceptingUserId, now);

    const effectiveScopes = this.mapEffectiveScopes(validInvite.scopes as InvitationScopeType[]);
    await this.repo.createMembership({
      userId: acceptingUserId,
      householdId: validInvite.householdId,
      role: "MEMBER",
      scopes: effectiveScopes,
      status: "ACTIVE",
      invitedBy: validInvite.inviterUserId,
    });
    await this.repo.updateInvitationStatus(validInvite.id, "ACCEPTED");

    await this.appendAudit(
      validInvite.householdId,
      acceptingUserId,
      "INVITATION_ACCEPT",
      "MEMBERSHIP",
      acceptingUserId,
      null,
      { scopes: effectiveScopes, invitationId: validInvite.id },
      correlationId,
      now,
    );

    return { householdId: validInvite.householdId, role: "MEMBER", scopes: effectiveScopes };
  }

  /** Immediately revokes a pending invitation so its token can no longer be redeemed. */
  async revokeInvitation(
    householdId: string,
    invitationId: string,
    revokingUserId: string,
    correlationId = "system",
  ): Promise<void> {
    await this.requireActiveScope(
      householdId,
      revokingUserId,
      "REVOKE",
      "You do not have permission to revoke invitations in this household",
    );

    const invitation = await this.repo.getInvitationById(invitationId);
    if (!invitation || invitation.householdId !== householdId) {
      throw new NotFoundError("Invitation not found");
    }

    const now = this.clock.now();
    await this.repo.updateInvitationStatus(invitationId, "REVOKED", now.toISOString());
    await this.appendAudit(
      householdId,
      revokingUserId,
      "INVITATION_REVOKE",
      "INVITATION",
      invitationId,
      { status: invitation.status },
      { status: "REVOKED", revokedAt: now.toISOString() },
      correlationId,
      now,
    );
  }

  /** Immediately revokes a non-owner household member and invalidates their access. */
  async revokeMember(
    householdId: string,
    targetUserId: string,
    revokingUserId: string,
    correlationId = "system",
  ): Promise<void> {
    await this.requireActiveScope(
      householdId,
      revokingUserId,
      "REVOKE",
      "You do not have permission to revoke members in this household",
    );

    const targetMembership = await this.repo.getMembership(householdId, targetUserId);
    if (!targetMembership) throw new NotFoundError("Member not found in this household");
    if (targetMembership.role === "OWNER") {
      throw new ForbiddenError("Cannot revoke owner of the household");
    }

    await this.repo.revokeMembership(householdId, targetUserId);
    await this.appendAudit(
      householdId,
      revokingUserId,
      "MEMBER_REVOKE",
      "MEMBERSHIP",
      targetUserId,
      { status: targetMembership.status },
      { status: "REVOKED" },
      correlationId,
      this.clock.now(),
    );
  }

  /** Lists all invitations belonging to a household for authorized members. */
  async listInvitations(householdId: string, requestingUserId: string): Promise<InvitationDto[]> {
    await this.requireActiveScope(householdId, requestingUserId, "READ", "Access denied");
    return this.repo.listInvitations(householdId);
  }

  private async requireActiveScope(
    householdId: string,
    userId: string,
    scope: string,
    errorMessage: string,
  ): Promise<void> {
    const mem = await this.repo.getMembership(householdId, userId);
    if (!mem || mem.status !== "ACTIVE" || !mem.scopes.includes(scope)) {
      throw new ForbiddenError(errorMessage);
    }
  }

  private async validateInvitationState(
    invitation: (InvitationDto & { tokenHash: string }) | null,
    acceptingUserId: string,
    now: Date,
  ): Promise<InvitationDto & { tokenHash: string }> {
    if (!invitation) throw new NotFoundError("Invalid or expired invitation token");
    if (invitation.status === "REVOKED")
      throw new ForbiddenError("This invitation has been revoked");
    if (invitation.status === "ACCEPTED") {
      throw new ConflictError("This invitation has already been used");
    }

    if (new Date(invitation.expiresAt).getTime() <= now.getTime()) {
      await this.repo.updateInvitationStatus(invitation.id, "EXPIRED");
      throw new ForbiddenError("This invitation has expired");
    }

    const existing = await this.repo.getMembership(invitation.householdId, acceptingUserId);
    if (existing && existing.status === "ACTIVE") {
      throw new ConflictError("You are already an active member of this household");
    }
    return invitation;
  }

  private mapEffectiveScopes(scopes: InvitationScopeType[]): string[] {
    const effective = ["READ"];
    for (const s of scopes) {
      const perm = INVITATION_SCOPE_MAP[s];
      if (perm && !effective.includes(perm)) effective.push(perm);
    }
    return effective;
  }

  private async appendAudit(
    tenantId: string,
    actorId: string,
    action: string,
    entityType: string,
    entityId: string,
    beforeSnapshot: Record<string, unknown> | null,
    afterSnapshot: Record<string, unknown> | null,
    correlationId: string,
    now: Date,
  ): Promise<void> {
    await this.auditRepo.append({
      tenantId,
      actorId,
      action,
      entityType,
      entityId,
      beforeSnapshot,
      afterSnapshot,
      correlationId,
      at: now.toISOString(),
    });
  }
}
