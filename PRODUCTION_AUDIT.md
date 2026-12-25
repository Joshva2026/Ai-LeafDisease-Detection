# LeafGuard AI release audit

**Verdict — hold public release.** The local candidate supports a supervised staging trial after capacity and storage are provisioned. The original Keras weights were used for CPU inference. No retraining, merge, push or deployment occurred.

Base `5007a95`, tested application revision `3a24835`, branch `upgrade/production-2026`. The remote branch was independently updated to `6528cba` and shares ancestor `0846630`. Review both divergent commits, including `2ea32ac`, before any authorized integration. Do not force-push this checkout.

## Priorities and release gates

| Severity | Status | Evidence and action |
|---|---|---|
| Critical | Fixed in local source | npm initially reported 6 critical, 21 high and 10 moderate package findings. Updated Capacitor, Axios, Vite, Firebase, jsPDF and tooling, dropped unused dependencies and constrained the CLI's glob dependency. Final npm audit returned zero findings. Rebuild Android from source. The pre-existing APK is outside this result. |
| High | Open | Two unrelated scene photographs received actionable disease predictions. The scanner now warns users to confirm the crop. The model has no unknown class. Validate rejection and confidence on representative labeled field and out-of-distribution data before relying on advice. Avoid fitting cutoffs to these few examples. |
| High | Open | Peak RSS reached 1,047.5 MiB in one process. A 512 MiB service cannot accommodate the measured workload. Test at least 2 GiB per instance initially, then measure concurrency, idle wake and worst-case uploads before sizing. SQLite and the generated signing key are unsuitable for ephemeral instances. |
| High | Unverified | GET requests to the configured Render host for /health, /version and /api/v1/classes each timed out at 85 seconds with zero response bytes. This does not establish a global outage. No production dashboard settings, actual Vercel origin or production credentials were available. Require successful browser-to-API checks in staging. |
| High | Mitigated | The server formerly kept uploaded originals indefinitely, including rejected images. Successful scans now save bounded metadata-free renderings and overlays with random names. Both download paths enforce a one-hour lifetime and no-store caching. URLs remain bearer links for guests. If private access is required, add authenticated access or signed, revocable links. Physical deletion is opportunistic on reads and scans. Schedule independent cleanup for a hard deletion deadline and review legacy files separately. |
| High | Fixed locally | The API restricts decoded JPG, PNG and WebP formats, rejects mismatched contents and animation, and caps decoded photos at 20 million pixels. Default multipart request ceiling is 16 MiB. Invalid data is rejected before model loading. Auth JSON types, profile ownership, login and registration limits, CORS and generic error handling were checked. |
| Medium | Open | No physical Android/WebView, release signing, native build, provider credentials or live weather validation. A previous APK cannot demonstrate compatibility. Device history and session tokens remain in WebView/browser storage. Cleartext and Android backups were disabled. |
| Medium | Mitigated | One process has two bounded inference slots. The default 30-second inference budget begins after lazy loading and preprocessing. A prediction deadline returns 504. Optional heatmap timeout preserves a successful diagnosis. A timed-out native call holds its slot until it finishes. A worker restart may still be required for a hung native call. In-memory limits are per process. Validate ingress client IP handling and monitor saturation. |
| Medium | Fixed locally | Rapid navigation could remount Scanner and discard a selected photo. Route locations are now fixed for each transition. Added camera switching, track cleanup checks, distinct storage for a registered user named guest, and accurate storage failure feedback. Existing mixed guest records cannot be attributed retroactively. |
| Low | Monitor | pip-audit reported CVE-2026-137940 for Pillow 13.0.0 with no fixed version listed. The affected ImageMath integer arithmetic is absent from this image path and TIFF is excluded. Recheck on updates. |
| Low | Fixed locally | The fallback guide counted a legacy alias twice. All 38 canonical entries and the historical alias now resolve correctly. Intro, navigation and forecast labels gained bilingual coverage. |

## Actual CPU measurements

Linux x86-64, Python 3.12, TensorFlow CPU 2.21.0, Keras 3.15.1, two intra-op threads, one inter-op thread, OpenBLAS limited to one thread. One cold process and ten repeated warm measurements on the bundled apple photograph. The workstation was shared. These are local observations without network transit, startup of a cloud instance or any uptime guarantee.

