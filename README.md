# Click for Syria pilot website

Static HTML, CSS, and JavaScript for the current pilot. It explains the verified service catalog, quiet notices, manual Chrome installation, optional usage analytics, local counts, and saved voluntary feedback.

Run `npm ci` and `npm run check` for JavaScript syntax and TypeScript checks. For local preview, run `python3 -m http.server 4173 --bind 127.0.0.1` and open http://127.0.0.1:4173.

`campaigns.json` mirrors the extension's `src/shared/campaigns.ts` catalog. After changing the catalog, run `node scripts/sync-campaigns.mjs` to export it from the sibling extension using its existing esbuild dependency, then regenerate the static service entries in `index.html`. In a standalone website checkout, the script uses the checked-in JSON instead. These entries keep dated evidence available without JavaScript. The page progressively adds detail selection and full source lists using the same catalog. Do not invent an email recipient for a report-only entry.

`extension-notice-1.3.0.png` is a real capture of the 1.3.0 release running on a local example workspace; it is not a screenshot of Figma itself. `extension-preview-1.3.0.png` is the real email-review capture. The current version, download path, checksum and source commit are recorded in `extension-release.json`; `assets/click-for-syria-beta.zip` contains those same verified bytes. Retain older versioned downloads as immutable artifacts.

The feedback form submits to `/api/feedback`, which forwards a validated `survey sent` event to PostHog's capture-v1 API. It checks the individual event result before showing acceptance. Failed attempts preserve the form in memory; retrying unchanged answers keeps the submission UUID and timestamp. There is no website retry queue or database. Copy remains available if the endpoint is unavailable. The extension's separate feedback transport can queue deliberate submissions locally.

The canonical question schema is `extension/src/shared/feedback-schema.json`; run `node scripts/sync-feedback.mjs` to copy it into this website. Four stable question IDs cover usefulness, free text, optional dismissal reason, and test context. The form requires an outcome, rating, dismissal reason, or free-text answer, plus the explicit feedback sharing choice. The outcome and note are shown first; dismissal reasons appear only after selecting dismissal, and optional research fields are in Add details. Do not replace these IDs without a matching survey migration.

Configure the existing Vercel preview with `POSTHOG_PROJECT_TOKEN` (public project token, never a personal API key), `POSTHOG_SURVEY_ID`, and `POSTHOG_HOST` (`https://us.i.posthog.com` or `https://eu.i.posthog.com`). Missing or invalid configuration fails closed with HTTP 503. There is no SDK, autocapture, session recording, or website behavioral analytics. The extension onboarding funnel is measured separately, only after opt-in. `/api/track` remains disabled with HTTP 410 and no database access.

The endpoint enforces a 12 KB request limit, exact answer schema, text length, same-origin JSON POST, and best-effort warm-instance limits of ten requests per source in ten minutes and 200 per hour. The rate map is bounded and hashes the source IP in memory; it is not a distributed abuse-control system and resets on cold starts. The verified account has no card, analytics capped at the 1,000,000-event free allowance and surveys capped at 1,500 responses. Those caps and project ownership must be rechecked if the account changes. The free plan has up to one-year remote retention; local queue expiry is not remote deletion. Per-event UUIDs and `$survey_submission_id` stay stable across retries; the one-hour acceptance cache is a convenience, not durable idempotency storage. No request bodies or private answers are logged by this code.

For static preview, Python's server is sufficient to inspect layout and catalog behavior but cannot execute `/api/feedback`. Use Vercel's preview runtime or a mocked handler for submission tests. Do not call the real ingestion service from automated tests unless the configured QA environment is authorized.
The Vercel Git integration deploys the website main branch to production after the release sync checks pass. Retain the previous production deployment for rollback. See `DEVELOPMENT_LOG.md` for decisions; the parent `WEEKEND_TEST_PLAN.md` defines the research protocol and `qa/expanded-website.cjs` covers the website acceptance checks.

## Website usability checks

The hero explains the extension and shows its notice. Installation comes before the service directory. JavaScript shows the first six services initially; search always covers the full catalog. All entries remain available without JavaScript. Mobile devices receive a copyable desktop installation link, with manual selection if clipboard access fails. The privacy summary retains the earlier detailed disclosure in an expandable section and links to the separate beta notice.

With a local server running, use `PLAYWRIGHT_MODULE=/path/to/playwright CHROME_EXECUTABLE=/path/to/chromium node scripts/check-usability.cjs`. `PILOT_URL` can select the deployed pilot and `EVIDENCE_DIR` changes the screenshot directory (default `/tmp/cfs-usability`). This checks all service details, search and expansion, responsive layouts, mobile copy fallback, no-JavaScript content, the release checksum, and feedback consent/retry/reset. Feedback submissions are intercepted locally; the API validation check runs without provider configuration. No test feedback is sent to PostHog.

## Public community statistics

The homepage reads `/api/stats`. Its Vercel handler calls the saved PostHog endpoint `cfs-public-community-stats` in project `789561`; visitors never receive the API key or raw events. The reviewed SQL is in `scripts/public-stats.sql`. The handler requests fresh PostHog results with refresh=force; Vercel caches successful responses for 60 seconds. The visible stats section checks once per minute and when returning to view. Failures, malformed results, and results older than two hours return an unavailable state rather than invented counts.

Preview environment configuration:
- `POSTHOG_STATS_API_KEY`: server-only project secret API key, restricted to this project and `endpoint:read`.
- `POSTHOG_STATS_PROJECT_ID=789561`
- `POSTHOG_STATS_HOST=https://us.posthog.com`
- `POSTHOG_STATS_ENDPOINT=cfs-public-community-stats`

