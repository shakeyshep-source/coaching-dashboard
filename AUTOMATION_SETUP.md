# Automation setup — one-time steps

The pipeline now runs in GitHub Actions twice each morning, so the
laptop never needs to be open again. Three things need doing once to
switch it on, plus one clean-up.

## 1. Add the Garmin token secret (5 min, on the laptop)

```bash
cd ~/coaching-dashboard   # wherever the repo lives on the laptop
bash export_garmin_tokens.sh
```

Copy the long output line, then on GitHub:
**Settings → Secrets and variables → Actions → New repository secret**
- Name: `GARMIN_TOKENS_B64`
- Value: the pasted line

The token lasts about a year. If the daily Action starts failing with
Garmin auth errors, run the script again and update the secret.

To test immediately: **Actions tab → Daily data pull → Run workflow.**

## 2. Create the weekly review response form (10 min)

Create one more Google Form, exactly like the existing three, called
e.g. **"Weekly review response"**, with these questions (titles must
match exactly — the pipeline parses the sheet by column name):

| Question title | Type |
|---|---|
| `Review date` | Date — advisory only; responses are matched by submission time, so a wrong date costs nothing |
| `Decision` | Multiple choice: `Approve` / `Amend` / `Reject` |
| `Thoughts` | Paragraph — your reasoning, amendments, anything the coach should factor in |

Then:
1. Link it to a response spreadsheet (Responses → link to Sheets).
2. Share the spreadsheet as **"Anyone with the link can view"** (same
   as the other three).
3. Send Claude (or edit yourself) two things:
   - the spreadsheet ID → goes in `REVIEW_RESPONSE_SHEET_ID` in
     `sheets_pull.py`
   - the form's fill-in URL → goes in `REVIEW_FORM_URL` near the top of
     the script in `index.html` (so the Coach tab's "Respond" button
     works from your phone)

How decisions behave:
- **Approve** → next pipeline run merges the proposed sessions into the
  live plan.
- **Amend** → your thoughts are attached to the proposal; the next
  weekly coach session revises it (or ask Claude any time to revise it
  sooner).
- **Reject** → proposal archived, plan untouched.

## 3. Add the Claude token for the weekly coach session (5 min)

The Sunday-evening review runs as a Claude Code session inside GitHub
Actions. It authenticates with your existing Claude subscription — no
API billing. On the laptop (or anywhere the Claude Code CLI is
installed and logged in):

```bash
claude setup-token
```

Copy the token it prints into a new repository secret named
`CLAUDE_CODE_OAUTH_TOKEN` (same place as step 1).

(Alternative: create an Anthropic API key instead and store it as
`ANTHROPIC_API_KEY` — the workflow accepts either.)

### If the subscription lapses or is paused

`CLAUDE_CODE_OAUTH_TOKEN` is only valid while the Claude subscription is
active. Pause the subscription and every coach run fails the moment it
starts, with:

> Your organization has disabled Claude subscription access for Claude
> Code · Use an Anthropic API key instead

This happened on 11 Sep 2026 and cost two days of replies. Two things
to know:

- **The data pipeline is unaffected.** Garmin, weather, forms and every
  derived layer are plain Python — the dashboard keeps updating. Only
  the weekly review and the mid-week replies stop.
