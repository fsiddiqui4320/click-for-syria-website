# Click for Syria website development log

## December 2026 pilot

The website now supports one specific Figma campaign and a desktop Chrome pilot. It explains the reported account-access issue, links the evidence and recipient source, and distinguishes reports from provider policy. The original broad advocacy positioning remains in Git history rather than appearing in the pilot's public copy.

We kept the existing static HTML, CSS, and JavaScript stack. A new framework would not improve the immediate installation, comprehension, or feedback tasks. The green-and-white layout focuses on the request and manual installation. The product image is an actual extension capture; there are no fabricated activity counters or implied partnerships.

Campaign content is stored in campaign.json and also present in HTML so it remains readable without JavaScript. Its content must stay aligned with extension/src/shared/campaign.ts at release time. The trade-off is a small amount of duplicated presentation data instead of a new backend or content service.

The feedback form prepares text locally. A participant can request an email draft or copy it, then choose whether to send it. This is a practical way to collect qualitative feedback without introducing a database or pretending a form submission was received. It does require an email app or manual copying, and identifiable feedback received by Faris follows the stated deletion date.

The old tracking endpoint returns HTTP 410 and never touches Supabase. Supabase was removed from the active dependencies. This pilot uses observed sessions and voluntary feedback because the historical analytics infrastructure was not verified. There are no tracking scripts or extension usage counters.

The buildless website has JavaScript syntax and TypeScript checks. Browser verification covers desktop, 390px width, zoom, keyboard navigation, feedback recovery, no-JavaScript content, and download links. Release acceptance records actual checks separately from preview and production publication. Production remains on the previous deployment until Faris approves a prepared release.

## Release and rollback

Version 1.1.0 replaces the primary download with the tested versioned ZIP and keeps the old beta download path as an alias to that same artifact. The prior public package is retained outside the website for rollback. The original website baseline is commit 7cd1a74.

Use the existing Vercel project for a preview. Do not create a new hosting account, paid service, or permission change. The saved CLI token was invalid at the start of implementation; sign-in is required before deployment. An extension package intended for preview users must be built with that verified preview URL for its feedback and help links.


## Version 1.1.1 popup patch

The primary download and feedback version now identify 1.1.1, which fixes the native Chrome toolbar popup width. The old versioned 1.1.0 download is retained as an immutable artifact; the generic beta alias points to the latest patch. Product campaign behavior is unchanged.

## Version 1.2.0 expanded service pilot

The expanded pilot replaces the single Figma presentation with a catalog of independently sourced service entries. Each entry carries its own access status, dated evidence, limitations, and action. The website reads the same data shape as the extension. A small build-time script uses the extension’s existing esbuild dependency to generate the static coverage entries, preserving source links without JavaScript while avoiding a second manually maintained list of services.

Email drafting appears only when a verified recipient, subject, and message exist. Otherwise the product offers the service's access-report route and a copyable report link. This keeps a useful action available without inventing a contact. The previous LinkedIn flow addressed the first person regardless of the selected profile and included outdated sanctions assertions. The story-image flow described every service as still banned, which would misrepresent partial or uncertain access, and tracked intent before image generation succeeded. Those channels stay outside the active pilot until their purpose and accuracy can be established.

The onboarding now describes natural browsing, per-service restoration, and the quiet-notice policy: one passive notice per service in 24 hours, three across all services in a rolling 24 hours, and at least 30 minutes between them. A passive notice only appears on a visible page and does not open the full panel. Explicitly opening a campaign is a separate user action.

Optional usage counts are off by default and stay on-device. Export is a deliberate user action, collection opt-out clears the counts, and only the latest 30 days are included. Older counts are removed when the extension next runs. There is still no remote analytics endpoint. The feedback form distinguishes normal browsing, guided sessions, assigned tasks, and internal QA, and asks which release and service were involved. This lets us distinguish no exposure from exposure without engagement. It remains a small convenience sample, so weekend findings do not establish retention or humanitarian impact.


## Version 1.3.0 saved feedback and optional remote measurement

Faris explicitly expanded the pilot to use PostHog for saved feedback and optional remote analytics. The website now sends a deliberately submitted, validated survey response through a small serverless endpoint. The extension uses the same stable question IDs through its background transport. Merely opening the form or typing does not send feedback. We keep the copy route because a closed tab, offline device, missing project configuration or server outage must not look like successful delivery.

