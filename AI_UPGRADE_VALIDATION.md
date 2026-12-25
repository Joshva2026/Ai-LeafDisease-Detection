# LeafGuard AI: grounded assistance and conservative inference review

**Release verdict: HOLD public production release.** This is a local feature branch, not a deployment. No real customer data, live API requests, provider credits, production database, main merge or remote branch write was used. The existing hosted backend was not touched.

## Repository and history

- Repository: `Joshva2026/Ai-LeafDisease-Detection`
- Local branch: `feature/leafguard-grounded-ai`
- Reviewed integration base: `bc036351e4b9ed02a8dbd1f63c139cf6ab6b79e6`
- Untouched divergent UI branch: `upgrade/production-2026` at `b2bacf063776c4bb0a78db49824b6c0143f1b1f2`
- Remote main observed: `d07b3b2900cdab5d0d369a918c6d591a5fbad2de`
- Common ancestor: `6528cbac8124341d9d592af126508b9fca6a3e94`

`git ls-remote` confirmed all three remote tips. `git log --left-right` shows 26 integration commits and six UI-only commits on opposite sides. Reviewed UI commits:

1. `b26b07b` accessible botanical field-journal design
2. `b7a2056` scanner/live camera/registry improvements
3. `7f8c012` scanner/theme/translation regression tests
4. `3b09f80` contrast, camera recovery and mobile image sizing
5. `9fb88c6` live registry and guide fallback tests
6. `b2bacf0` premium bilingual login, citrus illustration and responsive form controls

Dry `git merge-tree --write-tree --messages --name-only` found 15 conflicts: package manifest/lock, App.jsx, AppContext, AppShell, Intro, i18n, CSS, Advisory, DiseaseGuide, Home, LeafScanner, Records, registry and theme (the latter two deleted on integration). Integration also carries hardened image/storage/auth flows, Firestore rules, model runtime, CI, and manual release config. Per approved plan, **we did not merge or selectively cherry-pick the UI history**. Both remotes remain preserved. Before any eventual reconciliation, retain the integration scanner's storage/account isolation, media links, route timing, model and API contracts; resolve UI overlays and theme tokens semantically; preserve premium login/illustration and newer test suite; regenerate dependency lock from explicit manifest; rerun camera/record/registry/i18n and mobile accessibility checks. Do not overwrite either branch.

CI (`.github/workflows/ci.yml`) runs on pushes to integration/upgrade and PRs; `render.yaml` configures manual releases (`autoDeployTrigger: off`), but actual hosting project mappings were not inspected. Local feature commits cannot trigger production deployments here.

## Architecture and changes

```
Image → bounded decode/quality checks → original 38-class model
 → pooled features & validated softmax → reference support screen / confidence estimate
 → deferred real class gradient from retained activation tape (optional, same deadline)
 → validated result + original/overlay references

Authenticated question/report → bounded input → exact crop/condition lexical retrieval
 → original bilingual fact summary + attributed source links (8 classes)
 → optional explicitly configured NVIDIA/Gemini gateway, else bundled guide
 → validated/labelled response with evidence status and limitations
```

