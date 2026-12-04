# Click for Syria pilot website

Static HTML, CSS, and JavaScript for the version 1.1.0 invited pilot. It explains one Figma campaign, manual Chrome installation, privacy, and voluntary feedback.

Run `npm ci` and `npm run check` for JavaScript syntax and TypeScript checks. For local preview, run `python3 -m http.server 4173 --bind 127.0.0.1` and open http://127.0.0.1:4173.

Keep `campaign.json` aligned with the extension's `src/shared/campaign.ts`, including the HTML fallback. `extension-preview.png` is a real capture of the pilot. The primary download is `downloads/click-for-syria-1.1.0.zip`; `assets/click-for-syria-beta.zip` is a compatibility alias to those same verified bytes.

The feedback composer creates a reviewed email draft or copies text. It sends no messages and stores no form data. Usage analytics is disabled. `/api/track` returns 410 and has no database access; Supabase is no longer a dependency.

Use the existing Vercel project for a preview deployment. Production publication is a separate final decision. Retain the previous production deployment and baseline commit `7cd1a74` for rollback. See `DEVELOPMENT_LOG.md` for decisions and known trade-offs.
