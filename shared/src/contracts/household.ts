import { z } from "zod";

/** Registration payload schema. */
export const UserRegisterRequestSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  displayName: z.string().min(2),
  householdName: z.string().min(2),
  location: z.object({
    name: z.string(),
    lat: z.number(),
    lng: z.number(),
  }),
});

/** Registration request DTO. */
export type UserRegisterRequest = z.infer<typeof UserRegisterRequestSchema>;

/** Login payload schema. */
export const UserLoginRequestSchema = z.object({
  email: z.string().email(),
  password: z.string(),
  householdId: z.string().optional(),
});

/** Login request DTO. */
export type UserLoginRequest = z.infer<typeof UserLoginRequestSchema>;

/** Password change request schema. */
export const ChangePasswordRequestSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8),
  confirmAction: z.boolean().optional(),
});

/** Password change request DTO. */
export type ChangePasswordRequest = z.infer<typeof ChangePasswordRequestSchema>;

/** Authenticated session response schema. */
export const AuthSessionResponseSchema = z.object({
  token: z.string(),
  user: z.object({
    id: z.string(),
    email: z.string().email(),
    displayName: z.string(),
  }),
  household: z.object({
    id: z.string(),
    name: z.string(),
    role: z.enum(["OWNER", "MEMBER"]),
    scopes: z.array(z.string()),
  }),
});

/** Authenticated session response DTO. */
export type AuthSessionResponse = z.infer<typeof AuthSessionResponseSchema>;

/** Boolean vulnerability flags stored without PII diagnoses. */
export const SensitiveGroupFlagsSchema = z.object({
  child: z.boolean().default(false),
  olderAdult: z.boolean().default(false),
  respiratoryCondition: z.boolean().default(false),
  pregnancy: z.boolean().default(false),
});

/** Boolean vulnerability flags DTO. */
export type SensitiveGroupFlags = z.infer<typeof SensitiveGroupFlagsSchema>;

/** Household member profile schema. */
export const MemberSchema = z.object({
  id: z.string(),
  name: z.string().min(1),
  ageGroup: z.enum(["child", "adult", "olderAdult"]),
  sensitiveFlags: SensitiveGroupFlagsSchema,
  commuteMode: z.string().default("metro"),
  commuteDistanceKm: z.number().nonnegative().default(10),
});

/** Household member DTO. */
export type Member = z.infer<typeof MemberSchema>;

/** Indoor room model configuration schema. */
export const RoomSchema = z.object({
  id: z.string(),
  name: z.string(),
  volumeM3: z.number().positive(),
  hasPurifier: z.boolean().default(false),
  purifierCadrM3h: z.number().nonnegative().default(0),
  windowsHabit: z.enum(["closed", "cracked", "open"]).default("closed"),
});

/** Indoor room DTO. */
export type Room = z.infer<typeof RoomSchema>;

/** Full household profile schema. */
export const HouseholdProfileSchema = z.object({
  id: z.string(),
  name: z.string(),
  location: z.object({
    name: z.string(),
    lat: z.number(),
    lng: z.number(),
  }),
  members: z.array(MemberSchema),
  rooms: z.array(RoomSchema),
  cookingFuel: z.enum(["biomass", "lpg", "electric", "png"]).default("lpg"),
  aiPersonalizationConsent: z.boolean().default(true),
  shareWithCommunityConsent: z.boolean().default(false),
  preferredLanguage: z.enum(["en", "hi", "mr"]).default("en"),
});

/** Household profile DTO. */
export type HouseholdProfile = z.infer<typeof HouseholdProfileSchema>;

/** Partial household profile update schema. */
export const UpdateHouseholdRequestSchema = z.object({
  name: z.string().min(2).optional(),
  location: z
    .object({
      name: z.string(),
      lat: z.number(),
      lng: z.number(),
    })
    .optional(),
  members: z.array(MemberSchema).optional(),
  rooms: z.array(RoomSchema).optional(),
  cookingFuel: z.enum(["biomass", "lpg", "electric", "png"]).optional(),
  aiPersonalizationConsent: z.boolean().optional(),
  shareWithCommunityConsent: z.boolean().optional(),
  preferredLanguage: z.enum(["en", "hi", "mr"]).optional(),
});

/** Household profile update request DTO. */
export type UpdateHouseholdRequest = z.infer<typeof UpdateHouseholdRequestSchema>;

/** Scoped household invitation creation schema. */
export const CreateInvitationRequestSchema = z.object({
  role: z.enum(["MEMBER"]).default("MEMBER"),
  scopes: z.array(z.enum(["VIEW_PLAN", "LOG_ACTIONS", "EDIT_PROFILE"])).min(1),
  recipientEmail: z.string().email().optional(),
  expiresInDays: z.number().int().min(1).max(30).default(7),
});

/** Scoped invitation creation request DTO. */
export type CreateInvitationRequest = z.infer<typeof CreateInvitationRequestSchema>;

/** Household invitation record DTO schema. */
export const InvitationDtoSchema = z.object({
  id: z.string(),
  householdId: z.string(),
  householdName: z.string(),
  role: z.string(),
  scopes: z.array(z.string()),
  invitationToken: z.string().optional(),
  inviterUserId: z.string(),
  recipientEmail: z.string().optional(),
  status: z.enum(["PENDING", "ACCEPTED", "REVOKED", "EXPIRED"]),
  expiresAt: z.string(),
  createdAt: z.string(),
  revokedAt: z.string().optional(),
});

/** Household invitation DTO. */
export type InvitationDto = z.infer<typeof InvitationDtoSchema>;

/** Invitation acceptance payload schema. */
export const JoinInvitationRequestSchema = z.object({
  token: z.string().min(8),
});

/** Invitation acceptance request DTO. */
export type JoinInvitationRequest = z.infer<typeof JoinInvitationRequestSchema>;
