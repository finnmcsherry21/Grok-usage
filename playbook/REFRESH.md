# Refreshing the Agent Web Setup Playbook

Review this playbook from time to time, for example once a month, so the role catalog, interview, protocol, and budget guidance stay current. A monthly routine on the Coordinator can run these steps and report only when something changed.

Never copy personal details, private memory, or a real bot's custom name into the playbook. Rewrite every change as a generic role with `{{placeholders}}`. The new user names each bot during setup.

## 1. Review
1. **Roles.** Check whether a role should be added, removed, merged, or have its duties, routines, output format, memory categories, or connectors updated.
2. **Interview.** Confirm every value the prompt fills in still has a `{{placeholder}}` and a question. Add a question if a new placeholder appears.
3. **Protocol and budget.** Check whether handoff, relay, quiet-hours, or budget guidance should change. Keep budget shares generic; do not copy anyone's real usage.
4. **Practices.** Update Appendix C only with general advice, not with events or numbers from a particular setup.

## 2. Edit
- Add a role: a new "ROLE n" block with description, instructions, duties, output format, memory categories, connectors, and routines; a new row in Appendix A; any new placeholders in Appendix B and the interview.
- Remove or merge a role: delete its block and row; remove its budget share and renormalize.
- Changed routine cadence or report format: update that role's block and the Appendix A row.
- New team rule: update PROTOCOL, BUDGET, or Appendix C.
- Bump the version (minor for edits, major for a new role or protocol change) and the date line.
- Keep names generic. Use role labels (Coordinator, Builder, and so on), never a person's chosen bot names.

## 3. Privacy gate (must pass before publishing)
Do not include: personal names; family, partner, or friend names; emails, phone numbers, or addresses; school, employer, or job details; trip destinations, dates, or fares; spreadsheet, account, wallet, or API ids; trading positions, balances, or coin names; agent, task, or machine ids; quoted private messages; repo or project names that reveal a private person; region, area code, or sports-team hints; any usage numbers from a real account.

Scan the playbook files for:
- Email addresses and phone numbers
- Long digit strings and credential-like tokens
- UUIDs and account-like ids
- URLs that point at a private document or profile
- A private-terms list supplied only at run time (never stored in the playbook itself), covering names, places, schools, employers, and similar

Any hit blocks publishing. Also reread the diff by eye and confirm a stranger could not tell whose setup inspired the catalog.

## 4. Publish
Replace the published playbook files with the reviewed versions on a branch, then open a pull request. Pushing and merging need explicit approval if it has not already been given for this refresh. Message the user only if something notable changed (a new role, a removed role, or a protocol change), with a link to the file.

## 5. Record
Note the date, version, roles reviewed, and the leak-scan result in a private log, not in the playbook.
