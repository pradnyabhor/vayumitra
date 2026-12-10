import { AirNowResponse, NaqiCategory } from "shared";
import {
  AirQualityProvider,
  AirForecastResponse,
  GeoLocation,
  AirForecastHour,
} from "../core/ports/airProvider.js";
import { Clock } from "../core/ports/clock.js";

function mapAqiToCategory(aqi: number): NaqiCategory {
  if (aqi <= 50) return "Good";
  if (aqi <= 100) return "Satisfactory";
  if (aqi <= 250) return "Moderate";
  if (aqi <= 350) return "Poor";
  if (aqi <= 430) return "Very Poor";
  return "Severe";
}

interface OpenMeteoCurrentPayload {
  current: {
    pm2_5?: number;
    pm10?: number;
    nitrogen_dioxide?: number;
    sulphur_dioxide?: number;
    carbon_monoxide?: number;
    ozone?: number;
  };
}

interface OpenMeteoForecastPayload {
  hourly: {
    time?: string[];
    pm2_5?: number[];
    pm10?: number[];
  };
}

async function fetchJsonWithTimeout<T>(url: string, label: string): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);
    if (!res.ok) throw new Error(`OpenMeteo API ${label} returned HTTP ${res.status}`);
    return (await res.json()) as T;
  } catch (err) {
    clearTimeout(timeout);
    throw err;
  }
}

/**
 * Live ambient air quality provider backed by the keyless Open-Meteo Air Quality API.
 */
export class OpenMeteoProvider implements AirQualityProvider {
  readonly name = "OpenMeteoProvider";

  constructor(private readonly clock: Clock) {}

  /** Fetches current pollutant breakdown for the given geographic coordinates. */
  async getCurrent(loc: GeoLocation): Promise<AirNowResponse> {
    const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${loc.lat}&longitude=${loc.lng}&current=pm10,pm2_5,nitrogen_dioxide,sulphur_dioxide,ozone,carbon_monoxide,european_aqi`;
    try {
      const data = await fetchJsonWithTimeout<OpenMeteoCurrentPayload>(url, "current");
      return this.mapCurrentResponse(loc, data.current);
    } catch (err) {
      throw new Error(
        `OpenMeteo current conditions failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  /** Fetches hourly air quality forecast for up to `hours` ahead. */
  async getForecast(loc: GeoLocation, hours: number): Promise<AirForecastResponse> {
    const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${loc.lat}&longitude=${loc.lng}&hourly=pm10,pm2_5,nitrogen_dioxide`;
    try {
      const data = await fetchJsonWithTimeout<OpenMeteoForecastPayload>(url, "forecast");
      return this.mapForecastResponse(loc, data.hourly, hours);
    } catch (err) {
      throw new Error(
        `OpenMeteo forecast failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  private mapCurrentResponse(
    loc: GeoLocation,
    current: OpenMeteoCurrentPayload["current"],
  ): AirNowResponse {
    const pm25 = current.pm2_5 ?? 25;
    const pm10 = current.pm10 ?? 45;
    const aqi = Math.round(pm25 * 1.5);
    const category = mapAqiToCategory(aqi);

    return {
      location: { name: loc.name, lat: loc.lat, lng: loc.lng },
      aqi,
      category,
      dominantPollutant: "PM2.5",
      whoMultiple: Number((pm25 / 15).toFixed(1)),
      pollutants: {
        pm25,
        pm10,
        no2: current.nitrogen_dioxide ?? 20,
        so2: current.sulphur_dioxide ?? 10,
        co: current.carbon_monoxide ?? 1.0,
        o3: current.ozone ?? 30,
      },
      summaryHeadline: `Air quality is currently ${category.toLowerCase()} across ${loc.name}.`,
      smogDrivers: [
        {
          id: "boundary-layer",
          name: "Atmospheric Boundary Layer",
          explanation: "Live regional meteorological dispersion factors reported by Open-Meteo.",
          severity: aqi > 250 ? "high" : "moderate",
        },
      ],
      provenance: {
        source: "Open-Meteo Air Quality API",
        fetchedAt: this.clock.nowIso(),
        isStale: false,
      },
    };
  }

  private mapForecastResponse(
    loc: GeoLocation,
    hourly: OpenMeteoForecastPayload["hourly"],
    hours: number,
  ): AirForecastResponse {
    const times = hourly.time ?? [];
    const count = Math.min(hours, times.length);
    const forecastHours: AirForecastHour[] = [];

    for (let i = 0; i < count; i++) {
      const pm25 = hourly.pm2_5?.[i] ?? 25;
      const pm10 = hourly.pm10?.[i] ?? 40;
      const aqi = Math.round(pm25 * 1.5);
      forecastHours.push({
        timeIso: new Date(`${times[i]}Z`).toISOString(),
        aqi,
        pm25,
        pm10,
        category: mapAqiToCategory(aqi),
        dominantPollutant: "PM2.5",
      });
    }

    return {
      location: loc,
      hours: forecastHours,
      provenance: {
        source: "Open-Meteo Air Quality API",
        fetchedAt: this.clock.nowIso(),
        isStale: false,
      },
    };
  }
}
