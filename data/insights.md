# Insights: using the bots better (data through 2026-11-30)

Every number below comes from the CSV/JSON files in this folder. Times are ET (America/New_York). Finn lives in Pacific time, so subtract 3 hours. ISO week 2026-W49 (this week) is only Monday, Nov 30 so far; the previous complete usage snapshot is 2026-W48.

1. **The Wolf still leads the last 30 days, but not this week.** It accounts for 66% of Grok Bot usage over the last 30 days, down from 73% in the previous snapshot, and only 4% so far this week, against a 25% budget (`usage_shares.csv`, `budget/actuals.csv`). Its 5-minute keepalive, social-signal scan and dashboard refresh are still paused. The strategy lab health check is now paused too (`routines.csv`).
   **Suggestion:** keep trading checks hourly or slower and report-only. Avoid sub-hourly routines unless they can skip runs cheaply.
2. **This week's early usage is concentrated on 4chan and Mechatronics.** As of the Nov 30 snapshot, 4chan is at 30% (budget 15%) and Mechatronics is at 24% (budget 4%). Top G is at 16% (budget 15%). These are shares of a still-small week: Grok Bot has used only 3.5 points of a 30.2% used weekly limit (`subscription_snapshot.json`, `budget/actuals.csv`).
   **Suggestion:** if Mechatronics stays this high mid-week, move repeated project work into fewer, well-specified sessions or a routine.
3. **Chat with Finn is back in the majority this week.** This week's activity mix is chats 73%, bot-to-bot 22% and routines 5%. Last week (W48 snapshot) bot-to-bot was 49% (`usage_shares.csv`).
   **Suggestion:** keep giving tasks straight to the specialist bot, and have bots batch status updates to Top G into one daily note when a thread gets chatty.
4. **Grok Bot is a small part of the weekly limit.** The shared weekly limit is 30.2% used as of Monday morning, and Grok Bot accounts for 3.5 points of that. The rest is other apps on the same plan, such as Cursor and cloud agents. Last week the limit reached 86.1%, with Grok Bot at 20.4 points (`subscription_snapshot.json`). It resets Sunday, Dec 6 at 19:31 ET.
   **Suggestion:** batch big builds into fewer, well-specified cloud-agent runs near the start of the week.
5. **Building and coding is still the most common request type:** 69 of 214 direct requests, or 32% (`request_types.csv`). Many bot-era repos now ship on GitHub Pages (`projects.csv`). Three public PRs have been merged; one is still open (`pull_requests.json`).
6. **Corrections remain modest.** 19 of 214 requests (9%) corrected the bot (`outcomes.csv`).
   **Suggestion:** state dates, limits and the result format in the first message, especially for travel and sports asks.
7. **Connection friction is unchanged.** 5 requests were still "try again now that it's connected" messages. Santa still has 5 failed cloud-agent launches on record (`outcomes.csv`, `cloud_runs.csv`).
   **Suggestion:** connect GitHub and plugins once, before starting a build.
8. **Delegated work still comes back quickly, and reopenings remain common.** The median time from delegation to result is 6 minutes, and from tracked task to done is 6.5 minutes. 13 of 42 tracked tasks (31%) were reopened after being marked done (`outcomes.csv`).
   **Suggestion:** put acceptance criteria into the original ask.
9. **Usage still peaks mid-week and in the afternoon.** Finn sends most timestamped messages on Thursdays (71) and between 15:00 and 20:00 ET (`hour_weekday.csv`).
   **Suggestion:** one combined morning digest from Top G would cut both message count and usage.
10. **Importance scores shifted.** The Wolf remains first at 84.7, but Top G is close behind at 83.8 (up from 68.1) after more direct asks. Mechatronics rose from 8.0 to 35.4. A new "Home improvement bot" scores 7.1, similar to 206 Tracker at 7.8 (`importance.json`).
    **Suggestion:** review the budget for Mechatronics and Top G if this week's share holds; the new bot can stay in the 1% reserve until a longer week exists.
11. **Topics this week (partial) are repo and deployment work.** Week 49's leading topics are GitHub repos and health checks, web deployment, alert time standardization, the engineering toolkit, and Starlink briefings. Trading and travel dropped off the board compared with week 48 (`topic_trends.csv`, `topic_shift.json`).

**Budget vs actual this week (actual / budget, %, week 2026-W49 through Monday only):** 4chan 30/15, Mechatronics 24/4 and Top G 16/15 are over budget. The Wolf 4/25, Santa 2/7, JAWS LUVR 1/5, Starlinker 11/15 and Travel Agent 6/8 are under. Basketballer 3/3 and 206 Tracker 2/2 are on budget. See `budget/budget_vs_actual.svg`.
