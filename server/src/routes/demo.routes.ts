import { Router, Request, Response, NextFunction } from "express";
import { Container } from "../container.js";
import { createDemoGuard } from "../middleware/demoGuard.js";
import {
  DemoScenarioRequestSchema,
  DemoTimeTravelRequestSchema,
  DemoTriggerSevereRequestSchema,
} from "shared";

/** Creates the Judge Demo Bar router (active only when `DEMO_MODE=true`). */
export function createDemoRouter(c: Container): Router {
  const router = Router();
  router.use(createDemoGuard(c.config.DEMO_MODE));

  router.post("/scenario", (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = DemoScenarioRequestSchema.parse(req.body);
      c.demoService.switchScenario(parsed.scenario);
      res.status(200).json({ success: true, scenario: parsed.scenario });
    } catch (err) {
      next(err);
    }
  });

  router.post("/time-travel", (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = DemoTimeTravelRequestSchema.parse(req.body);
      const newTime = c.demoService.timeTravel(parsed.minutes);
      res.status(200).json({
        success: true,
        simulatedTime: newTime.toISOString(),
        deltaMinutes: parsed.minutes,
      });
    } catch (err) {
      next(err);
    }
  });

  router.post("/trigger-severe", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = DemoTriggerSevereRequestSchema.parse(req.body ?? {});
      res.status(200).json(await c.demoService.triggerSevereSmog(parsed.householdId));
    } catch (err) {
      next(err);
    }
  });

  router.post("/trigger-grace-timeout", async (_req, res, next) => {
    try {
      res.status(200).json(await c.demoService.triggerGraceTimeout());
    } catch (err) {
      next(err);
    }
  });

  router.get("/personas", (_req: Request, res: Response) => {
    res.status(200).json({ personas: c.demoService.getPersonas() });
  });

  return router;
}
