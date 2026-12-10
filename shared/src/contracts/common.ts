import { z } from "zod";

/**
 * RFC 7807 Problem Details representation.
 */
export const ProblemDetailsSchema = z.object({
  type: z.string().default("about:blank"),
  title: z.string(),
  status: z.number().int(),
  detail: z.string(),
  instance: z.string().optional(),
  correlationId: z.string(),
  invalidParams: z
    .array(
      z.object({
        name: z.string(),
        reason: z.string(),
      }),
    )
    .optional(),
});

/** RFC 7807 error payload type. */
export type ProblemDetails = z.infer<typeof ProblemDetailsSchema>;

/** Liveness health check response schema. */
export const HealthResponseSchema = z.object({
  status: z.literal("pass"),
  uptimeSeconds: z.number(),
  timestamp: z.string(),
  version: z.string(),
});

/** Liveness health check response DTO. */
export type HealthResponse = z.infer<typeof HealthResponseSchema>;

/** Readiness check response schema including dependency health status. */
export const ReadyResponseSchema = z.object({
  status: z.enum(["CONNECTED", "DEGRADED", "DOWN"]),
  timestamp: z.string(),
  checks: z.object({
    database: z.enum(["CONNECTED", "DEGRADED", "DOWN"]),
    airQualityProvider: z.enum(["CONNECTED", "DEGRADED", "DOWN"]),
    aiService: z.enum(["CONNECTED", "DEGRADED", "DOWN"]),
  }),
});

/** Readiness check response DTO. */
export type ReadyResponse = z.infer<typeof ReadyResponseSchema>;

/** Demo scenario switching request schema. */
export const DemoScenarioRequestSchema = z.object({
  scenario: z.enum(["Clean", "Moderate", "Poor", "Severe", "Hazardous"]),
});

/** Demo scenario switching request DTO. */
export type DemoScenarioRequest = z.infer<typeof DemoScenarioRequestSchema>;

/** Demo clock time-travel request schema. */
export const DemoTimeTravelRequestSchema = z.object({
  minutes: z.number().int(),
});

/** Demo clock time-travel request DTO. */
export type DemoTimeTravelRequest = z.infer<typeof DemoTimeTravelRequestSchema>;

/** Demo severe-smog trigger request schema. */
export const DemoTriggerSevereRequestSchema = z.object({
  householdId: z.string().min(1).default("demo-household"),
});

/** Demo severe-smog trigger request DTO. */
export type DemoTriggerSevereRequest = z.infer<typeof DemoTriggerSevereRequestSchema>;