All three measures cover the last 30 days:
- **Supporters taking action:** distinct installation identifiers with a qualifying action. This estimates participating installations, not verified people.
- **Advocacy actions taken:** distinct event UUIDs for `draft_launch_requested`, `message_copied`, `report_opened`, and `report_link_copied`. These record deliberate steps, not confirmed email delivery, submitted reports, or restored access.
- **Found it helpful:** ratings of 4 or 5 out of 5 divided by valid ratings, deduplicated by survey submission ID. Show the response count; suppress the percentage below five responses.

Only explicit `environment=pilot` events are included; QA and internal-qa feedback are excluded. Extension activity must identify the SDK/app as `click-for-syria`. Recent consent-only releases currently omit the environment field and are intentionally excluded until the tracking owner supplies a reliable pilot/test distinction. Do not broaden this filter merely to increase the counts. Expanded tracking can add qualifying actions without including exposure, browsing URLs, service names, message contents, or individual activity in the public API. Preview, reminder, error, and funnel events do not count as advocacy actions.

Run `npm run check`, `scripts/check-public-stats.cjs` and `scripts/check-usability.cjs` with `PLAYWRIGHT_MODULE` and `CHROME_EXECUTABLE` set if Playwright is supplied externally. Browser checks use intercepted responses and do not send fake activity to PostHog.

The pilot is live at https://www.clickforsyria.com/ (the root domain redirects there). The original Vercel pilot URL remains available. Both Preview and Production have the PostHog configuration. Stage future launches with `vercel deploy --prod --skip-domain`, verify the generated URL, then promote the tested production deployment. Keep the previous production deployment ID for rollback.


December 8 release update: version 1.5.1 uses the verified manual package from commit `aed987978a93adee55602a9600eea635486e555f`, SHA-256 `905168e0830e158c937ffe74d0b4f9b94dfc9a107bec7d3e3b79c58d06a49037`. The public privacy page matches that package. Screenshots remain explicitly labeled 1.3.0 examples. PostHog endpoint `cfs-public-community-stats` version 2 now uses `scripts/public-stats.sql`, counting consenting schema-2 daily totals alongside explicitly labeled legacy actions. Use distinct aggregate aliases: reusing `distinct_id` as an aggregate alias causes a live HogQL grouping error. Counts cover receipt time, and new summaries arrive only after their UTC day closes and a later worker wake.


Previous download: version 1.5.2, source commit `7e8cbfa7853f93e73d8afd8d87ad014050152f67`, SHA-256 `cce8b1e75696ecf3146102beb9d52b14971cc21589e0af36261d70a5302406e5`. The first-install instructions now describe the automatic welcome guide. Privacy and measurement contracts are unchanged. Older versioned downloads remain available.

Previous manual download: version 1.5.5, source commit `fe82d63692071b6effec67f21008aa3374f9e52b`, SHA-256 `7d62d1b1381a5d61fef6ac5ce7ebf1e2efabaa292e03b052bd25c49954e16ec0`. The versioned download and compatibility alias contain the same verified manual package. Onboarding explains the issue and on-page workflow, includes a separately consented optional survey with an optional Other explanation, and uses Click for Syria throughout product copy. Existing usage-sharing consent and public-stats behavior are unchanged. Older versioned downloads remain available.

Version 1.5.6 uses five-minute disjoint action batches with fresh notice 2026-12-08.3 consent. Endpoint v3 accepts these schema-3 current-day batches alongside completed schema-2 daily totals and explicitly labeled legacy actions. The intended online/running latency is roughly 5–10 minutes, not a delivery guarantee. No new participant events were injected during tests.

## Automatic extension releases

GitHub Releases in `yaseenhalabi/click-for-syria` are the source of truth. The extension's beta workflow tests the committed pilot build and publishes immutable versioned ZIPs and SHA-256 checksums. Development branch snapshots are never served as downloads.

This repository's **Sync extension release** Action checks the latest published release every 15 minutes (at minutes 7, 22, 37 and 52; GitHub can delay scheduled runs). It also supports **Run workflow** for an immediate check. Only a new or changed website snapshot incurs browser checks and a deployment. No cross-repository secret is required: each workflow uses its own short-lived GitHub token. In a public repository, GitHub can disable scheduled workflows after 60 days without repository activity. If the project has been dormant that long, re-enable Sync extension release in Actions and run it once; this does not require uploading or editing the release manually. Monitor workflow failure notifications, and keep the Vercel Git integration enabled.

`scripts/sync-release.py` verifies the ZIP checksum, GitHub asset digest, internal file hashes, source repository, build mode and manifest version. It refuses downgrades and changes to an already-published version. The ZIP, compatibility alias, current-version labels, feedback version option, public release metadata and bundled privacy notice are committed together. Historical version references remain unchanged. Vercel deploys that commit to clickforsyria.com; failed validation leaves the existing download intact. Previous versioned ZIPs remain available, and normal downloads do not depend on GitHub being reachable.

To release: bump the extension version, update its installation/privacy documentation as needed, build and test in the canonical extension checkout, then commit source plus dist and push beta. The website follows automatically. This does not update unpacked copies already installed in Chrome; Chrome Web Store distribution is required for automatic installed updates.

Do not edit `data-extension-version` values, download paths, privacy.html or extension-release.json manually for routine releases. To test synchronization locally: `python3 -m unittest discover -s scripts -p 'test_sync_release.py'`, then `python3 scripts/sync-release.py` with an authenticated gh CLI. A layout change affecting release markers must update the synchronizer's assertions and tests.
