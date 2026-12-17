# CTRL Neo Studios — Visual Identity & Interaction Guidelines

**For developers, designers and agents starting or reviewing a studio project.**

Our work should look like a carefully printed technical publication and respond like an instrument under your hand. A precise grid holds everything still. Type, ink and light respond to what you do. When you stop, the work gives you room to think.

**One thing to notice. A clear response when you act. Enough space to enjoy the next thing.**

Prism, the studio website, is the reference implementation. A storage console, an editor and a login screen should feel related to Prism without looking like three more homepages.

## 01 / Start with the experience

Before choosing components, finish these sentences in the project brief or implementation plan:

- **The person here wants to** …
- **The first thing they should notice is** …
- **When they act, they should see** …
- **The moment worth remembering is** …
- **We will leave out** … **so that** …

Design the still version first. Then show what happens between states. A screenshot can establish hierarchy; it cannot establish how a control feels. Prototype the most uncertain interaction early, with real content, at a desk and on a phone.

### The chocolate rule

A mouthful of every chocolate in the box tastes like none of them. Give each idea its own moment.

On Prism, the opening belongs to the moiré plate. The headline and one invitation support it. The next scroll gives you space, then a short story about the club that became the studio. Projects can wait. Pulling the project grid up to fill the gap would erase the pause that makes the story work.

In a working tool, the same rule might mean keeping the file list dense and legible while showing details only for the selected file. **Breathing room is a break in competition, not a fixed amount of whitespace.** Never hide useful information just to make a screen look sparse.

## 02 / What travels between projects

| Keep consistent                                             | Decide for the product                                  |
| ----------------------------------------------------------- | ------------------------------------------------------- |
| Warm paper and carbon, with alizarin crimson for emphasis   | How much space the accent occupies                      |
| Clear alignment, crisp edges and a deliberate reading order | Grid, density, breakpoints and navigation               |
| Serif for expression, sans for work, mono for notation      | Which roles the screen actually needs                   |
| Visible, immediate feedback and non-linear motion           | The gesture, timing and illustration that suit the task |
| The existing studio cube and name                           | Whether the product or studio leads the screen          |

A product does **not** owe us a shader, a full-screen introduction, a card grid or a giant wordmark. A quiet form can be unmistakably ours.

### Mark and name

Use **CTRL Neo Studios** in full and **CTRL Neo** where space is limited. Keep the existing V2 cube's proportions, facets and colours. Choose the supplied light- or dark-background asset for the surface it sits on. Don't stretch it, redraw it as a generic cube or replace it with the diamond motif.

A large serif treatment of the name is editorial lettering, not a new logo. If adjacent text already names the studio, the cube is decorative. If the cube is the only home link, give the link an accessible name.

## 03 / Colour is a signal

Start with warm neutrals. Let crimson identify the active object, the primary action or a single piece of artwork. If every panel demands attention, remove colour until the hierarchy works again. The reference posters use orange; we keep **alizarin crimson**.

Map these roles to the host project's theme. Use role names in components instead of scattering hex values through views.

| Role                        | Light                 | Dark                  |
| --------------------------- | --------------------- | --------------------- |
| Canvas                      | Ivory `#F2EEE5`       | Carbon `#1D1D1C`      |
| Quiet panel                 | Parchment `#E5DFD2`   | Graphite `#272725`    |
| Raised surface              | `#D6CFBF`             | `#333330`             |
| Decorative rule             | `#BDB6A7`             | `#333330`             |
| Strong text                 | Carbon `#1D1D1C`      | Ivory `#F2EEE5`       |
| Muted text                  | `#64625D`             | `#A9A69D`             |
| Primary text or action fill | Crimson 700 `#A52536` | Crimson 400 `#F8747E` |
| Label on that action fill   | Ivory `#F2EEE5`       | Carbon `#1D1D1C`      |
| Print ink / illustration    | Crimson 500 `#E54D59` | Crimson 500 `#E54D59` |

**Print ink is not a button token.** Carbon on print crimson measures 4.45:1; ivory measures 3.28:1. Neither passes for normal text. The primary action pairs above measure 6.22:1 in light mode and 6.26:1 in dark mode. Check the actual composite when a texture, overlay or moving fill sits behind type.

Use at least 4.5:1 for ordinary text, 3:1 for large text and 3:1 for essential controls and graphical information against adjacent colours. Decorative hairlines aren't sufficient as the only visible field boundary. Keep status colours meaningful. An error needs a message, not just a crimson border; a selected row needs a mark or shape, not just a tint.

## 04 / Typography and voice

