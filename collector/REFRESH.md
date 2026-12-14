# Weekly refresh procedure

Run this from the 4chan bot. Reading transcripts and checking usage need its built-in tools, so these steps can't be a plain cron script. The same steps can go into a weekly routine prompt, for example Mondays at 7:20 AM PT.

The run is idempotent. It recomputes everything from the full transcripts. In week-keyed files (messages_weekly, topic_trends), recomputed weeks are replaced and older weeks are kept.

1. **Find each bot's size.** For each id in `private_scratch/agents.json`, call ReadTranscript `{in:<id>, limit:1}` with `write_to_file:true`. The header line `positions a–b of N` gives N.
   - If a bot was added or renamed, add its id to `agents.json`. Ids are listed in Top G's SendToAgent target_ids, or in `agent:<id>` tags in SearchTranscripts results.
   - The Wolf's id only works in upper case.
2. **Dump the transcripts.** For each bot, call ReadTranscript `{in:<id>, before:B, limit:40}` with `write_to_file:true`, for B = N, N-39, N-78, … down to 0. Calls for one bot can run in parallel.
   - For The Wolf, use limit 60 with a step of 60 below position 800.
   - Pages are capped at about 47 KB, so some come back short. `coverage.py` (run by refresh.sh) prints the missing position ranges.
   - Fill each gap [x, y] with `{before:y+1, limit:y-x+2}`, then rerun.
3. **Record usage.** Call CheckSubscriptionUsage with:
   - no arguments;
   - `{breakdown:[bot,activity], period:last_30_days, limit:20}`;
   - `{breakdown:[bot,routine], period:last_30_days, limit:20}`;
   - `{breakdown:[day,activity], period:last_30_days}`;
   - `{breakdown:[bot], period:this_week, limit:20}`;
   - `{breakdown:[activity], period:this_week}`;
   - `{breakdown:[routine], period:this_week, limit:20}`.

   Save the results as `collector/inputs/subscription_<YYYY-MM-DD>.json`, using the same structure as the existing file. Convert routine names to the generic labels in `extract.rlabel()`; never copy place names or people's names. The newest file is used for usage shares and the subscription snapshot. Do not compute or publish a usage budget, and do not send budget numbers to another agent.
4. **Update 4chan's own facts.** Update `config.FOURCHAN_KNOWN` from 4chan's own chat: message count lower bound, cloud-agent launches and routines. 4chan's transcript is not readable from any bot.
5. **Run the build.** Run `bash collector/refresh.sh`. It does coverage → merge → extract → fetch_github (public API) → build_dataset → leak_scan, then deletes the raw dumps and merged transcripts.
   - It exits 2 on coverage gaps and 1 on a leak hit.
   - To also block private names, set them only at run time: `GU_PRIVATE_NAMES="name1,name2" bash collector/refresh.sh`. Never commit them.
6. **Publish.** Copy `dataset/` into the repo's `data/` folder (file names already match the dashboard). Commit only `dataset/`, `collector/*.py`, `collector/refresh.sh`, `collector/REFRESH.md` and `collector/inputs/`. Never commit `private_scratch/` or `raw_tmp/`.
