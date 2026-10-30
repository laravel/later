# Design

Later's design system is called Evening Lamp: a dark room with one lamp on. Later speaks first, in a serif voice, and the person replies briefly. Every screen of Later follows these rules.

- Tokens live in `resources/css/app.css`. Components live in `resources/js/components/later`, and the settings pieces in `resources/js/components/settings-section.tsx`.
- `/design-system` (`resources/js/pages/design-system.tsx`) shows the system to people. When you change a component that page shows, update the page too.
- There is no light mode. Never add `dark:` variants or a theme switch.

## Principles

- One lamp. Amber means "act here" or "now". Everything else is warm greys and cream.
- Later's voice is serif. The interface around it is sans.
- Quiet by default. No shadows on everything, no gradients, no badges for the sake of it. A thing earns weight by mattering right now.
- Nothing overlaps. No control sits on top of another, at any width.
- Motion says what just changed, then stops.

## Color

Use the tokens, never raw hex values or Tailwind's palette (`bg-amber-400`, `text-zinc-500`).

| Token              | Hex       | Use                                                                           |
| ------------------ | --------- | ----------------------------------------------------------------------------- |
| `background`       | `#15120E` | The ground of every page.                                                     |
| `card`             | `#221D17` | Raised surfaces: cards, the composer, user messages, drawers.                 |
| `accent`           | `#2B251E` | Hover and selected fills, such as the active tab.                             |
| `border`           | `#2B251E` | Hairlines and dividers.                                                       |
| `input`            | `#3A3229` | Borders of fields, chips and outlined buttons.                                |
| `foreground`       | `#EFE8DC` | Text that matters. 15.3:1 on the ground.                                      |
| `soft`             | `#CFC6B6` | Follow-up lines and body copy. 11.0:1.                                        |
| `muted-foreground` | `#A89F90` | Labels, times, meta lines, finished to-dos. 7.1:1.                            |
| `primary`          | `#F5B451` | The primary action, "now", the next to-do, the full stop in the logo. 10.3:1. |
| `primary-hover`    | `#FFD28A` | Hover on the primary action, and text that was just rewritten.                |
| `late`             | `#E9826A` | Late to-dos, errors, deleting. Also `destructive`.                            |
| `listening`        | `#7FC98A` | Connected, done checks, waiting for replies.                                  |

- One amber button per moment. A screen with two `primary` buttons is wrong: make one `outline` or `ghost`.
- Tints are the token with opacity: `bg-primary/10`, `border-late/40`, `bg-listening/10`. Never mix a new color.
- The only gradient is the lamp: `var(--lamp)`, a soft amber glow at the top of the page, already on `body`.
- Selection, focus and the caret are amber. Focus is a 2px amber ring from `:focus-visible` in `app.css`.

## Type

| Role               | Font               | Size                         | Tailwind                                                            |
| ------------------ | ------------------ | ---------------------------- | ------------------------------------------------------------------- |
| Later's first line | Newsreader 400     | 26px, 30px from `sm`         | `font-serif text-[26px] leading-[1.45] sm:text-[30px]`              |
| Later's reply      | Newsreader 400     | 19px, 21px from `sm`         | `LaterText tone="lead"`                                             |
| Later's follow-up  | Newsreader 400     | 18px, 19px from `sm`, `soft` | `LaterText tone="follow"`                                           |
| Page title         | Newsreader 400     | 40–48px                      | `font-serif text-[40px] leading-[1.1] text-balance sm:text-5xl`     |
| Section title      | Newsreader 400     | 26px                         | `font-serif text-[26px] leading-tight`                              |
| Card title         | Newsreader 400     | 22–28px                      | `font-serif text-[23px] leading-tight sm:text-[28px]`               |
| Headline (landing) | Newsreader 400     | 52–88px                      | `font-serif leading-[1.02] tracking-[-0.02em]`, italic for the turn |
| Interface          | Inter 400/500/600  | 13–16px                      | `text-sm`, `text-[13px]`, `text-[15px]`                             |
| Meta line          | Inter 400          | 12px, `muted-foreground`     | `text-xs text-muted-foreground`                                     |
| Label              | Inter 600          | 12px, uppercase, 0.08em      | `<SectionLabel>`                                                    |
| Code               | JetBrains Mono 400 | 12–13px                      | `font-mono`, code only                                              |

