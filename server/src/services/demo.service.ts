import { FakeClock } from "../adapters/fakeClock.js";
import { ScenarioProvider } from "../adapters/scenarioProvider.js";
import { AlertService } from "./alert.service.js";
import { AuditRepository } from "../repositories/ports/auditRepo.js";
import { AuthService } from "./auth.service.js";

/** Synthetic judge demo persona descriptor. */
export interface DemoPersona {
  id: string;
  name: string;
  role: string;
  description: string;
  email: string;
}

const DEMO_PERSONAS: DemoPersona[] = [
  {
    id: "riya",
    name: "Riya",
    role: "HOUSEHOLD_OWNER",
    description: "Household Owner protecting a child with asthma and elderly parents in Delhi.",
    email: "riya@vayumitra.local",
  },
  {
    id: "dadaji",
    name: "Dadaji",
    role: "HOUSEHOLD_MEMBER",
    description: "Elderly member (68) focused on safe morning walk hours with Hindi language.",
    email: "dadaji@vayumitra.local",
  },
  {
    id: "kulkarni",
    name: "Mr. Kulkarni",
    role: "COMMUNITY_ADMIN",
    description: "RWA Secretary managing community advisories, pledges, and k-anonymized impact.",
    email: "kulkarni@vayumitra.local",
  },
];

/**
 * Powers the interactive Judge Demo Bar (`DEMO_MODE=true`) for time travel, scenarios, and alert escalation.
 */
export class DemoService {
  constructor(
    private clock: FakeClock,
    private scenarioProvider: ScenarioProvider,
    private alertService: AlertService,
    _auditRepo?: AuditRepository,
    _authService?: AuthService,
  ) {}

  /** Switches the active synthetic smog scenario across all air endpoints. */
  switchScenario(scenario: "Clean" | "Moderate" | "Poor" | "Severe" | "Hazardous"): void {
    this.scenarioProvider.setScenario(scenario);
  }

  /** Advances or resets the simulated demo clock. */
  timeTravel(minutes: number): Date {
    if (minutes === 0) {
      this.clock.reset();
    } else {
      this.clock.advanceMinutes(minutes);
    }
    return this.clock.now();
  }

  /** Triggers a Severe smog event and evaluates household alert rules immediately. */
  async triggerSevereSmog(
    householdId: string,
  ): Promise<{ scenario: string; alertsGenerated: number }> {
    this.scenarioProvider.setScenario("Severe");
    const alerts = await this.alertService.evaluateAlertsForHousehold(householdId);
    return { scenario: "Severe", alertsGenerated: alerts.length };
  }

  /** Advances time past the 30-minute acknowledgement grace window and runs escalations. */
  async triggerGraceTimeout(): Promise<{ escalatedCount: number }> {
    this.clock.advanceMinutes(31);
    const escalations = await this.alertService.checkEscalations(30);
    return { escalatedCount: escalations.length };
  }

  /** Returns synthetic demo personas for instant one-click switching. */
  getPersonas(): DemoPersona[] {
    return DEMO_PERSONAS;
  }
}
