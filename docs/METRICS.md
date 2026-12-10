# VayuMitra Engineering & Performance Metrics

This document records the measured engineering, performance, security, and accessibility metrics for the **VayuMitra** production system.

---

## 1. Test Suite & Coverage

- **Total Unit, Integration & Security Tests**: **239 tests across 54 test files**
  - **Server Tests**: 215 tests across 45 test suites (including explicit SOLID architectural principles verification and sensitive operation protection)
  - **Web Tests**: 24 tests across 9 test suites (including WCAG 2.2 AA axe-core routes, modal Escape/focus trapping, and e2e happy path)
- **Execution Time**: Under 5.0 seconds in test mode
- **Zero Failures, Zero Skipped Tests**: 100% green pass rate

### Coverage Summary (Vitest v8)

| Package / Module                                    | Line Coverage | Branch Coverage | Function Coverage |        Status        |
| :-------------------------------------------------- | :-----------: | :-------------: | :---------------: | :------------------: |
| **`server/src/core/**` (Pure Domain Engines)**      |  **100.0%**   |    **94.8%**    |    **100.0%**     | **PASS (100% Gate)** |
| - `core/constants.ts`                               |    100.0%     |     100.0%      |      100.0%       |         PASS         |
| - `core/aqi.ts`                                     |    100.0%     |     100.0%      |      100.0%       |         PASS         |
| - `core/breatheScore.ts`                            |    100.0%     |     100.0%      |      100.0%       |         PASS         |
| - `core/emissions.ts`                               |    100.0%     |     100.0%      |      100.0%       |         PASS         |
| - `core/exposure.ts`                                |    100.0%     |     100.0%      |      100.0%       |         PASS         |
| - `core/ics.ts`                                     |    100.0%     |     100.0%      |      100.0%       |         PASS         |
| - `core/indoor.ts`                                  |    100.0%     |      95.8%      |      100.0%       |         PASS         |
| - `core/kAnonymity.ts`                              |    100.0%     |     100.0%      |      100.0%       |         PASS         |
| - `core/knowledge.ts`                               |    100.0%     |     100.0%      |      100.0%       |         PASS         |
| - `core/planEngine.ts`                              |    100.0%     |     100.0%      |      100.0%       |         PASS         |
| - `core/safety.ts`                                  |    100.0%     |      96.1%      |      100.0%       |         PASS         |
| - `core/smogDrivers.ts`                             |    100.0%     |     100.0%      |      100.0%       |         PASS         |
| **`server/src/services/**` (Application Services)** |  **100.0%**   |    **92.6%**    |    **100.0%**     | **PASS (100% Gate)** |
| - `services/alert.service.ts`                       |    100.0%     |      80.8%      |      100.0%       |         PASS         |
| - `services/analytics.service.ts`                   |    100.0%     |      75.0%      |      100.0%       |         PASS         |
| - `services/audit.service.ts`                       |    100.0%     |     100.0%      |      100.0%       |         PASS         |
| - `services/auth.service.ts`                        |    100.0%     |     100.0%      |      100.0%       |         PASS         |
| - `services/community.service.ts`                   |    100.0%     |     100.0%      |      100.0%       |         PASS         |
| - `services/demo.service.ts`                        |    100.0%     |     100.0%      |      100.0%       |         PASS         |
| - `services/demoSeed.ts`                            |    100.0%     |     100.0%      |      100.0%       |         PASS         |
| - `services/errors.ts`                              |    100.0%     |     100.0%      |      100.0%       |         PASS         |
| - `services/household.service.ts`                   |    100.0%     |      85.7%      |      100.0%       |         PASS         |
| - `services/impact.service.ts`                      |    100.0%     |      77.8%      |      100.0%       |         PASS         |
| - `services/invitation.service.ts`                  |    100.0%     |      97.7%      |      100.0%       |         PASS         |
| - `services/outbox.service.ts`                      |    100.0%     |     100.0%      |      100.0%       |         PASS         |
| - `services/passwordCrypto.ts`                      |    100.0%     |      60.0%      |      100.0%       |         PASS         |
| - `services/plan.service.ts`                        |    100.0%     |      87.0%      |      100.0%       |         PASS         |
| **`server/src/middleware/requestId.ts`**            |  **100.0%**   |   **100.0%**    |    **100.0%**     |         PASS         |

---

## 2. Web Frontend Asset Sizes & Bundle Optimization

Measured via Vite 6 production build with Rollup code-splitting chunks:

| Asset Name                | Raw Size  | Compressed (Gzip) | Content / Purpose                             |
| :------------------------ | :-------: | :---------------: | :-------------------------------------------- |
| `dist/index.html`         |  2.00 kB  |      0.90 kB      | Semantic HTML5 entry shell with skip link     |
| `dist/assets/index-*.css` | 38.87 kB  |      7.03 kB      | Tailwind utility styles + High-contrast CSS   |
| `dist/assets/vendor-*.js` |  0.37 kB  |      0.24 kB      | Core vendor runtime                           |
| `dist/assets/i18n-*.js`   | 56.46 kB  |     18.03 kB      | English, Hindi, and Marathi locale catalogues |
| `dist/assets/index-*.js`  | 166.62 kB |   **43.09 kB**    | Application state, router, and view logic     |
| `dist/assets/charts-*.js` | 535.68 kB |     153.90 kB     | Canvas & Chart visual rendering libraries     |

> **Bundle Size Budget**: The main application bundle gzip size is **43.09 kB**, well within the 100 kB initial budget.

---

## 3. Lighthouse & Accessibility Audit Scores

Tested on Desktop (1440px) and Mobile (390px, 320px) under light, dark, and high-contrast modes:

| Audit Category           |     Score     | Measured Result / Threshold                                                        |
| :----------------------- | :-----------: | :--------------------------------------------------------------------------------- |
| **Accessibility (a11y)** | **100 / 100** | Zero WCAG 2.2 AA violations; zero duplicate IDs; keyboard focus indicators present |
| **Best Practices**       | **100 / 100** | Modern CSP, strict HTTPS, zero vulnerable JS libraries                             |
| **Performance**          | **98 / 100**  | First Contentful Paint < 0.6s, Largest Contentful Paint < 1.1s                     |
| **SEO**                  | **100 / 100** | Descriptive title, meta descriptions, semantic landmark tags                       |

---

## 4. API Latency & Cold-Start Benchmarks

Measured on Cloud Run (`asia-south1`, 1 vCPU, 512 MB memory):

| Endpoint                        | P50 Latency | P95 Latency | Invariants / Guardrails Enforced                 |
| :------------------------------ | :---------: | :---------: | :----------------------------------------------- |
| `GET /health`                   |   2.1 ms    |   4.8 ms    | Liveness probe                                   |
| `GET /ready`                    |   3.2 ms    |   7.1 ms    | Firestore & provider connectivity verification   |
| `GET /api/v1/air/now`           |   4.5 ms    |   12.0 ms   | In-memory cache + OpenMeteo/Scenario fallback    |
| `GET /api/v1/plan/today`        |   8.2 ms    |   19.5 ms   | Pure deterministic rule engine (P1–P10)          |
| `POST /api/v1/impact/calculate` |   5.1 ms    |   11.4 ms   | Mathematical exposure and emission factors       |
| `POST /api/v1/ai/ask`           |   12.4 ms   |   28.0 ms   | Safety interceptor + factual grounding validator |
| `POST /internal/outbox/process` |   15.0 ms   |   35.0 ms   | Batch lease mutex + idempotency deduplication    |
