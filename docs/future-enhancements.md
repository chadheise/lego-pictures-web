# Future enhancements

None of these is built yet. The first two start from `countParts()` in `src/core/report.ts`, which
already gives the quantity of each piece width in each color.

## 1. Links to buy the pieces

**Goal:** go from the parts list to a filled shopping cart or wanted list.

**Approach**

1. Add optional store IDs to `PaletteColor`, such as `bricklinkColorId` and `legoColorId`. Only palettes
   of real LEGO colors would have them; filament and photo-picked palettes would not.
2. Add a table from piece to design number. Common ones, to be verified against the store's catalog:

   | Width | Brick, 1 deep | Brick, 2 deep | Plate, 1 deep |
   | --- | --- | --- | --- |
   | 1 | 3005 | 3004 (a 1 × 2, turned) | 3024 |
   | 2 | 3004 | 3003 | 3023 |
   | 3 | 3622 | 3002 | 3623 |
   | 4 | 3010 | 3001 | 3710 |
   | 6 | 3009 | 2456 | 3666 |
   | 8 | 3008 | 3007 | 3460 |

3. Start with a **BrickLink wanted-list XML** download, which people paste into BrickLink's upload page.
   It needs no account access or server, so the site stays fully client side.
4. Then add a search link per row (BrickLink, LEGO Pick a Brick) that opens in a new tab.

**Watch out for**

- Not every piece comes in every color. The app should flag those, and ideally offer to split them into
  smaller pieces or switch the color off. That needs availability data shipped with the site, plus a way
  to refresh it.
- Live prices need store API keys, which can't be kept secret in a client-side app. They would need a
  small server.
- Affiliate links, if used, should be disclosed.

**Done when** a parts list from a LEGO palette imports into BrickLink with the right pieces, colors and
quantities, and anything unavailable is listed.

## 2. 3D-print file with every brick

**Goal:** download one file with all the bricks, in the right colors and quantities, ready to slice.

**Approach**

1. Generate brick meshes in the browser from piece width, depth and height: 8 mm pitch, 9.6 mm bricks
   or 3.2 mm plates, 4.8 mm studs 1.8 mm tall, and the tubes or posts underneath. The Java project uses
   [LEGO.scad](https://github.com/cfinke/LEGO.scad), a good reference for dimensions. Check its license
   before reusing any code.
2. Write **3MF** rather than STL. It holds colors, units and many copies of one mesh, so each brick shape
   is stored once however many are needed. It's a ZIP of XML, so a small ZIP library is enough.
3. Arrange bricks on plates for a chosen bed size (such as 256 × 256 mm), **grouped by color** so each
   plate needs one filament and no color changes.
4. Do the work in the existing web worker, with progress.

**Options to offer:** bed size, spacing, fit tolerance (printers vary by about 0.1 mm), spare bricks per
color, and one file per color or one for everything.

**Watch out for**

- Large pictures need well over a thousand bricks and many plates. Show the plate count, and an estimate
  of filament, before generating.
- Vendor extensions to 3MF, such as Bambu Studio's plates and filament slots, aren't part of the standard.
  Write standard 3MF first and test it in Bambu Studio, PrusaSlicer and Cura.
- A small test print with a few tolerances should come first, so people don't print hundreds of bricks
  that don't fit.

**Done when** the file opens in those slicers without repair warnings, the count per color and size
matches the parts list, and printed bricks clip together and to real LEGO bricks.

## 3. Correct the redmean formula

`redMean` in `src/core/measures.ts` weights by the image color's red alone. The
[redmean formula](https://en.wikipedia.org/wiki/Color_difference#sRGB) uses the mean red of both colors.
The slip comes from `RedMeanColorMeasure` in the Java app and is kept so the two match.

It's the default method, so fixing it changes most pictures, including saved versions. Fix it in both
projects together, then regenerate `tests/fixtures/java-golden.json`.
