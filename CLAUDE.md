# Craft Website — Project Brief

Brief from Craft Pilates, Oct 29, 2026. Keep this file updated as decisions are made (see **Decisions** at the bottom).

## What this project is

Craft Website builds code-powered sections for craftpilates.com and embeds them into our existing Showit site. It does not rebuild or replace the site.

- Craft Pilates is a boutique group reformer Pilates studio with two NYC locations: Park Slope (Brooklyn) and the Upper West Side.
- Our web designer built the site on Showit. We like the design and want to keep making small edits ourselves in Showit's editor.
- Booking currently runs on Arketa, embedded on the site.
- Sister project: Craft Apps (`j-irvine/studio-app`), our studio app, also built with Claude Code.

## How code reaches the Showit site

Showit has no API or code export, so this project hosts each component and Showit holds only a short embed snippet that rarely changes.

- Showit accepts custom code through an Embed Code element placed on a page, page-level JavaScript in a page's Advanced Settings, and site-wide code in Site Settings.
- Pattern: we paste a one-line snippet (script tag or iframe) into Showit once. After that, changes deploy from this repo without opening Showit.
- Embed boxes are fixed-size, and Showit has separate desktop and mobile layouts, each sized by hand. Components must fit a fixed-height box and work at phone width.
- Match the designer's look: take fonts and colors from the live site (cream panels, rust headings, dark brown background, green accents). It should read as part of the original design.
- For every component, give us plain step-by-step Showit instructions: where to add the element, what to paste, and how to size it on desktop and mobile.
- Check that our Showit plan allows custom embed code; some plans require an upgrade.

## First feature: Find Your Person

Replace the instructor carousel on both privates pages with a filterable directory, so clients pick a private-session instructor by specialty without emailing us.

- Today, craftpilates.com/private-sessions-park-slope and /private-sessions-upper-west-side show a one-at-a-time carousel: photo, name, and a few words such as "Flowing, rigorous sessions blending dance and Pilates."
- Problems: it goes out of date as instructors change, and the blurbs are too vague to choose by. Clients want someone who specializes in something specific.
- Reference: an internal dashboard we made in ChatGPT already displays this data for staff. We'll share screenshots or its code. The public version should be simpler and filter-first.

### Instructor data

The website reads the responses sheet of a Google Form that every new instructor fills out, so new instructors appear without anyone touching the site.

- The form collects specialties (a dozen or so options), certifications, and years teaching.
- We're adding a question on which locations they're available for privates (Park Slope, UWS) and will fill that in by hand for existing respondents.
- Maayan (co-owner, runs operations) sends the form to every new instructor.
- Add a "Hide from website" checkbox column to the responses sheet. Unchecked by default, so new responses show automatically. Checking it hides that instructor; unchecking brings them back. It must be easy to do from the Google Sheets phone app.
- If someone stops doing privates at one location only, Maayan edits their location answer in the sheet.
- If an instructor submits the form more than once, use their most recent response, matched by email.
- Privacy: publish only fields meant for clients. Read the sheet with a service account; never make the raw responses sheet public.
- Specialty labels become claims the studio makes publicly. We'll review the wording before launch, especially clinical-sounding ones like injury rehab or prenatal.

### Photos

Photos come from our existing onboarding bot, which already saves the photo each new instructor emails us into Google Drive.

- We'll have the bot also save a copy into a dedicated website-photos folder, named by the instructor's form email. If the email they write from can differ from their form email, the bot writes the photo's link into their sheet row instead.
- The backend copies new photos from that folder, crops them to a consistent shape, and serves them itself. Don't load images straight from Drive links.
- Share the folder with the website's service account; it stays private.
- Where we have a professional shoot photo (the current carousel uses these), it overrides the emailed one.
- Show a tasteful placeholder for instructors with no photo yet.

### Client experience and booking

One component, used on both privates pages, shows that location's instructors with specialty filters and a clear way into booking.

- Specialty filter chips at the top. Location is fixed per page by a setting in the embed snippet.
- Each card: photo, name, specialty tags, certifications, years teaching. A short bio only if we add one to the form.
- The layout must fit a fixed-height box. A horizontal scroller with filter chips above it fits well and echoes the current carousel.
- Booking today: Arketa embeds below the directory, split by session type (Privates, Duets), with URLs like `app.arketa.co/iframe/craftpilates/privates/by-service/<id>`.
  - Find out whether Arketa supports a privates embed or link filtered to one instructor. Arketa's help center has an MCP server at https://help.arketa.com/mcp; otherwise ask Arketa support.
  - If it does, "Book with [name]" loads that instructor's availability.
  - If not, "Book with [name]" scrolls to the Arketa embed and tells the client to choose that instructor.
