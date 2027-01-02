# Design System: Memento Mori

How the page looks and moves, and why. What it does and its words: `PRODUCT.md`.

The page has two styles, each a whole look of its own: **Bricks**, the one it opens on, and **Ash**, dark. What holds in both:
- **They share the page, not the look.** Same places to press, same keyboard, in the same HTML, and the same order save on a phone. Form, typeface, words and movement belong to each.
- **The system theme changes nothing.** The person chooses a style, not the light of the room. Each declares `color-scheme: only …`, and the colour around the page (`theme-color`) is its background.
- **Nothing is waited for in white.** A page that remembers Ash opens on its night, before its sheet is there.

# Bricks

## Overview
**Creative North Star: "the building instructions".** A sky, a plate of studs, an ink line around each piece, white cards with round corners, a red outline where the next brick goes. The colour belongs to the moments: the interface stays in sky, ink and white, so that a life is the most colourful thing on the screen.

**Light only, on purpose.** "Dark or morbid" is how the bricks fail. `index.html` declares `color-scheme: only light` and there is no dark rule: with a dark system theme, the page looks the same. `only` counts: without it, a browser that darkens sites turns the cards black and the words pale on the sky.

## Colors
| Colour | Value | Role |
| --- | --- | --- |
| Ink | `#16242e` | text, lines, focus, solid buttons, outlines and marks of the bricks |
| Sky | `#8ed0f2` | background of the page and of the view |
| Plate | `#bfe6f8` | the plate, and what lights up under the pointer in a list or behind an arrow or a cross |
| Stud | `#cbecfa` | the empty studs (`drawing.ts`) |
| Paper | `#fff` | cards and fields |
| Red | `#e2382c` | where the brick goes, a refused field, caret |
| Deep red | `#96180f` | error text: red is too faint to read on the sky |
| Placeholder | `#4c6675` | the words that wait in a field |
| Empty date | `#3f5868` | the date of birth not yet given, in Safari |
| Ink, lighter | `#2b4352` | a solid button under the pointer |

Values live in `src/styles/bricks/`: `bricks.css` for the page, `drawing.ts` for the scene and `picture.ts` for the small bricks, except the ink of the scene, written as decimals in the shader of `scene.ts`. The sky is also the `theme-color` of `index.html`, and the background of `src/page.css` until the sheet is there. `public/icon.svg` and `docs/try-the-demo.svg` write the ink and the three reds of Family again. The pictures show them all: `public/apple-touch-icon.png`, `public/share.png` and those of the README in `docs/`. Change every copy together, and take the pictures again.

A lived week is white in one of three tones, `#ffffff`, `#f3f9fc` or `#e9f3f8`, so that the field reads as many bricks.

Each category has three shades (`COLORS` in `picture.ts`). On the plate, a brick takes one, so that neighbours can be told apart. In the small bricks of the page, the three are its faces: plain in front, light on top, dark on the side.

| Category | Plain | Light | Dark | Mark |
| --- | --- | --- | --- | --- |
| Family | `#e2382c` | `#f2594a` | `#c92c22` | none |
| Love | `#f08fb4` | `#f9aecb` | `#e5719c` | ring |
| Studies | `#ffd02e` | `#ffdf66` | `#fbbd14` | cross |
| Work | `#3d6fd6` | `#5d8cea` | `#2f5cbd` | dot |
| Travel | `#1b9a59` | `#35b874` | `#128049` | line |
| Other | `#f58a1f` | `#ffa64a` | `#e27610` | bar |

**The Mark Rule.** Nothing is told by colour alone: a category also has its mark, printed in full ink on the sides of its bricks and the top of its studs. Family stays plain, because ink shows least on red in protanopia. From afar the marks fade with the outlines, between 9 and 17 pixels a stud: they would only be noise.

## Typography
Figtree, served by the site itself, falling back to `sans-serif`. Sizes are in rem, so that they follow the size chosen in the browser.

| Size | Use |
| --- | --- |
| `2.75rem` (44 px) | title of the page, weight 800 |
| `2.125rem` (34 px) | that title at 860 px wide or less, or 720 px high or less |
| `1.25rem` (20 px) | headings, weight 800 |
| `1.125rem` (18 px) | sentence under the title, fields, solid buttons, the question of a dialog |
| `1rem` (16 px) | everything else, weight 500 |
| `0.9375rem` (15 px) | hint under the field, footer |

