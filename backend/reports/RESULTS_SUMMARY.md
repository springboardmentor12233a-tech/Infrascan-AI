# InfraScan Verification Results

Run completed: 2026-11-29 (local Asia/Calcutta time)

## Backend

- PostgreSQL: connected to `infrascan_db` as `postgres` at the configured localhost endpoint.
- `GET /health`: HTTP 200; returned status `ok`, version `2.0.0`, milestones M1–M4.
- `GET /docs`: HTTP 200; Swagger UI markup present.
- Seeds: admin `admin@infrascan.local` created (ID 1); six sample assets created. The database count check confirmed one user and six assets. No inspection/image sample was added; the seed script only provisions assets, and creating an inspection requires a separate inspector account.
- Tests: `54 passed`, one deprecation warning, in 23.88 seconds with `--timeout=60`. Full output: `reports/test_output.txt`.
- Coverage: `54 passed`; total app coverage 52%. Full output: `reports/coverage_output.txt`.
- Fixes made after observed failures: configured the in-memory SQLite test engine with `StaticPool` so TestClient requests share the fixture database; implemented partial asset updates (`AssetUpdate` and `exclude_unset=True`) to satisfy the intended update behavior.

## Frontend

- Dependencies installed with `npm ci`.
- `npm run build`: succeeded; TypeScript and Vite production build completed. Full output: `reports/frontend_build.txt`.
- TypeScript fixes: removed unused declarations and brought asset, inspection, upload, and password-change response types into line with app usage and backend responses.
- Playwright verification: logged in as the seeded admin and reached `/dashboard`. Dashboard rendered one user and six assets, with no page errors observed. Screenshots: `reports/screenshots/login.png` and `reports/screenshots/dashboard.png`.

## Skipped / Limitations

- Docker and AI weights were skipped as requested.
- Browser CUA integration did not initialize in this environment; screenshots were captured with local Playwright and installed Chrome instead.
- npm reported one high severity dependency vulnerability during `npm ci`; no audit remediation was performed as part of the requested verification.
- The frontend build was completed before the non-saving Playwright package installation, so the recorded successful build reflects the app dependency build.