The website reports acceptance only after capture-v1 returns an accepted per-event result. A network failure leaves the response in the open page, and a retry keeps its submission UUID. The extension can instead persist an explicit submission for retry and labels it as queued, not delivered. Question IDs are shared across both surfaces; internal QA is marked separately from pilot responses. Text is bounded at 2,000 characters and the form asks people to omit personal details.

The endpoint adds no database or analytics SDK. Same-origin validation, bounded fields, a timeout and small per-instance rate limits reduce accidental abuse, but memory-only guards cannot enforce a global quota across serverless instances. The account's verified spending limits and a real query-confirmed QA response remain release checks. Website visit and download analytics are intentionally absent; the measured onboarding funnel begins in the extension after explicit opt-in.

## December 8, 2026: website usability

Moved installation ahead of the directory, added a real 1.3.0 notice capture to the hero, and clarified advocacy/reporting behavior and the desktop Chrome requirement. The directory initially shows six services while search still covers all 25. Mobile devices get a copy-link action with a manual fallback. Feedback starts with outcome and note, reveals dismissal reasons conditionally, and groups the remaining fields under optional details. Outcome-only feedback is accepted with explicit consent. Retained the existing consent and beta privacy work, kept all 1.3.0 disclosures expandable, and added social metadata and a sharing image.

Validation: `npm run check`, `git diff --check`, and `scripts/check-usability.cjs` passed locally. The browser check covers all 25 service selections, full-catalog search, consent and mocked retry/reset, 320/390/768/1440px layouts, 200% zoom, mobile copy fallback, no-JavaScript content and release bytes. Mobile installation starts around 1,343px in iPhone 13 emulation, compared with roughly 13,700px in the prior layout. No live feedback was submitted.

Previous pilot deployment retained for rollback: `https://click-for-syria-website-emt05s3wk-fsiddiqui4320s-projects.vercel.app` (`dpl_FLXM4pTdSCe2KmLRe9TfzUfSEcYN`).

Deployed preview `dpl_BYYnVMPB7H3Ps9FZi4VhPh3HxSfT` and updated `https://click-for-syria-pilot-fs4320.vercel.app/` to it. The browser usability suite passed against the deployed preview with feedback mocked. Confirmed the pilot alias serves matching HTML, JavaScript, CSS, screenshot, social image and privacy-page bytes. The live feedback handler responds with its expected method guard. Production aliases were not changed.

### 2026-12-08 — Public community totals

Added the why-it-matters section, a linked six-service strip, and three public metrics: Supporters taking action, Advocacy actions taken, and Found it helpful. A server-only Vercel handler reads a saved PostHog aggregate endpoint, whitelists its numeric output, rejects stale/malformed results, and caches successful responses. Helpfulness shows its denominator and waits for five ratings before displaying a percentage. No additional browser analytics were introduced.

Created and verified `cfs-public-community-stats` in PostHog project 789561, with hourly freshness. At verification the explicit-pilot filter returned one participating installation, one action, and zero valid ratings. Recent consent-only events without an environment label are excluded pending a reliable pilot/test distinction. Counts do not claim emails were sent or service access was restored.

Validation: TypeScript/JS checks; aggregate parser and API success/failure/host/cache guards; browser stats success/zero/small-sample/unavailable states; six platform routes and keyboard focus; responsive layouts, 200% zoom, full service directory, consent/retry feedback flow, no-JS content, release checksum, and assets. Test responses were mocked without ingesting new activity.

Deployed to `https://click-for-syria-website-e9aldes8n-fsiddiqui4320s-projects.vercel.app` (`dpl_CpYhqN8HFurNNR9RZ16d7ZdJ7oB4`) and assigned the existing pilot alias. Verified live `/api/stats` returns the real PostHog aggregates and that the rendered labels/counts match. Full deployed usability checks passed. The server-only project secret key has only `endpoint:read` and is stored as a sensitive preview variable. Persisted the existing feedback capture settings in Vercel preview so future deploys retain feedback delivery. Previous pilot rollback: `click-for-syria-website-lbwibpkix-fsiddiqui4320s-projects.vercel.app`.

### 2026-12-08 — Launch on clickforsyria.com

Built and tested a staged production deployment, then promoted `dpl_42HPVvL9cmh3EmCWB3fWqGM6XdVj` (`https://click-for-syria-website-pkqhuhp5h-fsiddiqui4320s-projects.vercel.app`). The root domain retains its existing redirect to `https://www.clickforsyria.com/`. The original pilot alias now points to this same build. Canonical metadata, social image URLs, and mobile installation links use the production domain. Removed the invitation-only wording while keeping the manual-install pilot instructions and existing verified 1.3.0 download.

