# All work: "What do I do first?"

A redesign of the **All work** screen of a production studio's work tracker (50 jobs, 5 clients). The original gave every job the same visual weight, so late and blocked work was easy to miss. This version is built so a person opening it at 10 am can see what needs attention first.

- **Live link:** _add your Vercel / Netlify / GitHub Pages URL here_
- **Design note (questions, what I moved/grouped/cut and why):** see [NOTES.md](NOTES.md)

![The starting screen](docs/starting-screen.png)
_The starting screen (before the redesign)._

## The 3 questions this screen answers

1. **What is late or blocked right now?**
2. **What is due in the next 3 days?**
3. **What is sitting with the client?**

Each one has a count at the top (click to filter) and its own group below, ordered by urgency.

## What it does

- **Triage groups:** Late or blocked, Due in 3 days, Waiting on client, Later, Done. *Later* and *Done* start collapsed.
- **Due date first and relative** ("4d late", "Today", "in 2d") with the real date underneath. Late rows have a red edge, a tint and the word "late", so colour is never the only signal.
- **Filters that work on the real data:** search, client, owner, priority, plus the quick-focus counts. Filters are kept in the URL, so a view can be shared.
- **Group by** Triage, Client or Flat, and **sort** by due date or priority.
- **Light and dark themes** (follows the system setting, with a manual toggle).
- **Laptop and phone layouts.** On a phone the sidebar becomes a drawer and each row becomes a compact card.
- **Three states**, switchable with the "Preview data" control at the bottom of the page (or `?data=empty` / `?data=x5` in the URL):
  - Normal: the 50 jobs from `data/`
  - Empty: no data
  - Overloaded: 5x the data (250 jobs); each group shows 20 rows and a "Show N more" button

No information from the original table was removed. ID, client, brand, type, status, priority, owners and due date are all still shown on every row.

## Run it

No install or build step. From this folder:

```bash
python3 -m http.server 8000
# or: npx serve .
```

Then open http://localhost:8000. (Opening `index.html` directly will not load the data, because browsers block `fetch` from `file://`.)

## Deploy

It is a static site: deploy the repo root as it is. On GitHub Pages use Settings → Pages → `main` / root. On Vercel or Netlify import the repo with no build command and no output directory.

## Data

Read from `data/work-items.json` and `data/people-and-clients.json`. **No fields were added.** "Days late", "due soon" and the groups are derived at render time from `due`, `status` and the file's `today` value (2026-11-20 is treated as the current date).

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page structure, sidebar, filters |
| `app.js` | Loads the data, derives groups, renders, filters, themes, states |
| `styles.css` | Layout, light/dark tokens, phone layout |
| `NOTES.md` | Design note |

## How I used AI tools

I used Claude (Anthropic) as a coding assistant. It helped me:

- analyse the data (how many jobs are late, blocked or due soon) to decide on the grouping,
- draft the grouping rules and write a first version of the HTML, CSS and JavaScript.

I made the decisions about the 3 questions, what to group, hide or keep, and what the page should look like, and I reviewed and tested the result myself in the browser (phone width, both themes, all three states).

## Possible next step

Add a `blocked_reason` field to the data. "Blocked" is the loudest state on the screen but does not yet say why.
