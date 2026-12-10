import { Router, Request, Response, NextFunction } from "express";
import { Container } from "../container.js";

interface RawForecastPoint {
  timeIso?: string;
  time?: string;
  aqi: number;
  pm25: number;
  pm10?: number;
  category: "Good" | "Satisfactory" | "Moderate" | "Poor" | "Very Poor" | "Severe";
  dominantPollutant?: string;
  temperatureC?: number;
  humidityPct?: number;
  humidityPercent?: number;
  windSpeedKmh?: number;
  isBestWindow?: boolean;
}

function mapForecastPoint(h: RawForecastPoint, fallbackIso: string) {
  const time = h.time || h.timeIso || fallbackIso;
  const hour = new Date(time).getHours();
  return {
    time,
    timeIso: time,
    pm25: h.pm25,
    pm10: h.pm10,
    aqi: h.aqi,
    category: h.category,
    dominantPollutant: h.dominantPollutant || "PM2.5",
    temperatureC: h.temperatureC,
    humidityPercent: h.humidityPct ?? h.humidityPercent,
    windSpeedKmh: h.windSpeedKmh,
    isBestWindow: h.isBestWindow ?? (hour >= 12 && hour <= 15),
  };
}

/** Creates the Air Now and 72-hour forecast router. */
export function createAirRouter(c: Container): Router {
  const router = Router();

  router.get("/now", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const lat = req.query["lat"] ? Number(req.query["lat"]) : 28.6139;
      const lng = req.query["lng"] ? Number(req.query["lng"]) : 77.209;
      const name = (req.query["name"] as string) || "Delhi-NCR";
      res.json(await c.airProvider.getCurrent({ lat, lng, name }));
    } catch (err) {
      next(err);
    }
  });

  router.get("/forecast", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const lat = req.query["lat"] ? Number(req.query["lat"]) : 28.6139;
      const lng = req.query["lng"] ? Number(req.query["lng"]) : 77.209;
      const name = (req.query["name"] as string) || "Delhi-NCR";
      const hours = req.query["hours"] ? Math.min(72, Number(req.query["hours"])) : 72;

      const forecast = await c.airProvider.getForecast({ lat, lng, name }, hours);
      const rawPoints = (forecast.hours ||
        (forecast as unknown as { series?: RawForecastPoint[] }).series ||
        []) as RawForecastPoint[];
      const fallbackIso = c.clock.now().toISOString();
      const points = rawPoints.map((h) => mapForecastPoint(h, fallbackIso));

      res.json({
        location: forecast.location,
        hours: points,
        series: points,
        provenance: forecast.provenance,
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