Extended the seven existing PostHog environment variables to Production through Vercel’s environment-variable API without reading or changing their secret values. The installed CLI’s promote command incorrectly reported a team mismatch despite matching deployment owner and project account IDs; the documented promotion API succeeded.

Verified production HTML and assets against local SHA-256 hashes, confirmed live stats, and ran the deployed browser usability checks. Root and www routes work; the public domain has no noindex response header. Prior production rollback: `dpl_32JoZqQ3nRDDWH7X23LyV6SNjGUt` (`https://click-for-syria-website-7atgckvwv-fsiddiqui4320s-projects.vercel.app`).


## December 8, 2026 — Website download 1.5.1

- Added the verified 1.5.1 manual ZIP and checksum; refreshed the compatibility ZIP without changing older versioned artifacts.
- Updated release labels, first-install and upgrade instructions, feedback version choices, and privacy content from the exact package.
- Saved PostHog endpoint v2 with schema-2 summary support, retry deduplication and pilot/QA filtering. Corrected colliding aggregate aliases after live query validation. Real results remained 1 installation / 1 action / 0 ratings; no test telemetry submitted.
- Passed type/syntax checks, SQL fixture checks, usability/responsive tests and stats UI/API tests.
- Previous production for rollback: `dpl_42HPVvL9cmh3EmCWB3fWqGM6XdVj` (`click-for-syria-website-pkqhuhp5h-fsiddiqui4320s-projects.vercel.app`).
- Promoted `dpl_8AbwbkeXg1UFxNVW8nuk7UTmjxp8` to production and refreshed the pilot alias. Verified apex/www/pilot HTML, both live ZIP checksums and manifest version 1.5.1, matching privacy page and healthy stats API.


## December 8, 2026 — Website download 1.5.2

Updated the versioned manual ZIP, checksum, compatibility ZIP, release labels, feedback version choices and welcome-guide installation instructions. Verified every packaged runtime file against release.json. Privacy is unchanged and matches the package. Previous production for rollback: `dpl_8AbwbkeXg1UFxNVW8nuk7UTmjxp8`.
Passed type/syntax and deployed usability checks. Promoted `dpl_GqMjNrNVAS2yWRubhWu23obkBRWa`, refreshed the pilot alias, and verified apex/www/pilot HTML plus downloaded ZIP checksum and manifest 1.5.2. Public stats remain healthy.


## December 8, 2026 — Explain the access issue

Reworked the hero and replaced the brief why-it-matters copy with a sourced explanation: restrictions under the former Assad government, EU relief in May 2025, the end of the broad U.S. program in July 2025, and removal of the U.S. State Sponsor of Terrorism designation in August 2026. Distinguishes remaining restrictions and provider eligibility decisions from blanket legal claims. A dated Figma community example shows why homepage access does not establish product access. Ends with a specific supporter request to clarify and review restrictions and restore access where permitted. Added a navigation link to the explanation.

Primary context checked: OFAC FAQ 1220; OFAC August 24, 2026 announcement; Council of the EU May 28, 2025 announcement and current Syria overview; GitHub trade-controls policy. Figma observations attributed to Unblock Syria, not to independent testing by this project. No private conversation or participant identity published.

Passed syntax/type checks and existing usability suite, including mobile widths, keyboard use, no-JavaScript content, feedback retry behavior and download checksum. Inspected desktop and mobile captures of the new section. Rollback deployment: `dpl_GqMjNrNVAS2yWRubhWu23obkBRWa`.
Promoted `dpl_ALcc65qYhZ5A7Lg229xyPvchuLFm`. Verified apex/www/pilot HTML and stylesheet against local files; stats endpoint healthy.


## December 8, 2026 — Clarify the Figma example

Replaced the confusing comparison of checks from different months with an explanation of what Figma does, the reported account restrictions and the possible consequence for a designer joining a team project. Kept the dated community source. No claim that homepage and account access were tested together.
Passed syntax/type checks, verified staged copy and promoted `dpl_6uRmdCgMmgUCsEwydt6JtKWY4RmS`. Confirmed updated HTML on the main domain and pilot alias.


## December 8, 2026 — Remove repeated impact copy