- Later, when our own booking system replaces Arketa, the directory links straight to real availability.

## How we like to work

- Nothing goes on the live site without a preview and our OK.
- Until something launches on the website, Claude merges and deploys changes to the test Worker without asking (owners, Oct 30). Only putting a component on craftpilates.com (pasting a snippet into Showit) needs our OK.
- We aren't web developers. Explain Showit steps plainly.
- Keep the designer's look. Don't propose redesigning Showit pages.
- Maayan should be able to manage instructors entirely from the sheet, without opening this project.
- This repo is **public**. Never commit service account keys, sheet IDs paired with credentials, or raw instructor responses. Secrets live in the hosting provider's secret store.

## Decisions

Open decisions from the brief. Each has a proposal; none are confirmed yet. Update the status here when Craft Pilates confirms.

| Decision | Proposal | Status |
| --- | --- | --- |
| Where to host the components | Cloudflare Workers, same as Craft Apps (`studio-app` deploys with Wrangler and already signs in to Google with a service account in `worker/push.ts`). A Worker serves the embed script/iframe, a JSON API, and photos (R2). | Confirmed (Oct 29) |
| How data refreshes; how fast a hidden instructor disappears | A cron in the Worker reads the sheet every 5 minutes and caches the cleaned, client-safe list. Hiding takes effect within about 5 minutes. Owners: fine if it's free; speed isn't important. | Confirmed (Oct 29) |
| Field mapping from the form's columns | See **Instructor sheet mapping** below. | Specialty rule confirmed (Oct 29); chip wording to review before launch |
| Photo matching | Support both: filename by form email (or full name, Oct 30) first, then a photo link column in the row. Pro shoot photos override both. | Confirmed (Oct 29) |
| Short client-facing bio question | Yes, optional, 1–2 sentences, so cards aren't just tags. | Confirmed (Oct 29) |
| Can Arketa filter privates by instructor? | Yes per Arketa's help center: each team member has a "Private availability" direct link and embed code (Staff → Team → ⋯ → Embed). "Book with [name]" can open that instructor's link, stored per instructor (e.g. a sheet column). Need to confirm the link covers privates and duets. Source: https://help.arketa.com/appointments/availability/share-calendar | Decided (Oct 29): "Book with [name]" only scrolls to the page's Arketa calendar. Oct 30: owners asked for one embed, with each instructor's Arketa booking (privates and duets together) opening from the card. Checked live: `privates/by-service?host=<instructor>&location=<studio>` shows only that studio's Private/Duet and that instructor's times (`by-service/<service id>?host=` ignores the instructor). Oct 30, later: the panel has its own Private / Duet tabs (Private first), each linking straight to Arketa's calendar (`privates/by-service/<service id>/location?instructorId=<host or any>&locationId=<studio>`), which skips Arketa's service list (Duet first, no setting to reorder) and its "Select an instructor" step. Tabs an instructor doesn't teach are hidden using the undocumented widget API behind Arketa's own widget (`src/arketa.ts`, last good copy kept in KV; both tabs if it fails). Launched Oct 30 with the panel as the default (`data-booking="scroll"` brings back scrolling to the page's Arketa calendar); the owners take the Arketa calendars off the Showit pages. |
| Does the Showit plan support custom embed code? | Owners are on "Showit Annual". Showit's public docs don't tie the Embed Code element to a plan; confirm by checking the editor's add-element menu shows "Embed Code" (or the existing Arketa schedule embed on the site already proves it). | Likely yes, to confirm |

## How it's built

