# Recovery status

The earlier working checkout became unavailable. The approved private preview was retained by its static hosting provider (source commit 17f33bdf9ee85f3a2d26704bb038cc3772355370). Its original editable application source was not stored there. This branch restores the field studio styles, localized strings, botanical image and key React screens against the GitHub base 4ba5a90. The original model and provider configuration remain unchanged. A selected crop is verified against the model's highest score, and a mismatch is rejected before storage. This does not independently confirm crop identity or disease accuracy.

The restored interface requires fresh build and tests; do not claim earlier results as verification of this recovery. Hosted advisory selection, voice upload/transcription, and the newer advisory regression suite must be reimplemented and verified separately. Do not enable paid inference or publish provider credentials.

Recovery verification: frontend Node tests 18/18, component tests 12/12; Vite production build and ESLint succeeded. Backend tests 84 passed, 1 PostgreSQL test skipped. Model SHA-256 remains ce15074d9295b68d016af5d3f2dd1ae4a33b73a23d9346b3e01b6fd14148f658. The local browser could not reach the preview port, so visual browser verification of the rebuilt source is still pending. These are not live NVIDIA or audio transcription tests.
