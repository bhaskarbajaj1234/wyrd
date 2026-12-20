# Design note: "What do I do first?"

## The 3 questions (person opens All work at 10 am)
1. **What is late or blocked right now?** (needs me today, or someone will be annoyed)
2. **What is due in the next few days?** (what I should plan this morning around)
3. **What is sitting with the client?** (nothing for the team to do, but someone has to chase)

The screen answers each with a number at the top (tap to filter) and a group of rows below, in that order.

## What I moved, grouped, hid, cut
- **Moved / grouped:** the flat 50-row table became five groups: *Late or blocked*, *Due in 3 days*, *Waiting on client*, *Later*, *Done*. Order = urgency, not ID.
- **Hidden behind a click:** *Later* and *Done* start collapsed. They are the least urgent and the longest. Nothing is deleted, one click opens them.
- **Changed:** due date is now first and relative ("4d late", "Today", "in 2d"), with the real date under it. Late rows get a red edge and tint plus the words "late", so colour is never the only signal.
- **Cut:** the ID column header and the separate Client / Brand / Type columns are now one small meta line under the title. All values are still shown.
- **Added:** summary counts, search, client / owner / priority filters, group-by (Triage / Client / Flat), sort (due / priority), light + dark theme, empty and 5x states. Filters live in the URL so a view can be shared.
- **No new data fields.** "Days late" and the groups are derived from `due`, `status` and `today` at render time. A `blocked_reason` field would help (see below).

## Next, if I had more time
A `blocked_reason` / `waiting_since` field: "blocked" is the loudest state on the screen but says nothing about *why*.

## AI use
Used Claude (Anthropic) as a coding assistant to analyse the data, draft the grouping rules and write the first version of the code. The 3 questions and the design decisions are mine, and I reviewed and tested the result myself (phone width, both themes, all three states).