- `src/worker.ts`: the Cloudflare Worker. A cron every 5 minutes reads the sheet (`src/google.ts`, read-only service account), turns it into the client-safe list (`src/instructors.ts`) and stores it in KV (`DATA`), writing only when something changed (KV's free tier allows 1,000 writes a day).
- `src/widget/`: the embed. A script tag (not an iframe) that puts a `<craft-find-your-person>` element where it sits, rendered in a shadow root so Showit's styles and ours don't collide. A script tag rather than an iframe so it can use the brand fonts the Showit page already loads, and scroll the page to the Arketa calendar. Fills its Showit box (`height: 100%`), and switches to the phone layout by the box's width (container query).
- Look: follows the Mini Brand Book in Craft Apps (`brand/`): KK Topo names, Trio Grotesk Bold wide caps for chips, labels and the square chocolate CTA, Epilogue body, cream cards and mint tags. `data-theme` picks colors for the section it sits on: cream is the default: the privates pages' section is #fcf3e8 (owners, Oct 30, later; it was chocolate earlier that day), with brand-cream cards and a chocolate "Any availability" card; `chocolate` and `forest` exist too. The first preview used pill buttons and a serif and read as off-brand (owners, Oct 29).
- Fonts: the widget declares them on the page from the Worker's `/fonts/*.woff2`, served from KV and put there by the deploy workflow: KK Topo (OFL) from `fonts/`, Trio Grotesk (licensed, so never in this public repo) from the `TRIO_GROTESK_WOFF2_BASE64` secret, a Latin subset. Epilogue comes from Google Fonts.
- Deploy: merging to `main` deploys with GitHub Actions (`.github/workflows/deploy.yml`), which also finds or creates the KV namespace and sets the Worker's secrets from the repo's Actions secrets. PRs run typecheck and tests (`ci.yml`).
- `preview/sample.json`: made-up instructors for previews. Real instructor data never goes in this repo.
- `src/photos.ts`: each cron run lists the website-photos Drive folder (`PHOTOS_FOLDER_ID`) and copies new or changed photos into KV, served at `/photos/<id>-<version>.jpg` with a year's cache. Google resizes them (the Drive thumbnail at 900 px, asked for as JPEG with `-rj`, so iPhone HEIC photos work and PNGs aren't sent at several times the size, Nov 4; `PHOTO_VERSION` in the file name refetches every stored photo when that changes); cards crop them to one shape with CSS (`object-fit: cover`, biased to the top for faces). Which photo: a file named by form email or full name (as written in the form, any case or accents; owners' files are named by full name, Oct 30) in the folder's **Professional** subfolder (shoot photos), else one in the folder itself, else the row's "Photo link". A name two instructors share isn't matched. The folder can be in a shared drive. `/api/status` reports counts (images, named, matched, ready, folders, shortcuts), never file names. No photo: the studio's socks shot (`assets/placeholder.jpg`, bundled into the Worker and served at `/placeholder.jpg`; owners, Oct 30).
- Who's shown and in what order (owners, Nov 3: "sort by availability instead of alphabetical", chose soonest open time first; Nov 11: "if an instructor doesn't have availability on the Arketa schedule, we don't want to show them on the website"): only instructors with an open private or duet time at that studio in the next 14 days, soonest first; anyone with nothing (or not matched to Arketa) is left off (`bySoonest` in `src/availability.ts`). If the read is missing or stale, or nobody at the studio has a time (more likely a bad read), everyone shows alphabetically rather than an empty directory. Read every 15 minutes from the same undocumented widget API as the booking tabs (`availableDays`, then `availableTimes` per open day with `instructorId=any`, which lists every instructor's slots that day; about 50 requests a read), asked month by month since Arketa refuses a day range that spans two months (Nov 23: from the 17th every read failed and everyone showed), kept in KV (`arketaSoonest`) per studio. A failed read keeps the last good one; older than 6 hours, everyone shows again, alphabetically. The times aren't shown on cards. `/api/status` has `availabilityReadAt`.
- No calendar (now only seen while the availability read is down, since they have no times): an instructor on the site who isn't set up for privates or duets at that studio in Arketa gets a short panel saying they don't have times to book online and to email hello@craftpilates.com (owners, Oct 30).
- Sheet vs Arketa alerts (`src/alerts.ts`, `findMismatches` in `src/arketa.ts`; owners, Oct 30: usually a mistake to track down, needn't be fast, mustn't be silent). Each run compares who's on the site at each studio with Arketa's Private and Duet services there: on the site but not in Arketa (or in only one of the two), and in Arketa but not on the site. Each one, along with cards with no photo in the folder or no tags (owners, Oct 30), is emailed once it has lasted an hour, a reminder with everything still open goes out on Monday mornings, and a day of failing to read Arketa is emailed too. The "Send alerts now" GitHub action (`send-alerts.yml`) sends the whole list within 5 minutes, or says all agree. Sent through Resend from hello@craftpilates.com to `ALERT_EMAIL`, both secrets (`RESEND_API_KEY`, `ALERT_EMAIL`) set from the repo's Actions secrets; without them nothing is sent and it all goes out once they're set. `/api/status` has the count (`arketaMismatches`) and whether email is set up.
- Class schedule (owners, 14 Nov 2026; not live until they paste the snippet): replaces Arketa's schedule embed on /classes-park-slope and /classes-upper-west-side, which listed whole weeks (~11,000px) and loaded every full-size headshot (tens of MB). `src/widget/schedule.ts` (`<craft-class-schedule>`, `/class-schedule.js`, `data-location="park-slope|uws"`) looks like Arketa's embed (owners asked: Helvetica Neue, terracotta Sign Up/Waitlist, petite-caps day heading) with their changes: one day at a time with a Sun–Sat week bar, "Show More" adds the next day below and "Pick Another Day" scrolls back to the week bar; class type and instructor dropdowns list only what's on that studio's schedule; spots left only when 3 or fewer, and "N on waitlist", beside the button; lines "8:00 AM" / class / instructor / "Park Slope • 50 min"; View Details shows Arketa's class description and the instructor's bio with a small round photo; cancelled classes say "Canceled"; members-only classes are left off; Arketa events (Sound Bath Pilates, a $50 ticket bought on the same checkout page) show like classes (owners, 27 Nov 2026). Grows with the day (Showit's schedule section is auto-height and follows it). The page's "Take a class" links (Arketa `…/schedule?template=<class type id>`) are repointed once it loads, so they scroll up to the schedule with that class type picked. Data: `src/schedule.ts` reads Arketa's widget API `/schedule` 12 weeks ahead (3 to 5 s); `/api/schedule` answers at once from the last read (edge cache, else a KV copy the cron writes every 15 minutes) and re-reads in the background when it's over a minute old (`src/schedule-cache.ts`; owners, 14 Nov 2026: it took about 5 s to appear); photos: `src/schedule-photos.ts` shrinks each Arketa headshot once to 120 px with the Images binding into KV (`/schedule-photos/<id>.jpg`). Sign Up opens `app.arketa.co/craftpilates/schedule/checkout/<class id>`. Preview: `node scripts/preview-schedule.mjs` (live data inlined).
- Prices and banner (owners, 11 Dec 2026: "easily update other parts of our website, especially our prices, which could be updated for a sale, and the announcement banner"; not live until they paste the snippets): embeds that copy Showit's static pricing site canvases (Park Slope / UWS group classes, Park Slope / UWS privates, Sound Bath; each canvas is reused on several pages, so it's one embed per canvas) and the announcement bar at the very top of every page, above the header (owners, 12 Dec 2026: the rust strip with cream letter-spaced capitals that last said "Try our new app!" in November; 40 px on desktop; not the intro-offer strip under the hero, which stays static in Showit). The owners edit the Google Sheet "Craft website: prices and banner" (`CONTENT_SHEET_ID` in `wrangler.jsonc`, shared with the service account as Viewer; its id alone gives no access): a Prices tab (one row per price; rows with the same Group heading in a row are one group; Sale lines and link replace the usual ones from Sale starts to Sale ends, New York days, both included; *stars* for italics; Hide) and a Banner tab (Message, Link, Starts, Ends, Hide; undated row = every day; a dated row that's running wins, latest start first; nothing running = no bar). The cron reads it every 5 minutes into KV (`content`; an empty Prices tab or a failed read keeps the last copy, `/api/status` `content`); which sale or banner runs is worked out per request (1-minute cache). Before the first read, and in previews, it shows `src/content-defaults.ts`, the site as it was on 11 Dec. `src/content.ts`, `src/widget/pricing.ts` (`/pricing.js`, `data-set`; laid out on Showit's 1200 px desktop and 320 px mobile canvases, measured from the live canvases, within about 10 px), `src/widget/banner.ts` (`/banner.js`, which the Worker serves with today's message at its top, `self.__craftBanner`, max-age 60; with nothing running it hides its whole Showit canvas, `closest('.sb')`), `/api/prices?set=`, `/api/banner`. Both use the page's own `TrioGroteskBold`. The pricing canvases are set to auto height so a new price grows them (`growShowitSection`). On phones the live Park Slope and UWS canvases hide the 12x and 16x memberships (the space is there, the prices aren't): the embed shows all four. Side-by-side screenshots: project files `craft-website/pricing-banner/`.
- Showit steps (Oct 30): the owners' doc "Find Your Person: Showit setup" (https://claude.ai/artifact/JPAvsZq9RfXDA6raEKdtJk). One Embed Code box per privates page with `<script src="https://craft-website.craftpilates.workers.dev/find-your-person.js" data-location="park-slope|uws">`, desktop W 1000 × H 620, mobile W 360 × H 640; hide the old carousel rather than delete it. Not on the live site until the owners OK the preview and chip wording.

## Instructor sheet mapping

Sheet: the "Form Responses 1" tab of "Craft Pilates Instructor Questionnaire (Responses)" (28 responses on Oct 29, 2026; 21 said yes to privates). Column headers are matched by their text, not position, so reordering or adding columns doesn't break anything.

**Published (client-safe):**

| Form column | On the website |
| --- | --- |
| Your name | First name, with last initial only if two instructors share a first name (same rule as the studio app) |
| How many years have you taught Pilates? | "N years teaching", only from 3 years (owners, Oct 30: less is left off). Answers are free text ("2.5", "Two years", "<1", "10 yrs"), so the number is parsed; anything unparseable is left off the card and reported to staff |
| Where did you complete your Pilates certification? | Shown as written under a "Certification" label, only under "More about [name]" (owners, Oct 30: a bare studio name on the card was confusing) |
| For each client area… [17 areas] | Specialty tags and filter chips (rule and grouping below) |
| *New:* location for privates (form question) | Which privates page they appear on (Park Slope, UWS, or both) |
| *New:* short bio (optional form question) | 1–2 sentence bio on the card |

**Used but never shown:** Timestamp (latest response wins), Email Address (match key for duplicates and photos), "Are you currently interested in taking private clients at Craft?" (only "Yes" appears on the site; "Not currently" is hidden).

**Never published:** equipment, "If you selected other", the three free-text answers about other conditions, additional training, and matching notes. These are staff-only.

**Columns staff add to the sheet (right of the form columns):** Hide from website (checkbox), Photo link (only when the photo can't be matched by email), Arketa booking link (optional, only for someone the site can't match: instructors are matched to Arketa automatically by the name its booking pages show, full name or first name with or without the last initial, unique on both sides; owners, Oct 30: no links to paste. `/api/status` warns about anyone unmatched, whose Book opens the studio's page).

**Client areas → specialties.** Each of the 17 areas is a checkbox grid: Interested / Have taught a few / Have substantial experience / Completed relevant training / Have not taught yet. Rule: an instructor gets a specialty with any teaching experience or *completed training* in it: *have taught a few clients*, *substantial experience* or *completed training* (owners, Oct 30; on Oct 29 "a few clients" didn't count). "Interested" and "have not taught yet" don't. Proposed grouping into 8 public chips so filters fit a fixed-height box:

- Beginners — Beginners or returning after a break
- Strength & athletic — Strength and athletic performance
- Pregnancy & postpartum — Pregnancy; Postpartum
- Older adults & bone health — Older adults, balance and mobility; Low bone density, including osteoporosis
- Teens — Teens
- Back pain — Sciatica; Herniated or bulging discs; Other back injuries or persistent back pain; Scoliosis
- Injury & surgery recovery — Returning after injury…; Shoulder, hip or knee injuries; Returning after surgery or joint replacement; Arthritis and other joint conditions; Hypermobility and joint stability
- Neurological conditions — Neurological conditions affecting movement or balance

Closed cards are all one height (no scrolling inside a card) and show up to 3 lines of tags; when more don't fit, a "+N more" tag opens the full list and "Show fewer" closes it (owners, Oct 30: hidden tags behind "More about" were confusing, and cards sized to all their tags looked odd). "More about" shows every tag too. Chip wording and the rule need the owners' OK before launch (they're public claims). A chip only shows when someone at that studio has it right now (owners, Oct 29; `offeredSpecialties`). Chips and tags run in the order of `SPECIALTIES`: the specific focuses first, Beginners last (owners, Oct 30: lead with something more specific). The chips sit under an "Instructor focus" label; once one is picked it shows "3 of 8 instructors", the matching instructors lead the row and "Any availability" moves to its end, so on a phone the change is plain to see, and the chip row stays where it was (owners, Oct 30).
