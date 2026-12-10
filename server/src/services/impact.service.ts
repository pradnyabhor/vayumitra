import { calculateInhaledDose, InhaledDoseResult, ExposureSlot } from "../core/exposure.js";
import {
  calculateAvoidedTransportEmissions,
  calculateAvoidedCookingEmissions,
  TransportMode,
  CookingFuel,
} from "../core/emissions.js";
import { ImpactCalculationRequest, ImpactCalculationResponse } from "shared";

const TRANSPORT_MODE_MAP: Record<string, TransportMode> = {
  petrolCar: "petrol_car",
  petrol_car: "petrol_car",
  dieselCar: "diesel_car",
  diesel_car: "diesel_car",
  twoWheeler: "two_wheeler_petrol",
  two_wheeler_petrol: "two_wheeler_petrol",
};

const COOKING_FUEL_MAP: Record<string, CookingFuel> = {
  biomass: "biomass",
  lpg: "lpg",
  electric: "induction_electric",
  induction_electric: "induction_electric",
};

const FORMULA_SHEET = {
  exposureFormula:
    "Dose (µg) = Σ [Concentration (µg/m³) × Inhalation Rate (m³/h) × Duration (h) × (1 − Filter Efficiency)]",
  emissionsFormula:
    "Avoided Emissions = Usage × (Baseline Emission Factor − Alternative Emission Factor)",
  sources: [
    "US EPA Exposure Factors Handbook (2011)",
    "CPCB Comprehensive Air Quality Standards & NAQI Technical Guidelines (2014)",
    "ARAI Indian Emission Factors for Road Vehicles (2020)",
    "WHO Global Air Quality Guidelines (2021)",
  ],
  assumptions: [
    "Resting adult inhalation rate is 0.45 m³/h; light exercise is 1.1 m³/h",
    "Well-fitted N95 filtration efficiency against ambient PM2.5 assumed 88% conservative bound",
    "Indoor air penetration without filtration assumed 0.70; HEPA filtration assumed 0.20",
    "Emissions avoided assume substitution of personal fossil commute with Delhi Metro electric network",
  ],
};

/**
 * Orchestrates two-lens Impact Lab calculations separating family health exposure from city emissions.
 */
export class ImpactService {
  /** Calculates exposure reduction (health lens) and avoided pollutants (city lens) with uncertainty bounds. */
  calculate(req: ImpactCalculationRequest): ImpactCalculationResponse {
    const { baselineDose, actionDose, reductionPercent } = this.computeFamilyExposure(req);
    const cityEmissions = this.computeCityEmissions(req);

    return {
      familyExposure: {
        baselineDoseUg: Math.round(baselineDose.pointEstimateUg * 10) / 10,
        actionDoseUg: Math.round(actionDose.pointEstimateUg * 10) / 10,
        reductionPercent,
        pointEstimateUg: Math.round(actionDose.pointEstimateUg * 10) / 10,
        uncertaintyRangeUg: {
          min: Math.round(actionDose.rangeMinUg * 10) / 10,
          max: Math.round(actionDose.rangeMaxUg * 10) / 10,
        },
      },
      cityEmissions,
      formulaSheet: FORMULA_SHEET,
    };
  }

  /** Returns cited mathematical formulas and source handbooks used by Impact Lab. */
  getFormulaMetadata(): Record<string, unknown> {
    return {
      title: "VayuMitra Impact Calculation Methodology & Mathematical Formulas",
      version: "1.0",
      models: {
        exposure: {
          name: "Mass-Dose Inhalation Model",
          formula: "Dose (µg) = Σ [C_i (µg/m³) × IR_j (m³/h) × t_i (h) × (1 − η_mask)]",
          variables: {
            C_i: "PM2.5 concentration in microenvironment i",
            IR_j: "Inhalation rate for age/activity group j",
            t_i: "Time spent in microenvironment i",
            eta_mask: "Filtration efficiency (N95: 0.85; Surgical: 0.20; None: 0.0)",
          },
          citations: [FORMULA_SHEET.sources[0], FORMULA_SHEET.sources[1]],
        },
        emissions: {
          name: "Avoided Emissions Activity-Based Accounting",
          formula: "Avoided = Distance (km) × (EF_baseline − EF_alternative)",
          citations: [FORMULA_SHEET.sources[2], "IPCC Emission Factor Database (2019)"],
        },
      },
    };
  }

  private buildSlot(
    microenvironment: "home_indoor" | "outdoor",
    durationHours: number,
    pm25ConcentrationUgM3: number,
    maskType: "none" | "n95_ffp2",
  ): ExposureSlot {
    return {
      microenvironment,
      durationHours,
      pm25ConcentrationUgM3,
      activityLevel: microenvironment === "outdoor" ? "light" : "sedentary",
      maskType,
    };
  }

  private computeFamilyExposure(req: ImpactCalculationRequest): {
    baselineDose: InhaledDoseResult;
    actionDose: InhaledDoseResult;
    reductionPercent: number;
  } {
    const outdoorPm25 = (req.baselineAqi / 500) * 250;
    const baselineIndoorPm25 = outdoorPm25 * 0.7;
    const actionIndoorPm25 = req.hasPurifier ? outdoorPm25 * 0.2 : baselineIndoorPm25;
    const hoursOutdoor = Math.min(24, Math.max(0, req.hoursOutdoor));
    const hoursIndoor = 24 - hoursOutdoor;

    const baselineDose = calculateInhaledDose("adult", [
      this.buildSlot("home_indoor", hoursIndoor, baselineIndoorPm25, "none"),
      this.buildSlot("outdoor", hoursOutdoor, outdoorPm25, "none"),
    ]);
    const actionDose = calculateInhaledDose("adult", [
      this.buildSlot("home_indoor", hoursIndoor, actionIndoorPm25, "none"),
      this.buildSlot(
        "outdoor",
        hoursOutdoor,
        outdoorPm25,
        req.maskWornOutdoor ? "n95_ffp2" : "none",
      ),
    ]);
    const reductionPercent =
      baselineDose.pointEstimateUg > 0
        ? Math.round(
            ((baselineDose.pointEstimateUg - actionDose.pointEstimateUg) /
              baselineDose.pointEstimateUg) *
              1000,
          ) / 10
        : 0;

    return { baselineDose, actionDose, reductionPercent };
  }

  private computeCityEmissions(req: ImpactCalculationRequest) {
    const baselineMode = TRANSPORT_MODE_MAP[req.commuteMode] || "petrol_car";
    const transportEmissions = calculateAvoidedTransportEmissions(
      baselineMode,
      "electric_metro",
      req.commuteDistanceKm,
      req.baselineAqi,
    );
    const baselineCooking = COOKING_FUEL_MAP[req.cookingFuel] || "lpg";
    const cookingEmissions = calculateAvoidedCookingEmissions(
      baselineCooking,
      "induction_electric",
      2,
    );

    return {
      co2eAvoidedKg:
        Math.round((transportEmissions.avoidedCo2eKg + cookingEmissions.avoidedCo2eKg) * 100) / 100,
      pm25AvoidedGrams:
        Math.round((transportEmissions.avoidedPm25G + cookingEmissions.avoidedPm25G) * 10) / 10,
      noxAvoidedGrams:
        Math.round((transportEmissions.avoidedNoxG + cookingEmissions.avoidedNoxG) * 10) / 10,
    };
  }
}