| Role               | Face and fallback                        | Treatment                                                                                    |
| ------------------ | ---------------------------------------- | -------------------------------------------------------------------------------------------- |
| Display            | Instrument Serif, Georgia, serif         | Regular weight. Start near −0.02em tracking. Use italic for a short turn of phrase.          |
| Interface and body | Inter, Helvetica Neue, Arial, sans-serif | Sentence case. Use weight and placement before adding colour. Keep long reading comfortable. |
| Technical notation | JetBrains Mono, ui-monospace, monospace  | Values, identifiers, code and short captions. Preserve case for actual data.                 |

Prism's small printed captions use 500 weight, 0.72rem type, 1.5 line height and 0.045em tracking in uppercase. This is a figure label, **not** the default size for instructions or controls. Check real labels, long names, accents and descenders before tightening line height or masking a line.

Write like the people who made the thing. Prefer “It started in late 2022 as a small club project” to “Driven by a passion for innovation.” Name the outcome on buttons: “Read our story”, “Restore file”, “Send sign-in link”. In errors, say what happened, what was preserved and what the person can do next. Never invent a statistic, serial number or technical label to fill a composition.

## 05 / Build the page like a printed object

- **Align across sections.** A heading, figure edge and caption should share a deliberate axis. An offset paragraph can create a second axis. Avoid a stack of unrelated centred boxes.
- **Group by proximity.** Related modules can nearly touch. Leave a visibly larger interval before the next idea. On narrow screens, preserve reading order rather than shrinking the desktop composition.
- **Start with square edges.** Cut corners where separate pieces meet or a control should feel pressable. Prism starts at 12px on large panels and 9px on opposing button corners. Four clipped corners can leave a small diamond of background. Don't notch every input, tooltip and table cell.
- **Give marks jobs.** A diamond locates a section or selection. A dotted leader connects a title and its metadata. Registration brackets frame an illustration. Remove any mark that explains nothing or looks like a control but isn't one.
- **Use texture selectively.** Halftone, fine hatching and grain describe a surface. Keep them away from reading text. Check thin patterns at actual display scale; soften them if they shimmer or vibrate.

### Art direction

Choose a subject from the work itself. A chemistry library might use orbital curves; a storage tier change might move a file between two clearly labelled regions. If swapping the artwork between unrelated products makes no difference, the subject is too generic.

Make a strong still first. Let the interaction disclose something about the subject. A set of lines can separate to reveal its construction; two sets can interfere to produce moiré. Use glow where something appears to emit light, not as a halo around every button. A photograph or product screenshot is better than an abstract graphic when the point is to show what someone made.

## 06 / Motion has a cause

**No linear UI motion.** A control answers immediately, then settles. A larger surface can take longer to come to rest. Never make a person wait for a decorative animation before the action takes effect. Real progress, direct manipulation and data must stay truthful: don't ease a file transfer percentage or make a dragged handle lag behind the finger.

Think in three materials. Pick one to lead an interaction.

| Material | What moves                                      | Example                                                                        |
| -------- | ----------------------------------------------- | ------------------------------------------------------------------------------ |
| Paper    | Edges, seams, masks and compression             | A button gives under pressure and returns on release.                          |
| Ink      | Fills, lines, lettering and dots                | Colour enters from the pointer's side and drains toward the exit.              |
| Light    | Interference, refraction and a short-lived glow | A second family of lines trails a moving point and settles into a new pattern. |

### Starting values, not a timing quota

| Intent                   | Starting point                                                |
| ------------------------ | ------------------------------------------------------------- |
| Settle into place        | `cubic-bezier(0.16, 1, 0.3, 1)`                               |
| Small mechanical rebound | `cubic-bezier(0.3, 1.6, 0.4, 1)`                              |
| Press                    | About 90ms; Prism's large ink button compresses to 95.5%      |
| Routine control feedback | 140–240ms; shorter for repeated work                          |
| Expressive ink sweep     | 600–700ms, with the visible response front-loaded             |
| Editorial line reveal    | About 1.1s, staggered by 90ms; play once, then leave it still |

Use overshoot for small displacements, not opacity, reading text or entire screens. Use a damped spring when velocity should matter. If the pointer reverses halfway through, reverse from the current state. Don't queue animations, snap back to the start or leave a pressed state stuck after cancellation.

### What counts as a response?

For an expressive link, a two-pixel arrow nudge alone feels unfinished. In Prism's primary button, ink sweeps in from the entry side, the arrow extends, the surface compresses on press and rebounds on release. The position of the rest of the page never changes. Keyboard focus gets the same emphasis plus a visible ring. A tap activates the link the first time.

