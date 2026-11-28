# Refreshing the Agent Web Setup Playbook (monthly)

Goal: keep `AGENT_WEB_SETUP.md` in step with the live bots, with no personal data in it. Run this from the builder bot ("4chan") on the 1st of each month. A monthly routine can run these steps as its prompt, for example `CRON_TZ=America/Los_Angeles 20 7 1 * *`, flexible timing, report only when something changed.

The playbook is generated from real configs, then generalized by hand-written rules. Never copy text from bot configs straight into it; always rewrite as a generic role with `{{placeholders}}`.

## 1. Collect (read-only)
1. **Bots.** Read each bot's profile: `/home/box/agent-data/agents/*/profile.json` (name, title, description). List new, renamed, or deleted bots. Bot ids are in `private_scratch/agents.json`; add new ones there (never in the repo).
2. **Routines.** From `private_scratch/routines.json` (rebuilt by the weekly usage refresh) and `dataset/routines.csv`, note each routine's cadence, timing (exact or flexible), status (active, paused, deleted), and what it reports. For routine contents, search each bot's transcript with SearchTranscripts (queries such as "routine", "briefing", "digest", "schedule"), then ReadTranscript around the match.
3. **Duties and rules.** Search the coordinator's transcript for new team-wide rules, corrections, budget changes, and handoff conventions. Search each specialist for changes to its scope.
4. **Skills.** Check user-created skills under `/home/box/agent-data/workflows` (empty at the 2026-11-28 version). Any skill that encodes a duty or protocol should be reflected in the playbook.
5. **Data.** Read the latest `dataset/routines.csv`, `dataset/misroutes.csv`, `dataset/budget/budget.csv`, `dataset/insights.md`.

## 2. Update
- Add a bot: new "BOT n" block with description, instructions, duties, output format, memory categories, connectors, routines; new row in Appendix A; any new placeholders in Appendix B and the interview.
- Remove or merge a bot: delete its block and row; remove its budget share and renormalize.
- Changed routine cadence or report format: update that bot's block and the Appendix A row.
- New team rule or lesson: update PROTOCOL, BUDGET or Appendix C.
- Budget shares: copy from `dataset/budget/budget.csv`, using generic bot roles.
- Bump the version (minor for edits, major for a new bot or protocol change) and the date in both "Generated ... from live bot configs" lines.
- Keep the interview complete: every owner-specific value must map to a `{{placeholder}}` and a question.

## 3. Privacy gate (must pass before publishing)
Never include: names of family, partner or friends; emails, phone numbers, addresses; employer start dates or contract details; trip destinations, dates or fares; spreadsheet, account, wallet or API ids; trading positions, balances, P&L, coin names; agent, task, cloud-agent or machine ids; quotes of the owner's messages; repo or project names that reveal a private person.

Scan:
```
cd /workspace/grok-usage-data/playbook
# generic patterns
grep -nE '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[a-z]{2,}' AGENT_WEB_SETUP.md REFRESH.md
grep -nE '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}' AGENT_WEB_SETUP.md REFRESH.md
grep -nE '\b[0-9]{9,}\b|https?://docs\.google|[1-9A-HJ-NP-Za-km-z]{32,44}' AGENT_WEB_SETUP.md REFRESH.md
# private terms, supplied at run time only, never stored in the repo
GU_PRIVATE_NAMES="name1,name2,place1,employer1" python3 - <<'PY'
import os,re
for f in ("AGENT_WEB_SETUP.md","REFRESH.md"):
    t=open(f).read()
    for n in os.environ["GU_PRIVATE_NAMES"].split(","):
        for m in re.finditer(r"\b"+re.escape(n.strip())+r"\b",t,re.I): print(f,n,t[max(0,m.start()-30):m.end()+30])
PY
```
Build the private term list from the memory of each bot (family and partner names, schools, employers, towns, trip places, coin names). Any hit blocks publishing. Also reread the diff by eye.

## 4. Publish
Copy `playbook/AGENT_WEB_SETUP.md` and `playbook/REFRESH.md` to the Grok-usage repo's `playbook/` folder, commit on a branch ("Refresh agent web playbook <YYYY-MM>"), open a pull request, and merge. Pushing and merging need the owner's standing approval for this routine; if there is none, ask once. Message the owner only if something notable changed (new bot, removed bot, protocol change), with a link to the file.

## 5. Record
Append a line to `collect_notes.md`: date, bots read, bots unreadable, version, leak scan result.
