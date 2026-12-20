# Spotlight Highlights | Action search study

This version tests when an interface highlight helps someone find an action and when it draws them to the wrong one. The hosted version uses Vercel and Supabase. The local version runs on port 4175 with a separate SQLite database and researcher code. Neither version imports data from the other.

## Remote study

1. Deploy this repository as a Vercel project using the included `vercel.json`. The static client lives in `public/`. The Node function at `api/study.js` handles requests. Use the production domain consistently so participants can resume in the same browser.
2. Connect a dedicated Supabase project to **Production** using the [Vercel Marketplace integration](https://supabase.com/docs/guides/integrations/vercel-marketplace). Choose Singapore for proximity to the function if suitable for your study. Supply the pooled PostgreSQL connection as `POSTGRES_URL` or `DATABASE_URL`. The database owner must be able to create the private `spotlight` schema. Leave it out of the exposed Data API schemas.
3. Set a sensitive Production environment variable named `SPOTLIGHT_RESEARCHER_CODE` to a unique random value of at least 24 characters. Keep a private copy in a password manager. Keep credentials out of source control and browser code. Redeploy after changing environment variables.
4. Open the production root in a signed-out browser. The welcome screen requires a working storage connection. The first check initializes `spotlight.sessions` with row-level security and consumes no assignment. Verify **สำหรับผู้วิจัย** opens with your hosted code and check the initial session counts. Use **ออกจากหน้าผล** when finished.
5. To try the study without saving anything, append `/?preview` to the domain. For a measured pilot, use a separate database. Before recruitment, confirm your consent wording, research contact, data retention, and storage region with your course supervisor.
6. Share only the plain production URL with participants. Ask them to complete the study once in a single tab on a laptop or desktop using the same mouse or trackpad throughout. The link is open to anyone who receives it. The app does not verify identity or prevent repeat participation across browsers.

The browser measures each search before the network save. Practice is unsaved. **เริ่มการทดลอง** reserves an assignment. Each completed search and rating page is saved server-side. If a save fails, keep the tab open and use **Retry**. Returning to the same address and browser resumes from the last saved step. **ยุติการทดลอง → ถอนตัว** clears responses and releases the assignment. Previously exported files and backups are separate copies.

Use **สำหรับผู้วิจัย** for the dashboard, **ข้อมูลรายข้อ (CSV)** and **ข้อมูลสรุป (CSV)**. Keep exports private. Use `npm ci` followed by `npm test` for local SQLite and embedded PostgreSQL tests. The tests need no cloud credentials.

The database client verifies Supabase's TLS certificate using the public [Supabase Root 2021 CA](https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt) in `lib/supabase-ca.crt`. Update this file and redeploy if Supabase rotates its CA or before it expires on 26 April 2031.

## Local study

1. Extract the ZIP if needed. On Windows, double-click **Start Spotlight.cmd**. Alternatively, from this directory run `node server.js` with Node.js 22.14 or newer. No dependency installation or internet connection is required. Node 22 may print an experimental SQLite notice. Keep the server open during the study.
2. Use [Preview](http://127.0.0.1:4175/?preview) to try the flow without saving responses or consuming an assignment. Select **เปรียบเทียบทั้ง 5 รูปแบบ** below the consent section to switch among the five designs for one fixed task. Keep this comparison away from participants. Refreshing Preview starts it over.
3. Use [the participant page](http://127.0.0.1:4175/) for real sessions. Check for **40 ข้อ** and no Preview badge. Use one browser tab and the same computer, mouse, display settings, browser zoom and window size for all participants. Both links are local to the server computer.
4. Have the participant read the consent and complete five unsaved practice searches. The **เริ่มการทดลอง** button creates the coded participant record and reserves an order. Each new task displays a prompt before the participant clicks the central **เริ่ม** button. The participant must eventually select the requested action. There are four rounds of ten tasks with self-paced breaks, followed by five optional rating forms and a debrief. Participants may submit forms with blanks. Completion requires advancing through all five forms.
5. The server saves each completed search and each submitted survey page. To resume, reopen the same URL in the same browser profile. Do not give a previous participant’s unfinished task to a new person. Closing the tab leaves a partial session. **ยุติการทดลอง → ถอนตัว** clears that session’s responses from current results and releases its assignment. Earlier exports and backups are separate copies.
6. After the debrief, select **กลับหน้าแรก**. Choose **สำหรับผู้วิจัย**, open `data/researcher-code.txt` on this computer, and enter that code. The dashboard has completed-session metrics, a count of assigned and completed sequences, and **ข้อมูลรายข้อ (CSV)** and **ข้อมูลสรุป (CSV)**. Exit before returning the screen to a participant.
7. To back up the study, stop the server and copy the entire `data` directory. The new database is `data/highlights.sqlite`. The access code protects dashboard access only. Keep local files and any exports private. The application ZIP excludes all data and codes.

Before recruiting, review your course’s consent, contact, accessibility, withdrawal and data retention requirements. Pilot the display on the study device and check that the low-strength cue is discernible but subtler than the high-strength cue. The displayed 5–10 minute estimate includes practice and ratings. Preview does not retain pilot measurements. To keep measured pilot data separate, run a separate extracted copy with the other Highlights server stopped.

## Conditions

The ordinary icon background is a muted red with OKLCH hue 25°. Only the background of one small icon changes in highlighted trials. Action labels, button dimensions, icon sizes and background remain constant. The target is defined by the text prompt. The same action can be highlighted on one trial and unhighlighted on another.

| Code | Strength | Separation | What changes |
| --- | --- | ---: | --- |
| A | None | 0° | All 16 icon backgrounds are the same |
| B | Low | 30° | The requested action is orange |
| C | Low | 30° | A different action is orange |
| D | High | 180° | The requested action is cyan |
| E | High | 180° | A different action is cyan |

The pilot settings use OKLCH lightness 68% and chroma 0.115. The three angles are 25°, 55° and 205°. Browsers without OKLCH use rounded sRGB values #D67B74, #CE844F and #09ACBA. These are hue separations. They do not measure WCAG luminance contrast or guarantee equal perceived brightness across displays and observers. The low and high separations use different hues, so generalize cautiously beyond the tested colors. The task measures search behavior, not a diagnosis of color vision.

## Randomization and counterbalancing

Every participant sees each condition eight times, twice in every round. Across the 40 tasks there are 8 baseline, 16 target-highlight and 16 distractor-highlight trials. The participant sees the round and task number, with no cue to the condition type. Every five-trial set contains all five conditions. Conditions, targets and target positions never repeat on consecutive trials.

A five-condition Williams design uses ten starting orders, including reverse directions. Each group of ten assigned sessions shares a randomly generated schedule of eight distinct five-trial sets. The app rotates and reflects the schedule across the ten assignments. At every trial position in a full group, each condition appears twice. Within each five-trial set, each ordered pair of distinct conditions occurs twice across the group. Transitions across set boundaries are constrained to avoid repeats but need not be exactly balanced. The opening five letters identify the assignment and the order of the five post-study rating examples.

A group of ten completed assignments provides full position balance. This is a property of the schedule, not a sample size recommendation. With twelve participants, two begin the next group. They still receive the same number of trials of each type. Check the dashboard for missing or incomplete assignments. Active sessions keep their assignments across restarts. Withdrawals free their slot.

Each condition contains eight different target actions selected from eight approximately length-matched pairs. Each of the sixteen actions is a target two or three times overall. Positions are randomized under constraints. Each condition has two targets per row and per column, with equal counts in each combination of near and far horizontal and vertical offsets from the center. The low and high irrelevant conditions use reflected sets of target/distractor locations, preserving the distribution of distances between them. Non-target labels are shuffled. Layouts are saved on session creation.

## Post-study questionnaire

In preview, **ข้ามไปที่แบบประเมิน** opens the questionnaire directly without creating a session or saving data. For live participants the questionnaire opens after all 40 tasks. Pages 2–5 have a **ย้อนกลับ** button. Moving either way saves the choices on the page being left, including any skipped questions. The latest unsubmitted page remains a draft until the participant advances. Revisiting a page updates the existing rating for that design. **จบการทดลอง** on the last page finalizes the responses.

Each of the five designs shows a fixed example with **Export** as the requested action. Participants can answer four optional questions per design, for up to 20 ratings. Each question uses 1 (ไม่เลย) through 5 (มากที่สุด).

| Summary CSV field | Question |
| --- | --- |
| ease | การหาปุ่มที่ระบุในโจทย์ง่ายแค่ไหน |
| comfort | คุณมองหน้าจอรูปแบบนี้แล้วรู้สึกสบายตาแค่ไหน |
| appeal | โดยรวมแล้ว คุณคิดว่าหน้าจอนี้มีความสวยงามมากน้อยเพียงใด |
| distraction | การใช้สีในรูปแบบนี้รบกวนสมาธิของคุณแค่ไหน |

Higher scores indicate more of each attribute. A 5 for ease means the participant found the button very easy to locate. A blank score can indicate a skipped item, an unsubmitted page or a question absent from that version.

## Participant timing chart

In the researcher dashboard, **เวลาค้นหารายบุคคล** plots one median completion time per completed session and condition, in milliseconds. A–E are the five designs in code order, independent of the order participants saw. Teal lines show individual sessions and purple diamonds show the group median. Every recorded time contributes, including flagged trials. An entirely missing time leaves a gap.

Use **มุมมอง** to see all lines together, compare separate plots on a common scale, or highlight one ID. **บันทึกกราฟ (PNG)** saves the current view locally. The expandable table gives the exact values. Individual views and panels contain session IDs, so keep those exports private.

## CSV guide

The dashboard defaults to Thai headers and category labels. Choose **อังกฤษ** under **ภาษาในไฟล์** to export the original column names documented below for analysis. Action names remain in English in both formats. Both files contain partial and completed sessions. Filter by **status = complete** for a complete-session analysis. Incomplete survey responses produce blank scores. Use **participant** to link repeated observations. Twelve participants yield 480 trial rows and 60 summary rows, with 12 independent participants.

### Trials CSV

One row per completed task. **study** is highlight-v4 for the five-point questionnaire asking about ease. **cohort** identifies the schedule group, **order** the first five conditions, and **sequence** the entire 40-letter plan. **trial**, **round**, **in_round**, **row** and **column** are one-based. **layout** lists actions left to right, top to bottom.

- **condition**, **strength**, **relevance** and **delta_deg** identify the design. **target** names the requested action. **highlight_action**, **highlight_row**, **highlight_column**, **highlight_hue** and **first_highlight** are blank for A.
- **first_ms** measures time to the first action-button click. **completion_ms** measures time to the correct click, including corrections. Timers use the browser performance clock from the frame that reveals the grid, rounded to milliseconds. Prompt reading, server saves and breaks are excluded.
- **first_choice** names the initial action. **first_correct** and **first_highlight** are binary indicators. On C and E, a 1 for **first_highlight** indicates a first click on the highlighted distractor. **misclicks** counts wrong action-button clicks. **clicks** lists action names and elapsed times separated by vertical bars. Empty-space clicks are ignored.
- **interrupted** is 1 for focus loss, visibility changes, resizing, the exit prompt or re-exposure after reload during the search. Reloading discards unsaved clicks on the unfinished trial. The flag is recorded for reference. Timing, accuracy and misclick summaries include every answered trial.
- **start_input**, **viewport_w**, **viewport_h** and **start_distance_px** give input method, viewport dimensions and distance from the start click to target center in CSS pixels. Keyboard starts use the center of Start. Timestamps are in UTC.

### Summary CSV

One row per participant per condition. **mean_ms** and **median_ms** summarize completion times. **mean_first_ms** summarizes first clicks. **median_change_ms** is that participant’s condition median minus their baseline median. Negative values mean faster than baseline. Missing timing data produce blanks. **first_click_accuracy_pct** is based on first choices. **distractor_first_pct** applies only to C and E and uses all answered trials of the given condition.

Filter by **study** and **rating_max** before analyzing questionnaire responses. New highlight-v4 sessions measure **ease** (ความง่าย). Existing highlight-v3 sessions retain **difficulty** (ความยาก), including on resume. Both use 1–5 but run in opposite directions. Exports keep these columns separate without recoding. Older highlight-v2 sessions retain their original 1–7 values and a separate **preference** column. These older sessions have no appeal or distraction scores.

The dashboard uses completed sessions only. The main time column is the median of participants’ condition medians. The change column is the median of their paired differences from A. For example, for B, compute B minus A separately for each participant and take the median of those differences. This can differ from subtracting the displayed group medians. To reproduce these columns in the summary CSV, filter by completed status and condition, then take the median of each of `median_ms` and `median_change_ms`, ignoring blanks and retaining zeroes. The pair count includes only participants with valid times in both conditions.

The expandable table shows the pooled median and mean across all trials from completed sessions. **valid_times** counts all included times. **interrupted_count** is a subset of this count. For the 2 × 2 comparison, use B, C, D and E. Keep A as the additional reference. For example, compare each participant’s E minus C time change with D minus B to measure whether stronger highlights have different effects when they point to the wrong versus right action. Review first-click accuracy alongside speed.

## Maintenance

Run `node --test` in this directory to verify plan balance, highlighted actions, scoring, CSV exports, resuming after restart and withdrawal using isolated databases. The design is in `public/study.js`, the screens in `public/app.js`, the server in `server.js`, and the calculations in `results.js`. Keep the same study version during data collection. DM Sans and Noto Sans Thai are bundled under the SIL Open Font License. See `public/LICENSE` and `public/LICENSE-Noto-Sans-Thai.txt`.
