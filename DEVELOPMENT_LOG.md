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
