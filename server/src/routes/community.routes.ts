import { Router, Request, Response, NextFunction } from "express";
import { Container } from "../container.js";
import { createAuthMiddleware } from "../middleware/auth.js";
import { createRateLimiter } from "../middleware/rateLimit.js";
import {
  JoinCommunityRequestSchema,
  CreatePledgeRequestSchema,
  CreateAdvisoryDraftRequestSchema,
} from "shared";
import { z } from "zod";
import { requireAuthContext, verifyConfirmationHeader } from "./routeContext.js";

const CreateCommunitySchema = z.object({
  name: z.string().min(3),
  description: z.string().optional(),
});

function registerMembershipRoutes(
  router: Router,
  c: Container,
  auth: ReturnType<typeof createAuthMiddleware>,
): void {
  router.post("/", auth, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = CreateCommunitySchema.parse(req.body);
      const { userId, householdId } = requireAuthContext(req);
      const comm = await c.communityService.createCommunity(
        parsed.name,
        parsed.description,
        userId,
        householdId,
        req.correlationId,
      );
      res.status(201).json(comm);
    } catch (err) {
      next(err);
    }
  });

  router.post("/join", auth, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = JoinCommunityRequestSchema.parse(req.body);
      const { userId, householdId } = requireAuthContext(req);
      const comm = await c.communityService.joinCommunity(
        parsed.joinCode,
        householdId,
        userId,
        req.correlationId,
      );
      res.status(200).json(comm);
    } catch (err) {
      next(err);
    }
  });
}

function registerLeaveAndStatsRoutes(
  router: Router,
  c: Container,
  auth: ReturnType<typeof createAuthMiddleware>,
): void {
  router.post("/:id/leave", auth, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { userId, householdId } = requireAuthContext(req);
      await c.communityService.leaveCommunity(
        String(req.params["id"]),
        householdId,
        userId,
        req.correlationId,
      );
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  });

  router.get("/:id/stats", auth, async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(200).json(await c.communityService.getAggregates(String(req.params["id"])));
    } catch (err) {
      next(err);
    }
  });
}

function registerPledgeRoutes(
  router: Router,
  c: Container,
  auth: ReturnType<typeof createAuthMiddleware>,
): void {
  router.get("/:id/pledges", auth, async (req, res, next) => {
    try {
      const { userId } = requireAuthContext(req);
      res.status(200).json(await c.communityService.listPledges(String(req.params["id"]), userId));
    } catch (err) {
      next(err);
    }
  });

  router.post("/:id/pledges", auth, async (req, res, next) => {
    try {
      const parsed = CreatePledgeRequestSchema.parse(req.body);
      const { userId } = requireAuthContext(req);
      const pledge = await c.communityService.createPledge(
        String(req.params["id"]),
        parsed,
        userId,
        req.correlationId,
      );
      res.status(201).json(pledge);
    } catch (err) {
      next(err);
    }
  });

  router.post("/pledges/:pledgeId/participate", auth, async (req, res, next) => {
    try {
      const pledgeId = String(req.params["pledgeId"]);
      const { userId } = requireAuthContext(req);
      await c.communityService.participatePledge(pledgeId, userId);
      res.status(200).json({ success: true, pledgeId });
    } catch (err) {
      next(err);
    }
  });
}

function registerAdvisoryRoutes(
  router: Router,
  c: Container,
  auth: ReturnType<typeof createAuthMiddleware>,
  sensitiveLimiter: ReturnType<typeof createRateLimiter>,
): void {
  router.post("/:id/advisories", auth, async (req, res, next) => {
    try {
      const parsed = CreateAdvisoryDraftRequestSchema.parse(req.body);
      const { userId } = requireAuthContext(req);
      const draft = await c.communityService.draftAdvisory(
        String(req.params["id"]),
        parsed,
        userId,
        req.correlationId,
      );
      res.status(201).json(draft);
    } catch (err) {
      next(err);
    }
  });

  router.post("/:id/advisories/:advId/approve", auth, sensitiveLimiter, async (req, res, next) => {
    try {
      verifyConfirmationHeader(
        req,
        "Community advisory broadcast requires confirmation header 'x-confirm-action: true' or body field 'confirmAction: true'",
      );
      const { userId } = requireAuthContext(req);
      const approved = await c.communityService.approveAdvisory(
        String(req.params["id"]),
        String(req.params["advId"]),
        userId,
        req.correlationId,
      );
      res.status(200).json(approved);
    } catch (err) {
      next(err);
    }
  });

  router.get("/:id/advisories", auth, async (req, res, next) => {
    try {
      res.status(200).json(await c.communityService.listAdvisories(String(req.params["id"])));
    } catch (err) {
      next(err);
    }
  });
}

/** Creates the community router for pledges, k-anonymous aggregates, and admin-approved advisories. */
export function createCommunityRouter(c: Container): Router {
  const router = Router();
  const auth = createAuthMiddleware(c.authService);
  const sensitiveLimiter = createRateLimiter({
    maxRequests: 20,
    windowSeconds: 60,
    nowMs: () => c.clock.now().getTime(),
  });

  registerMembershipRoutes(router, c, auth);
  registerLeaveAndStatsRoutes(router, c, auth);
  registerPledgeRoutes(router, c, auth);
  registerAdvisoryRoutes(router, c, auth, sensitiveLimiter);

  return router;
}