- **The fix is one secret.** Add `ANTHROPIC_API_KEY` from
  [platform.claude.com](https://platform.claude.com) — a Console
  account, which is separate from a claude.ai subscription and is
  billed per token. Both workflows prefer it over the OAuth token when
  both are set, so there is nothing to delete first, and removing it
  again restores the subscription path if the subscription comes back.

Set a workspace spend limit in the Console if you go that route. As a
rough guide at one weekly review plus four or five mid-week replies,
expect single-figure to low-double-figure dollars a month — the flat
subscription is usually the better deal if you also run Claude Code
interactively, since a single building session can cost more than a
week of automated coach runs.

To test: **Actions tab → Weekly coach review → Run workflow** — a
review + (if warranted) a proposal should appear on the Coach tab a few
minutes later.

### The race log is a separate form — remember it exists

On 20 Sep 2026 the Cheltenham result did not appear, and the pull said:

```
Pulling race log...
  race log: first tab - 0 row(s), 0 with a usable date
```

Nothing was broken. The sheet was linked correctly and had its headers;
there had simply never been a submission, because the race log is its
own form and it was the first race since the system was built. What had
been submitted that evening was the *weekly review* form. Four forms is
easy to lose track of.

So if a result is missing, check in this order:

1. **Was the race form actually submitted?** Open the sheet — headers
   but no rows means no submission, not a fault.
2. **Did a sync run since?** The race sheet has no Apps Script trigger,
   so a submission waits for the hourly backstop rather than firing the
   pipeline within a minute. Adding the trigger (step 6) fixes that.
3. **Column titles.** The parser reads by name: `Date`, `Race name`,
   `Distance`, `Time minutes`, `Time seconds`, `Tapered for this race`,
   `Conditions normal`, `Standalone max effort race`, `Notes`. A
   mismatch fails silently — the row is skipped, not reported.
4. **Tabs.** If a form is ever relinked, Google freezes the old tab and
   starts a new one, and the export keeps reading the empty original.
   Pin `RACE_LOG_GID` if that happens.

Note the time is entered as **minutes and seconds, not hours** — 1:21:03
is 81 and 3.

**Distance** can be typed naturally — `4 miles`, `5m`, `10k`, `21.0975`,
`half marathon`. A bare number is read as kilometres. If it can't be
read, the sync now prints a warning rather than quietly dropping the
race from the predictor, which is what happened to Sharpness 4.

## 4. Merge this branch to `main`

Scheduled GitHub Actions only run from the default branch, and the
weekly coach review reads/writes `main`. Merge
`claude/review-previous-dashboard-802lfc` → `main` to go live.

## Google Forms — publish them, and keep the links here

A Google Form must be **published** before anyone, including its owner,
can submit. An unpublished form answers its responder link with
"We're sorry. This document is not published." — which is exactly how
two weeks of daily logs went missing: the entries were never rejected,
they were never submittable. If a form ever stops accepting entries,
check Publish first.

Responder links currently wired into `index.html`:

| Form | Where it appears | Link |
|---|---|---|
| Daily running log | Hero "Log today's session" + header | `/forms/d/e/1FAIpQLSe7Bnpz45kG…/viewform` |
| Weekly review response | Coach tab "Respond" | `/forms/d/e/1FAIpQLSelVvuccMxI…/viewform` |
| Training plan entry | Header | `/forms/d/e/1FAIpQLSfnpMureLGU…/viewform` |
| Race Result Log | Header | `/forms/d/e/1FAIpQLSeyiW4JbXtw…/viewform` |

Note these are the `/forms/d/e/<responder-id>/viewform` links from each
form's Send dialog — **not** the `/forms/d/<file-id>/` editing URL, which
only works for the owner and not as a responder link.

## 6. Make form submissions trigger the pipeline instantly (10 min)

Without this, a form entry waits for the next scheduled run — and
scheduled runs on this repo have arrived up to 2.5 hours late. With it,
submitting a form fires the pipeline within about a minute, so a query
on the weekly review is answered while you are still thinking about it.

**a. Create a token GitHub will accept.**
On GitHub: **Settings → Developer settings → Personal access tokens →
Fine-grained tokens → Generate new token**
- Repository access: **Only select repositories** → `coaching-dashboard`
- Repository permissions: **Contents → Read and write**
  (that is what the dispatch endpoint requires; nothing else is needed)
- Expiry: whatever you are comfortable re-doing — 1 year is fine

Copy the token now; GitHub won't show it again.

**b. Add the script to a responses spreadsheet.**
Each form has its **own** spreadsheet, so this is done per sheet. Start
with the weekly review response one — that is the query-and-reply loop
this exists for:

| Form | Responses spreadsheet |
|---|---|
| **Weekly review response** | `1KGrx82VLztRawTzt1DDVpsCgPok9eXYp3dXK1VOk5Ck` |
| Daily running log | `1eqsg4m9zmA6kKIfvpNjlZ1kuaFABcgm-JWsC7ErA2g4` |
| Training plan entry | `1GJ4PkSXBRT6wBY6mLX3pBIu9PCQWzVW1G6i4JXxsgIc` |
| Race result log | `14vCnLI1wYWep2FAyTotvdp2-wgsWawE_B19aE-oPNAI` |

Open it at `https://docs.google.com/spreadsheets/d/<id>/edit` (or from
the form: **Responses → the green Sheets icon**), then
**Extensions → Apps Script**. Delete the placeholder code, paste the
contents of `form_submit_trigger.gs` from this repo, and save.

**c. Give the script the token.**
In the Apps Script editor: **Project Settings (gear) → Script
Properties → Add script property**
- Property: `GH_TOKEN`
- Value: the token from step (a)

The token lives in the script's own properties, not in the code — so it
is never in a file, and never in this repo.

**d. Wire it to form submissions.**
In the Apps Script editor: **Triggers (clock icon) → Add trigger**
- Function: `onFormSubmitNudgeGitHub`
- Event source: **From spreadsheet**
- Event type: **On form submit**

Google will ask you to authorise the script — it is your own script on
your own sheet, so approve it.

**e. Test.** Submit that form, then watch the **Actions** tab: a
**Form response** run should appear within a minute.

**f. Repeat (b)–(d) for the other three sheets if you want.** Same
script, same token, same trigger — about two minutes each. Doing the
daily log one means a logged session shows on the dashboard straight
away instead of at the next pull. The review response sheet is the only
one that actually needs it; the rest are convenience.

If the trigger ever breaks, nothing is lost: the same workflow also
runs hourly through the day as a backstop, and the morning pull catches
anything the hourly missed.

## 7. Make the Sunday review arrive on time (3 min)

GitHub's own schedule on this repo runs 3–4 hours late: the review meant
for 13:40 on 20 Sep started at 17:26, and on 27 Sep neither Sunday slot
had fired by 17:24. The data was never the hold-up — the long run is in
by lunchtime. Google's timers are reliable to about 15 minutes, and the
script already holds the token, so Google fires it instead.

In the **weekly review response** spreadsheet's Apps Script editor (the
one from step 6):