- Serif is for what Later says and for titles. Never set buttons, fields or labels in serif.
- Empty states are serif italic in `muted-foreground`: "Nothing due today. Enjoy the quiet."
- Times and counts use `tabular-nums` so they do not jump as they change.
- Headings that can wrap use `text-balance`.
- Inputs are 16px on phones (`text-base md:text-sm`) so iOS does not zoom.

## Shape and size

| Radius             | Value  | Use                                   |
| ------------------ | ------ | ------------------------------------- |
| `rounded-full`     | 9999px | Buttons, chips, pills, tabs, avatars. |
| `rounded-xl`       | 12px   | Fields and selects.                   |
| `rounded-2xl`      | 16px   | Rows, tiles, icon wells.              |
| `rounded-card`     | 20px   | Cards and grouped lists.              |
| `rounded-composer` | 22px   | The composer.                         |
| `rounded-[24px]`   | 24px   | The Next up card.                     |
| `rounded-drawer`   | 28px   | Drawers and sheets.                   |

- Every control is at least 44px to the touch. When a control looks smaller, such as a 36px chip or an 18px "?", give it the full hit area with a `before:` pseudo-element (`before:absolute before:-inset-y-1 before:inset-x-0 before:content-['']`).
- Icons are lucide-react, 14–18px (`size-3.5`, `size-4`, `size-[18px]`), with `aria-hidden` when a label is next to them.
- Borders are 1px. Raised surfaces use `bg-card` and a `border-border` hairline. Shadows are rare: the tip card, menus, and the faint amber glow under the Next up card.

## Layout

- Every signed-in page is `AppLayout`: a 64px header (logo, time of day, avatar) over a scrolling `main`, in `h-dvh`.
- Reading content is one column: `mx-auto w-full max-w-[720px] px-4 sm:px-10`. The 16px side gutter on phones is the minimum.
- From 1280px (`useIsWideScreen`), your day sits beside the conversation in a 25rem column. Below that it opens in a sheet.
- Space siblings with `gap-*`, not margins. Common steps: 8px inside a group, 12–16px between groups, 40px between page sections.

## Responsive rules

- Nothing overlaps. No absolute "?" or badge on the corner of another control. Tips sit inline, beside what they explain.
- A row of chips that does not fit scrolls sideways on phones, with a fade at the edge (`overflow-x-auto [scrollbar-width:none]` plus a `mask-image`), and wraps from `sm`.
- A row of buttons that does not fit wraps (`flex-wrap`). Keep the help or code link in its own `shrink-0` slot so it never drops onto a line by itself.
- Label and control sit side by side from `sm` and stack on phones (`SettingsRow` does this).
- Long text truncates (`truncate`, `min-w-0` on the flex child) or breaks (`break-words`). It never pushes the layout wider than the screen.
- Check every change at 375px, 768px and 1280px or wider. The page must not scroll sideways at any width.

## Motion

| Token             | Value                            | Use                                                |
| ----------------- | -------------------------------- | -------------------------------------------------- |
| `--ease-out`      | `cubic-bezier(0.22, 1, 0.36, 1)` | The one curve, for everything.                     |
| `--motion-fast`   | 150ms                            | Presses, hover, menus.                             |
| `--motion-ui`     | 240ms                            | Dialogs, drawers, new things appearing, tabs.      |
| `--motion-travel` | 320ms                            | Something moving to a new place, a word fading in. |
| `--motion-glow`   | 1400ms                           | A nudge glowing once in amber, then settling.      |

| Animation           | Use                                                                                                 |
| ------------------- | --------------------------------------------------------------------------------------------------- |
| `animate-fade-up`   | A new message, card or section arriving.                                                            |
| `animate-fade-in`   | A panel or status line swapping in place.                                                           |
| `animate-pop-in`    | Small things appearing: tool chips, suggestion chips, a check mark, a dot. Stagger a group by 50ms. |
| `animate-word-in`   | Each word of a reply as it arrives, done by `LaterText`.                                            |
| `animate-glow`      | A to-do that was just added.                                                                        |
| `animate-text-glow` | Text that changed without a click, through `FreshText`.                                             |
| `animate-shimmer`   | What Later is doing right now, such as "Thinking".                                                  |

