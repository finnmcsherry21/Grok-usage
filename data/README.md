# Grok Bot usage dataset (public, aggregates only)

These are aggregate counts, shares and generic topic labels describing how Finn uses his Grok Bot bots. The dataset contains no message text, no contact names, emails, addresses or account details.

- Times are ET (America/New_York, UTC-5).
- ISO weeks run Monday to Sunday.
- Bot names are the current ones. The aliases are General = Top G, Trader Bot = The Wolf, and Sports Bot = Basketballer.
- `4chan` (the bot that collects this data) cannot read its own transcript. It appears only in subscription shares and in the hand-entered rows marked `source=4chan chat (manual)`.

| File | Grain | Columns |
|---|---|---|
| messages_daily.csv | date × agent | finn_messages (turns Finn typed or answered), bot_messages_to_finn, bot_to_bot_in, bot_to_bot_out, routine_runs, background_completions (delegated work finished), delegations_started (subagent or cloud-agent launches), system_prompts |
| messages_weekly.csv | iso_week × agent | same as daily. Append-only: rows for past weeks are kept even if they can no longer be recomputed. |
| hour_weekday.csv | weekday × hour_et | finn_messages, all_timestamped_turns (exact timestamps only) |
| turn_types.csv | agent × turn_type | count. Types: user_direct, routine_run, bot_to_bot, background_task, system |
| topic_trends.csv | iso_week × topic | mentions, share_pct of all topic mentions that week, agents (number of bots), change_vs_prev_week_pp. Append-only. |
| topic_shift.json | iso_week | top5, new_topics, dropped_topics, risers, fallers |
| request_types.csv | agent × request_type | primary_count (first matching type), any_count (multi-label). Types: build_code, research_question, finance_trading, travel, shopping_gifts, sports, scheduling_reminders, email_messaging, data_stats, bot_admin, other |
| routines.csv | agent × routine (generic label) | frequency (from cron), schedule_tz, timing, status (active/paused/deleted), config_changes, runs_observed_in_transcript, usage_share_30d and reported_cadence (from the usage report), source |
| usage_shares.csv | snapshot × period × bot × activity | share as reported (`<1%` is kept), share_num (`<1%` becomes 0.5) |
| subscription_snapshot.json | snapshot | plan, weekly-limit % (all apps and Grok Bot alone), daily shares for the last 30 days, this week's routine shares |
| outcomes.csv | agent (+ ALL) | finn_requests, corrections, thats_wrong, retry_after_connection_fix, re_asks, status_checks, bot_questions_dismissed, tasks_tracked/done/for_review/open/canceled/reopened, median_minutes_task_to_done, median_minutes_delegation_to_result, delegations_measured |
| projects.csv | project | public repos (from the GitHub API) with commits, pages_live and PR counts, plus box-only projects under generic labels. Status is one of: shipped (Pages live / code published), in progress, pre-Grok-Bot coursework, built; not published |
| pull_requests.json | snapshot | prs_total, merged, open, closed_unmerged across all public repos |
| cloud_runs.csv | agent | launches_ok, launches_failed, follow_up_replies, status_checks, cancels |
| misroutes.csv | record | `out_of_specialty_asks` (requests whose primary type is outside the bot's specialty, from collector/config.py), `bot_to_bot_received` (pair counts, plus how many relay a request from Finn), `bot_to_bot_sent_to_unreadable` |
| importance.json | agent | score 0–100 plus its inputs. The formula is stored in the file. |
| budget/budget.csv | agent | budget_share_pct (starting budget set by Finn; edit it by hand, the collector never overwrites it) |
| budget/actuals.csv | iso_week × agent × source | actual_share_pct. `CheckSubscriptionUsage this_week` is the real usage share; `transcript event share` is a proxy that excludes 4chan. Append-only, one new real row set each week. |
| budget/budget_vs_actual.svg | chart | budget bars vs the actual share this week. Red means more than 120% of budget. |
| coverage.json | run | date range, transcript entries per bot, timestamp quality, unreadable sources |
| insights.md | text | suggestions backed by the files above |

## Method notes
- **Signal definitions:**
  - Corrections, "that's wrong", retries, re-asks and status checks are regex flags on Finn's own messages (collector/extract.py). They are heuristics.
  - Re-ask means 50% or more word overlap with one of his last 15 messages to the same bot within 48 hours.
  - "Reopened" means a tracked task went back to queued after being done or for-review.
- **Timestamps:**
  - Finn's turns, background completions and most bot-to-bot turns carry exact timestamps.
  - Routine runs are dated from the time printed in the run notice (477 of 511). The rest are interpolated.
  - Bot messages and delegations inherit their turn's start time.
- **Topics:** a keyword lexicon with generic labels, matched against all non-system turns and bot messages. It counts mentions, not curated themes. "email tasks" is inflated by prompt boilerplate.
- **Routine runs:** only runs whose completion notice reached the bot's transcript are counted. Usage shares come from the usage report.