- Original `LeafDiseaseAPI/model/leaf_disease_model.keras` unchanged. SHA-256 before and after is `ce15074d9295b68d016af5d3f2dd1ae4a33b73a23d9346b3e01b6fd14148f658`. Model loader fails closed if registry and trained label file do not match. Existing 38 canonical class IDs retained; no new training, model bytes, random embeddings or fake heatmaps. Severity remains `Healthy` or `Unassessed`.
- Validate finite 2–38 element probability vectors, normalized sum and bounds; real runtime loader separately enforces all 38 classes. Preserve original rejection thresholds and expose `confidence_type=uncalibrated_softmax`, top-two margin and normalized entropy (diagnostic only). Invalid or unavailable real-model embeddings no longer masquerade as screened predictions. The 0.51 global nearest-reference cutoff remains a development screen only.
- Added hash-bound crop labels for the existing 156 PlantDoc-derived reference features from `experiments/plantdoc.json` records 40 onward. New leave-one-out nearest other-crop vs same-crop disparity uses a development-bank 95th percentile gap; no separate species classifier or calibration claim. An experimental strict mode rejected two labelled guide-crop fixtures and did not improve the five already-rejected nonleaf probes. Therefore default is **warning** (`decision_status=needs_verification`) and current frontend withholds treatment/report. Strict rejection is explicitly opt-in. No claims of solved unknown detection.
- Keras builds one reusable multi-output graph; a per-request `GradientTape` retaining actual final-conv activations allows gradient materialization after acceptance under existing inference deadline. No second forward when successful; optional heatmap failure stays isolated from accepted prediction. No cross-user image cache. Existing experimental LiteRT FP32 runtime remains untouched, not promoted.
- Local evidence: five topics, eight of 38 classes (tomato/potato early and late blight, tomato mosaic, tomato/bell pepper bacterial spot, squash powdery mildew). Exact bilingual crop and condition selection, clarification on ambiguous/unsupported combinations, no guessed crop, no fabricated citation. Source records are **original brief fact summaries** referencing TNAU Agritech (including Tamil pages) and University of Minnesota Extension; accessed 2026-12-25, publication date not consistently established; source articles/images not redistributed and no source-page open-license claim. U.S. sources supply generic symptom/prevention facts only, not Indian pesticide approval. Local sources appear only for exact matched guidance, not external model output. Remaining 30 classes use explicitly uncited legacy bundled guide/optional provider; Tamil coverage is partial. Evidence texts need local agronomist review before public recommendations.
- Provider gateway wraps existing helpers, explicit opt-in, no new service. Shared bounded budget and a maximum of one attempt per configured provider; provider timeout/outage fallback verified with mocks. No provider payload logs added. Reject malformed confidence/unsupported report class; force canonical crop rather than accepting a mismatched client-supplied plant. External generated content is marked unverified; no fabricated citations or chemical dose prescriptions accepted in new gateway. Guest guide now asks for specific crop and condition and does not diagnose from text. UI links only to exact allowlisted HTTPS evidence hosts, labels estimates and warns before report advice.

## Configuration and rollback

Use existing environment variables and credentials **only in an authorized staging system**, not committed secrets.

| Setting | Default | Purpose |
|---|---|---|
| `LEAFGUARD_AI_ENABLED` | `false` | Explicitly allow external model calls (`true`) |
| `LEAFGUARD_AI_PROVIDER` | `auto` | `offline`, `nvidia`, `gemini`, or automatic configured NVIDIA→Gemini |
| `LEAFGUARD_AI_TIMEOUT_SECONDS` | `22` | Shared budget 0.1–30s; individual attempts at most 12s |
| `LEAFGUARD_EXTERNAL_TRANSLATION` | `false` | Separate opt-in to external translation plus AI enabled; local cited Tamil reports need neither flag |
| `LEAFGUARD_DEFER_GRADCAM` | `true` | Use shared graph/tape; `false` restores old cached graph plus separate forward |
| `LEAFGUARD_CROP_SCREEN` | `warn` | `reject` is experimental only, not validated for public release |

Old provider-specific key/model names remain supported. New deployment must explicitly enable external service if wanted; existing hosted project settings were not changed. Bounded client adapters reduce wait time; SDK/read timeouts are not an absolute guarantee for a stuck native/network operation. `lang=ta` on `/api/ai/farmer-report` serves native Tamil for the eight cited classes; unsupported classes remain English/uncited. Disabled/failed external translation reports partial status (`translation_complete=false`, `language=en`) rather than claiming full translation. Do not enable `reject` in production. Roll back via feature flags first, or abandon this local branch without touching integration/upgrade. No DB migration.

## Reproducible tests and measurement