1. Re-paste `form_submit_trigger.gs` from this repo — it now has a
   `sundayReviewNudge` function alongside the form one. Save. The
   existing form trigger keeps working; its function name is unchanged.
2. **Triggers (clock icon) → Add trigger**
   - Function: `sundayReviewNudge`
   - Event source: **Time-driven**
   - Type: **Week timer** → **Every Sunday** → **1pm to 2pm**
3. Save. No new token, no new permission — same script property.

GitHub's two Sunday slots stay as backstops. The review checks whether
today's already exists before doing anything, so whichever arrives
second does nothing.

## 8. Make the morning pull arrive on time (3 min)

GitHub's schedule has been starting the early pull hours late (31 Oct:
the ~03:30 slot ran at 09:50), so the dashboard was stale first thing.
Same fix as step 7.

In the **weekly review response** spreadsheet's Apps Script editor:

1. Re-paste `form_submit_trigger.gs` from this repo — it now has a
   `dailyPullNudge` function as well. Save. Existing triggers keep
   working.
2. **Triggers (clock icon) → Add trigger**
   - Function: `dailyPullNudge`
   - Event source: **Time-driven**
   - Type: **Day timer** → **6am to 7am**
3. Save. Same token, same script property, nothing new to grant.

GitHub's three daily slots stay as backstops. Runs share one queue, so
a late cron arriving while a pull is running waits its turn.

**Status, 4 Dec 2026: this trigger was never firing** — no pull that
week came from it, and on 4 Dec the only morning pull ran at 04:38,
before the watch had synced, so HRV and sleep were missing until a
manual run. Two things now cover it:

- **Self-healing (in the repo, nothing to set up):** the hourly
  Form response run checks between 06:00 and 13:00 UK whether last
  night's HRV and sleep have landed, and if not it does the Garmin pull
  itself. So the dashboard fills in within about an hour of the watch
  syncing, whatever GitHub's crons do.
- **This step is still worth doing**, but set the Day timer to
  **7am to 8am**, not 6–7: after you are up and the watch has synced,
  so the first pull of the day gets the whole night.

## 9. Garmin official Personal API key (done 30 Oct 2026)

`GARMIN_API_KEY` (Actions secret) is the personal key from Garmin
Connect → Settings → Personal API Key. **It expires 30 Oct 2027.**
Before then: delete it there, generate a new one, and paste it over the
secret (Garmin shows a key only once). Since 6 Nov 2026 it is the
primary Garmin route (`garmin_pull.py` via `garmin_official.py`); if it
lapses, the pull falls back to the old login (`GARMIN_TOKENS_B64`) and
carries on, so an expired key shows as a log line, not a blank dashboard.
The old login still supplies VO2 max and Garmin's training status/ACWR,
so `GARMIN_TOKENS_B64` (renew roughly yearly) is still needed too.

## 5. Retire the laptop cron

Once the first cloud run has committed successfully (check the Actions
tab), remove the crontab entry on the laptop:

```bash
crontab -e   # delete the run_all.py line
```

Leaving it on won't corrupt anything (both sides pull/rebase), but two
writers is pointless noise.

## What runs when (all times UK)

| When | What |
|---|---|
| Within ~1 min of any form submission | Forms sync, decision applied, and any query on the review answered |
| Hourly, 06:00–22:00 | Backstop for the above, in case the Apps Script trigger fails |
| ~07:15 daily | Full data pull (Garmin + weather). Fired by the Apps Script day timer (step 8, 7–8am); GitHub's slots are backstops |
| hourly 06–13 | If last night's HRV/sleep is still missing, the Form response run pulls Garmin itself |
| ~11:30 daily | Catch-up pull (late watch sync, morning form entries) |
| Sunday ~13:40 | Claude coach session: weekly review + plan proposal. Fired by the Apps Script timer (step 7); GitHub's own slots are late backstops |

Approving a proposal applies it on the next run — which, with step 6 in
place, is roughly a minute after you submit the form, not the next
morning.
