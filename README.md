# lego-pictures-web

Turns a photo into a picture you can build from LEGO bricks, with step-by-step instructions and a
parts list. It's the browser version of [lego-pictures](https://github.com/chadheise/lego-pictures)
and runs entirely on your device: photos are never uploaded.

**Site:** https://chadheise.github.io/lego-pictures-web/

## What it does

- **Photos:** upload, drag and drop, or paste. Adjust brightness, contrast, saturation and grayscale.
- **Size:** set it in studs, centimeters or inches. Keep the photo's proportions, crop or stretch.
- **Building styles:** bricks or plates seen side on, or a studs-up mosaic. Choose which piece widths you own.
- **Palettes:** LEGO and Bambu Lab filament sets. Toggle colors, copy a palette to edit it, import or
  export CSV, or pick colors from the photo.
- **Algorithms:** 13 color-matching methods, 4 pixel-blending methods and 3 brick layouts.
- **Compare:** save versions of your settings, keep tweaking, and see any two side by side.
- **Export and print:** the picture (with or without brick lines), the instructions and the parts list.
  To get a PDF, choose "Save as PDF" in the print dialog.
- **Light and dark:** follows your device, with a toggle in the header.

Settings, versions and palettes are kept in the browser's local storage. The photo isn't, so choose
it again after a reload.

### Palette CSV format

Same as the Java app: a header row, then one color per line.

```
Name,HexColor        r,g,b
Marine Blue,#0078BF  226,0,28
```

## Development

Requires Node 22 or newer.

```
npm install
npm run dev      # local server
npm test         # unit tests, and brick-for-brick comparison with the Java app
npm run build    # type-check and build to dist/
```

| Path | Contents |
| --- | --- |
| `src/core/` | The conversion, with no browser dependencies. `pipeline.ts` ties the steps together. |
| `src/core/measures.ts`, `mergers.ts`, `splitters.ts` | Registries of algorithms. An entry added here appears in the UI. |
| `src/core/palettes.ts` | Built-in palettes. |
| `src/core/report.ts`, `documents.ts` | Parts counts, text and CSV reports, printable pages. |
| `src/worker.ts`, `useBricks.ts` | Runs conversions off the main thread. |
| `src/components/` | The interface (React). |

### Deployment

`.github/workflows/deploy.yml` tests and builds every push, and publishes `main` to GitHub Pages. The
repository's **Settings → Pages → Source** must be set to **GitHub Actions**.

### Differences from the Java app

`tests/golden.test.ts` checks the output against the Java algorithms, brick for brick. Turn on
**Sample like the original app** to get that exact behavior. By default:

- Every pixel counts when blending, and the whole photo is used. The Java app counts each distinct
  color once per brick, and trims the right and bottom edges when the photo doesn't divide evenly.
- The Lab-based measures use corrected formulas. The Java `RGBToXYZ` returns x in place of z,
  `XYZToLab` has a mistyped constant, and `CIEDE2000LabColorMeasure` raises chroma to the 14th power
  where the formula has the 7th.
- "Squared RGB" uses absolute differences; the Java version can take the square root of a negative number.
- "Running bond" and "Fewest bricks" implement what `BrickGridSplitter1` and `SimpleBrickGridSplitter`
  set out to do. As written, those two produce bricks with the wrong widths.
- When two palette colors are equally close, the first in the palette wins. Java's choice depends on
  hash order.

The "LEGO bricks" palette uses approximate community color values, and "LEGO (original app)" has
descriptive names because its source file has none. Check both against real pieces before buying.

## Future plans

See [docs/future-enhancements.md](docs/future-enhancements.md).

LEGO® is a trademark of the LEGO Group, which does not sponsor or endorse this project.
