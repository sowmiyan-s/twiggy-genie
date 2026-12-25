# Jobs and skills

A use case is a folder, for example `slide-decks/`. Its `feedback.md` and `examples/` say what the user likes and dislikes for that use case, and every job in it follows them.

A skill is one repeating job inside a use case. One folder can hold no skills, one skill, or several. Example: `slide-decks/` can hold a marketing analytics deck skill and a YouTube analytics deck skill. Both follow the same design system and the same slide deck feedback and examples.

## The three kinds of job

The kind belongs to the job, not to the folder. One folder can hold all three.

| Kind | What it is | Skill? | Examples |
|---|---|---|---|
| One-off | Made once | No. The design system plus iteration is enough | A logo animation, a banner |
| Human in the loop | Taste decides the result | Yes, if it repeats. With checkpoints | Carousels, infographics, thumbnails, landing pages |
| From data | Built from connectors or research | Yes, if it repeats. Runs on demand or on a schedule | A monthly report deck, a dashboard |

## Running a job

Every job, with or without a skill:

1. Read `design-system/` (README first, then `anti-slop.md`).
2. Read the use case's `feedback.md` and look at its `examples/`.
3. Build in `work/<use-case>/<date>-<job>/`, never inside the use-case folder. Put the result on a design canvas when one is available.
4. When the user approves, ask whether to save the final as an example. If yes, move only the final file into `examples/`.

Human in the loop: agree the input and the goal first. Then checkpoints: copy, layout, direction. Show 2 or 3 variations at each checkpoint unless the user wants a different number. Build the final only after the checkpoints are approved.

From data: ask which connectors and which numbers first. Show where each number came from. If a source fails, say so and leave the number blank. Never guess a number.

## Making a skill

Only after a good output, only for a job that repeats, and only if the user wants one. Ask first.

Then ask:

- What goes in each time? (a topic, a file, a date range)
- Which checkpoints do they want? (copy, layout, direction, or none)
- For a data job: which connectors, which numbers, should it run on a schedule, and how should they hear about each run?

Make the skill with a skill creator (Anthropic's `skill-creator` when it is installed). Install it in Claude, and also save its `SKILL.md` in `<use-case>/<skill-name>/SKILL.md` in the project folder.

The skill's `SKILL.md` holds only the workflow. It must:

- read `design-system/` for the looks, and never copy brand rules into itself
- read the use case's `feedback.md` and `examples/`, and name their paths
- build in `work/<use-case>/<date>-<job>/`, and move a final into `examples/` only after the user says yes
- keep the checkpoints the user chose, with 2 or 3 variations each by default
- put its result on a design canvas
- for data jobs: say which connectors to pull, how to structure the data, and which asset to update

A scheduled data skill updates the same asset each run and reports what changed and which sources failed. Set up the schedule with the surface's scheduled tasks or routines, and confirm the time with the user.

When the skill is shared with someone outside the project (a teammate, a giveaway), copy the 2 or 3 best examples into it, so it works without the folder.
