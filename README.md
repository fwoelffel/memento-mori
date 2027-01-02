<div align="center">

# Memento Mori

**Every week of your life is a stud. Every moment worth keeping is a brick.**

Give your date of birth, and the weeks you have lived are laid in white. Then add the colours: a first job, a trip, a child, and what you would love to do next.

<a href="https://memento-mori.fwoelffel.me/?life=demo-life.json"><img src="docs/try-the-demo.svg" alt="Try the demo" width="219" height="67"></a>

It shows an invented life: touch anything, nothing you change is kept. Or [build your own](https://memento-mori.fwoelffel.me), right in the browser, without an account.

<a href="https://memento-mori.fwoelffel.me/?life=demo-life.json">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/plate.webp">
    <img src="docs/placing.webp" alt="A whole life on one plate, in 3D: white bricks for the weeks lived, bricks of every colour piled up over the last years, and empty studs ahead. The view moves in, three bricks fall one after the other on the same week, those around them jump, then the view draws back to the whole plate.">
  </picture>
</a>

</div>

## Why
A life is hard to see from the inside. A few big days stand out, the rest runs together, and it takes some thought to say what happened in which year.

Here it becomes something you can look at: a plate with a row for each year, and a brick wherever something happened. The weeks to come are on it too, as room to fill.

The name is an old Latin reminder that life has an end. Here, it only gives the plate its size, 90 years. What counts is what you build on it.

## Your first hour
You enter your date of birth, press "Build my life", and the white bricks are there, row under row, up to the week you are in, framed in red.

You start with the days you know by heart. The birth of a child: you enter the date, write three words, touch the red brick. It drops onto the plate, and the bricks around it jump. That one calls for others. Was the move before or after that summer? You look for the week, one step at a time or with a touch on a stud, and little by little the white fills with colour.

Then you go past today. The bricks you place there are see-through: the trip you keep talking about, the instrument you would like to learn. They turn solid when their week comes.

Before you leave, you press "Admire". The form goes away, the view draws back, and there it is, all of it, on one plate.

After that, a minute now and then is enough: the page opens on the week in progress, and one touch adds a brick.

<a href="https://memento-mori.fwoelffel.me/?life=demo-life.json"><img src="docs/week.webp" alt="The building screen. On the left, the chosen week: age 35, week 23, from 15 to 21 October 2026. Below it, the six bricks to place, then the three moments of that week: Porto, Just the two of us, and one without words. On the right, the plate around that week, where their bricks are stacked under a red frame."></a>

## What it does
- **The weeks lived, already laid.** Your date of birth is all it needs. Each row is a year of your life, and starts on your birthday.
- **Six kinds of bricks.** Family, love, studies, work, travel or other, with a few words or none. Moments of the same week are stacked.
- **A place for what you look forward to.** A moment to come is a see-through brick, on the week you choose for it.
- **You always know which week it is.** The chosen one is given with your age, its number and its dates. Touch a stud to go to its week, or enter a date.
- **The whole plate, to admire.** See it all at once in 3D, then touch a week to go and build there.
- **The same life, in words.** A list gives every moment in date order, and leads to its week.
- **Room for mistakes.** Undo the brick you have just placed or taken out. If the date of birth was wrong, correct it: your moments keep their dates.
- **More than one way in.** Everything can be done with the keyboard, a category has its mark as well as its colour, and "Reduce motion" is respected.
- **On a computer and on a phone**, in English and in French. The bricks are drawn with WebGL 2: in a browser without it, the page works in words.

## What you can do with it
- **Put the past in order.** Take out the old photos, find the week of each, and see what came before what.
- **Keep something of every week.** One brick for the best of it, or just a colour, without a word.
- **Give a wish a date.** Place it on a real week, years ahead if need be, and see it every time you admire the plate.
- **Tell your life to somebody.** Go from brick to brick together, or [send them a link](#show-a-life).

## Your data
Everything stays in your browser, or in one file on [your own server](#host-your-life). There is no account, no audience measurement, and no font or script from another site.

"Export" saves your life to a file, and "Import" reads it back, here or on another device. Do it now and then: clearing the data of the site erases your life from the browser, and nothing will remind you to keep a copy.

> **Safari, on a Mac as well as on an iPhone or an iPad, deletes the data of a site you have not used for a while**: after seven days of browsing without a visit to it.

## Show a life
Export it, publish the file on a site that lets others read it (CORS), and share `https://memento-mori.fwoelffel.me/?life=<address of the file>`. Whoever opens it can try things out, but nothing they change is kept. The file holds every moment in plain text: take out what you would rather not share.

## Host your life
Want the same life on all your devices? A container serves the app and keeps your life in one file, on your own server. [How to host it](docs/hosting.md), with a `compose.yaml` to copy.

> **There is no login.** Anyone who can reach the address can read and change your life. Do not expose it to the Internet: keep it on your network or behind a VPN.

Or serve the site alone, where each browser keeps its own life: `npm ci && npm run build` writes it in `dist/`.

## Contribute
With the version of Node given in `.nvmrc`, `npm ci` then `npm run dev` starts it, and `npm run check` checks it. Add `?life=demo-life.json` to the address to open the life of the pictures.

The rules are in [CONTRIBUTING.md](CONTRIBUTING.md), and what the product is and is not in [PRODUCT.md](PRODUCT.md).

## Licence
[MIT](LICENSE). The typeface, Figtree, is under the [SIL Open Font License](public/fonts/figtree-OFL.txt).
