# CTRL Neo Studios — Visual Identity & Interaction Guidelines

**For developers, designers and agents starting or reviewing a studio project.**

**Share a visual language. Choose the layout for the work.** A deployment console, a magazine and a studio homepage should be recognisable as ours even when their silhouettes have nothing in common.

> **For agents applying this guide:** A request to apply the identity means a styling and interaction pass. Preserve the existing navigation, information hierarchy, density, panel relationships and responsive behaviour unless the brief calls for a redesign. On a new surface, choose the structure from the task before styling it. There is no default studio page template.

## 01 / What makes it ours

| Studio decision                                                              | Product decision                                                        |
| ---------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Carbon ink, clear neutrals and a deliberate alizarin crimson accent          | Surface colours, data palette, amount of accent and visual density      |
| Inter for work, JetBrains Mono for notation, Instrument Serif for expression | Which faces are needed, reading width, type scale and hierarchy         |
| Precise alignment, crisp silhouettes and purposeful detail                   | Navigation, columns, panels, spacing, shape and breakpoints             |
| Immediate, legible feedback that settles naturally                           | Whether motion helps, what moves and how quickly                        |
| Plain language, specific labels and honest status                            | Product vocabulary, content order and tone appropriate to the situation |

The common principle is **control over attention**. A reader can follow a paragraph without interruption. An operator can spot one failed job among a hundred successful ones. Both are calm designs. Only one needs a narrow column.

### Name and mark

Use **CTRL Neo Studios** in full or **CTRL Neo** where space is limited. Keep the supplied V2 cube's proportions, facets and colours. Choose the asset for the background it sits on. Don't stretch it, redraw it or replace it with a decorative motif. If adjacent text already names the studio, the cube is decorative. Give a logo-only home link an accessible name.

Let the product lead where people came to use the product. A studio credit can live in About. A backend without a human interface needs no visual layer or branding dependency.

## 02 / Choose the structure before the style

Start with a real task and realistic content. Ask **what must be visible together, what needs to stay put, and what can wait?** Use the answers to choose the layout for each view, not once for the whole product.

| If the person needs to…                      | Keep together                                                    | A useful starting point                           |
| -------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------- |
| Compare many things                          | The same properties in the same positions, with units and labels | Aligned rows or a comparison matrix               |
| Inspect one thing without losing their place | Selection, surrounding items and the selected item's details     | List and inspector, or an expandable row          |
| Monitor several things at once               | Current state, exceptions and a common time range                | Coordinated panels or plots on a shared time axis |
| Make or edit something                       | Work surface, frequent tools and save state                      | Editor or canvas with contextual controls         |
| Find a destination                           | Search, categories and distinguishable choices                   | Directory, index, tree or grid                    |
| Read an argument or follow a sequence        | The current passage or step and a way to orient themselves       | Reading column, ordered flow or guided steps      |

These are options, not templates. Combine them where the task changes. Vertical flow works when **order carries meaning**. It fails when people must scroll back and forth to compare information or reach a tool they use repeatedly.

### Four products, different decisions

**Backend service.** An API stays an API. In its documentation, a developer may need the endpoint list, parameter definitions and a request example alongside each other. In an operations console, an engineer tracing a failed request needs a time range, aligned log rows and details for the selected trace. Keep filters in place while they inspect another row. Use mono for request IDs, not for entire explanations.

**Blog service.** The archive is for choosing: compare titles, dates and topics at a glance. The article is for reading: give prose a comfortable measure and let a diagram extend beyond it when necessary. The publishing workspace is for writing: keep the draft, save status and publishing controls within reach. A reader's layout is a poor authoring interface.

**SaaS product.** In a storage workspace, people switch folders, select files and inspect permissions. A folder tree, a dense file list and an inspector can share one viewport. Keep selection and bulk actions visible while results scroll. Billing settings in the same product may need only a short form. Neither screen needs a marketing introduction.

**Public site.** A visitor looking for a project should be able to scan an index and follow a direct link. A visitor exploring the studio's story may enjoy a deliberately paced sequence of images and text. Prism's opening illustration, pauses and oversized closing wordmark serve that second goal. They are not a shared header, body or footer specification.

### When space changes

Preserve the relationship, not the desktop geometry. On a phone, an inspector might become a detail route with Back returning to the same filters, selection and scroll position. A comparison may need pinned labels and local horizontal scrolling. An article can simply reflow. Don't turn every desktop region into a full-width block in source order by default.

**A quick design test:** sketch the view without colour, logos or decoration. Can someone do the job? If a person comparing two plans has to remember the first price while scrolling to the second, fix the structure before adding the identity.

## 03 / Colour is a signal

Start with neutral surfaces. Use **alizarin crimson** to draw attention to a meaningful action, selection or illustration. Keep the surrounding field quiet enough that the accent does its job. Warm paper is an optional editorial treatment, not a tint to apply to every background, border and overlay.

Use the host project's semantic tokens. Where a project has no established theme, these are starting pairs, not a requirement to replace a working palette.

