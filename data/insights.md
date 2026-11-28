# Insights: using the bots better (data through 2026-11-28)

Every number below comes from the CSV/JSON files in this folder. Times are ET (America/New_York). Finn lives in Pacific time, so subtract 3 hours.

1. **The Wolf uses most of the usage.** It accounts for 73% of Grok Bot usage over the last 30 days and 46% this week, against a 25% budget (`usage_shares.csv`, `budget/actuals.csv`). One 5-minute keepalive routine used 27% of 30-day usage over 447 observed runs, and a 30-minute social-signal scan used another 6% (`routines.csv`). Both are paused now.
   **Suggestion:** keep trading checks hourly or slower and report-only. Avoid sub-hourly routines unless they can skip runs cheaply.
2. **Bot-to-bot chatter is about half of this week's usage (49%).** Top G is the hub, with 62 messages in and 65 out. The two busiest pairs are The Wolf with Top G (26 + 18) and Starlinker with Top G (23 + 9) (`misroutes.csv`).
   **Suggestion:** give tasks straight to the specialist bot, and have bots batch status updates to Top G into one daily note instead of one per step.
3. **Grok Bot is a small part of the weekly limit.** The limit is 86.1% used, but Grok Bot accounts for only 20.4 points of that. The rest is other apps on the same plan, such as Cursor and cloud agents (`subscription_snapshot.json`).
   **Suggestion:** batch big builds into fewer, well-specified cloud-agent runs near the start of the week.
4. **Building and coding is the most common request type:** 52 of 160 direct requests, or 33% (`request_types.csv`). Most bot-era repos shipped: 5 of 6, with 3 live on GitHub Pages (`projects.csv`).
5. **Corrections are low but clustered.** 13 of 160 requests (8%) corrected the bot. They are concentrated in Travel Agent (3 of 17) and Basketballer (2 of 6) (`outcomes.csv`).
   **Suggestion:** state dates, limits and the result format in the first message to those bots.
6. **Connection friction caused retries.** 5 requests were "try again now that it's connected" messages, to JAWS LUVR and Santa. Santa also had 5 failed cloud-agent launches before the crossword shipped (`cloud_runs.csv`).
   **Suggestion:** connect GitHub and plugins once, before starting a build.
7. **Delegated work comes back fast, but a third of it is reworked.** The median time from delegation to result is 7 minutes, and from tracked task to done is also 7 minutes. However, 12 of 36 tracked tasks (33%) were reopened after being marked done (`outcomes.csv`).
   **Suggestion:** put acceptance criteria into the original ask.
8. **Usage peaks on Thursdays and in the afternoon.** Finn sends most messages on Thursdays (71 of 171) and between 12:00 and 18:00 ET (`hour_weekday.csv`). Four active daily routines and three weekly ones now fire at about 7:20 AM PT.
   **Suggestion:** one combined morning digest from Top G would cut both message count and usage.
9. **Some bots are barely used.** Mechatronics (importance score 8) and 206 Tracker (score 10) each received 3–4 direct asks (`importance.json`).
   **Suggestion:** run them as routine-only bots, or fold them into Starlinker or Top G. Their budget could go to the reserve.
10. **Some asks went to the wrong bot (heuristic).** Starlinker got 3 shopping asks, which are Santa's area. Travel Agent and Basketballer each got 2 build asks, which belong to 4chan or Top G (`misroutes.csv`).
11. **No PRs have ever been merged.** Every repo was built by direct pushes. Only 1 PR exists, open on Grok-usage (`pull_requests.json`).
    **Suggestion:** have cloud agents open PRs so there is a review trail and a rollback point.
12. **Topics shifted between weeks.** Week 47 was almost entirely trading: memecoin bot plus strategy research made up 56% of topic mentions. In week 48 the leading topics were GitHub repos (15%), the engineering toolkit (11%) and puzzle games (8%). Trading fell to 14% (`topic_trends.csv`, `topic_shift.json`).

**Budget vs actual this week (actual / budget, %):** The Wolf 46/25 and Santa 11/7 (seasonal) are over budget. Starlinker 9/15, Top G 8/15, 4chan 8/15 and Travel Agent 6/8 are under. See `budget/budget_vs_actual.svg`.