| Measure | Observed |
|---|---:|
| Python app import | 1.51 s |
| Lazy dependencies, model and Grad-CAM graph | 21.43 s |
| First /predict after explicit load | 11.77 s |
| Process start through first result and overlay verification | 34.77 s |
| Separate Gunicorn first /predict including lazy load | 29.16 s |
| Warm model.predict only, median and range | 307 ms, 195–1,016 ms |
| Warm Flask /predict with overlay, median and range | 1,502 ms, 760–1,836 ms |
| Peak RSS after import, model load, first result, whole run | 57.9, 797.8, 937.6, 1,047.5 MiB |

SHA-256 at the base and after testing was `ce15074d9295b68d016af5d3f2dd1ae4a33b73a23d9346b3e01b6fd14148f658` for the same 19,196,356-byte file. All 38 unique ordered labels match class_names.json, registry 1.0.0 and the live local JSON response. The output is a finite 38-element probability vector summing to one. This verifies indexing, not the predictive quality of all 38 classes.

The pipeline corrects EXIF orientation, converts to RGB, bounds the longest side to 1,024, applies the quality gate, resizes to 224 × 224 and divides by 255 as in the training notebook. The apple batch spanned 0 to 0.9451. Grad-CAM used Conv_1. The measured apple map was 7 × 7 with range 0–1. All 16 accepted sample overlays were retrievable and decoded. No localization ground truth was available.

| Inputs | Result |
|---|---|
| Fourteen bundled crop photos | All accepted. Twelve healthy predictions, orange citrus greening and squash powdery mildew. Apple healthy scored 99.99%. Squash powdery mildew scored 100% after rounding. |
| Laboratory scene and farmer scene | Incorrect strawberry leaf scorch predictions with 69.12% and 62.13% model confidence. |
| Synthetic color fixture named test_car, scattered fixture, Gaussian-blurred apple | All three rejected with HTTP 400 before inference. The car fixture is a colored texture. |
| Three simultaneous local grape uploads | Three 200 responses with distinct request IDs in 1.60, 1.68 and 2.30 seconds. Health remained good. This is a small concurrency check. |

The API rejects rounded top confidence below 50%, or below 60% when the unrounded top-two margin is less than 7.5 percentage points. Tiers begin at 65% and 85%. Controlled probability tests exercise these branches. Severity remains Healthy or Unassessed. There is no measured infection severity, calibration or independent evaluation dataset. **No accuracy estimate is supported.**

## Verification and limits

| Check | Outcome |
|---|---|
| LeafDiseaseAPI — python -m pytest -q | 38 passed, 0 failed, one third-party AnyIO pytest deprecation warning. Includes 29 baseline and 9 new cases. Model responses in these tests are controlled doubles. |
| Root test_leafguard_api.py | 22 passed, 0 failed with a local authenticated account and offline knowledge provider. |
| Node history, registry, media URL tests | 2 + 1 + 8 passed, 0 failed. |
| Puppeteer scanner scripts | All 3 passed after repairing Windows paths, obsolete navigation, stale selectors and failure handling. All used real local prediction. Two simulated provider responses exercise malformed data and switching image views. |
| Headless Chromium | Checked widths 320, 360/375/390, 768, 1024 and 1366/1440 across selected screens. No horizontal document overflow detected in the sampled sweeps. Checked registration, profile edit, guide search/filter and empty results, scan stages, squash result, advisory, heatmap switch, record removal, chat, offline fallback and a weather error. |
| Theme and camera simulations | Verified dark OS preference, persisted light override, blocked storage, mocked registry success/failure, synthetic capture, denied permission, file fallback, two simulated camera IDs and track shutdown. Offline checks used an already-loaded app. |
| Translation audit | 177 English and 177 Tamil keys, identical sets. All 170 referenced keys checked, including dynamic groups. No native-speaker sign-off. Disease labels, bundled notes, some service errors and offline answers remain English. |
| Supply chain | npm audit zero after remediation. Python audit checked 62 dependency records covering 60 distinct names after normalization. One Pillow advisory remains. pip check and constrained no-index dry run passed in the existing environment. |
| Deployment tooling | Vite production build, Capacitor Android sync, ESLint after sync and Docker BuildKit --check passed. APK compilation and a complete Linux image build were not performed. |
| Secrets | Production bundle contains the configured Render URL. No provider key patterns were found in checked source or generated JS. Provider key loading remains server-side. Gemini sends credentials in a header. No assurance about remote secret stores or historical artifacts. |

The three legacy browser scripts initially timed out waiting for an upload control on the sign-in screen. They now start in the guide and navigate to Scanner. The former provider toggle is no longer a control in the app. The corresponding test checks the automatic advisory, its source and persistence across image view changes.

