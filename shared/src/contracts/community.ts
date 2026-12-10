import { z } from "zod";

/** Community summary DTO schema. */
export const CommunityDtoSchema = z.object({
  id: z.string(),
  name: z.string(),
  joinCode: z.string(),
  description: z.string().optional(),
  memberCount: z.number().int().nonnegative(),
  activePledgesCount: z.number().int().nonnegative(),
});

/** Community summary DTO. */
export type CommunityDto = z.infer<typeof CommunityDtoSchema>;

/** Community join code request schema. */
export const JoinCommunityRequestSchema = z.object({
  joinCode: z.string().min(4),
});

/** Community join request DTO. */
export type JoinCommunityRequest = z.infer<typeof JoinCommunityRequestSchema>;

/** Community collective pledge DTO schema. */
export const PledgeDtoSchema = z.object({
  id: z.string(),
  communityId: z.string(),
  title: z.string(),
  description: z.string(),
  targetParticipants: z.number().int().positive(),
  currentParticipants: z.number().int().nonnegative(),
  targetCo2eKg: z.number().nonnegative(),
  currentCo2eKg: z.number().nonnegative(),
  deadline: z.string(),
  hasUserPledged: z.boolean().default(false),
});

/** Community pledge DTO. */
export type PledgeDto = z.infer<typeof PledgeDtoSchema>;

/** Community pledge creation request schema. */
export const CreatePledgeRequestSchema = z.object({
  title: z.string().min(3),
  description: z.string(),
  targetParticipants: z.number().int().positive(),
  targetCo2eKg: z.number().nonnegative(),
  deadline: z.string(),
});

/** Community pledge creation request DTO. */
export type CreatePledgeRequest = z.infer<typeof CreatePledgeRequestSchema>;

/** Privacy-safe k-anonymous community aggregate DTO schema. */
export const CommunityAggregatesDtoSchema = z.object({
  communityId: z.string(),
  contributingHouseholds: z.number().int().nonnegative(),
  kAnonymityMet: z.boolean(),
  totalCo2eSavedKg: z.number().nonnegative().optional(),
  totalPm25SavedG: z.number().nonnegative().optional(),
  averageBreatheScore: z.number().nonnegative().optional(),
  exposureReductionAveragePercent: z.number().nonnegative().optional(),
});

/** Community aggregate DTO. */
export type CommunityAggregatesDto = z.infer<typeof CommunityAggregatesDtoSchema>;

/** Community advisory DTO schema. */
export const AdvisoryDtoSchema = z.object({
  id: z.string(),
  communityId: z.string(),
  title: z.string(),
  content: z.string(),
  status: z.enum(["DRAFT", "APPROVED", "DISPATCHED"]),
  draftedBy: z.string(),
  approvedBy: z.string().optional(),
  createdAt: z.string(),
});

/** Community advisory DTO. */
export type AdvisoryDto = z.infer<typeof AdvisoryDtoSchema>;

/** Community advisory draft request schema. */
export const CreateAdvisoryDraftRequestSchema = z.object({
  title: z.string().min(3),
  content: z.string().min(10),
});

/** Community advisory draft request DTO. */
export type CreateAdvisoryDraftRequest = z.infer<typeof CreateAdvisoryDraftRequestSchema>;

/** Household alert preferences DTO schema. */
export const AlertPreferenceDtoSchema = z.object({
  householdId: z.string(),
  enabled: z.boolean().default(true),
  aqiThreshold: z.number().int().default(200),
  coGuardianEmail: z.string().email().optional(),
  coGuardianConsent: z.boolean().default(false),
  deliveryChannel: z.enum(["email", "push"]).default("email"),
});

/** Household alert preference DTO. */
export type AlertPreferenceDto = z.infer<typeof AlertPreferenceDtoSchema>;

/** Transactional outbox delivery item DTO schema. */
export const OutboxItemDtoSchema = z.object({
  id: z.string(),
  tenantId: z.string(),
  entityId: z.string(),
  eventType: z.string(),
  channel: z.enum(["email", "push"]),
  recipient: z.string(),
  subject: z.string(),
  body: z.string(),
  status: z.enum(["PENDING", "PROCESSING", "SENT", "FAILED", "DEAD_LETTER"]),
  attempts: z.number().int().nonnegative(),
  idempotencyKey: z.string(),
  scheduledFor: z.string(),
  createdAt: z.string(),
  lastAttemptAt: z.string().optional(),
  acknowledgedAt: z.string().optional(),
});

/** Transactional outbox item DTO. */
export type OutboxItemDto = z.infer<typeof OutboxItemDtoSchema>;

/** Append-only audit log entry DTO schema. */
export const AuditLogEntrySchema = z.object({
  id: z.string(),
  tenantId: z.string(),
  actorId: z.string(),
  action: z.string(),
  entityType: z.string(),
  entityId: z.string(),
  beforeSnapshot: z.record(z.unknown()).nullable(),
  afterSnapshot: z.record(z.unknown()).nullable(),
  reason: z.string().optional(),
  correlationId: z.string(),
  at: z.string(),
});

/** Append-only audit log entry DTO. */
export type AuditLogEntry = z.infer<typeof AuditLogEntrySchema>;
