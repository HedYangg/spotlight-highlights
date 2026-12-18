# Spotlight Highlights | Action search study

This version tests when an interface highlight helps someone find an action and when it draws them to the wrong one. It runs independently of the original Spotlight study on port 4174. The new version runs on port 4175 and keeps its own session database, access code and browser storage.

## Quick start

1. Extract the ZIP if needed. On Windows, double-click **Start Spotlight.cmd**. Alternatively, from this directory run `node server.js` with Node.js 22.14 or newer. No dependency installation or internet connection is required. Node 22 may print an experimental SQLite notice. Keep the server open during the study.
2. Use [Preview](http://127.0.0.1:4175/?preview) to try the flow without saving responses or consuming an assignment. Select **Compare the five conditions** below the consent section to switch among the five designs for one fixed task. Keep this comparison away from participants. Refreshing Preview starts it over.
3. Use [the participant page](http://127.0.0.1:4175/) for real sessions. Check for **40 tasks** and no Preview badge. Use one browser tab and the same computer, mouse, display settings, browser zoom and window size for all participants. Both links are local to the server computer.
4. Have the participant read the consent and complete five unsaved practice searches. The **Begin study** button creates the coded participant record and reserves an order. Each new task displays a prompt before the participant clicks the central Start button. The participant must eventually select the requested action. There are four rounds of ten tasks with self-paced breaks, followed by five optional rating forms and a debrief. Participants may submit forms with blanks. Completion requires advancing through all five forms.
5. The server saves each completed search and each submitted survey page. To resume, reopen the same URL in the same browser profile. Do not give a previous participant’s unfinished task to a new person. Closing the tab leaves a partial session. **End session → Withdraw** clears that session’s responses from current results and releases its assignment. Earlier exports and backups are separate copies.
6. After the debrief, select **Return to welcome**. Choose **Researcher**, open `data/researcher-code.txt` on this computer, and enter that code. The dashboard has completed-session metrics, a count of assigned and completed sequences, and **Trials CSV** and **Summary CSV**. Exit before returning the screen to a participant.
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

## CSV guide

Both files contain partial and completed sessions. Filter by **status = complete** for a complete-session analysis. Incomplete survey responses produce blank scores. Use **participant** to link repeated observations. Twelve participants yield 480 trial rows and 60 summary rows, with 12 independent participants.

### Trials CSV

One row per completed task. **study** is highlight-v2. **cohort** identifies the schedule group, **order** the first five conditions, and **sequence** the entire 40-letter plan. **trial**, **round**, **in_round**, **row** and **column** are one-based. **layout** lists actions left to right, top to bottom.

- **condition**, **strength**, **relevance** and **delta_deg** identify the design. **target** names the requested action. **highlight_action**, **highlight_row**, **highlight_column**, **highlight_hue** and **first_highlight** are blank for A.
- **first_ms** measures time to the first action-button click. **completion_ms** measures time to the correct click, including corrections. Timers use the browser performance clock from the frame that reveals the grid, rounded to milliseconds. Prompt reading, server saves and breaks are excluded.
- **first_choice** names the initial action. **first_correct** and **first_highlight** are binary indicators. On C and E, a 1 for **first_highlight** indicates a first click on the highlighted distractor. **misclicks** counts wrong action-button clicks. **clicks** lists action names and elapsed times separated by vertical bars. Empty-space clicks are ignored.
- **interrupted** is 1 for focus loss, visibility changes, resizing, the exit prompt or re-exposure after reload during the search. Reloading discards unsaved clicks on the unfinished trial. Timing summaries omit interrupted trials. Accuracy and misclicks include them.
- **start_input**, **viewport_w**, **viewport_h** and **start_distance_px** give input method, viewport dimensions and distance from the start click to target center in CSS pixels. Keyboard starts use the center of Start. Timestamps are in UTC.

### Summary CSV

One row per participant per condition. **mean_ms** and **median_ms** summarize completion times. **mean_first_ms** summarizes first clicks. **median_change_ms** is that participant’s condition median minus their baseline median. Negative values mean faster than baseline. Missing timing data produce blanks. **first_click_accuracy_pct** is based on first choices. **distractor_first_pct** applies only to C and E and uses all answered trials of the given condition. **difficulty**, **comfort** and **preference** use optional 1–7 ratings for a fixed example. Higher scores mean more of the named attribute.

The dashboard pools completed trials for accuracy and timing. Its baseline-change column averages participant-specific median differences wherever both medians are available. For the 2 × 2 comparison, use B, C, D and E. Keep A as the additional reference. For example, compare each participant’s E minus C time change with D minus B to measure whether stronger highlights have different effects when they point to the wrong versus right action. Review first-click accuracy alongside speed.

## Maintenance

Run `node --test` in this directory to verify plan balance, highlighted actions, scoring, CSV exports, resuming after restart and withdrawal using isolated databases. The design is in `public/study.js`, the screens in `public/app.js`, the server in `server.js`, and the calculations in `results.js`. Keep the same study version during data collection. The bundled DM Sans font is distributed under the SIL Open Font License in `public/LICENSE`.
