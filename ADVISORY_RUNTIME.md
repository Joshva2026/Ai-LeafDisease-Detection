# LeafGuard advisory runtime

## Public free demo
- All users can run the existing local classifier and use the bundled guide. Authenticated users may receive bilingual local cited summaries for the eight covered condition IDs. Other condition guidance is explicitly unverified; no model training or new accuracy claim is made.
- The free hosted NVIDIA Developer Program endpoint is for prototyping, not public end-user inference: https://docs.api.nvidia.com/nim/docs/product . Never remove the authenticated test-account gate to enable public production traffic. No paid or alternate provider fallback.
- The opt-in prototype sends only a short question, supported class ID and language to NVIDIA; it selects section IDs from the reviewed local knowledge base. Only valid, unique section IDs are accepted. No generated drug/chemical advice, diagnosis or citations are emitted.
- Explicit free entitlement, exact NVIDIA model, provider and enabled flag, nonempty authenticated account allowlist (no shared demo code), per-request consent and bounded rolling process-local request quota are required. Failures consume quota, concurrent request is rejected. Quota resets on backend restart; it is not a global billing guarantee.
- Configure `LEAFGUARD_AI_ENABLED=true`, `LEAFGUARD_AI_PROVIDER=nvidia`, `LEAFGUARD_AI_FREE_ONLY=true`, `LEAFGUARD_NVIDIA_FREE_ENTITLEMENT_CONFIRMED=true`, `LEAFGUARD_AI_GROUNDED_SELECTION_ENABLED=true`, `LEAFGUARD_AI_TEST_ACCOUNTS=<owner-authorized QA account>`, existing entitled `NVIDIA_MODEL`, and a server-only existing key. `LEAFGUARD_AI_ACCOUNT_DAILY_LIMIT=25`, `LEAFGUARD_AI_GLOBAL_DAILY_LIMIT=25` for the explicitly authorized owner-only demonstration; public accounts remain ineligible. The authorized owner signs in normally; no additional code is required. A public account or legacy demo header cannot authorize a call. Otherwise no provider call is made through the prototype. The legacy external gateway and translation are disabled in free-only mode.

## Voice
- Microphone recognition uses the browser's speech service with user-initiated consent; that service may transmit speech, depending on the browser. Tamil and English are explicit language options. The transcript is editable; Send remains manual.
- Local audio-file transcription uses on-device pinned Whisper tiny (English) and Whisper base (Tamil) via Transformers.js in a lazy WASM worker, not a hosted speech API. User must explicitly agree before model download (Tamil approximately 80 MB plus runtime). Maximum 10 MB and 30 seconds, audio decoded to mono 16 kHz. Audio itself is not sent to LeafGuard or NVIDIA. Cancel terminates the worker; errors and unsupported formats display honestly.
- Read-aloud uses only a matching installed browser voice, with stop control; no claim that Tamil voices are installed on every device.
- Verify actual browser/device and model-download compatibility separately. Never claim speech quality from mocked tests.

## Speech model evidence
- The live Node CPU test transcribed an 11-second public English sample using Whisper tiny.
- A 6.49-second public Tamil OpenSLR-65 sample produced a recognizable but imperfect Tamil transcript using Whisper base. Tiny produced repeated hallucination on the same clip and a specialized q4 conversion failed, so neither is used for Tamil. This is one smoke-test sample, not a benchmark. Browser WASM/device testing remains separate.