Removed the general impact paragraph above the Figma example and simplified its heading to “One example: Figma”. Removed the unused introductory paragraph selector so the section kicker retains its original styling. Passed syntax/type checks; verified deployed HTML and CSS at the main domain and pilot alias. Deployment: `dpl_5apqUJ6XNcwADSMRXUs8S21HCqkz`.

## December 8, 2026: distribute 1.5.5

Updated visible version labels, both primary download links, installation instructions and the feedback version selector. Published the verified manual ZIP from extension commit `fe82d63692071b6effec67f21008aa3374f9e52b` and updated the compatibility alias; SHA-256 `7d62d1b1381a5d61fef6ac5ce7ebf1e2efabaa292e03b052bd25c49954e16ec0`. Kept prior versioned downloads. The package includes the current welcome guide and optional survey. Privacy notice matches its bundled copy.

## December 8, 2026 — Whole-page copy review

Reviewed the hero, issue explanation, stats, installation, all 25 service cards and selected-service details, FAQ, feedback and homepage privacy summary together. Consolidated manual-update instructions; removed the duplicated service summary in the detail panel; distinguished reading community reports from contributing an experience; simplified internal terminology and feedback previews; clarified what community totals measure. Detailed evidence notes remain available in an expandable panel. Corrected the FAQ to match US-only PostHog access and adjustable notice defaults. Preserved the 1.5.5 package, optional onboarding survey, source evidence, feedback schema, consent and full privacy notice.

Passed syntax/type checks, existing usability and stats suites, all 25 service selections, feedback consent/failure/retry/reset, responsive widths and 200% zoom, keyboard navigation, no-JavaScript catalog and 1.5.5 checksum. Inspected desktop and mobile renders. Test submissions were mocked. Previous production: click-for-syria-website-6n0n8dmss-fsiddiqui4320s-projects.vercel.app.
Published deployment `dpl_8gigyiSizgUEEFxayoDeyNmbpb3y` and refreshed the pilot alias. Verified apex, www and pilot HTML/script/style/privacy against local bytes, the unchanged 1.5.5 ZIP and healthy live public stats.

## December 8, 2026 — Faster public stats

Saved endpoint v3 accepts fresh-consent schema-3 current-day disjoint batches alongside historical daily totals and labeled legacy events, with UUID deduplication. Website requests documented refresh=force and caches the aggregate response for 60 seconds. Visible stats refresh every minute and on returning to view; hidden/offscreen sections do not poll. Updated counting/timing copy and hosted privacy, and prepared the verified 1.5.6 download. New usage consent is required; no synthetic production telemetry was added. Concurrent user-requested unlimited reminder defaults are included in the verified package and reflected in the FAQ. Previous website deployment: dpl_8gigyiSizgUEEFxayoDeyNmbpb3y.
Published `dpl_4q2Lrjxroc5NQAKM8VRAup6QcycF` to the main and pilot domains. Verified live HTML, JS, privacy, both ZIP download routes and freshly calculated stats. Extension source/build commit `1a1da1a59052b3ca5840620039d9d2101d5921fd` was pushed to beta; manual ZIP SHA-256 `9eeb12ea470634e500cc0bb6bdea454a86b609e100f07c48088c367d939fec3b`. Exact-package onboarding, survey, toolbar, reminder, privacy, consent and 1.5.5 upgrade checks passed. Website responsive/usability and automatic-refresh tests passed. PostHog force-refresh behavior follows https://posthog.com/docs/endpoints/execution; no additional credential scope was granted.

## Automatic release distribution — December 8, 2026

- Bootstrapped GitHub release v1.5.6 from the exact already-distributed archive, preserving its checksum and source commit.
- Extension beta pushes now run TypeScript, all unit tests and the packaged privacy checks before publishing. Existing version/runtime matches are a no-op; changed runtime requires a version bump. Releases upload as drafts and become latest only after all assets upload.
- Website release sync runs on a fifteen-minute GitHub schedule or manual dispatch. It validates hashes, source, pilot mode and version before synchronizing the archive, alias, labels, feedback option and bundled privacy notice. It rejects downgrades and modified immutable artifacts.
- Restored the production website source to the Git-backed main deployment path. Existing public-stats and editorial changes are preserved. The sync action runs browser/usability tests with intercepted feedback before its atomic commit.
- Validation: 44 extension unit tests, packaged privacy test, five sync tests, website type/syntax checks, public-stats browser checks and full usability suite passed locally; the extension GitHub workflow also passed.
