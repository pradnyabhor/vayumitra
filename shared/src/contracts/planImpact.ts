import { z } from "zod";
import { NaqiCategoryEnum } from "./air.js";

/** Individual Daily Plan action card schema. */
export const ActionCardSchema = z.object({
  id: z.string(),
  ruleId: z.string(),
  title: z.string(),
  description: z.string(),
  timeSlot: z.enum(["morning", "afternoon", "evening", "night", "allDay"]),
  recommendedTime: z.string().optional(),
  why: z.string(),
  impact: z.object({
    healthExposureReductionPercent: z.number().nonnegative(),
    cityCo2eAvoidedKg: z.number().nonnegative(),
  }),
  effort: z.enum(["low", "medium", "high"]),
  costBand: z.enum(["free", "₹", "₹₹", "₹₹₹"]),
  evidence: z.object({
    level: z.enum(["strong", "moderate", "limited"]),
    sources: z.array(
      z.object({
        title: z.string(),
        organisation: z.string(),
        year: z.number().optional(),
        url: z.string().optional(),
      }),
    ),
  }),
  knowledgeIds: z.array(z.string()),
  completed: z.boolean().default(false),
});

/** Daily Plan action card DTO. */
export type ActionCard = z.infer<typeof ActionCardSchema>;

/** Today's personalized Daily Plan response schema. */
export const TodayPlanResponseSchema = z.object({
  date: z.string(),
  currentAqi: z.number().int().nonnegative(),
  naqiCategory: NaqiCategoryEnum,
  cards: z.array(ActionCardSchema),
  top3PriorityCardIds: z.array(z.string()),
  isAiEnhanced: z.boolean().default(false),
  aiBadge: z.string().default("Standard guidance"),
});

/** Today's personalized Daily Plan response DTO. */
export type TodayPlanResponse = z.infer<typeof TodayPlanResponseSchema>;

/** Action completion toggle request schema. */
export const ActionToggleRequestSchema = z.object({
  completed: z.boolean(),
});

/** Action completion toggle request DTO. */
export type ActionToggleRequest = z.infer<typeof ActionToggleRequestSchema>;

/** Impact Lab simulation input schema. */
export const ImpactCalculationRequestSchema = z.object({
  commuteMode: z.string().default("petrolCar"),
  commuteDistanceKm: z.number().nonnegative().default(15),
  hasPurifier: z.boolean().default(true),
  maskWornOutdoor: z.boolean().default(true),
  cookingFuel: z.string().default("lpg"),
  hoursOutdoor: z.number().nonnegative().default(2),
  baselineAqi: z.number().nonnegative().default(280),
});

/** Impact Lab simulation input DTO. */
export type ImpactCalculationRequest = z.infer<typeof ImpactCalculationRequestSchema>;

/** Impact Lab calculation response schema separating health exposure from city emissions. */
export const ImpactCalculationResponseSchema = z.object({
  familyExposure: z.object({
    baselineDoseUg: z.number().nonnegative(),
    actionDoseUg: z.number().nonnegative(),
    reductionPercent: z.number().nonnegative(),
    pointEstimateUg: z.number().nonnegative(),
    uncertaintyRangeUg: z.object({
      min: z.number().nonnegative(),
      max: z.number().nonnegative(),
    }),
  }),
  cityEmissions: z.object({
    co2eAvoidedKg: z.number().nonnegative(),
    pm25AvoidedGrams: z.number().nonnegative(),
    noxAvoidedGrams: z.number().nonnegative(),
  }),
  formulaSheet: z.object({
    exposureFormula: z.string(),
    emissionsFormula: z.string(),
    sources: z.array(z.string()),
    assumptions: z.array(z.string()),
  }),
});

/** Impact Lab calculation response DTO. */
export type ImpactCalculationResponse = z.infer<typeof ImpactCalculationResponseSchema>;
