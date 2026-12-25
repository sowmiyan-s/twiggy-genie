# {Project}

All design work for {Brand} happens in this folder. It holds one design system and one subfolder per use case. Work inside this folder for every design job.

## Where things are

| You need | Go to |
|---|---|
| The looks: colours, type, logos, icons, components | `design-system/README.md`, then the files it names |
| Anti-slop rules | `design-system/anti-slop.md` |
| Rules for one use case | `<use-case>/feedback.md` |
| Good examples of one use case | `<use-case>/examples/` |
| A saved workflow for a repeating job | `<use-case>/<skill-name>/SKILL.md` |
| Work in progress | `work/<use-case>/<date>-<job>/` |

## Use cases

| Folder | Use case | Skills |
|---|---|---|
{rows: | `carousels/` | LinkedIn carousels | None yet | }

## Every design job

1. Read `design-system/README.md` and `design-system/anti-slop.md`. The design system wins on how things look.
2. Read the use case's `feedback.md` and look at its `examples/`.
3. If the job has a skill, use it. If not, work without one. Steps 1 and 2 are enough.
4. Put the result on a design canvas, so the user can comment on it.

## Kinds of job

- One-off, made once: no skill.
- Human in the loop, taste decides: checkpoints for copy, layout and direction, with 2 or 3 variations each.
- From data, built from connectors: show where each number came from, never guess one. Runs on demand or on a schedule.
- The kind belongs to the job. One folder can hold several skills of different kinds.

## Saving

- Build every job in `work/<use-case>/<date>-<job>/`: drafts, source files, renders, scenes. Never inside a use-case folder: those folders are what every future job learns from, so a draft there teaches Claude the wrong thing.
- When the user approves an output, ask whether to save it as an example. If yes, move the final file (not the drafts) into `<use-case>/examples/`.
- Ask before saving anything to `examples/`. Good outputs only.
- `feedback.md` takes strong rules only: always or never, with the date and why.
- Brand-wide feedback (colours, fonts, overall taste) updates the design system, not a `feedback.md`.
- Every file lives in one place. No copies across folders.
- When the user reviews `examples/`, delete what they no longer like.

## New use case

Make `<use-case>/` with `feedback.md` and an empty `examples/`. Add a row to the use-case table.

## Skills

- Only after a good output, only for a job that repeats, only if the user wants one.
- Ask what goes in, which checkpoints, and for data jobs the connectors, the schedule and how to report.
- Save the skill's `SKILL.md` in `<use-case>/<skill-name>/` and install it in Claude.
- The `SKILL.md` holds only the workflow. It points to `design-system/`, `feedback.md` and `examples/`.

## The design system

- One design system: `design-system/`. Never add a second.
- It lives in two places: the live design system in Claude ({live link}) and `design-system/` here. Every change goes to both, in the same session: publish it to the live one, then copy the same files here. A change in one place only is not finished.
- {If there is no live design system in Claude, replace the line above with: `design-system/` here is the only copy. Every change goes here.}
- Say what changed, in both places.
