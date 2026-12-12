# Papa Angel is turning 80

A small public site for a family 80th birthday: Papa Angel, Friday March 5 – Sunday
March 7, 2027. Many visitors are older relatives on phones, opening a link from a group
chat: keep text big and readable, contrast high and tap targets large. English only.

Hosted on Vercel (free tier, `*.vercel.app`). The repository is **public**.

## Read first

- `AGENTS.md`: this project runs a recent Next.js (App Router, Cache Components). Check
  the bundled docs in `node_modules/next/dist/docs/` before using an API from memory.
- `src/config/event.ts`: every fact about the event (dates, time zone, venue, contact).

## Workflow

- Tracker: GitHub Issues on `ld-amaya/angelBirthday`.
- Branches: `issue-<N>` off `develop`. PRs go into `develop` and are squash-merged.
- Commits: `#<N>: short description`, nothing after it. No Claude attribution anywhere
  (no `Co-Authored-By` trailer, no "Generated with Claude Code" line in PRs).
- `main` is production. Never merge into `main`, deploy to production or change production
  settings without Lou's explicit words naming that action.
- GitHub's default branch is `develop`. `main` doesn't exist yet: it is created only when
  Lou says to go live. In Vercel the production branch must be set to `main`; `develop`
  deploys as a preview (staging).
- Screenshots for PRs (phone and wide) go on the `screenshots` branch, never a ticket branch.
- Stage files by name; never `git add -A` / `git add .`.

## Full check

```sh
npm run check   # lint + format:check + typecheck + unit tests
npm run build
```

CI (`.github/workflows/check.yml`) runs both on pushes to `develop` and on PRs to `develop`
or `main`.

### How things are tested

- Pure logic in `src/lib/` and `src/config/`: Vitest unit tests next to each file.
- Route handlers: Vitest calls the exported handler (e.g. `GET()`) directly and checks
  status, headers and body. No server, no network.
- From #2, the Google Sheets client is mocked in tests; tests never touch a real Sheet.

## Privacy

- Guest names and phone numbers live only in the Google Sheet (ticket #2). Never in the
  repo, logs, fixtures, tests or screenshots. Tests and demo data use fictional people.
- Lou's contact number, (408) 981-7151, is published on the page on purpose (Lou asked).
  Don't flag or remove it. Tests still use fictional numbers.
- Screenshots of this page may show the real cropped photo and Lou's number (both public
  by design), but never guest data from the Sheet: sign-up screenshots use fictional
  guests.
- Only the cropped photo (head to knees) is published. Papa Angel's socks/feet must never
  show on the page. The uncropped original must never be copied into the repo.
- `assets/` (source photos) and `mockups/` (design files) are local-only and gitignored.
- No secrets in the repo. Document environment variables in `.env.example`.

## Code layout

- `src/config/` – event facts and site URL. Change things here, not in components.
- `src/lib/` – pure logic (countdown, `.ics`, Google Calendar link) with Vitest tests next
  to each file (`*.test.ts`).
- `src/components/` – React components. Only the countdown is a client component; it reads
  the clock after mount so server and browser HTML match.
- `src/app/` – the page, layout, the `.ics` route and the link-preview image.
- Plain global CSS (`src/app/globals.css`), no UI kit, no state library. Phone first; the
  wide layout starts at 900px.

## Changing event details

All event facts live in `src/config/event.ts`. When the venue, dates or details change:

1. Edit `src/config/event.ts`.
2. Bump `calendar.sequence` by 1 and set `calendar.stamp` to now, so calendars that
   re-import the `.ics` file update the existing entry instead of adding a second one.
3. Run `npm run images` to regenerate the link-preview image
   (`src/app/opengraph-image.jpg`) and its alt text (`opengraph-image.alt.txt`), which
   are generated from the config. The same script rebuilds `public/papa-angel-cropped.jpg`
   and `src/app/apple-icon.png` from `assets/papa-angel-cropped.jpg` (it needs the
   local-only photo and network access for fonts) and strips photo metadata.
4. Commit the regenerated files with the change.

## Hygiene

- The project syncs with iCloud, which leaves copies named `<file> 2.<ext>`. Never edit or
  commit them; before blaming a branch for a failed check, see whether every error is in a
  " 2" file. Check `git diff --cached --name-only` before each commit.
