# Memento Mori

Build your life in weeks: a week is a stud, a moment is a brick.

**[Try the demo](https://memento-mori.fwoelffel.me/?life=demo-life.json)**, an invented life, or [build your own](https://memento-mori.fwoelffel.me). Nothing to install, no account.

Give your date of birth, and the weeks you have lived are laid as white bricks. Then choose a week, write a few words if you want to, and place a brick in the colour of the moment: family, love, studies, work, travel or other. The whole plate can be admired in 3D.

In English and in French. It needs a browser with WebGL 2.

## Your data
Everything stays in your browser. There is no account, no server and no audience measurement.

"Export" saves your life to a file, and "Import" reads it back, here or on another device. Do it now and then: clearing the data of the site erases your life from the browser.

> **Safari, on a Mac as well as on an iPhone or an iPad, deletes the data of a site you have not used for a while**: after seven days of browsing without a visit to it.

## Show a life
Export it, publish the file on a site that lets others read it (CORS), and share `https://memento-mori.fwoelffel.me/?life=<address of the file>`. Whoever opens it can try things out, but nothing they change is kept. The file holds every moment in plain text: take out what you would rather not share.

## Host it yourself
It is a static site. With Node 26:

```bash
npm ci && npm run build
```

Then serve `dist/` at the root of a domain.

## Contribute
`npm run dev` starts it, `npm run check` checks it. The rules are in [CONTRIBUTING.md](CONTRIBUTING.md), and what the product is and is not in [PRODUCT.md](PRODUCT.md).

## Licence
[MIT](LICENSE). The typeface, Figtree, is under the [SIL Open Font License](public/fonts/figtree-OFL.txt).
