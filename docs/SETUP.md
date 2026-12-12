# Setting up sign-ups

Sign-ups are saved to a Google Sheet that only you can see. The site doesn't talk to
Google directly: a small Google Apps Script attached to the Sheet
([`docs/apps-script/Code.gs`](apps-script/Code.gs)) receives each answer and writes
it. It updates the guest's row when they change their answer, and stores every value
as plain text.

This is already done for the live Sheet. The steps below are for setting it up
again (a new Sheet, or a lost script).

## 1. The Sheet

1. Create a Google Sheet named **Papa Angel 80 - RSVPs**.
2. Rename the first tab to **RSVPs** and put these headers in row 1, A to G:
   `When`, `Updated`, `Name`, `Coming`, `How many`, `Phone`, `ID`.
   Don't rename the tab or reorder the columns later; sorting and filtering are fine.
3. Add a tab named **Summary** with labels in column A and formulas in column B:

   | A               | B                                   |
   | --------------- | ----------------------------------- |
   | People coming   | `=SUMIF(RSVPs!D:D,"Yes",RSVPs!E:E)` |
   | Families coming | `=COUNTIF(RSVPs!D:D,"Yes")`         |
   | Can't make it   | `=COUNTIF(RSVPs!D:D,"No")`          |
   | Total replies   | `=COUNTA(RSVPs!G2:G)`               |

## 2. The script

1. In the Sheet: **Extensions → Apps Script**.
2. Replace everything in `Code.gs` with the contents of `docs/apps-script/Code.gs`
   and save.
3. **Deploy → New deployment**. Click the gear next to "Select type" and choose
   **Web app**. Set **Execute as: Me** and **Who has access: Anyone**. Click
   **Deploy**.
4. Google asks you to authorise the script: choose your account, then **Advanced →
   Go to … (unsafe) → Allow**. ("Unsafe" only means Google hasn't reviewed your own
   script.)
5. Copy the **Web app URL**; it ends in `/exec`. Keep it private: anyone with it can
   add rows to the Sheet. Never put it in the repository.

**Changing the script later:** paste the new code, save, then **Deploy → Manage
deployments → (pencil) Edit → Version: New version → Deploy**. That keeps the same
URL. A "New deployment" would make a new URL, which you'd have to put in Vercel again.

## 3. Give the site the address

Vercel → the project → **Settings → Environment Variables** → add `APPS_SCRIPT_URL`
with the `/exec` URL, for **Production only**. Then redeploy the site.

Production only, on purpose: preview deployments (the `develop` branch) must never
write to the real Sheet, so there the form answers "sign-up isn't open yet". Locally,
`npm run dev` keeps sign-ups in memory only (they vanish on restart).

Also set `SITE_URL` (the site's public address, e.g. `https://papa-angel-80.vercel.app`)
for **Production only**.
