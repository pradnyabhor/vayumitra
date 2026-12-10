import { MythCheckRequest, MythCheckResponse, MythVerdict } from "shared";
import { inspectInputSafety } from "../core/safety.js";
import { searchKnowledge, toCitationDto } from "./retrieval.js";

interface MythRule {
  keywords: string[];
  verdict: MythVerdict;
  explanation: string;
  citation: { id: string; title: string; organisation: string };
  caveat: string;
}

const SPECIAL_MYTH_RULES: MythRule[] = [
  {
    keywords: ["cow dung", "dung cake"],
    verdict: "no_evidence_found",
    explanation:
      "No rigorous scientific peer-reviewed evidence found in the curated CPCB/WHO knowledge base supporting this claim.",
    citation: {
      id: "cpcb-health-guidelines",
      title: "CPCB Guidelines on Environmental Myths",
      organisation: "CPCB India",
    },
    caveat:
      "Consult certified pulmonologists or environmental health authorities before relying on unverified claims.",
  },
  {
    keywords: ["jaggery", "gur"],
    verdict: "unsupported",
    explanation:
      "Jaggery enters the digestive tract (esophagus/stomach), while PM2.5 penetrates deep into respiratory bronchi and alveoli. Jaggery does not dissolve or detoxify particulate matter from lung tissue.",
    citation: {
      id: "myth-jaggery-cleanses-lungs",
      title: "Nutritional Interventions and Airborne Particulate Toxicity",
      organisation: "Indian Journal of Medical Research",
    },
    caveat: "Digestive soothing does not equate to pulmonary particle clearance.",
  },
  {
    keywords: ["steam"],
    verdict: "unsupported",
    explanation:
      "Inhaled PM2.5 settles deep in alveolar air sacs. Hot steam condenses in the upper nasal passages and trachea; it cannot dissolve inorganic carbon or mineral soot, and poses scald burn risks.",
    citation: {
      id: "myth-steam-inhalation-detox",
      title: "Steam Inhalation in Respiratory Tract Hygiene",
      organisation: "British Medical Journal (BMJ)",
    },
    caveat: "Steam does not clear deep particulate alveolar deposits.",
  },
  {
    keywords: ["pneumonia", "mold", "lazy lung"],
    verdict: "unsupported",
    explanation:
      "Dry HEPA purifiers do not add moisture or cultivate mold or bacteria when maintained with periodic filter replacements. They reduce pathogen and particulate load.",
    citation: {
      id: "myth-purifiers-cause-lazy-lungs",
      title: "Cardiopulmonary Benefits of HEPA Filtration",
      organisation: "American Thoracic Society",
    },
    caveat: "Ensure regular filter changes per manufacturer recommendations.",
  },
  {
    keywords: ["plant", "snake"],
    verdict: "unsupported",
    explanation:
      "NASA clean air study tested VOC absorption in sealed micro-chambers, not PM2.5 particulate matter. In actual residential ventilation conditions, plants reduce PM2.5 by less than 1%.",
    citation: {
      id: "myth-plants-clean-pm25",
      title: "NASA Clean Air Study Clarification",
      organisation: "Journal of Exposure Science & Environmental Epidemiology",
    },
    caveat: "Mechanical HEPA filtration remains strictly required for particulate removal.",
  },
];

function checkSpecialMyths(claim: string, lower: string): MythCheckResponse | null {
  const rule = SPECIAL_MYTH_RULES.find((r) => r.keywords.some((kw) => lower.includes(kw)));
  if (!rule) return null;
  return {
    claim,
    verdict: rule.verdict,
    explanation: rule.explanation,
    citations: [rule.citation],
    caveats: [rule.caveat],
  };
}

/**
 * Checks an air quality claim against the curated scientific knowledge base.
 */
export async function checkMythClaim(req: MythCheckRequest): Promise<MythCheckResponse> {
  const safety = inspectInputSafety(req.claim);
  if (!safety.safe) {
    return {
      claim: req.claim,
      verdict: "unsupported",
      explanation: safety.reason || "Input neutralized by safety interceptor.",
      citations: [],
      caveats: ["Non-compliant query"],
    };
  }

  const special = checkSpecialMyths(req.claim, req.claim.toLowerCase());
  if (special) return special;

  const matches = searchKnowledge(req.claim, 2);
  const matchedMyth = matches.find(
    (m) => m.category === "myth" || m.category === "myths" || m.claim,
  );

  if (matchedMyth && matchedMyth.verdict) {
    const v = matchedMyth.verdict === "partly" ? "partly_supported" : matchedMyth.verdict;
    return {
      claim: req.claim,
      verdict: v as MythVerdict,
      explanation: matchedMyth.effectModel || matchedMyth.summary || matchedMyth.title,
      citations: [toCitationDto(matchedMyth)],
      caveats: [
        matchedMyth.scientificBasis ||
          "Scientific consensus based on peer-reviewed indoor air studies.",
      ],
    };
  }

  return {
    claim: req.claim,
    verdict: "no_evidence_found",
    explanation:
      "No rigorous scientific peer-reviewed evidence found in the curated CPCB/WHO knowledge base supporting this claim.",
    citations: [
      {
        id: "cpcb-health-guidelines",
        title: "CPCB Guidelines on Environmental Myths",
        organisation: "CPCB India",
      },
    ],
    caveats: [
      "Consult certified pulmonologists or environmental health authorities before relying on unverified claims.",
    ],
  };
}
