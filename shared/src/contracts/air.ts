import { z } from "zod";

/** CPCB NAQI category enumeration. */
export const NaqiCategoryEnum = z.enum([
  "Good",
  "Satisfactory",
  "Moderate",
  "Poor",
  "Very Poor",
  "Severe",
]);

/** CPCB NAQI category type. */
export type NaqiCategory = z.infer<typeof NaqiCategoryEnum>;

/** Ambient pollutant concentrations in µg/m³ (or mg/m³ for CO). */
export const PollutantBreakdownSchema = z.object({
  pm25: z.number().nonnegative(),
  pm10: z.number().nonnegative().optional(),
  no2: z.number().nonnegative().optional(),
  so2: z.number().nonnegative().optional(),
  co: z.number().nonnegative().optional(),
  o3: z.number().nonnegative().optional(),
});

/** Ambient pollutant concentrations DTO. */
export type PollutantBreakdown = z.infer<typeof PollutantBreakdownSchema>;

/** Live Air Now response schema including smog drivers and provenance. */
export const AirNowResponseSchema = z.object({
  location: z.object({
    name: z.string(),
    lat: z.number(),
    lng: z.number(),
  }),
  aqi: z.number().int().nonnegative(),
  category: NaqiCategoryEnum,
  dominantPollutant: z.string(),
  whoMultiple: z.number().nonnegative(),
  pollutants: PollutantBreakdownSchema,
  summaryHeadline: z.string(),
  smogDrivers: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      explanation: z.string(),
      severity: z.enum(["low", "moderate", "high"]),
    }),
  ),
  provenance: z.object({
    source: z.string(),
    fetchedAt: z.string(),
    isStale: z.boolean(),
  }),
});

/** Live Air Now response DTO. */
export type AirNowResponse = z.infer<typeof AirNowResponseSchema>;

/** Hourly forecast point schema. */
export const ForecastPointSchema = z.object({
  time: z.string(),
  pm25: z.number().nonnegative(),
  pm10: z.number().nonnegative().optional(),
  aqi: z.number().int().nonnegative(),
  category: NaqiCategoryEnum,
  temperatureC: z.number().optional(),
  humidityPercent: z.number().optional(),
  windSpeedKmh: z.number().optional(),
  isBestWindow: z.boolean().default(false),
});

/** Hourly forecast point DTO. */
export type ForecastPoint = z.infer<typeof ForecastPointSchema>;

/** 72-hour air quality forecast response schema. */
export const AirForecastResponseSchema = z.object({
  location: z.object({
    name: z.string(),
    lat: z.number(),
    lng: z.number(),
  }),
  series: z.array(ForecastPointSchema),
  provenance: z.object({
    source: z.string(),
    fetchedAt: z.string(),
    isStale: z.boolean(),
  }),
});

/** 72-hour air quality forecast response DTO. */
export type AirForecastResponse = z.infer<typeof AirForecastResponseSchema>;
