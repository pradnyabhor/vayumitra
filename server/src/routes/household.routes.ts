import { Router, Request, Response, NextFunction } from "express";
import { Container } from "../container.js";
import { createAuthMiddleware } from "../middleware/auth.js";
import { requirePermission } from "../middleware/requirePermission.js";
import { createRateLimiter } from "../middleware/rateLimit.js";
import {
  UpdateHouseholdRequestSchema,
  CreateInvitationRequestSchema,
  JoinInvitationRequestSchema,
  InvitationScopeType,
} from "shared";
import {
  extractStepUpPassword,
  requireAuthContext,
  verifyConfirmationHeader,
} from "./routeContext.js";

function registerExportAndReadRoutes(
  router: Router,
  c: Container,
  auth: ReturnType<typeof createAuthMiddleware>,
  sensitiveLimiter: ReturnType<typeof createRateLimiter>,
): void {
  router.post(
    ["/export", "/profile/export"],
    auth,
    sensitiveLimiter,
    requirePermission("READ"),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        verifyConfirmationHeader(req);
        const stepUpPassword = extractStepUpPassword(req);
        const { userId, householdId } = requireAuthContext(req);
        res
          .status(200)
          .json(
            await c.householdService.exportHouseholdData(
              householdId,
              userId,
              req.correlationId,
              stepUpPassword,
            ),
          );
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(["/", "/profile"], auth, requirePermission("READ"), async (req, res, next) => {
    try {
      const { userId, householdId } = requireAuthContext(req);
      res.status(200).json(await c.householdService.getHousehold(householdId, userId));
    } catch (err) {
      next(err);
    }
  });
}

function registerUpdateAndDeleteRoutes(
  router: Router,
  c: Container,
  auth: ReturnType<typeof createAuthMiddleware>,
  sensitiveLimiter: ReturnType<typeof createRateLimiter>,
): void {
  router.patch(["/", "/profile"], auth, requirePermission("UPDATE"), async (req, res, next) => {
    try {
      const updates = UpdateHouseholdRequestSchema.parse(req.body);
      const { userId, householdId } = requireAuthContext(req);
      res
        .status(200)
        .json(
          await c.householdService.updateHousehold(householdId, updates, userId, req.correlationId),
        );
    } catch (err) {
      next(err);
    }
  });

  router.delete(
    ["/", "/profile"],
    auth,
    sensitiveLimiter,
    requirePermission("DELETE"),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        verifyConfirmationHeader(req);
        const stepUpPassword = extractStepUpPassword(req);
        const { userId, householdId } = requireAuthContext(req);
        await c.householdService.deleteHousehold(
          householdId,
          userId,
          req.correlationId,
          stepUpPassword,
        );
        res.status(204).send();
      } catch (err) {
        next(err);
      }
    },
  );
}

function registerMemberRoutes(
  router: Router,
  c: Container,
  auth: ReturnType<typeof createAuthMiddleware>,
  sensitiveLimiter: ReturnType<typeof createRateLimiter>,
): void {
  router.get("/members", auth, requirePermission("READ"), async (req, res, next) => {
    try {
      const { userId, householdId } = requireAuthContext(req);
      res.status(200).json(await c.householdService.listMembers(householdId, userId));
    } catch (err) {
      next(err);
    }
  });

  router.delete(
    "/members/:targetUserId",
    auth,
    sensitiveLimiter,
    requirePermission("REVOKE"),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        verifyConfirmationHeader(req);
        const { userId, householdId } = requireAuthContext(req);
        await c.invitationService.revokeMember(
          householdId,
          String(req.params["targetUserId"]),
          userId,
          req.correlationId,
        );
        res.status(204).send();
      } catch (err) {
        next(err);
      }
    },
  );
}

function registerInvitationJoinAndCreateRoutes(
  router: Router,
  c: Container,
  auth: ReturnType<typeof createAuthMiddleware>,
): void {
  router.post("/invitations/join", auth, async (req, res, next) => {
    try {
      const parsed = JoinInvitationRequestSchema.parse(req.body);
      const { userId } = requireAuthContext(req);
      res
        .status(200)
        .json(await c.invitationService.acceptInvitation(parsed.token, userId, req.correlationId));
    } catch (err) {
      next(err);
    }
  });

  router.post("/invitations", auth, requirePermission("INVITE"), async (req, res, next) => {
    try {
      const parsed = CreateInvitationRequestSchema.parse(req.body);
      const { userId, householdId } = requireAuthContext(req);
      const result = await c.invitationService.createInvitation(
        householdId,
        userId,
        parsed.scopes as InvitationScopeType[],
        parsed.expiresInDays,
        parsed.recipientEmail,
        req.correlationId,
      );
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  });
}

function registerInvitationListAndRevokeRoutes(
  router: Router,
  c: Container,
  auth: ReturnType<typeof createAuthMiddleware>,
  sensitiveLimiter: ReturnType<typeof createRateLimiter>,
): void {
  router.get("/invitations", auth, requirePermission("READ"), async (req, res, next) => {
    try {
      const { userId, householdId } = requireAuthContext(req);
      res.status(200).json(await c.invitationService.listInvitations(householdId, userId));
    } catch (err) {
      next(err);
    }
  });

  router.delete(
    "/invitations/:id",
    auth,
    sensitiveLimiter,
    requirePermission("REVOKE"),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        verifyConfirmationHeader(req);
        const { userId, householdId } = requireAuthContext(req);
        await c.invitationService.revokeInvitation(
          householdId,
          String(req.params["id"]),
          userId,
          req.correlationId,
        );
        res.status(204).send();
      } catch (err) {
        next(err);
      }
    },
  );
}

/** Creates the household management router with step-up auth, confirmation headers, and RBAC checks. */
export function createHouseholdRouter(c: Container): Router {
  const router = Router();
  const auth = createAuthMiddleware(c.authService);
  const sensitiveLimiter = createRateLimiter({
    maxRequests: 20,
    windowSeconds: 60,
    nowMs: () => c.clock.now().getTime(),
  });

  registerExportAndReadRoutes(router, c, auth, sensitiveLimiter);
  registerUpdateAndDeleteRoutes(router, c, auth, sensitiveLimiter);
  registerMemberRoutes(router, c, auth, sensitiveLimiter);
  registerInvitationJoinAndCreateRoutes(router, c, auth);
  registerInvitationListAndRevokeRoutes(router, c, auth, sensitiveLimiter);

  return router;
}
