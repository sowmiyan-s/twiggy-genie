---
name: benai-design-setup
description: Sets up a design project folder for doing all design work with Claude (Claude Design, Cowork, Claude Code or chat). It first looks for what the user already has (folders, design systems, past chats, memory), then builds one folder with a CLAUDE.md routing table, one subfolder per use case with feedback.md and examples/ (seeded with good examples the user approves), a local copy of the design system with anti-AI-slop rules, and the rules for turning good outputs into skills. For agencies or freelancers with several brands, it makes one project per brand inside a master folder. Use it whenever someone wants to set up, organise or standardise their design work with Claude, start a design project, save a Claude Design design system locally, stop getting "AI slop" designs, or decide where design examples, feedback and skills live. Also use it for "set up my design folder", "design project", "brand folder for Claude", "a design project per client" or "I design for several brands". By Ben AI.
---

# Ben AI Design Setup

This skill sets up one design project folder that every future design job runs inside. The point is consistency. When every job reads the same design system, the same use-case feedback and the same good examples, the outputs get better and more like the user's taste over time, instead of drifting into generic AI design.

The finished folder looks like this:

```
<Project>/
├── CLAUDE.md            routing table: where the looks, feedback, examples and skills are
├── design-system/       the one design system, saved locally, with anti-slop.md added
├── work/                work in progress: work/<use-case>/<date>-<job>/
├── <use-case>/          one per use case, for example carousels/
│   ├── feedback.md      strong always and never rules for this use case
│   ├── examples/        good outputs only
│   └── <skill-name>/SKILL.md   only when a repeating job gets a skill
└── ...
```

For several brands (an agency, or a freelancer with clients), the same structure repeats once per brand, inside one master folder:

```
<Master>/
├── CLAUDE.md            which brand lives in which folder
├── <brand-a>/           a full design project, as above, with its own design system
└── <brand-b>/           the same structure, a different design system
```

Each place has one job, and a file lives in one place only. Copies in several places stop matching, and then Claude picks one at random.

| Place | Holds | Never holds |
|---|---|---|
| `design-system/` | The looks: colours, type, logos, icons, fonts, components, layout rules, the anti-slop rules | Finished outputs (carousels, decks, screenshots of pages) |
| `<use-case>/feedback.md` | Strong rules for that use case: always and never | Small tweaks, brand-wide rules |
| `<use-case>/examples/` | Good finished outputs the user approved | Anything the user did not approve |
| `<use-case>/<skill>/SKILL.md` | The steps of one repeating job | Copies of examples or brand rules |
| `work/<use-case>/<date>-<job>/` | Drafts, source files and renders while a job is in progress | Anything Claude should learn from |

Anthropic treats screenshots of finished work as input for building a design system, not as its contents: its design system format holds tokens, components, a README of usage rules and brand assets. That is why finished outputs go to `examples/`.

## Before you start: where are we running?

Find out which surface you are on, because it decides where the folder can live.

- **Claude Code**: build in the current directory, or a path the user names.
- **Cowork**: a folder must be selected for the session. If none is selected, ask the user to select one first. Without a selected folder, the design system is saved only inside Claude, on Anthropic's servers, and the user cannot take it with them.
- **Chat with no access to the user's files**: build the folder in your own workspace, then give it to the user as a zip to download and unzip where they keep their work.

Before you write anything, look at the target. If a folder with that name exists, list it. If it holds files this skill did not make, stop and ask whether to use a new name, or to set up inside it without touching the existing files. Never overwrite a file you have not read.

## Step 0: Look at what already exists

Many people have designed with Claude before, so do not start them from a blank page. Read `references/existing-work.md` now, and look before you ask:

- **Folders:** the folder you will build in, the folders around it, and any brand, client or design folders the user can point you to.
- **Design systems:** in Claude Design, and in their folders.
- **Past chats and memory:** earlier design chats, memory files and `CLAUDE.md` files. Look for the brands they design for, the outputs they approved and the feedback they gave.

Show a short summary of what you found, one block per brand. Do not use any of it yet. Every found example and every found rule needs a yes first (steps 1 and 2).

If the user already has a folder structure, build on it. Keep their folders and files where they are, and add what the recommended structure is missing. The structure itself stays the same: `CLAUDE.md`, `design-system/`, `work/`, and one folder per use case with `feedback.md` and `examples/`. If one of their folders already does the job of a use-case folder, ask whether to use it as that folder. Never move, rename or delete their files without a yes.

## Step 1: Brands, names, use cases and examples

1. Ask whether the work is for one brand or for several, for example an agency or a freelancer with clients. Suggest the answer from what step 0 found.
   - **One brand:** one design project.
   - **Several brands:** one master folder with one design project per brand inside it. Each brand project gets the full structure and its own design system. Write the master `CLAUDE.md` from `assets/master-CLAUDE-template.md`. Then do the rest of this setup once for each brand, one brand at a time.