The commit message at `11ef131` claims 20 tests but its tree contains only conftest.py and six registry tests. Both the checkout before the previous upgrade and remote `6528cba` have the same two files. No fetched branch history contains a deleted 14-test module. The historical unanchored test_api.py ignore rule also matched tests/test_api.py, a plausible explanation rather than proof. It is now root-scoped. Commit `9cd90d8` added 23 cases, bringing the requested baseline to 29. This audit added nine. No missing tests were invented or silently restored.

The standalone legacy LeafDiseaseAPI/test_api.py requires an unavailable Windows dataset. Provider-only tests require external service credentials. Production scratch scripts send live requests and were excluded. The root integration runner now uses a temporary database and account. The paid provider paths, Google translation and release APK remain unverified.

## Deployment and rollback runbook

1. Obtain explicit approval before integrating, pushing or deploying. Compare divergent upstream work first. Save the last known good frontend deployment, backend image digest, environment configuration and a consistent SQLite backup. Record the model hash.
2. Build the backend from LeafDiseaseAPI using its Dockerfile and Linux constraints. Use one Gunicorn worker with two threads initially. Mount durable storage for DATABASE_PATH and use a dedicated temporary UPLOAD_FOLDER. Provide a persistent high-entropy LEAFGUARD_SECRET via the host secret store. Keep MODEL_PATH at model/leaf_disease_model.keras. Set PORT through Render. Review MAX_CONTENT_LENGTH and INFERENCE_TIMEOUT_SECONDS before rollout.
3. Set CORS_ORIGINS to exact comma-separated browser origins without spaces, including the actual Vercel domain and https://localhost for Android. Add capacitor://localhost if needed. An environment override replaces defaults. Never put NVIDIA_API_KEY or GEMINI_API_KEY in VITE variables. Optional NVIDIA_MODEL and provider credentials belong only on the backend. Validate the provider's currently supported model and fallback behavior before enabling it.
4. Configure Render health checks on /health. A healthy cold process can still have model_loaded false. Check /version for the expected hash, compare /api/v1/classes and perform a controlled warm-up upload. Require successful prediction and image retrieval, an acceptable RSS margin and no persistent 503/504 responses. Monitor both queueing and model time. Free-tier sleep, storage and actual plan limits must be checked in Render.
5. Configure Vercel with LeafDiseaseApp as root, Node 24, npm ci, npm run build and dist. Set VITE_API_URL to the verified HTTPS API origin before building. Check manifest and asset responses, hash routes, CORS preflight, X-Request-ID and a signed-in scan from the real origin. Check whether the legacy public TFLite file and large background media should be distributed. The running app uses the server Keras model.
6. Monitor memory, cold response times, auth errors, 429/5xx rates and upload expiry during a limited rollout. Stop on model hash mismatch, broken authentication, failed smoke tests, crashes, memory pressure or unacceptable false positives.
7. For rollback, stop traffic to the affected revision. Restore the prior backend image, environment and signing key, then the compatible prior Vercel deployment. Preserve the database unless a verified schema rollback requires restoring its backup. Recheck health, version, registry, sign-in, prediction, overlays and request IDs. Halt any Android rollout and prepare a higher-version-code corrective build using the same signing key. Revert no Git history automatically.

## Manual Android checklist

- [ ] Build a fresh signed candidate with JDK 21, SDK 36, a new version code and the intended HTTPS API. Verify the package ID and signature. Test clean install and upgrade from the last shipped build.
- [ ] Exercise a small phone, a tablet and a low-memory device. Check Tamil glyphs, text scaling, zoom, rotation, keyboard, safe areas, back navigation, dark/light system changes and persisted overrides.
- [ ] Test first camera grant, temporary and permanent denial, recovery through Settings, no camera, front and rear switching, repeated opening, cancellation, background/resume, screen lock and privacy indicator shutdown.
- [ ] Upload portrait and landscape files from gallery and camera. Check orientation, corrupt input, large photos, unsupported formats, blur, non-leaf scenes and interrupted capture.
- [ ] Confirm staged analysis, heatmap and original, retry after timeout, slow and lost connections, cold startup, report fallback and readable errors with request IDs.
- [ ] Verify anonymous history, two separate accounts, sign-out, restart, storage exhaustion, record deletion, profile editing and no backup of private app data. Check expired sessions.
- [ ] Verify guide fallback, forecast and location denial, chatbot, badges and warnings in both languages. Record device model, Android/WebView versions, build ID and failures.
