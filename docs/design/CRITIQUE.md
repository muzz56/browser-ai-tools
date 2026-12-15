# Design pass: critique of v1 and what changed

Screenshots: `before-*.png` (v1) and `after-*.png` (v2) in this folder, at 375 and 1440 px, dark and light.

## The 10 biggest problems in v1

1. **Off-brief palette.** A warm ember orange→amber gradient on brown-black neutrals. It reads as a generic "warm startup", not a precise utility, and the light mode is the same warm cream flipped rather than designed.
2. **Gradient everything.** The gradient headline text, gradient primary buttons and gradient logo flame are the template look the design bar bans.
3. **Decorative motion.** A blurred, glowing blob behind the hero and an infinitely flickering logo flame. Neither explains any state.
4. **Generic feature strip.** Three identical "0 bytes / No sign-up / Cached once" cards are the three-column features section.
5. **Card-grid tool index.** Eight identical rounded-2xl cards (icon, title, two grey lines, chips). This is the most "AI-generated" pattern on the page, it's slow to scan, and it hides the useful facts (size, device).
6. **Fake window chrome.** macOS traffic-light dots on a mock network panel: decoration pretending to be UI.
7. **AI clichés in the UI.** A sparkle icon on the Summarise button and the redactor's "AI" chips.
8. **Type without a system.** A serif display face in italic for the headline next to Inter body text. There's no mono for data, so sizes, timings and timestamps don't line up.
9. **Weak instrument feel on tool pages.** A small dashed drop zone, no before/after slider for the background remover, and a consent box that doesn't show download speed or a clear "cached ✓" state.
10. **Keyboard.** "/" focused search, but the grid had no arrow-key movement, no visible shortcut hints and no Esc to clear.

## v2 direction

Mostly monochrome, Swiss, crisp: cool neutrals, one signal-blue accent (#2F5BFF; #7C9BFF as text on dark), hairline rules instead of shadows, small radii, Schibsted Grotesk for display, Inter for text, JetBrains Mono for every number. One icon family (Lucide). A geometric logo mark (a block with a hearth opening and a blue core). Motion only for state, 120–200 ms ease-out.

## What changed, problem by problem

1. Tokens rebuilt in `src/styles/global.css`: cool neutrals, `#2F5BFF` fill (`#7C9BFF` as text on dark for AA), semantic ok/warn/danger with soft backgrounds, and a light theme with its own values.
2. No gradients anywhere. Solid primary buttons, solid accent text.
3. Removed the glow blob and the flickering flame. Motion is now 150 ms ease-out on state changes, a 180 ms "rise" for content that appears, and a loading shimmer only while something loads; all of it is off under `prefers-reduced-motion`.
4. The three feature cards became a ruled **spec sheet** (Uploads 0 bytes / Account / Runs on / Models / Source).
5. The card grid became a numbered **tool index** with columns for category, download size and hardware, so it scans like a table and collapses to stacked rows on mobile.
6. The fake window chrome is gone.
7. The sparkle is gone. Summarise uses a list icon; the redactor's model-found mark is a neutral scan glyph. All icons are Lucide at one stroke weight.
8. Type: Schibsted Grotesk (display, tracking −0.025 to −0.04em), Inter (text), JetBrains Mono (sizes, timings, timestamps, counts, labels).
9. Tool pages: a large drop zone with registration corners, a paste hint and a drag state; the consent card shows download size, where it runs, licence and cache status (✓ Cached), then live bytes, %, MB/s and time left with Cancel; a before/after **compare slider** (drag or arrow keys) on the background remover and upscaler; skeletons shaped like the real layout; and errors that say what happened plus the fix.
10. Keyboard: `/` focuses search, `↑`/`↓`/`Home`/`End` move through tools, `Enter` opens, `Esc` clears. Hints are shown under the index.

Checked after the change: no horizontal scroll on 12 pages at 375, 768 and 1440 in both themes; no console errors; reduced motion honoured; keyboard path verified headlessly.