2. Ask for the project name. Suggest "Design". For several brands, ask for the master folder name and suggest the brand names as the brand folder names.
3. Ask which use cases they make with Claude, as a multiple-choice question that allows several answers. Put the use cases step 0 found first. Offer: thumbnails, carousels, infographics, social posts, ad creatives, slide decks, landing pages, websites, dashboards, one-pagers, newsletters and emails, banners, logo animations, motion graphics, explainer animations. Say this with the question: "Pick only the ones you make regularly right now. We add a new folder whenever you try something new, so keep it small." For several brands, ask per brand: brands often need different use cases.
4. Make a `work/` folder for work in progress. Then make one subfolder per chosen use case, named in lowercase with hyphens (`slide-decks`). In each, create `feedback.md` from `assets/feedback-template.md` and an empty `examples/`.
5. Ask about good examples, one use case at a time: "Do you have good examples of <use case> that you want future work to follow?"
   - Show the candidates step 0 found for that use case, each with where it came from, and ask which to save. Found is not approved.
   - Always offer to take their own examples too: files they attach, upload or give a path to.
   - Save only the ones they say yes to, into that use case's `examples/`. If they have none, leave `examples/` empty. It fills up as jobs get approved.
   - If step 0 found strong rules for that use case (always or never), show them and ask which to add to its `feedback.md`.

## Step 2: The design system

Read `references/design-system.md` now. It covers finding an existing system, gathering references, building it and saving it locally. In short:

1. Ask which brand the design system is for. With several brands, do this step once per brand. Brands never share a design system.
2. Start from what step 0 found for that brand: in Claude Design, and in the user's folders. If one exists, ask: use it, or make a new one?
3. For a new one, collect references until you have enough (the checklist is in the reference file). Keep asking. A thin design system is the main reason designs look generic.
4. Build it. Use Claude Design's own design system format when it is available, so it works natively in Claude Design.
5. Let the user review and change it. Iterate until they say it is final.
6. Add the anti-slop rules: copy `assets/anti-slop.md` into the design system as `anti-slop.md`. In Claude Design's format, a Markdown file at the top level of the system becomes a section of its brand book, so the rules travel with the system.
7. Save the whole design system into `design-system/` in the project folder: every file, including logos, icons, fonts and brand photos.
8. Ask whether the finished pieces they gave you as references should be saved as examples. Put each approved piece in its use case's `examples/`, not in the design system.

## Step 3: Write CLAUDE.md

Copy `assets/CLAUDE-template.md` to `CLAUDE.md` in the project root and fill in the use-case table. With several brands, each brand project gets its own `CLAUDE.md`, and the master folder gets the short one from `assets/master-CLAUDE-template.md`. Keep it under 200 lines. It is a routing table and a short rule set, loaded into every session, so every line should change behaviour. Put procedures in skills, not in CLAUDE.md.

## Step 4: Offer a first test

Ask whether they want to test the setup on one use case now. If yes, read `references/jobs-and-skills.md` and run the job the way it says for that kind of job:

- **One-off** (made once, like a logo animation or a banner): build it from the design system and iterate. No skill.
- **Human in the loop** (taste decides the result, like carousels or infographics): agree the input, then work through checkpoints for copy, layout and direction, showing 2 or 3 variations at each checkpoint.
- **From data** (built from connectors, like a report deck or a dashboard): ask which connectors and which numbers, pull them, build, and iterate until the output is good.

Always put the result on a design canvas when one is available, so the user can comment on it.

## Step 5: Save what worked

When the user is happy with an output:

1. Ask: "Do you want to save this as an example?" If yes, move the final file (not the drafts) from `work/` into that use case's `examples/`. Until then, everything stays in `work/`.
2. If they gave strong feedback during the job (always do this, never do that), add it to that use case's `feedback.md`, with the date and the reason. If the feedback is about the whole brand (colours, fonts, overall taste), update the design system instead.
3. If the job will repeat, ask whether to turn it into a skill. Follow `references/jobs-and-skills.md` for the questions to ask and what the skill must contain. Never make a skill for a one-off.

## Step 6: Hand over

Tell the user in a few lines:

- where the project folder is, and what is in it (for several brands: the master folder and each brand folder)
- which use cases have folders, and how many examples each one starts with
- what you found in step 0 and used, and what you found but left out
- where the design system is saved, in Claude and locally
- how to work from now on: open the project folder in Cowork or Claude Code for every design job (for several brands, open that brand's folder); when they try a new kind of design, Claude adds a folder for it

## Rules that hold in every step

- Look before you ask. Start from the user's real work, and ask before you use any of it.
- One design system per project. Never add a second one. Two systems that disagree make Claude pick at random. With several brands, each brand project has its own, and brands never share one.
- Never save an example without asking. Work in progress lives in `work/`, never in a use-case folder: those folders are what future jobs learn from.
- `feedback.md` takes strong rules only. It stays short, so it stays read.
- A new use case gets a new subfolder with the same structure, and a new row in the CLAUDE.md table.
- A skill is optional. Any new design can be made without one, from the design system plus that use case's feedback and examples.
