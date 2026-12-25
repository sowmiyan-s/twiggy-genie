# The design system

The design system holds the looks that every design shares: colours, type, logos, icons, fonts, spacing, radius, components, layout rules and usage notes. It does not hold finished outputs. Its job is to pull the general rules out of the user's real work, so a new carousel, deck or page can be built from it.

## 1. Find an existing one first

Ask which brand the system is for. Then look:

- **In Claude Design.** If you can list artifacts, list the Design System ones and look for this brand. Otherwise ask the user to check Design > Design systems.
- **In the user's folders.** Look for a folder with a `README.md` plus `tokens.json`, a `design-system.json`, a `DESIGN.md` or a brand guidelines PDF.

If one exists, show it and ask: use this one, or make a new one? If they use it, go to step 4 and save a copy locally.

## 2. Gather references, and keep asking

A design system is only as good as what it is built from. Ask for these, a few at a time, not as one long list:

- Logo files (SVG or PNG), in every version they have.
- Their website URL, or the codebase of their site or product.
- Brand colours and fonts, if they know them.
- 3 to 10 finished pieces of their own that they like: carousels, decks, thumbnails, pages. These show the feel better than specs do.
- 1 to 3 outside references they admire, and what they like about each.
- Anything they dislike or never want to see.
- Tone of voice: how the brand writes.
- Connectors that hold brand files: Figma, Google Drive, Canva, a GitHub repo.

You have enough when you have all of these:

- [ ] a logo file
- [ ] a real source for colours (site, code, guidelines or finished pieces)
- [ ] a real source for type
- [ ] at least 3 finished pieces, from at least 2 use cases
- [ ] at least one thing they dislike

If a box is empty, ask again and say why it matters. Never invent a colour, font or logo to fill a gap. If a box is still empty after you asked twice, go on, and list the gap in the design system's README so it can be filled later. If the user truly has nothing, build a small starter system and say it is a starter.

## 3. Build it

- **Claude Design available:** build it as a Claude Design design system (the Design System type, or Design > Design system). It gives a README of usage rules that name the tokens, `tokens.json`, components with live previews, asset groups (Logos, Icons, Photos) and font files. This is the format Claude Design reads natively.
- **Not available:** build the same structure as plain files: `README.md` (usage rules), `tokens.json`, `components/` (one folder per component, with a short README), `assets/Logos`, `assets/Icons`, `assets/Photos`, `fonts/`.

Copy logos, icons and fonts as files. Never redraw a logo.

Show the result. Let the user comment, change and iterate. It is final only when they say so.

## 4. Add the anti-slop rules

Copy `assets/anti-slop.md` from this skill into the design system as `anti-slop.md`, at its top level. In Claude Design's format a top-level Markdown file becomes a section of the brand book. If the brand's own rules clash with an anti-slop rule, the brand wins: note the exception in `anti-slop.md`.

## 5. Save it locally

When the system is final, save every file of it into `design-system/` in the project folder: the README, `tokens.json`, the index, components, fonts, logos, icons and photos. The copy in Claude alone is not enough. It keeps the user's work portable, and it lets Cowork, Claude Code and any other agent read the same system.

The finished pieces used as references do not go into `design-system/`. Ask whether to save them as examples, and put each approved one in its use case's `examples/`.

## Updating it later

When the user gives feedback about the whole brand (colours, fonts, overall taste), update the design system in both places, in the same session: publish the change to the design system in Claude, then copy the same files into `design-system/`. A change in one place only is not finished. Put the live link in the CLAUDE.md, so every session can find it. Say what changed. Feedback about one use case goes in that use case's `feedback.md` instead.
