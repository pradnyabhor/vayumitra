import { Router, Request, Response, NextFunction } from "express";
import { Container } from "../container.js";
import {
  UserRegisterRequestSchema,
  UserLoginRequestSchema,
  ChangePasswordRequestSchema,
} from "shared";
import { createAuthMiddleware } from "../middleware/auth.js";
import { createRateLimiter } from "../middleware/rateLimit.js";
import { requireAuthContext, verifyConfirmationHeader } from "./routeContext.js";

function registerPublicAuthRoutes(
  router: Router,
  c: Container,
  authLimiter: ReturnType<typeof createRateLimiter>,
): void {
  router.post("/register", authLimiter, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = UserRegisterRequestSchema.parse(req.body);
      res.status(201).json(await c.authService.register(parsed, req.correlationId));
    } catch (err) {
      next(err);
    }
  });

  router.post("/login", authLimiter, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = UserLoginRequestSchema.parse(req.body);
      res.status(200).json(await c.authService.login(parsed, req.correlationId));
    } catch (err) {
      next(err);
    }
  });
}

function registerSessionRoutes(
  router: Router,
  c: Container,
  authMiddleware: ReturnType<typeof createAuthMiddleware>,
  authLimiter: ReturnType<typeof createRateLimiter>,
): void {
  router.post(
    "/logout",
    authMiddleware,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const token = (req.headers.authorization || "").substring(7).trim();
        await c.authService.logout(token);
        res.status(204).send();
      } catch (err) {
        next(err);
      }
    },
  );

  router.get("/me", authMiddleware, (req: Request, res: Response) => {
    res.status(200).json({ user: req.user, household: req.household });
  });

  router.post(
    "/password",
    authMiddleware,
    authLimiter,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        verifyConfirmationHeader(
          req,
          "Password change requires confirmation header 'x-confirm-action: true' or body field 'confirmAction: true'",
        );
        const parsed = ChangePasswordRequestSchema.parse(req.body);
        const { userId } = requireAuthContext(req);
        await c.authService.changePassword(
          userId,
          parsed.currentPassword,
          parsed.newPassword,
          req.correlationId,
        );
        res.status(204).send();
      } catch (err) {
        next(err);
      }
    },
  );
}

/** Creates the authentication router enforcing rate limits, confirmation headers, and session revocation. */
export function createAuthRouter(c: Container): Router {
  const router = Router();
  const authMiddleware = createAuthMiddleware(c.authService);
  const authLimiter = createRateLimiter({
    maxRequests: 10,
    windowSeconds: 60,
    nowMs: () => c.clock.now().getTime(),
  });

  registerPublicAuthRoutes(router, c, authLimiter);
  registerSessionRoutes(router, c, authMiddleware, authLimiter);
  return router;
}
