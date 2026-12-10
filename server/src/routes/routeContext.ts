import { Request } from "express";
import { AuthenticationError, ValidationError } from "../services/errors.js";

/** Authenticated caller identity and active household context. */
export interface AuthenticatedContext {
  userId: string;
  householdId: string;
}

/** Extracts authenticated `userId` and `householdId` cleanly without unsafe non-null assertions. */
export function requireAuthContext(req: Request): AuthenticatedContext {
  if (!req.user?.id || !req.household?.id) {
    throw new AuthenticationError("Authenticated session and household context required");
  }
  return { userId: req.user.id, householdId: req.household.id };
}

/** Verifies explicit human confirmation via `x-confirm-action: true` header or `confirmAction: true` body. */
export function verifyConfirmationHeader(
  req: Request,
  message = "Sensitive operation requires confirmation header 'x-confirm-action: true' or body field 'confirmAction: true'",
): void {
  const confirmHeader = req.headers["x-confirm-action"];
  const b = (req.body ?? {}) as Record<string, unknown>;
  if (confirmHeader !== "true" && b.confirmAction !== true) {
    throw new ValidationError(message);
  }
}

/**
 * Extracts step-up password strictly from `x-step-up-password` header or JSON request body.
 * Explicitly forbids credentials in URL query parameters to prevent proxy/log exposure.
 */
export function extractStepUpPassword(req: Request): string {
  if (req.query["stepUpPassword"] !== undefined) {
    throw new ValidationError("Step-up password must not be transmitted in URL query parameters");
  }
  const b = (req.body ?? {}) as Record<string, unknown>;
  const password =
    (req.headers["x-step-up-password"] as string | undefined) ??
    (typeof b.password === "string" ? b.password : undefined) ??
    (typeof b.stepUpPassword === "string" ? b.stepUpPassword : undefined);
  if (!password) {
    throw new ValidationError(
      "Step-up password confirmation required in 'x-step-up-password' header or 'stepUpPassword' field",
    );
  }
  return password;
}
