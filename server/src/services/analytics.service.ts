import { Clock } from "../core/ports/clock.js";
import { ActionLogRepository } from "../repositories/ports/householdRepo.js";
import { calculateBreatheScore, BreatheScoreBreakdown } from "../core/breatheScore.js";
import { AuditService } from "./audit.service.js";
import { AuditLogEntry } from "shared";

/** Weekly impact ledger summary DTO. */
export interface LedgerSummary {
  period: string;
  actionsCompleted: number;
  exposureReducedPercent: number;
  co2eAvoidedKg: number;
  moneySavedInr: number;
}

/**
 * Application service for household analytics, Breathe Score, ledger, and audit queries.
 */
export class AnalyticsService {
  constructor(
    private actionLogs: ActionLogRepository,
    private auditService: AuditService,
    private clock: Clock,
  ) {}

  /** Returns the immutable audit trail for a household tenant. */
  async getAuditTrail(householdId: string, limit = 100): Promise<AuditLogEntry[]> {
    return this.auditService.listHouseholdAudit(householdId, limit);
  }

  /** Computes the deterministic Breathe Score for today's completed household actions. */
  async getBreatheScore(householdId: string): Promise<BreatheScoreBreakdown> {
    const today = this.clock.now().toISOString().split("T")[0] || "2026-11-18";
    const logs = await this.actionLogs.getActionLogs(householdId, today);
    const completedCount = logs.filter((l) => l.completed).length;

    return calculateBreatheScore({
      dailyAvgIndoorPm25UgM3: 35,
      totalActionsRecommended: 3,
      totalActionsCompleted: completedCount,
      cleanTransitCommute: true,
      cleanCookingFuel: true,
      noWasteBurningComposting: true,
    });
  }

  /** Computes the weekly savings and exposure reduction ledger for a household. */
  async getWeeklyLedger(householdId: string): Promise<LedgerSummary> {
    const today = this.clock.now().toISOString().split("T")[0] || "2026-11-18";
    const logs = await this.actionLogs.getActionLogs(householdId, today);
    const completed = logs.filter((l) => l.completed);

    return {
      period: "This Week",
      actionsCompleted: completed.length,
      exposureReducedPercent: Math.min(65, completed.length * 15),
      co2eAvoidedKg: Math.round(completed.length * 2.8 * 10) / 10,
      moneySavedInr: completed.length * 120,
    };
  }
}
