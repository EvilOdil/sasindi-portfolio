# Sasindi Peiris, portfolio

A portfolio told as a walk from a village to an enchanted castle, guided by a fairy. Built with three.js and Vite; the world is modelled and baked in Blender.

## Run it

```bash
npm install
npm run dev          # http://localhost:5173
```

The CV is not in this repository. Put it at `public/Sasindi-Peiris-CV.pdf`, or the "Download CV" links will not work.

## Change the words and pictures

Everything you read is in `public/content.json`. Edit it by hand (`src/content.js` explains the fields) or on a laptop at `/admin`:

```bash
npm run password     # once, to choose the editor's password
```

## Put it online

```bash
npm run build
npm start            # serves the site and the editor, PORT defaults to 8080
```

Saving from the editor needs a host that runs Node 24 or newer, keeps its disk, and uses HTTPS. On a static host the site itself works from `dist`, without the editor.

## Rebuild the world

`npm run world` (needs Blender), then `npm run build`.

Logos belong to their owners.