Weight 800 is for what is looked for (titles, the label of the date of birth, solid buttons, bricks), 700 for links, errors and messages.

## Layout
- **Two columns**: words in `420px`, the view in the rest, both as high as the window. The words scroll alone, with a shade at the bottom while there are more. In a window 720 px high or less, they close up.
- **860 px wide or less**: one column, the view first, `44svh` high and `260px` at least. `svh`, so that it does not change size when the browser hides its bars.
- **The view stays in sight** (sticky) while the form scrolls under it, so that a brick is seen falling. Not in a window under 500 px high. The sky-coloured shadow around it hides what scrolls there. `#top` fills the gaps its round corners leave at the top, and gives Safari the sky for its status bar.
- **A phone held sideways** (600 to 860 px wide, 480 px high or less): two equal columns again.
- **To admire**: the view takes the whole window, with one button to come back.
- **On paper**: the plate as it is on the screen, in colour, with the week and its moments beside it, or above it on a narrow sheet. No button, no field, no message, no open list, no sky around the words.

**The Still Buttons Rule.** What is pressed again and again must not move: placing or taking out a brick leaves the brick buttons where they are. What comes and goes sits below them, and the sentence above them is the same for every category. Going to another week can still move them, because the card above grows with "Back to today", a date error or dates on two lines.

**Messages.** A date error sits under its field. Every other message sits under the bricks, next to "Undo".

## Elevation & Depth
No drop shadow in the interface: the ink line and the white do the work, and relief belongs to the 3D scene. The only two `box-shadow` are functional: the sky around the sticky view, and the white ring around the focus of "Admire", which would be lost on the ink of the bricks. The same white casing goes under the red outline, since bricks can be red.

## Shapes
- One line: `2.5px` of ink, around cards, fields, solid buttons and the view.
- One radius: `14px`. `9px` for what has no line: arrows, crosses, rows of the list.
- Icons are drawn with a stroke of `2.6` and square ends.

## Components
- **Brick button** (the one to remember): the bricks are the buttons that place them. Its name under it, it rises `5px` under the pointer or the keyboard and sinks `4px` when pressed. The last one used keeps an ink frame on a veil of white: it is what Enter places.
- **Solid button**: ink, white words, `48px` high. One for what a screen is for.
- **Link button**: every other action, underlined, `44px` high at least; the line thickens under the pointer.
- **Icon button**: `44px` square, no line. At the end of its range it fades and stays focusable (`aria-disabled`).
- **Field**: paper, `52px` high (the date to go to is smaller: `44px` high, words in `1rem`, and it goes under its label when larger text would cut the year); the border of the date of birth turns red when it is refused.
- **Card**: paper, line and radius; the dialogs are cards too, and the page does not move behind them.
- **Small brick**: in lists, a moment shows its brick, with its category in words.
- **Focus**: `3px` of ink on everything, `3px` away, or `3px` inside for the rows of the list, which would cut it. Never remove it.
- **Selected text**: paper on ink. The blue of the browser does not show on the sky.
- **High contrast** (`forced-colors`): a transparent border becomes visible there. The other brick buttons give theirs the colour of the page, so that only the one Enter places is framed. The fields follow a dark scheme there, and only there, or the calendar of a date would be black on black.
- **Icon**: one red brick with the lines of the small bricks, but two studs, taller, and a thicker outline, to be read at 16 px. Nothing behind it in a tab, the sky on the home screen of a phone.
- **Share picture**: the plate of the demo drawn by the app, with the title and the sentence of the page, in 1200 x 630. Never the life of somebody.

## Motion
Placing a brick is the one moment of show: it alone falls, squashes and settles, and the bricks around it jump. The plate never moves. The camera glides to the chosen week. A brick to come is see-through.

**Reduce motion**: no fall, no jump, no glide, and the brick buttons move at once. A new movement must have its still version.

## Do's and Don'ts
### Do:
- **Do** keep `:hover` inside `@media (hover: hover)`: a touch screen would keep it after a tap.
- **Do** keep white for what is lived and see-through for what is to come.

