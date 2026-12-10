import { z } from "zod";

/** Ask Vayu conversational AI request schema. */
export const AskVayuRequestSchema = z.object({
  message: z.string().min(1).max(1000),
  conversationId: z.string().optional(),
  language: z.enum(["en", "hi", "mr"]).default("en"),
  location: z
    .object({
      lat: z.number(),
      lng: z.number(),
    })
    .optional(),
});

/** Ask Vayu conversational AI request DTO. */
export type AskVayuRequest = z.infer<typeof AskVayuRequestSchema>;

/** Verified scientific citation DTO schema. */
export const CitationDtoSchema = z.object({
  id: z.string(),
  title: z.string(),
  organisation: z.string(),
  year: z.number().optional(),
  url: z.string().optional(),
});

/** Verified scientific citation DTO. */
export type CitationDto = z.infer<typeof CitationDtoSchema>;

/** User-confirmed state change proposal card schema. */
export const ProposalCardSchema = z.object({
  id: z.string(),
  actionType: z.string(),
  title: z.string(),
  payload: z.record(z.unknown()),
});

/** Proposal card DTO. */
export type ProposalCard = z.infer<typeof ProposalCardSchema>;

/** Privacy-coarsened domain facts payload sent to Gemini. */
export const CoarsenedFactsPayloadSchema = z.object({
  aqi: z.number(),
  category: z.string(),
  dominantPollutant: z.string(),
  pm25: z.number(),
  whoMultiple: z.number(),
  smogDrivers: z.array(z.string()),
  coarsenedLocation: z.object({
    name: z.string(),
    approxLat: z.number(),
    approxLng: z.number(),
  }),
  sensitiveGroups: z.array(z.string()),
  hasPurifier: z.boolean(),
  timestampIso: z.string(),
});

/** Privacy-coarsened domain facts DTO. */
export type CoarsenedFactsPayload = z.infer<typeof CoarsenedFactsPayloadSchema>;

/** Grounded AI assistant response schema. */
export const AskVayuResponseSchema = z.object({
  reply: z.string(),
  safety: z.object({
    isEmergency: z.boolean(),
    wasIntercepted: z.boolean(),
    emergencyNumber: z.string().optional(),
    reason: z.string().optional(),
  }),
  citations: z.array(CitationDtoSchema),
  proposalCard: ProposalCardSchema.optional(),
  aiBadge: z.string(),
});

/** Grounded AI assistant response DTO. */
export type AskVayuResponse = z.infer<typeof AskVayuResponseSchema>;

/** Backward-compatible Ask Saans schema alias. */
export const AskSaansRequestSchema = AskVayuRequestSchema;
/** Backward-compatible Ask Saans type alias. */
export type AskSaansRequest = AskVayuRequest;
/** Backward-compatible Ask Saans response schema alias. */
export const AskSaansResponseSchema = AskVayuResponseSchema;
/** Backward-compatible Ask Saans response type alias. */
export type AskSaansResponse = AskVayuResponse;

/** Myth verification verdict enumeration. */
export const MythVerdictEnum = z.enum([
  "supported",
  "partly_supported",
  "unsupported",
  "no_evidence_found",
]);

/** Myth verification verdict type. */
export type MythVerdict = z.infer<typeof MythVerdictEnum>;

/** Myth check request schema. */
export const MythCheckRequestSchema = z.object({
  claim: z.string().min(3).max(500),
  language: z.enum(["en", "hi", "mr"]).default("en"),
});

/** Myth check request DTO. */
export type MythCheckRequest = z.infer<typeof MythCheckRequestSchema>;

/** Myth check response schema. */
export const MythCheckResponseSchema = z.object({
  claim: z.string(),
  verdict: MythVerdictEnum,
  explanation: z.string(),
  citations: z.array(CitationDtoSchema),
  caveats: z.array(z.string()),
});

/** Myth check response DTO. */
export type MythCheckResponse = z.infer<typeof MythCheckResponseSchema>;

/** Community advisory draft generation request schema. */
export const DraftAdvisoryRequestSchema = z.object({
  topic: z.string().min(3).max(200),
  targetAudience: z.string().default("residents"),
  language: z.enum(["en", "hi", "mr"]).default("en"),
});

/** Community advisory draft generation request DTO. */
export type DraftAdvisoryRequest = z.infer<typeof DraftAdvisoryRequestSchema>;

/** Community advisory draft generation response schema. */
export const DraftAdvisoryResponseSchema = z.object({
  title: z.string(),
  body: z.string(),
  requiresApproval: z.boolean().default(true),
});

/** Community advisory draft generation response DTO. */
export type DraftAdvisoryResponse = z.infer<typeof DraftAdvisoryResponseSchema>;

/** Civic violation complaint draft request schema. */
export const DraftComplaintRequestSchema = z.object({
  violationType: z.enum(["biomass_burning", "unpaved_dust", "diesel_generator", "construction"]),
  location: z.string().min(3).max(200),
  language: z.enum(["en", "hi", "mr"]).default("en"),
});

/** Civic violation complaint draft request DTO. */
export type DraftComplaintRequest = z.infer<typeof DraftComplaintRequestSchema>;

/** Civic violation complaint draft response schema. */
export const DraftComplaintResponseSchema = z.object({
  authority: z.string(),
  subject: z.string(),
  body: z.string(),
  legalActCited: z.string(),
});

/** Civic violation complaint draft response DTO. */
export type DraftComplaintResponse = z.infer<typeof DraftComplaintResponseSchema>;
