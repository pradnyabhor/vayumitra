import { Router, Request, Response, NextFunction } from "express";
import { Container } from "../container.js";
import { createAuthMiddleware } from "../middleware/auth.js";
import { requirePermission } from "../middleware/requirePermission.js";
import { AlertPreferenceDtoSchema } from "shared";
import { requireAuthContext } from "./routeContext.js";

function registerPreferenceRoutes(
  router: Router,
  c: Container,
  auth: ReturnType<typeof createAuthMiddleware>,
): void {
  router.get("/preference", auth, requirePermission("READ"), async (req, res, next) => {
    try {
      const { householdId } = requireAuthContext(req);
      res.status(200).json(await c.alertService.getPreference(householdId));
    } catch (err) {
      next(err);
    }
  });

  router.put("/preference", auth, requirePermission("UPDATE"), async (req, res, next) => {
    try {
      const parsed = AlertPreferenceDtoSchema.parse(req.body);
      const { householdId } = requireAuthContext(req);
      const saved = await c.alertService.updatePreference(householdId, parsed);
      res.status(200).json({ success: true, preference: saved });
    } catch (err) {
      next(err);
    }
  });
}

function registerAlertActionRoutes(
  router: Router,
  c: Container,
  auth: ReturnType<typeof createAuthMiddleware>,
): void {
  router.post("/evaluate", auth, requirePermission("READ"), async (req, res, next) => {
    try {
      const { householdId } = requireAuthContext(req);
      const generated = await c.alertService.evaluateAlertsForHousehold(householdId);
      res.status(200).json({ alertsTriggered: generated.length, items: generated });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    "/:alertId/acknowledge",
    auth,
    requirePermission("UPDATE"),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const alertId = String(req.params["alertId"]);
        const { userId, householdId } = requireAuthContext(req);
        await c.alertService.acknowledgeAlert(householdId, alertId, userId, req.correlationId);
        res.status(200).json({ success: true, alertId, acknowledged: true });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get("/outbox", auth, requirePermission("READ"), async (req, res, next) => {
    try {
      const { householdId } = requireAuthContext(req);
      res.status(200).json(await c.outboxService.listTenantOutbox(householdId));
    } catch (err) {
      next(err);
    }
  });
}

/** Creates the alerts router delegating all alert evaluation and preferences to domain services. */
export function createAlertsRouter(c: Container): Router {
  const router = Router();
  const auth = createAuthMiddleware(c.authService);
  registerPreferenceRoutes(router, c, auth);
  registerAlertActionRoutes(router, c, auth);
  return router;
}