| Role                        | Light     | Dark      |
| --------------------------- | --------- | --------- |
| Canvas                      | `#F8F8F7` | `#1D1D1C` |
| Quiet region                | `#F0F0EF` | `#272725` |
| Raised surface              | `#FFFFFF` | `#333330` |
| Decorative rule             | `#D8D8D6` | `#484846` |
| Strong text                 | `#1D1D1C` | `#F8F8F7` |
| Secondary text              | `#60605D` | `#B4B4B0` |
| Primary link or action fill | `#A52536` | `#F8747E` |
| Label on primary fill       | `#FFFFFF` | `#1D1D1C` |
| Illustration ink            | `#E54D59` | `#E54D59` |

In light mode, a white menu can sit above a near-white canvas; a soft grey can group filters behind it. In dark mode, a lighter graphite surface can bring the menu forward. Use alignment and spacing first. Not every group needs a different fill or a box.

- **Illustration ink is not a button token.** Neither white nor carbon on `#E54D59` reaches 4.5:1 for normal text. Use the paired action colours above.
- Keep success, warning, failure and data series distinct from brand emphasis. If crimson already means danger in a console, use it in the product mark instead of on routine actions. Pair states with labels, icons, patterns or shape.
- Check actual adjacent colours, including hover, focus, selection, overlays and moving fills. Aim for at least 4.5:1 for ordinary text, 3:1 for large text and 3:1 for essential control boundaries and graphical information. Decorative rules cannot be the only way to locate a field.

## 04 / Type, alignment and detail

| Role             | Typeface                                 | Use                                                                                                           |
| ---------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Work and reading | Inter, Helvetica Neue, Arial, sans-serif | Controls, navigation, body copy, tables and everyday headings. Use tabular figures for comparable numbers.    |
| Notation         | JetBrains Mono, ui-monospace, monospace  | Code, identifiers, coordinates and short technical labels. Preserve case and allow copying.                   |
| Expression       | Instrument Serif, Georgia, serif         | Optional editorial titles, quotations and brand lettering. Regular weight; italic for a short turn of phrase. |

A console can use just Inter and mono. An essay can pair serif and sans without technical captions. Don't shrink instructions to the size of figure labels. Test long names, accented characters, large values and enlarged text.

Align what people compare: decimal places in a table, time ticks across plots, labels beside controls, captions with their figures. Put related items closer together than unrelated ones. **Breathing room means less competition, not fewer useful objects.** It can be a small gap between column groups or a long pause in a story.

Crisp cuts, diamonds, dotted leaders, halftone and fine linework are optional. A diamond can mark a selection; a leader can connect a title to a date. If removing a detail improves scanning or makes a control easier to recognise, remove it. Keep textures out of reading text and data.

Use specific verbs: “Restore file”, “Publish draft”, “Send sign-in link”. When an action fails, say what happened, what was preserved and what to do next. Never invent metrics, serial numbers or technical labels for atmosphere.

## 05 / Interaction and motion

**Show the result where the action happened.** A copied ID gets a local confirmation without shifting the row. A save shows pending, then saved or failed. A failed save preserves the draft. A selected row stays identifiable when focus moves into its inspector.

Immediate state changes are valid. When animating a transition, respond at once and ease into rest rather than moving linearly. For routine feedback, try 140–240ms with `cubic-bezier(0.16, 1, 0.3, 1)`; shorten or remove it for repeated actions. Reverse from the current state on interruption. Direct manipulation, measured progress and live data must track reality, not an easing curve.

For expressive surfaces, borrow from the subject: a diagram can separate to show its construction, an ink fill can follow pointer entry, a light pattern can respond to touch. A still image is better when the goal is simply to show what someone made. No shader, scroll reveal, animated entrance or signature gesture is required.

Keep keyboard focus visible, make the first tap work, and preserve native scrolling, zoom and history. Honour reduced motion with direct state changes and equivalent feedback. Let people pause sustained movement. Keep essential text and controls outside artwork; provide a still fallback, pause hidden effects and release their resources.

## 06 / Handoff for developers and agents

Before implementation, be able to say: **“People need to ___ while seeing \_\_\_. We keep ___ in place. On smaller screens \_\_\_.”** For a styling pass, identify which existing components and theme roles will change. Reuse the host project's conventions. Treat changes to navigation, reading order or workflow as separate design decisions, not side effects of branding.

Review the result against the original task:

- [ ] Can someone compare, inspect, read or edit without unnecessary scrolling, memory work or lost context? Try a realistic quantity of content, not just three sample items.
- [ ] On an existing product, did we preserve the routes, shortcuts, useful density and relationships between panels? Can we justify any change by a user need?
- [ ] On a narrow screen, can someone enter details and return without losing their place? Can they still reach frequent actions with enlarged text?
- [ ] Are both themes legible across real states? Can someone identify selection, errors and focus without relying on colour alone?
- [ ] Try keyboard, touch, pointer, cancellation, failure and rapid repeats where applicable. Does the result remain clear with animation disabled?
- [ ] Report what was tested and what was not. A screenshot shows hierarchy, not how a workflow behaves.

**Final test:** If two products look related but arrange information differently because people use them differently, the identity is working.
