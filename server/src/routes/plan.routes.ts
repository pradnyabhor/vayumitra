import { Router, Request, Response, NextFunction } from "express";
import { Container } from "../container.js";
import { createAuthMiddleware } from "../middleware/auth.js";
import { requirePermission } from "../middleware/requirePermission.js";
import { ActionToggleRequestSchema } from "shared";
import { requireAuthContext } from "./routeContext.js";

function handleGetTodayPlan(c: Container) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { userId, householdId } = requireAuthContext(req);
      res.status(200).json(await c.planService.getTodayPlan(householdId, userId));
    } catch (err) {
      next(err);
    }
  };
}

function handleToggleAction(c: Container) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = ActionToggleRequestSchema.parse(req.body);
      const cardId = String(req.params["cardId"]);
      const { userId, householdId } = requireAuthContext(req);
      await c.planService.toggleAction(
        householdId,
        userId,
        cardId,
        parsed.completed,
        req.correlationId,
      );
      res.status(200).json({ success: true, cardId, completed: parsed.completed });
    } catch (err) {
      next(err);
    }
  };
}

function handleExportCalendar(c: Container) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { userId, householdId } = requireAuthContext(req);
      const ics = await c.planService.exportCalendarIcs(householdId, userId);
      res.setHeader("Content-Type", "text/calendar; charset=utf-8");
      res.setHeader("Content-Disposition", 'attachment; filename="vayumitra-plan.ics"');
      res.status(200).send(ics);
    } catch (err) {
      next(err);
    }
  };
}

/** Creates the Daily Plan router for plan retrieval, action toggling, and `.ics` calendar export. */
export function createPlanRouter(c: Container): Router {
  const router = Router();
  const auth = createAuthMiddleware(c.authService);

  router.get("/today", auth, requirePermission("READ"), handleGetTodayPlan(c));
  router.post("/action/:cardId/toggle", auth, requirePermission("CREATE"), handleToggleAction(c));
  router.get("/export.ics", auth, requirePermission("READ"), handleExportCalendar(c));

  return router;
}
