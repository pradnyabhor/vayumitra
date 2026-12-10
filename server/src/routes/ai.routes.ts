import { Router, Request, Response, NextFunction } from "express";
import {
  AskVayuRequestSchema,
  MythCheckRequestSchema,
  DraftAdvisoryRequestSchema,
  DraftComplaintRequestSchema,
} from "shared";
import { buildCoarsenedFacts } from "../ai/factsBuilder.js";
import { Container } from "../container.js";
import { createRateLimiter } from "../middleware/rateLimit.js";

/** Creates the GenAI router with strict per-user/IP rate limits and schema validation. */
export function createAiRouter(container: Container): Router {
  const router = Router();
  const aiService = container.aiClient;
  const aiLimiter = createRateLimiter({
    maxRequests: 30,
    windowSeconds: 60,
    nowMs: () => container.clock.now().getTime(),
  });

  router.use(aiLimiter);

  router.post("/ask", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = AskVayuRequestSchema.parse(req.body);
      const lat = parsed.location?.lat ?? 28.6139;
      const lng = parsed.location?.lng ?? 77.209;
      const airNow = await container.airProvider.getCurrent({ name: "Delhi", lat, lng });

      const profile = req.household?.id
        ? await container.householdRepo.getHousehold(req.household.id)
        : null;
      const facts = buildCoarsenedFacts(airNow, profile);
      res.json(await aiService.askVayu(parsed, facts));
    } catch (err) {
      next(err);
    }
  });

  router.post("/myth-check", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = MythCheckRequestSchema.parse(req.body);
      res.json(await aiService.mythCheck(parsed));
    } catch (err) {
      next(err);
    }
  });

  router.post("/draft-advisory", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = DraftAdvisoryRequestSchema.parse(req.body);
      res.json(await aiService.draftAdvisory(parsed));
    } catch (err) {
      next(err);
    }
  });

  router.post("/draft-complaint", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = DraftComplaintRequestSchema.parse(req.body);
      res.json(await aiService.draftComplaint(parsed));
    } catch (err) {
      next(err);
    }
  });

  return router;
}
