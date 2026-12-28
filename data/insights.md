# Insights: using the bots better (data through 2026-12-28)

Every number below comes from the CSV/JSON files in this folder. Times are ET (America/New_York). ISO week 2026-W53 (this week) is only the early hours of Monday, Dec 28 so far; the previous complete week with transcript data is 2026-W52 (Dec 21–27). The usage snapshot is Monday, Dec 28 at 8:37 AM ET. The previous usage snapshot is 2026-12-14.

1. **This week's early usage is almost all Top G.** As of the Dec 28 snapshot, Top G is at 90% of Grok Bot usage this week. The Home improvement bot is at 7%, and Travel Agent, 4chan and the Creator bot are at 1% each. Mechatronics is under 1% (`usage_shares.csv`).
   **Suggestion:** one morning is a very small sample. Recheck later in the week before treating this mix as the new pattern.
2. **Grok Bot is still a small part of the weekly limit.** The shared weekly limit is 8.7% used as of Monday morning, and Grok Bot accounts for 6.3 points of that, compared with 9.6% used across all apps on Dec 14 (`subscription_snapshot.json`). It resets Sunday, Jan 3 at 7:31 PM ET.
3. **Chat with Finn is almost all of this week's usage.** The activity mix is chats 99% and routines 1% (`usage_shares.csv`).
   **Suggestion:** keep giving tasks straight to the specialist bot.
4. **Over the last 30 days Mechatronics leads.** It accounts for 46% of Grok Bot usage, ahead of Top G at 14%, 4chan at 9%, the Builder bot at 7% and the Creator bot at 5% (`usage_shares.csv`).
5. **Last complete week (W52) was the busiest week for Finn's own messages.** Finn sent 242 messages that week, 50 of them to Travel Agent, 41 to Mechatronics, 29 to Hey Doc and 27 to the Builder bot. The top topic was GitHub repos and health checks at 23.6% of topic mentions, followed by travel trip planning at 18.5% and mechatronics and robotics projects at 17.8% (`messages_weekly.csv`, `topic_trends.csv`).
6. **Building and coding is still the second most common request type:** 191 of 904 direct requests, or 21%. Research questions are next at 159 (18%). 405 (45%) did not match a labeled type (`request_types.csv`). Of 51 public pull requests, 45 are merged, 2 are open and 4 were closed without merging (`pull_requests.json`).
7. **Corrections remain modest.** 83 of 904 requests (9%) corrected the bot, with Mechatronics at 33 of 257 and Top G at 22 of 162 (`outcomes.csv`).
   **Suggestion:** state dates, limits and the result format in the first message.
8. **Delegated work still comes back quickly, and reopenings remain common.** The median time from delegation to result is 9 minutes, and from tracked task to done is 7 minutes. 31 of 205 tracked tasks (15%) were reopened after being marked done (`outcomes.csv`).
   **Suggestion:** put acceptance criteria into the original ask.
9. **Importance scores.** Mechatronics scores 93.7, Top G 67.5 and The Wolf 50.3, then Travel Agent 43.3, Starlinker 31.7 and Santa 25.4. The Home improvement bot is lowest at 15.1 (`importance.json`).
10. **Data limits this week.** Transcript coverage runs through Dec 28 at 4:15 AM ET and includes Hey Doc, which was not in the Dec 14 dataset. The 4chan transcript is still not readable, so its message counts are a lower bound. W53 has only 1 message from Finn so far.
