import { Router, Request, Response, NextFunction } from "express";
import { Container } from "../container.js";
import { ImpactCalculationRequestSchema } from "shared";

/** Creates the Impact Lab router delegating calculations and formula metadata to ImpactService. */
export function createImpactRouter(c: Container): Router {
  const router = Router();

  router.post("/calculate", (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = ImpactCalculationRequestSchema.parse(req.body);
      res.status(200).json(c.impactService.calculate(parsed));
    } catch (err) {
      next(err);
    }
  });

  router.get("/formula", (_req: Request, res: Response) => {
    res.status(200).json(c.impactService.getFormulaMetadata());
  });

  return router;
}
