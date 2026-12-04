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