### Don't:
- **Don't** darken the bricks: what is dark is another object, Ash.
- **Don't** paint the interface with the colour of a category; red alone has a second role.
- **Don't** write in `#e2382c` on the sky.

# Ash

## Overview
**Creative North Star: "a letter in the fire".** A life is one sheet of paper, ruled with a line for each year and a dash for each week, folded in three as a letter is. It has been burning from the bottom since the day one was born. Above the fire, the paper is white, and lit by it. Under it, the ash holds together, and what was lived still glows there, as writing does on a burnt letter.

The fire is the only light and the only colour. The words lie in what it does not light: no card, no frame, no picture beside them.

## Colors
| Colour | Value | Role |
| --- | --- | --- |
| Night | `#070504` | background of the page, and what is around the sheet |
| Bone | `#efe4d3` | text, and the one solid button |
| Dim | `#b9a892` | labels, dates, hints |
| Placeholder | `#a8967f` | the words that wait in a field, and in Safari the date of birth not yet given |
| Ember | `#ffa45c` | focus, errors, the mark of the word that Enter takes, and what is under the pointer. What went well is said in bone |

They live in `ash.css`. The colours of the paper, of the ash and of the fire are in the shader of `fire.ts`, which ends on the night of the page: change them together. `src/page.css` holds the night too, for the opening.

**The Worst Light Rule.** The words stand on a fire that moves: their contrast is measured against the brightest picture, when a moment catches, and stays above 4.5:1. The smoke they lie in is there for that: the shader (`lit`) puts out what is behind the words, the title, the button in the corner and the ages.

## Typography
Averia Serif Libre, the average of many typefaces, whose edges look worn. Light for the title, regular for everything else: size makes the order, never weight. `3.5rem` for the title (`2.75rem` in a low window, `2rem` on a phone), `1.375rem` to `1.5rem` for the week and the six words, `1.0625rem` for the rest, `1rem` at least.

## Layout
- **The fire fills the window**, and the words lie over its left. To see the whole sheet, they go, save for the title and what is left, and the whole sheet goes beside these or the other side of them, wherever it is larger.
- **The list** takes the place of the words, and the fire goes on beside it.
- **860 px wide or less**: the fire first, `42svh` high, `55svh` on a tablet, and it stays in sight (sticky) while the words scroll under it. What the touched week holds comes right under its dates, before the form: lower, it would be off the screen. What was just said, with Undo, sticks under the fire too. "See the whole sheet" has its own bar below, where no week is touched by mistake.
- **A phone held sideways**: the words beside the fire again.
- **On paper**: the whole sheet, whatever the window, its ash in black ink and its moments left white. The chosen week and its moments are written above it.

## Components
- **A moment**: a stroke of handwriting on its week, one for each, up to four, and a fifth across. What lasted runs along the line. It glows in the ash, and is in pencil on the paper.
- **The chosen week**: a loop drawn by hand, light with a black casing, to be seen on the fire as on the paper. It goes out while an ember is being born under it.
- **The ages**, every ten years on the right edge of the sheet, every five on that of the view from close by, so that one is always in sight.
- **The six words**: a category is a word, large, without a picture. It is underlined as everything that can be pressed is, and warms up under the pointer. The last one used has an ember beside it: it is what Enter takes.
- **Field**: a line to write on.
- **Focus**: `2px` of ember, `4px` away.

## Motion
Blowing on a moment is the one moment of show: the fire draws back as before a breath, the week catches, the whole sheet is lit by it, the light runs along the old embers, and the stroke stays. To come, it is written in pencil instead, and the fire only shivers.

The fire never stops, but rests at 30 pictures a second. A graphics card that cannot keep up gets fewer pixels. It climbs from the bottom of the sheet when the page opens, or when a date of birth is given: a whole life in two seconds, seen from afar, before the view comes closer to this week.

**Reduce motion**: one still picture of the fire, drawn again only when something changes. No spark, no climb, no glide.

## Don't:
- **Don't** add a skull, a clock, a cross or a grave: the sheet is enough.
- **Don't** light anything but the fire and what it touches.
- **Don't** give a category a colour here.
