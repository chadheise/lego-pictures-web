import { parseHex } from './color';
import type { Palette } from './palette';

function builtIn(id: string, name: string, table: string): Palette {
  const colors = table.trim().split('\n').map((line) => {
    const [label, hex] = line.trim().split(',');
    return { name: label, color: parseHex(hex)!, enabled: true };
  });
  return { id, name, builtIn: true, colors };
}

/** Palettes that ship with the app. Each line is `name,hex`. */
export const BUILT_IN_PALETTES: Palette[] = [
  // Widely used LEGO colors with community (BrickLink-style) names. Hex values are approximate.
  builtIn('lego-common', 'LEGO bricks', `
    White,FFFFFF
    Very Light Gray,E6E3DA
    Light Bluish Gray,A0A5A9
    Dark Bluish Gray,6C6E68
    Black,05131D
    Tan,E4CD9E
    Dark Tan,958A73
    Light Nougat,F6D7B3
    Nougat,D09168
    Medium Nougat,AA7D55
    Reddish Brown,582A12
    Dark Brown,352100
    Bright Light Yellow,FFF03A
    Yellow,F2CD37
    Bright Light Orange,F8BB3D
    Orange,FE8A18
    Dark Orange,A95500
    Red,C91A09
    Dark Red,720E0F
    Coral,FF698F
    Bright Pink,E4ADC8
    Dark Pink,C870A0
    Magenta,923978
    Lavender,E1D5ED
    Medium Lavender,AC78BA
    Dark Purple,3F3691
    Bright Light Blue,9FC3E9
    Medium Blue,5A93DB
    Blue,0055BF
    Dark Blue,0A3463
    Sand Blue,6074A1
    Medium Azure,36AEBF
    Dark Azure,078BC9
    Dark Turquoise,008F9B
    Light Aqua,ADC3C0
    Yellowish Green,DFEEA5
    Lime,BBE90B
    Bright Green,4B9F4A
    Green,237841
    Dark Green,184632
    Olive Green,9B9A5A
    Sand Green,A0BCAC
  `),
  // The colors easiest to buy in bulk.
  builtIn('lego-basic', 'LEGO basics (cheap and easy to find)', `
    White,FFFFFF
    Light Bluish Gray,A0A5A9
    Dark Bluish Gray,6C6E68
    Black,05131D
    Tan,E4CD9E
    Reddish Brown,582A12
    Yellow,F2CD37
    Orange,FE8A18
    Red,C91A09
    Blue,0055BF
    Green,237841
  `),
  builtIn('greyscale', 'LEGO grays', `
    White,FFFFFF
    Very Light Gray,E6E3DA
    Light Bluish Gray,A0A5A9
    Dark Bluish Gray,6C6E68
    Black,05131D
  `),
  // colorPalettes/lego.csv from the Java app. That file has no names; these are descriptive, not official.
  builtIn('lego-classic', 'LEGO (original app)', `
    Red,E2001C
    Dark Red,760011
    Dusty Rose,B8596D
    Raspberry,A41541
    Mauve,A56593
    Magenta,92308A
    Pink,FDA7FE
    Dark Purple,4B137A
    Lavender,A690CB
    Light Bluish Gray,9EA5B9
    Blue,0337E7
    Azure Blue,2A82FF
    Medium Blue,509CFF
    Sand Blue,495C71
    Dark Blue,09223A
    Steel Blue,5A9CCB
    Sky Blue,38B2F8
    Dark Bluish Gray,464B4D
    Sand Green,64927D
    Dark Green,133421
    Green,159E23
    Lime,94EC08
    Yellow,F4DA14
    Tan,D5B98A
    Dark Tan,7D623F
    Orange,FD6712
    Light Orange,DF7730
    Dark Orange,A2400B
    Reddish Brown,4D1712
    Dark Brown,260000
    Grayish Brown,775758
    White,FFFFFF
    Black,000000
  `),
  // SimpleLegoColorPalette from the Java app.
  builtIn('lego-simple', 'LEGO simple (original app)', `
    Black,000000
    White,FFFFFF
    Red,E60012
    Blue,002EED
    Yellow,F6DE00
    Dark Bluish Gray,474B4E
    Light Bluish Gray,9FA3BC
    Reddish Brown,4E1811
    Green,079F20
  `),
  builtIn('bambu-pla-matte', 'Bambu Lab PLA Matte', `
    Ivory White,FFFFFF
    Bone White,CBC6B8
    Desert Tan,E8DBB7
    Latte Brown,D3B7A7
    Caramel,AE835B
    Terracotta,B15533
    Dark Brown,7D6556
    Dark Chocolate,4D3324
    Lilac Purple,AE96D4
    Sakura Pink,E8AFCF
    Mandarin Orange,F99963
    Lemon Yellow,F7D959
    Plum,950051
    Scarlet Red,DE4343
    Dark Red,BB3D43
    Dark Green,68724D
    Grass Green,61C680
    Apple Green,C2E189
    Ice Blue,A3D8E1
    Sky Blue,56B7E6
    Marine Blue,0078BF
    Dark Blue,042F56
    Ash Gray,9B9EA0
    Nardo Gray,757575
    Charcoal,000000
  `),
  builtIn('bambu-pla-basic', 'Bambu Lab PLA Basic', `
    Jade White,FFFFFF
    Beige,F7E6DE
    Light Gray,D1D3D5
    Silver,A6A9AA
    Gray,8E9089
    Magenta,EC008C
    Pink,F55A74
    Hot Pink,F5547C
    Orange,FF6A13
    Pumpkin Orange,FF9016
    Gold,E4BD68
    Sunflower Yellow,FEC600
    Yellow,F4EE2A
    Bright Green,BECF00
    Bambu Green,00AE42
    Mistletoe Green,3F8E43
    Bronze,847D48
    Cocoa Brown,6F5034
    Brown,9D432C
    Maroon Red,9D2235
    Red,C12E1F
    Turquoise,00B1B7
    Cyan,0086D6
    Blue,0A2989
    Cobalt Blue,0056B8
    Purple,5E43B7
    Indigo Purple,482960
    Blue Gray,5B6579
    Dark Gray,545454
    Black,000000
  `),
  builtIn('bambu-pla', 'Bambu Lab PLA (Matte + Basic)', `
    Ivory White - Matte,FFFFFF
    Bone White - Matte,CBC6B8
    Desert Tan - Matte,E8DBB7
    Latte Brown - Matte,D3B7A7
    Caramel - Matte,AE835B
    Terracotta - Matte,B15533
    Dark Brown - Matte,7D6556
    Dark Chocolate - Matte,4D3324
    Lilac Purple - Matte,AE96D4
    Sakura Pink - Matte,E8AFCF
    Mandarin Orange - Matte,F99963
    Lemon Yellow - Matte,F7D959
    Plum - Matte,950051
    Scarlet Red - Matte,DE4343
    Dark Red - Matte,BB3D43
    Dark Green - Matte,68724D
    Grass Green - Matte,61C680
    Apple Green - Matte,C2E189
    Ice Blue - Matte,A3D8E1
    Sky Blue - Matte,56B7E6
    Marine Blue - Matte,0078BF
    Dark Blue - Matte,042F56
    Ash Gray - Matte,9B9EA0
    Nardo Gray - Matte,757575
    Charcoal - Matte,000000
    Jade White - Basic,FFFFFF
    Beige - Basic,F7E6DE
    Light Gray - Basic,D1D3D5
    Silver - Basic,A6A9AA
    Gray - Basic,8E9089
    Magenta - Basic,EC008C
    Pink - Basic,F55A74
    Hot Pink - Basic,F5547C
    Orange - Basic,FF6A13
    Pumpkin Orange - Basic,FF9016
    Gold - Basic,E4BD68
    Sunflower Yellow - Basic,FEC600
    Yellow - Basic,F4EE2A
    Bright Green - Basic,BECF00
    Bambu Green - Basic,00AE42
    Mistletoe Green - Basic,3F8E43
    Bronze - Basic,847D48
    Cocoa Brown - Basic,6F5034
    Brown - Basic,9D432C
    Maroon Red - Basic,9D2235
    Red - Basic,C12E1F
    Turquoise - Basic,00B1B7
    Cyan - Basic,0086D6
    Blue - Basic,0A2989
    Cobalt Blue - Basic,0056B8
    Purple - Basic,5E43B7
    Indigo Purple - Basic,482960
    Blue Gray - Basic,5B6579
    Dark Gray - Basic,545454
    Black - Basic,000000
  `),
  // Fixes two typos in the source CSV: Lime Green was "$6EE53C" and Orange was "#575403" (an olive).
  builtIn('bambu-petg-hf', 'Bambu Lab PETG HF', `
    Yellow,FFD00B
    Orange,F75403
    Green,00AE42
    Red,EB3A3A
    Blue,002E96
    Black,000000
    White,FFFFFF
    Cream,F9DFB9
    Lime Green,6EE53C
    Forest Green,39541A
    Lake Blue,1F79E5
    Peanut Brown,875718
    Gray,ADB1B2
    Dark Gray,515151
  `),
  builtIn('shrine', 'Shrine example (13 matte colors)', `
    Ivory White,FFFFFF
    Latte Brown,D3B7A7
    Desert Tan,E8DBB7
    Ash Gray,9B9EA0
    Sakura Pink,E8AFCF
    Mandarin Orange,F99963
    Lemon Yellow,F7D959
    Dark Red,BB3D43
    Dark Brown,7D6556
    Ice Blue,A3D8E1
    Marine Blue,0078BF
    Dark Blue,042F56
    Charcoal,000000
  `),
];