Environment Linux x86_64, Python 3.12.16, numpy 2.3.2, TensorFlow CPU 2.21.0, Keras 3.15.1, Node 24.24.0. Constrained pip requirements installed in an isolated venv; initial install interrupted by executor, second cached retry succeeded. Actual workspace initially 18 GiB free; previous 790 MiB figure was different environment. Install/build/model operations serialized via cross-agent lock. No duplicate model file downloaded; baseline source snapshot used symlinks to immutable bytes. No live model provider or real database. Commands:

```
cd LeafDiseaseAPI
python -m pip install -r requirements.txt -c constraints-linux.txt pytest
python -m pytest -q
python experiments/benchmark_local.py
python experiments/benchmark_advisory.py
python experiments/verify_gradcam.py
cd ../LeafDiseaseApp
node --test tests/*.test.mjs
npm ci
npm run lint
npm run build
```

For baseline use a checkout at `bc03635` and invoke benchmark scripts by absolute path from baseline's `LeafDiseaseAPI`. Both benchmarks use disposable SQLite, synthetic auth tokens, disable provider keys and call local Flask clients only. Retained JSON records contain repository fixture names/model outputs, not customer data.

### Model experiment — strict crop gate run (development, not final default)

Single sequential run, shared cloud with concurrent lightweight work; machine load fluctuated and invalidates causal performance claims. Five warm repeats on the apple fixture; 14 bundled plant-guide photos (crop indicated by filename, no independent diagnosis ground truth), five named nonleaf repo probes. This is a smoke test: **not independent field accuracy, precision/recall, calibrated rejection or true disease evaluation.**

| Metric | Integration baseline | Feature strict crop gate + deferred Grad-CAM |
|---|---:|---:|
| App import | 0.6074 s | 6.1757 s |
| Model lazy load | 34.7916 s | 21.0198 s |
| 5 warm repeat median | 9.6698 s | 1.2462 s |
| Process peak RSS | 854.2 MiB | 859.5 MiB |
| Guide crop photo accepted / valid JPEG overlay | 14/14 | 12/14 |
| Named nonleaf probes rejected | 5/5 | 5/5 |

The new two rejections (`raspberry_leaf.jpg`, `soybean_leaf.jpg`) show why the strict gate is **not default**. Earlier reported 22/34 unsupported acceptance is not independently rerun; exact independent probe set absent. The raw timing delta is uncontrolled: do not publish a speedup ratio. Architecture eliminates one forward pass when the deferred gradient succeeds. RSS is higher than a 512 MiB free-host budget; cannot claim Render free-tier compatibility. Earlier LiteRT performance figures are historical, not measured here. Separate default-mode parity check verifies genuine gradients and warning path; see final results below.

### Advisory evaluation (authored query fixture, not independent quality audit)

14 authored English/Tamil question cases with expected exact class or abstain: baseline **3/14** exact-or-abstain, feature **14/14**. Cited matched responses 0→8. Median local handler 1.4665→3.36ms (single run, shared machine, no external transit). Baseline errors included potato-only question selecting tomato class, Tamil queries unresolved, generic/rose/blueberry powdery mildew incorrectly selecting squash. The fixture deliberately targets these development cases; do not generalize as measured agronomy accuracy. No vector or embedding model was justified by this tiny closed corpus; lexical local retrieval is transparent and lightweight. User-created adversarial query, malformed input, default-off network and timeout fallback are covered by automated tests.

### Release gates remaining

- Build independent, licensed, deduplicated representative supported/unsupported field splits, test macro F1, rejection/false-accept/false-reject by crop, calibration and camera conditions. Validate Grad-CAM localization with expert annotations. No disease severity estimate validated; no retraining or quantization experiment beyond pre-existing runtime.
- Expand independently reviewed multilingual evidence to all classes; region-specific approved control instructions and factual generated output evaluation. No claim of regulator approval. Actual NVIDIA/Gemini external provider latency was not measured here; mocks test budget/outage behavior only.
- Capacity benchmark with controlled repeated runs, Linux target memory, startup and persistent account/image storage. Existing SQLite on disposable hosting is not production persistence.
- Reconcile separate premium UI branch and rerun real Android/Capacitor cameras, camera permissions, Firestore emulator and authenticated UI; physical device remains unverified. No hosted CORS/preview/runtime or production data were tested.

