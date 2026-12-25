---
name: anti-ai-slop
description: Stops Claude from using its default design look, the one people spot as AI-made in two seconds. Use it every time you create or restyle a visual design with Claude, such as a landing page, website, slide deck, carousel, infographic, social post, ad creative, dashboard, one-pager, email or thumbnail. Also use it when the user says "no AI slop", "this looks AI-generated", "make it not look like AI", "avoid the default Claude style", "anti-slop", or asks for a design review against AI patterns. It bans the default patterns, makes Claude choose a real direction first, and runs a check on the finished design before the user sees it. By Ben AI.
---

# Anti AI Slop

Claude has a default look. When nobody gives it a direction, it picks the same safe choices every time, and people now know that look. This skill bans those choices, makes you pick a real direction before you build, and checks the result at the end.

One rule sits above all others: **the brand wins.** If the user's design system or brand guide really uses one of the banned patterns (for example a cream background), keep it and say so in one line. This skill removes defaults, not decisions.

## Step 1. Choose a direction before you build

The default look happens when no decision was made. So make the decisions first, in this order, and write them down in a short block:

1. **Source of the look.** Use the user's design system if there is one. If not, use the references they gave. If there are none, ask for one or two references, or propose two clearly different directions and let them pick.
2. **Colour.** One background, one text colour, one accent with one job. Take them from the brand or the references. Never from the banned list below.
3. **Type.** At most two font families, chosen for this brand. Name them.
4. **Layout idea.** One sentence on what makes this layout fit this content. "Heading, subheading, card grid" is not an idea.
5. **One thing to remember.** The single detail a person should remember after they close the page.

If you cannot fill in a line without a default, stop and ask the user.

## Step 2. Never use the default look

These are the patterns that make a design look generated. Do not use any of them unless the brand truly does.

### Colour
- A cream or off-white beige background as the "tasteful" default.
- An orange-brown, terracotta or rust accent colour.
- Purple-to-blue gradients, and gradients behind a hero as a blob.
- Gradient text. Show emphasis with weight or size.
- Glow, glass, blur or neon used as decoration.
- Grey text on a coloured surface. Tint muted text from the surface colour instead.

### Type
- A serif headline with one word in italics.
- Tiny labels in all caps above a heading (eyebrow labels). The heading carries the point.
- Text too small to read. On screens, nothing below 14px.
- Three heading sizes that look almost the same. Use a real size scale.
- More than two font families.

### Layout
- The default hero: centred headline, grey subline, two buttons, a shape behind.
- The same rounded card everywhere. Pages built from same-size cards with an icon, a title and two lines.
- Three equal feature cards, unless the content really is three equal things.
- Cards inside cards.
- The "big number, small label, three stats" block.
- Section numbers like 01 / 02 / 03, unless the order matters to the reader.
- A thick coloured border on one side of a card.
- A thin line trailing off a section heading, or divider lines under every heading.
- Every section built as "heading, subheading, grid". Change the rhythm between sections.

### Content
- Filler words: unlock, elevate, seamless, supercharge, empower, revolutionize, next-level.
- Made-up numbers, customer logos or quotes. Use real ones or mark the slot as a placeholder.
- Sentences where a label will do. Narration on cards.
- A headline that sounds clever and says nothing. Say what the person gets, in plain words.

### Detail
- Emoji or text symbols used as icons.
- Icons from mixed sets, or with mixed stroke widths. Use one icon set.
- A company logo drawn from memory. Use the real file.
- Circles or shapes cut around a person's photo. Use a real cutout.
- Bounce or elastic motion. The same entrance animation on every section.

## Step 3. Do this instead

- One clear point per block. Cut the copy, then check that it still says the point.
- One accent colour, used for one job (for example only the main action).
- More space above a heading than below it. Tight groups, clear gaps between groups.
- Spacing on one step (for example 4 or 8 px). No random gaps.
- Readable contrast: 4.5 to 1 for body text, 3 to 1 for large text.
- Real content and real numbers. Sample names in product mock-ups.
- One motion moment that means something, not many small effects.
- One clear main action per screen.

## Step 4. Check the finished design

Before you show the design, look at the rendered result, not the code. Then go through this list and fix every hit:

- [ ] No pattern from Step 2 is in the design, or each exception is a real brand choice and is named.
- [ ] The five decisions from Step 1 are visible in the result.
- [ ] Colours and fonts match the design system or the references.
- [ ] One icon set. Real logos.
- [ ] Nothing is too small to read. Contrast passes.
- [ ] It works on a phone width (375 px) with no side scroll.
- [ ] Sections do not all have the same structure.

Then tell the user in two or three lines: the direction you chose, any banned pattern you kept because the brand uses it, and what you fixed in the check.

## When the user asks for a review

If the user gives you an existing design and asks whether it looks AI-made, go through Step 2 and list every hit with where it is. Then give the three fixes that change the most, in order. Do not redesign unless they ask.
