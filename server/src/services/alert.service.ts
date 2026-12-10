import { Clock } from "../core/ports/clock.js";
import { AirQualityProvider } from "../core/ports/airProvider.js";
import {
  AlertPreferenceRepository,
  HouseholdProfileRepository,
} from "../repositories/ports/householdRepo.js";
import { OutboxRepository } from "../repositories/ports/outboxRepo.js";
import { AuditRepository } from "../repositories/ports/auditRepo.js";
import { AlertPreferenceDto, OutboxItemDto } from "shared";

/** Minimal ISP repository contract required by AlertService. */
export type AlertRepoPort = HouseholdProfileRepository & AlertPreferenceRepository;

interface ForecastHourLike {
  aqi: number;
  category: string;
  timeIso?: string;
  time?: string;
}

/**
 * Evaluates household smog alert thresholds, handles alert acknowledgements, and escalates unacknowledged alerts.
 */
export class AlertService {
  constructor(
    private householdRepo: AlertRepoPort,
    private outboxRepo: OutboxRepository,
    private auditRepo: AuditRepository,
    private airProvider: AirQualityProvider,
    private clock: Clock,
  ) {}

  /** Returns the household's alert preference or safe defaults. */
  async getPreference(householdId: string): Promise<AlertPreferenceDto> {
    const pref = await this.householdRepo.getAlertPreference(householdId);
    return (
      pref || {
        householdId,
        enabled: true,
        aqiThreshold: 200,
        deliveryChannel: "email",
        coGuardianConsent: false,
      }
    );
  }

  /** Persists updated alert preferences for a household tenant. */
  async updatePreference(
    householdId: string,
    pref: AlertPreferenceDto,
  ): Promise<AlertPreferenceDto> {
    await this.householdRepo.setAlertPreference({ ...pref, householdId });
    return pref;
  }

  /** Evaluates the 24h forecast against household threshold and queues alerts into the transactional outbox. */
  async evaluateAlertsForHousehold(householdId: string): Promise<OutboxItemDto[]> {
    const household = await this.householdRepo.getHousehold(householdId);
    if (!household) return [];

    const pref = await this.getPreference(householdId);
    if (!pref.enabled) return [];

    const forecast = await this.airProvider.getForecast(household.location, 24);
    const hours =
      forecast.hours ?? (forecast as unknown as { series?: ForecastHourLike[] }).series ?? [];
    const spike = (hours as ForecastHourLike[]).find((s) => s.aqi >= pref.aqiThreshold);
    if (!spike) return [];

    const spikeTime = spike.timeIso ?? spike.time ?? this.clock.now().toISOString();
    const now = this.clock.now();
    const item = await this.queueAlertOutbox(
      householdId,
      household.location.name,
      pref,
      spike,
      spikeTime,
      now,
    );

    await this.auditRepo.append({
      tenantId: householdId,
      actorId: "system",
      action: "ALERT_TRIGGERED",
      entityType: "OUTBOX_ITEM",
      entityId: item.id,
      beforeSnapshot: null,
      afterSnapshot: { aqi: spike.aqi, category: spike.category, scheduledFor: now.toISOString() },
      correlationId: `alert-${item.id}`,
      at: now.toISOString(),
    });

    return [item];
  }

  /** Marks an alert outbox item as acknowledged and records an immutable audit event. */
  async acknowledgeAlert(
    householdId: string,
    alertId: string,
    userId: string,
    correlationId = "system",
  ): Promise<void> {
    const now = this.clock.now();
    await this.outboxRepo.acknowledge(alertId, now);

    await this.auditRepo.append({
      tenantId: householdId,
      actorId: userId,
      action: "ALERT_ACKNOWLEDGED",
      entityType: "OUTBOX_ITEM",
      entityId: alertId,
      beforeSnapshot: { acknowledged: false },
      afterSnapshot: { acknowledged: true, acknowledgedAt: now.toISOString() },
      correlationId,
      at: now.toISOString(),
    });
  }

  /** Escalates unacknowledged smog alerts older than `graceMinutes` to a consenting co-guardian. */
  async checkEscalations(graceMinutes = 30): Promise<OutboxItemDto[]> {
    const now = this.clock.now();
    const graceCutoffMs = now.getTime() - graceMinutes * 60 * 1000;
    const dueItems = await this.outboxRepo.findDueItems(now, 50);
    const escalated: OutboxItemDto[] = [];

    for (const item of dueItems) {
      const created = await this.maybeEscalateItem(item, graceCutoffMs, now);
      if (created) escalated.push(created);
    }

    return escalated;
  }

  private async queueAlertOutbox(
    householdId: string,
    locationName: string,
    pref: AlertPreferenceDto,
    spike: ForecastHourLike,
    spikeTime: string,
    now: Date,
  ): Promise<OutboxItemDto> {
    return this.outboxRepo.create({
      tenantId: householdId,
      entityId: `spike_${spikeTime}`,
      eventType: "SMOG_ALERT",
      channel: pref.deliveryChannel,
      recipient: `household-${householdId}@vayumitra.local`,
      subject: `[VayuMitra Smog Alert] AQI forecast to reach ${spike.aqi} (${spike.category})`,
      body: `Air quality at ${locationName} is forecast to reach AQI ${spike.aqi} (${spike.category}) around ${spikeTime}. Please seal windows and pre-run your purifier.`,
      idempotencyKey: `alert_${householdId}_${spikeTime.split("T")[0]}`,
      scheduledFor: now.toISOString(),
    });
  }

  private async maybeEscalateItem(
    item: OutboxItemDto,
    graceCutoffMs: number,
    now: Date,
  ): Promise<OutboxItemDto | null> {
    if (item.eventType !== "SMOG_ALERT" || item.acknowledgedAt) return null;
    if (new Date(item.scheduledFor).getTime() > graceCutoffMs) return null;

    const pref = await this.householdRepo.getAlertPreference(item.tenantId);
    if (!pref?.coGuardianConsent || !pref.coGuardianEmail) return null;

    return this.outboxRepo.create({
      tenantId: item.tenantId,
      entityId: item.entityId,
      eventType: "SMOG_ALERT_ESCALATION",
      channel: "email",
      recipient: pref.coGuardianEmail,
      subject: `[VayuMitra Escalation] Unacknowledged Smog Alert for Household`,
      body: `An AQI alert sent 30 minutes ago has not been acknowledged by the primary guardian. Escalating: ${item.subject}`,
      idempotencyKey: `escalation_${item.id}_${item.tenantId}`,
      scheduledFor: now.toISOString(),
    });
  }
}
