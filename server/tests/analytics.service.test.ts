import { describe, it, expect, beforeEach } from "vitest";
import { FakeClock } from "../src/adapters/fakeClock.js";
import { MemoryHouseholdRepository } from "../src/repositories/memory/memoryHouseholdRepo.js";
import { MemoryAuditRepository } from "../src/repositories/memory/memoryAuditRepo.js";
import { AuditService } from "../src/services/audit.service.js";
import { AnalyticsService } from "../src/services/analytics.service.js";

describe("AnalyticsService (FR-9, Ledger, Breathe Score, Audit)", () => {
  let clock: FakeClock;
  let householdRepo: MemoryHouseholdRepository;
  let auditRepo: MemoryAuditRepository;
  let auditService: AuditService;
  let analyticsService: AnalyticsService;
  const householdId = "hh-analytics";

  beforeEach(() => {
    clock = new FakeClock(new Date("2026-11-20T10:00:00Z"));
    householdRepo = new MemoryHouseholdRepository(clock);
    auditRepo = new MemoryAuditRepository();
    auditService = new AuditService(auditRepo);
    analyticsService = new AnalyticsService(householdRepo, auditService, clock);
  });

  it("computes Breathe Score and weekly ledger from logged actions", async () => {
    await householdRepo.logAction({
      id: "act-1",
      householdId,
      memberId: "user-1",
      cardId: "seal-windows",
      date: "2026-11-20",
      completed: true,
      timestamp: clock.now(),
    });
    await householdRepo.logAction({
      id: "act-2",
      householdId,
      memberId: "user-1",
      cardId: "hepa-night",
      date: "2026-11-20",
      completed: false,
      timestamp: clock.now(),
    });

    const score = await analyticsService.getBreatheScore(householdId);
    expect(score.totalScore).toBeGreaterThan(0);
    expect(score.actionPoints).toBe(10);

    const ledger = await analyticsService.getWeeklyLedger(householdId);
    expect(ledger.actionsCompleted).toBe(1);
    expect(ledger.exposureReducedPercent).toBe(15);
    expect(ledger.co2eAvoidedKg).toBe(2.8);
    expect(ledger.moneySavedInr).toBe(120);
  });

  it("returns tenant-scoped audit trail via AuditService", async () => {
    await auditRepo.append({
      tenantId: householdId,
      actorId: "user-1",
      action: "ACTION_TOGGLE",
      entityType: "ACTION_CARD",
      entityId: "seal-windows",
      beforeSnapshot: null,
      afterSnapshot: { completed: true },
      correlationId: "corr-1",
      at: clock.now().toISOString(),
    });

    const logs = await analyticsService.getAuditTrail(householdId, 10);
    expect(logs.length).toBe(1);
    expect(logs[0]?.action).toBe("ACTION_TOGGLE");
  });
});
