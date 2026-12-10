import { Router, Request, Response, NextFunction } from "express";
import { Container } from "../container.js";
import { createAuthMiddleware } from "../middleware/auth.js";
import { requirePermission } from "../middleware/requirePermission.js";
import { requireAuthContext } from "./routeContext.js";

/** Creates the analytics router delegating audit trail, Breathe Score, and ledger calculations to AnalyticsService. */
export function createAnalyticsRouter(c: Container): Router {
  const router = Router();
  const auth = createAuthMiddleware(c.authService);

  router.get(
    "/audit",
    auth,
    requirePermission("AUDIT"),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const { householdId } = requireAuthContext(req);
        res.status(200).json(await c.analyticsService.getAuditTrail(householdId, 100));
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    "/breathe-score",
    auth,
    requirePermission("READ"),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const { householdId } = requireAuthContext(req);
        res.status(200).json(await c.analyticsService.getBreatheScore(householdId));
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    "/ledger",
    auth,
    requirePermission("READ"),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const { householdId } = requireAuthContext(req);
        res.status(200).json(await c.analyticsService.getWeeklyLedger(householdId));
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