## Verified engineering achievements (use only with limitations)

- Added hash-verified crop reference screening with development uncertainty warnings and original 38-class model preserved.
- Implemented single-forward deferred genuine Grad-CAM mechanism with existing inference deadlines and transparent confidence.
- Built bilingual local source-linked retrieval with ambiguity handling across eight model classes and configurable provider failover; 14/14 authored query exact-or-abstain evaluation vs 3/14 baseline.
- Added regression tests around malformed inference, cross-crop data, local citations/uncertainty, privacy-conscious provider routing and guest-guide safety. No production readiness claimed.

### Final default-mode checks and regression recovery

- Actual `python experiments/verify_gradcam.py` exit 0: 7×7 finite map on the original apple model input, max absolute difference **0.0** from original Grad-CAM. Model smoke: bundled squash and apple return HTTP 200, both original and overlay decode with matching image sizes; blurred/solid-green invalids reject. Final default warn mode re-tested the two strict rejects: both **HTTP 200 with `needs_verification`**, rather than falsely confirmed diagnosis. Current scanner explicitly withholds treatment, remote report and automatic history save, and invalidates any stale report request on retake. This is a targeted regression check, not another full 14-photo final-default run.
- Fresh integration baseline pytest: 50 passed in 7.82s; feature test suite: 79 passed (latest completed run 9.52s, one third-party AnyIO deprecation warning); node built-in tests baseline 3/3, feature 6/6. Rate limiter's test fixture reset is per isolated scenario, not a production relaxation.
- `test_leafguard_api.py` ran on two disposable local Flask servers with private QA accounts: baseline 22/22; first feature run 20/22 exposed explicit-question vs scan-context bug and brittle copper keyword assumption. Fixed explicit non-curated disease precedence over scan; added UMN-supported copper-resistance caution, no dosing or approval claim. Final full HTTP integration 22/22. Test data was synthetic; no third-party requests or production auth.
- Raw benchmark outputs: `LeafDiseaseAPI/experiments/results/` (four JSON files). Reproduce strict development-only run via `LEAFGUARD_CROP_SCREEN=reject python experiments/benchmark_local.py`; do not deploy strict mode without independent evaluation.

Final build verification: `npm ci` was stopped before its completion receipt to release the shared heavy-operation lock. Installed direct dependencies subsequently passed `npm ls --depth=0` (exit 0); `npm run lint` exit 0 and `npm run build` exit 0 (2296 modules, Vite reported 25.94 s). This is not a confirmed clean-install result.

Browser/mobile attempt: started disposable local API and a static frontend server, but the installed `/usr/bin/chromium` wrapper failed (`/usr/lib/chromium/chromium: not found`); DevTools `127.0.0.1:9231` refused connection. No browser interaction, responsive layout, touch, physical Android or camera check completed in this workstream. Retain `LeafDiseaseApp/tests/evidence-browser.mjs` as an **unverified browser harness** for a machine with Chromium; it requires `LEAFGUARD_BROWSER_QA=1`, local synthetic Flask API port 10051 and static dist port 5188, isolated Chromium debugging port 9231, and blocks external browser traffic while forwarding only known registry/chat API requests to local Flask. Do not point that harness at production. On final pytest rerun under contention, an inherited 150ms Grad-CAM test asserted dispatch even though the budget expired before dispatch; the actual response remained HTTP 200 without overlay. Test now distinguishes the optional deadline-before-dispatch case and includes deterministic pre-start timeout coverage, without weakening the prediction timeout contract.

Final isolated rerun after distinguishing deadline-before-dispatch: **80 passed** in 22.22s, one third-party AnyIO pytest deprecation warning, exit 0. No production API or database access.
