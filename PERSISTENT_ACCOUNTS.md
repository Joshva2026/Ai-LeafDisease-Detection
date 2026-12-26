# LeafGuard persistent account release gate

Local development continues to use SQLite. Production on Render Free must use a dedicated
PostgreSQL database; it must never silently fall back to ephemeral SQLite. The existing
Android/web authentication routes, numeric IDs, password hashes, and profile response
shape are unchanged. Disease inference, model files, and report rendering are unaffected.

## Setup on a free PostgreSQL service
1. Create a dedicated LeafGuard database in an existing free Neon workspace (not King's
   Sweets or any company database). Choose a nearby region. Check the actual free storage
   and compute allowance. Do not enable billing or share the root connection string.
2. In Render, set LEAFGUARD_DATABASE_URL to a direct PostgreSQL connection URL as a
   server-side secret; leave LEAFGUARD_SECRET unchanged. Set
   LEAFGUARD_REQUIRE_PERSISTENT_DB=1. No credential goes in Vite, Git, screenshots, or logs.
   Remote connections enforce TLS certificate and hostname verification.
3. Decide account migration before updating production. The previous free instance uses
   an ephemeral SQLite file and has no persistent disk or shell access. If users/accounts
   matter, export that exact live database via a separately approved secure method and
   validate its schema, count, hashes and a restore on an isolated target. Never treat a
   local or bundled SQLite file as the live backup. Do not upload user data to an external
   provider without approval. For a confirmed demo-only empty start, initialize the new
   database without copying any existing user records.
4. Keep the current Render/Vercel deployments unchanged while CI and a staging
   verification pass. Production maps to main today, while the reviewed branch is
   integration/grounded-ai-upgrade. Changing hosting branch or deploying needs an
   explicit release decision after tests and migration/backup review.
5. Verify readiness, new test-account registration, sign-in, duplicate username handling,
   authenticated profile update and persistence after a restart. Use only dedicated
   synthetic accounts on the test target. Production image upload and Grad-CAM temporary
   files remain ephemeral by design; local browser history and Firebase data are separate.

## Verification
Run python -B LeafDiseaseAPI/tests/test_account_storage.py for isolated SQLite tests.
GitHub CI supplies its own disposable PostgreSQL 16 service and test-only DSN to execute
real register/login/profile/reconnect behavior. Local tests never inherit a production DSN.
Production database provisioning, real hosted TLS and the production deployment must be
verified separately. No source account data has been exported or copied by these changes.
