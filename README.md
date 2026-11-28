# Grok Bot usage

Static dashboard of Finn’s Grok Bot usage. The live page is [https://finnmcsherry21.github.io/Grok-usage/](https://finnmcsherry21.github.io/Grok-usage/), published from `main` by GitHub Actions.

It reads aggregates from `data/` in the browser. There is no backend, and the repository does not contain transcript text.

## Set up your own agent web

[playbook/AGENT_WEB_SETUP.md](playbook/AGENT_WEB_SETUP.md) is a copy-paste prompt that turns one Grok Bot into a small team of specialist bots, with the personal details left as placeholders. [playbook/REFRESH.md](playbook/REFRESH.md) is how to refresh that playbook once a month without publishing private data.

## What the page shows

From `data/usage.json` (17–28 November 2026, America/New_York):

- **Topic map.** Each node is a keyword label. Size is the non-routine hit count. Color is the agent with the most hits. Lines are messages that matched both labels. A second mode draws labels that show up in the same agents.
- **Usage over time.** Daily message counts stacked by agent, plus a calendar heatmap of those totals.
- **Agents.** Turn mix (direct asks, routine runs, bot-to-bot, background tasks, system) and the routines named on each agent.
- **Clock.** Hour-of-day by weekday for timestamped turns, and the same hours split by agent. Routine-run notices have no timestamps, so they are not in these grids.
- **Plan.** Weekly limit and the subscription report’s shares by activity, bot, routine, and UTC day.
- **Notes.** How the counts were collected, including the limits: topics are keyword hits, routine turns have no clock time, and the 4chan agent’s own transcript is not in the extract.

Every number is taken from the file. Replacing `data/usage.json` and refreshing the page updates the extract.

## Adding later datasets

The current extract’s extra files are already in `data/` (see `data/README.md`). The page also loads any other `.csv`, `.json`, or `.md` file listed in `data/catalog.json`. A missing file is not shown. `scripts/write_catalog.py` rewrites the catalog from whatever is in `data/`; the Pages workflow runs it before deploy, so pushing a new file to `main` is enough for the live site. Locally, run `python3 scripts/write_catalog.py` after adding a file.

Panels stay hidden until their file exists. Recognized names:

| File | Panel |
| --- | --- |
| `data/messages_daily.csv` | Per-agent message counts by day (`date`, `agent`, `messages`) |
| `data/messages_weekly.csv` | Per-agent message counts by week (`week`, `agent`, `messages`) |
| `data/topic_trends.csv` | Keyword hits by week (`week`, `topic`, `count`) |
| `data/request_types.csv` | Request types per agent (`agent`, `request_type`, `count`) |
| `data/routines.csv` | Routines per agent (`agent`, `routine`, `runs`, optional `share`) |
| `data/usage_shares.csv` | Usage shares (`name`, `share`) |
| `data/outcomes.csv` | Corrections, re-asks, abandoned asks, minutes to result |
| `data/projects.csv` | Projects started vs shipped (`started`, `shipped`, or a `status` column) |
| `data/cloud_runs.csv` | Cloud agent runs and PR outcomes (`runs`, `prs_opened`, `prs_merged`, `prs_closed`) |
| `data/misroutes.csv` | Cross-bot misroute counts (`from`, `to`, `count`) |
| `data/insights.md` | Notes rendered on the page |

`.json` with the same basename is accepted. A file the page does not recognize still appears as a table. Keep these files to aggregates. Do not put transcript text, addresses, tokens, or machine paths in `data/`.

`outcomes.csv` can be wide (`agent`, `corrections`, `reasks`, `abandoned`, `median_minutes_to_result`) or long (`agent`, `signal`, `count`). Counts and minutes are not plotted on one axis.

## Refresh the extract

The collector runs inside Grok Bot, not in CI.

1. Set `GROK_ASSETS_DIR` to the directory of transcript dump files named `01M8J*.txt`. Do not commit that path.
2. From this repo, run `python3 collector/build.py`. It writes `data/usage.json` (override the path with `GROK_USAGE_OUT`). Update the `sub` dict in `collector/build.py` if you re-ran the subscription check.
3. Commit `data/usage.json` and push to `main`. GitHub Actions publishes the site.

Place names that were removed from the published aggregates are not in `collector/`. A rerun of this public copy under-counts travel, local news, and regional-stats labels; see the comment in `collector/build.py`.

## Publish

`.github/workflows/pages.yml` deploys the repo root with `actions/deploy-pages` on every push to `main`. Pages is set to build with GitHub Actions.
