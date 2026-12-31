# After the Disaster

A visual history of how the United States learned, and failed to learn, to rebuild homes after disasters. It covers 1803 to 2026.

## Change something

| To change | Edit |
|---|---|
| A disaster, a law, or a link between them | `js/data.js` |
| The eight chapters, or any other page text | `index.html` |
| Colors and type | the top of `css/styles.css` |
| Rebuilding money, definitions, reading list | `js/data.js` |
| The household timeline | `HOMES` in `js/app.js` |

Each disaster and law has one record in `js/data.js`. The thread, map, list and detail panel all read from it. Chapter text in `index.html` is written by hand, so if you change a figure in the data, search for it there too.

After an edit, run `npm run check`. It finds broken record links and counts in the text that no longer match. `npm run check-links` also tests every outside link.

Then change the `?v=` date on the CSS and JS links in `index.html`. That makes returning visitors get the new files at once.

## Run it

Open `index.html` in a browser, or run `npm start` and go to http://localhost:8080. There is nothing to install and no build step.

## Publish on GitHub Pages

1. Open Settings, then Pages.
2. Choose Deploy from a branch, then `main` and `/ (root)`, and save.
3. The site appears at https://apil.com.np/afterdisaster/ after a minute or two.

If you rename the repository, update the two `og:` addresses at the top of `index.html`. LinkedIn and Facebook use them for the preview.

Links from the first version, such as `#map-1927-mississippi` and `#pol-2026`, still work.

## Judgments to know about

Links between disasters and laws have three strengths. "Direct" means the law answered that disaster. "Part" means one of several causes. "After" means it followed but had older roots. These are judgments from the sources listed in each record.

Damage since 1980 is adjusted for inflation. Older figures are in the dollars of their time.

## Credits

State outlines: US Census Bureau, via [us-atlas](https://github.com/topojson/us-atlas). Typefaces: Archivo and Source Serif 4, under the SIL Open Font License (see `fonts/`).
