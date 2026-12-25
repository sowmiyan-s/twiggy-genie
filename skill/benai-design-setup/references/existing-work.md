# Finding existing work

The project should start from the user's real work, not from a blank page. Look first, then show what you found, then ask. Nothing you find goes into the project without a yes.

## Where to look

Look only where you have access, and say where you looked and where you could not.

| What | Where to look |
|---|---|
| Folder structure | The target folder and its parent. Folders named for a brand, a client or design work: `Design`, `Brand`, `Brand assets`, `Clients/<name>`, `Marketing`. |
| Design systems | Claude Design: list the Design System artifacts, if you can. Folders with a `README.md` plus `tokens.json`, a `design-system.json`, a `DESIGN.md`, a brand guidelines PDF, or `fonts/` and `Logos/` folders. Connectors that hold brand files: Figma, Google Drive, Canva. |
| Finished pieces | Folders of exports (PNG, PDF, MP4, PPTX) named for a use case. The outputs of earlier chats. Design canvases and other artifacts in Claude. |
| Past chats | Claude Code keeps chats in `~/.claude/projects/*/*.jsonl`. Cowork and chat can search past chats on some plans. Look for design jobs: what was made, for which brand, what the user approved ("perfect", "save this", "use this one") and what they corrected. |
| Memory | Claude's memory, memory folders such as `~/.claude/projects/*/memory/`, `CLAUDE.md` files, and notes that mention a brand, design rules or taste. |

Search instead of reading whole files: list folders, search file names, and search chat files for words like "carousel", "thumbnail", "brand", "design system", "logo". Past chats can be very large.

## What to pull out, per brand

- **Design system:** found or not, and where.
- **Use cases:** what they make, from the folder names and the chats.
- **Candidate examples**, per use case: the file, where it came from, and why you think the user approved it (they said so, it was the final version, it was posted).
- **Candidate rules:** corrections the user gave strongly or more than once, as always or never rules, each with the date and the source.
- **Brand-wide taste:** colours, fonts, overall feel. This goes to the design system, not to a `feedback.md`.

## How to show it

Give one short summary per brand: the design system, the use cases, how many candidate examples each use case has, and the candidate rules. Then, in step 1, ask about each use case with a multiple-choice question: which candidates to save. Show the file where you can, not only its name.

- Found is not approved. Ask before you save any found example or rule.
- Always offer to take other examples: files they attach, upload or give a path to.
- If you are not sure a past output was approved, ask. Do not guess.
- Look at every candidate before you offer it. If the file does not match what the chat or the folder says about it (the wrong brand, the wrong use case, a draft saved as a final), or it breaks a brand rule, show it and ask. Do not save it on the approval alone.
- A brand-wide rule you found (colours, fonts, overall taste) needs a yes too. Then it goes to that brand's design system, not to a `feedback.md`, even when it came up during one use case's job. A post or a publish counts as approval.
- A file from outside the project: copy it in and leave the original where it is. A file that is already inside the project folder: move it only with a yes, so it lives in one place.
- Stick to design work. Do not read, copy or repeat passwords, keys, client contracts or other private data you come across.

## Several brands

Group everything by brand. If a chat or folder mixes brands, sort each finding into its brand, and ask when it is not clear. One brand's examples, rules and design system never go into another brand's project.