For a repeated operation, the best response may be quieter. When someone copies an identifier, confirm “Copied” beside the control without shifting the row. If copying fails, keep the identifier selectable and explain the failure. A beautiful ripple cannot substitute for the result.

## 07 / Adapt the identity to the job

These are design examples, not required features.

| Surface                   | Lead with                                        | Let the response carry the identity                                               | Leave out                                               |
| ------------------------- | ------------------------------------------------ | --------------------------------------------------------------------------------- | ------------------------------------------------------- |
| Studio homepage           | One memorable plate and a human headline         | Pointer, press and scroll change the artwork; the story enters quietly afterwards | Competing promos above the fold                         |
| Storage console           | The files, their state and the current selection | A crisp selection mark, a related detail pane and accurate operation progress     | Intro sequences and a card for every metric             |
| Sign-in                   | The next required action                         | Clear focus, immediate submission feedback and a useful recovery path             | Ambient movement behind fields and delays before typing |
| Developer documentation   | The answer and a usable example                  | Stable anchors, legible code and local copy feedback                              | Scroll reveals on every paragraph                       |
| Library with no interface | Clear API examples and documentation             | Apply the identity to the docs or demo when one exists                            | Runtime UI or branding dependencies                     |

## 08 / Implementation rules for developers and agents

1. Read the project's existing theme, components and accessibility conventions. Reuse them. Map the roles above once at the theme boundary. A component library supplies behaviour; its default layout does not decide the composition.
2. Build the semantic, usable state first. Keep links as links and buttons as buttons. Keep focus visible above fills and inside clipped edges. Never put essential text or the only action inside a canvas.
3. Design rest, focus, hover, press, release and cancellation together. For work that takes time, include pending, success and failure. Do not show success until the operation succeeds.
4. Keep native scrolling, zoom, history and keyboard navigation intact. Touch is not hover. Preserve vertical swipes through interactive artwork and offer an accessible control for any meaningful gesture.
5. Honour reduced motion. Show the final composition immediately, replace travelling effects with direct state changes and stop ambient drift. Keep the feedback. Give sustained automatic motion a way to pause or stop.
6. Use CSS for simple responses, SVG for linework and a shader only when the optical effect warrants it. Reserve the artwork's layout space, provide a still fallback, cap rendering cost, pause offscreen or in hidden tabs and release resources on exit. Never ship an empty rectangle or a dead control when graphics fail.
7. Keep the change proportional. Don't install a motion library for a hover state, import Prism into another application or redesign unrelated screens to make one component fit.

### Review before handing off

- [ ] At a glance, can someone name the main object and the next action? What could be removed without losing meaning?
- [ ] Is there a genuine quiet interval after the most expressive moment? In a tool, can someone repeat the main task without watching a performance?
- [ ] Does every action give an unmistakable response? Try rapid repeats, reversing halfway, cancelling and failing. Check that the final state is correct.
- [ ] Try keyboard only, touch and pointer. Check visible focus, first-tap activation, vertical scrolling and Back. Check reduced motion separately.
- [ ] Inspect both themes, a narrow phone, a wide screen, enlarged text and real long content. Check contrast in active states, not only at rest.
- [ ] If graphics are enhanced, disable the enhancement. Can someone still read, navigate and complete the task? Does the effect stop consuming resources when out of view?
- [ ] Report what you actually tested. Distinguish a screenshot from an interaction test and an emulated viewport from a physical device.

## Reference shelf / Prism

Paths are relative to the Prism repository. Use these to inspect a decision, not as dependencies for another project.

| Reference                                                                   | What to study                                                                                     |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `references/147678a1be133cd1aa78952dc8c7955e.jpg`                           | Joined panels, negative-space diamonds, geometric figures, then a change of scale into serif type |
| `references/31-dispatch-grid-notched.webp`                                  | Shared construction lines, asymmetric space, fine arcs and one uninterrupted field of colour      |
| `app/assets/css/main.css`                                                   | Full paper and crimson ramps, theme roles, typography, easing curves and cut geometry             |
| `app/components/AppLogo.vue` and `public/v2-ctrl-neo-{light,dark}-nobg.png` | Studio lockup and theme-specific cube assets                                                      |
| `app/components/InkButton.vue`                                              | Directional fill, pressure, rebound and inset keyboard focus                                      |
| `app/components/MoirePlate.vue`                                             | Interactive linework, spring response and a still fallback                                        |
| `app/components/Reveal.vue` and `app/pages/index.vue`                       | One-time reveals and the pause between the opening and the studio story                           |

**Final test:** Remove the logo. Does the work still feel like CTRL Neo? Turn off the motion. Does it still work? Turn it back on. Is there a reason to touch it again?
