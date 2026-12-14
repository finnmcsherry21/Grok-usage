# Insights: using the bots better (data through 2026-12-14)

Every number below comes from the CSV/JSON files in this folder. Times are ET (America/New_York). Finn lives in Pacific time, so subtract 3 hours. ISO week 2026-W51 (this week) is only the early hours of Monday, Dec 14 so far; the previous complete week with transcript data is 2026-W50. The previous usage snapshot is 2026-11-30.

1. **This week's early usage is concentrated on three bots, two of them over budget.** As of the Dec 14 snapshot, the JAWS LUVR bot is at 37% of Grok Bot usage (budget 5%), Travel Agent at 20% (budget 8%) and the Builder bot at 16% (no budget line; it falls under the 1% reserve). The Wolf is at 7% (budget 25%), Top G 5% (15%), Mechatronics 5% (4%) and 4chan 5% (15%). Starlinker, Santa, Basketballer and 206 Tracker have no usage yet this week (`budget/actuals.csv`, `usage_shares.csv`).
   **Suggestion:** one day is a very small sample. Recheck mid-week before changing any budget.
2. **Grok Bot is a small part of the weekly limit.** The shared weekly limit is 9.6% used as of Monday morning, and Grok Bot accounts for 7.2 points of that, compared with 3.5 of 30.2 on Nov 30 and 20.4 of 86.1 on Nov 28 (`subscription_snapshot.json`). It resets Sunday, Dec 20 at 19:31 ET.
3. **Chat with Finn is almost all of this week's usage.** The activity mix is chats 96%, bot-to-bot 2% and routines 2% (`usage_shares.csv`). Bot-to-bot was 22% on Nov 30 and 49% in the W48 snapshot.
   **Suggestion:** keep giving tasks straight to the specialist bot.
4. **Over the last 30 days Mechatronics leads.** It accounts for 39% of Grok Bot usage (budget 4%), ahead of The Wolf at 22% (budget 25%) and 4chan at 12% (budget 15%). The Wolf was 66% in the Nov 30 snapshot, now that its keepalive, signal scan and dashboard routines are paused (`usage_shares.csv`, `routines.csv`).
   **Suggestion:** if Mechatronics stays this high, review its 4% budget or move repeated project work into fewer, well-specified sessions.
5. **Last complete week (W50) was Mechatronics-heavy.** Finn sent 176 messages that week, 54 of them to Mechatronics. Top topic was mechatronics and robotics projects at 32% of topic mentions, followed by email tasks at 19% (`messages_weekly.csv`, `topic_trends.csv`). So far this week the leading topic is GitHub repos and health checks.
6. **Building and coding is still the second most common request type:** 125 of 512 direct requests, or 24%; 211 (41%) did not match a labeled type (`request_types.csv`). Five of the six public PRs are merged and one is open (`pull_requests.json`).
7. **Corrections remain modest.** 48 of 512 requests (9%) corrected the bot, with Mechatronics at 20 of 163 (`outcomes.csv`).
   **Suggestion:** state dates, limits and the result format in the first message.
8. **Delegated work still comes back quickly, and reopenings remain common.** The median time from delegation to result is 8.5 minutes, and from tracked task to done is 7 minutes. 20 of 99 tracked tasks (20%) were reopened after being marked done (`outcomes.csv`).
   **Suggestion:** put acceptance criteria into the original ask.
9. **Importance scores.** Mechatronics scores 90.4, Top G 62.7 and The Wolf 49.3, then Travel Agent 34.9, Santa 30.0, Starlinker 29.4 and the Creator bot 28.4. The Builder bot is lowest at 5.6, with only two active days (`importance.json`).
   **Suggestion:** give the Builder bot, Creator bot and Home improvement bot budget lines or keep them in the 1% reserve explicitly.
10. **Data limits this week.** The 30-day split by routine and by day was not available from the usage report on Dec 14, so the routine-share and daily-share panels are empty for this snapshot. The 4chan transcript is still not readable, so its message counts are a lower bound.

**Budget vs actual this week (actual / budget, %, week 2026-W51 through early Monday only):** JAWS LUVR 37/5 and Travel Agent 20/8 are over budget. Mechatronics 5/4 is slightly over. The Wolf 7/25, Top G 5/15 and 4chan 5/15 are under. Starlinker 0/15, Santa 0/7, Basketballer 0/3 and 206 Tracker 0/2 had no usage yet. The Builder bot (16%), Home improvement bot (3%), Creator bot (2%) and one unlisted new bot (<1%) have no budget lines. See `budget/budget_vs_actual.svg`.