- Only animate what is new. A message that was on the page when it loaded stays still. In the conversation, pass `isLive` for messages that arrived after load.
- Always use `motion-safe:` on entrance animations. `app.css` also cuts every animation to 1ms for reduced motion.
- Transitions name what they change (`transition-colors`, `transition-transform`) with `duration-(--motion-fast) ease-out`. Never `transition-all`.
- No bounces, no springs past their target, no loops except a pulse that means "working" or "recording".

## Components

Reuse these before writing new markup.

| Component                         | File                        | Use                                                                                                         |
| --------------------------------- | --------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `Wordmark`, `Mark`                | `later/mark.tsx`            | The logo: the italic "l" with the amber full stop, and "later".                                             |
| `SectionLabel`                    | `later/section-label.tsx`   | Small uppercase labels: "Today", "Your settings".                                                           |
| `Button`                          | `ui/button.tsx`             | `default` (amber, one per moment), `outline`, `ghost`, `secondary`, `destructive`. Sizes are all 44px tall. |
| `Chip`                            | `later/chip.tsx`            | Suggestions and quick replies.                                                                              |
| `ToolChip`, `TodoChip`            | `later/tool-chip.tsx`       | A tool Later used, with a state dot. A to-do Later saved or changed.                                        |
| `LaterMessage`, `LaterText`       | `later/later-message.tsx`   | What Later says: no bubble, serif, a small "Later · 21:30" line above.                                      |
| `UserMessage`                     | `later/user-message.tsx`    | What the person said: a small `card` pill on the right.                                                     |
| `ActionCard`                      | `later/action-card.tsx`     | A decision Later needs: the question in serif, one amber button, one outlined.                              |
| `Composer`                        | `later/composer.tsx`        | Suggestions, then the field with send or mic, then a quiet row of tools.                                    |
| `TodayStrip`                      | `later/today-strip.tsx`     | The Next up card at the top of your day, with Done, Snooze and Ask Later, and the day as dots.              |
| `YourDay`, `TodoRow`              | `later/your-day.tsx`        | A strip of days from today, then Someday and Done. Rows in one card, with a circle to finish a to-do.       |
| `CatchUpDrawer`                   | `later/catch-up-drawer.tsx` | One to-do in a drawer.                                                                                      |
| `Tip`                             | `later/tips.tsx`            | The amber "?" that explains how a part is built. Inline only.                                               |
| `FreshText`                       | `later/fresh-text.tsx`      | Text that glows when it changes without a click.                                                            |
| `SettingsSection`, `SettingsRow`  | `settings-section.tsx`      | Settings: a serif title, then rows in a card. Label left, control right.                                    |
| `Sheet`, `Dialog`, `DropdownMenu` | `ui/`                       | Overlays. Confirm anything that deletes in a `Dialog`.                                                      |

## States

- **Next:** amber. The label says "Next · in 48m", the time is `text-primary`, the circle has an amber ring.
- **Late:** `late`. "Late · Fri 18:00", with a red ring or dot.
- **Done:** `muted-foreground` with `line-through`, and a green check on `bg-accent`.
- **Waiting for replies:** a small `listening` dot before the meta line.
- **Saving:** the row at 60% opacity with `aria-busy`, and no menu until it is saved.
- **Empty:** one serif italic line that says what will show up there and how.
- **Error:** a `late` line or alert, with a way out such as Retry or Dismiss.

## Accessibility

- Real `<button>` and `<a>` elements, never clickable `<div>`s. Icon-only buttons get an `aria-label`.
- Tabs use `role="tablist"`, `role="tab"` with `aria-selected`, and `role="tabpanel"`.
- Live text that changes on its own, such as "Listening…", sits in `aria-live="polite"`.
- Color is never the only signal: late also says "Late", done is also struck through.
- Text contrast is at least 4.5:1. Every text token above passes on `background` and `card`.

## Before you ship a screen

- It uses tokens only, and at most one amber button.
- Nothing overlaps or scrolls sideways at 375px, 768px or 1280px.
- Every control is 44px to the touch and has a visible focus ring.
- New things animate with `motion-safe:`, and things already on the page stay still.
- The copy follows `writing.md`.
- `/design-system` still matches.
