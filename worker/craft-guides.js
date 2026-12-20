// Text for the painting-basics guides (/guides/<slug>): paint types explained, thinning and wet palettes, priming and varnishing, airbrushing,
// contrast and speed paints, black and white, basing and weathering. The pages are built in seo.js (craftPage).
// HTML is allowed (it's our own text). [[brand/paint-slug]] becomes a link to that paint's page with its swatch, and the
// build fails (tools/check_seo.mjs) if the paint doesn't exist, so a renamed paint can't leave a dead link.
// A section's body is a list of blocks: a string is a paragraph; {h3}, {ul}, {ol}, {table: [head, rows]} are what they say;
// {picks: {steps: [[name, hex, nameRegex?]], pool}} is a table of the nearest real paint in each brand for each target colour
// (pool 'op' opaque paints, 'con' contrast/speed paints); {ranges: 'air' | 'con'} is a table of those ranges, counted from data.js.
// {typeTable: [[type, name, anchor, what it is]]} is the overview table with a count of each paint type from data.js;
// {types: 'wash'} lists the ranges with paints of that type (seo.js typeOf, the same rules as the wheel's Paint types).
// basic orders the guides in the Painting basics list on /guides; more orders More techniques and materials, col orders
// Colours, schemes and your collection.

export const CRAFT_DATE = '2026-11-03';

export const CRAFT = [
  {
    slug: 'miniature-paint-types', mod: '2026-12-14', basic: 1, label: 'Paint types explained', date: '2026-11-14',
    title: 'Miniature paint types explained: base, layer, shade, contrast, metallic, colour-shift and more',
    blurb: 'What base, layer, shade, contrast, speedpaint, dry, air, ink, glaze, metallic, colour-shift and fluo paints are, and when to use each.',
    desc: 'Every kind of miniature paint explained in plain words: base and layer paints, shades and washes, contrast and speed paints, inks and glazes, dry paints, air paints, metallics, colour-shift and pearl paints, fluorescents, technical paints, primers, mediums and varnish, with the ranges of each on The Painters Desk.',
    intro: [
      'Walk into a hobby shop and the paint rack is split into base, layer, shade, contrast, dry, air, technical and more, and every brand uses its own names for the same ideas. This guide explains what each kind of paint is, how it behaves on the model and when to reach for it, in plain words and without taking sides between brands.',
      'The short version: most of a model is painted with <b>opaque paints</b> (base and layer), shaded with <b>transparent paints</b> (washes, inks, glazes, contrast), and finished with <b>special paints</b> (metallics, effects, fluorescents) where the model calls for them. Everything else on the rack is a variation on those three, or a product that helps them along (primer, medium, varnish).',
    ],
    sections: [
      { h: 'All the types at a glance', body: [
        'The counts are how many paints of each kind are on The Painters Desk today. On the <a href="/">colour wheel</a> the <b>Paint types</b> button lets you show or hide each group.',
        { typeTable: [
          ['op', 'Base and layer paints', 'base-paints', 'Opaque colour. Covers what is under it. The bulk of every collection.'],
          ['wash', 'Shades and washes', 'shades-and-washes', 'Thin, dark, flowing paint that runs into recesses to add shadow.'],
          ['con', 'Contrast and speed paints', 'contrast-and-speed-paints', 'One-coat paints that shade and colour at once over a light primer.'],
          ['ink', 'Inks, glazes and transparents', 'inks-glazes-and-transparents', 'Strong, see-through colour for tinting, glazing and filters.'],
          ['met', 'Metallics and colour-shift', 'metallic-paints', 'Paint with metal or mica flakes that catches the light; shifts change colour with the angle.'],
          ['pearl', 'Pearls', 'pearl-and-iridescent-paints', 'A soft pearly sheen over the colour.'],
          ['fx', 'Fluorescents and effects', 'fluorescent-paints', 'Neon brights that glow under UV, plus blood, rust and other effects.'],
          ['tech', 'Technical, primers and mediums', 'technical-paints', 'Textures, crackle, gemstone and other special finishes, plus primers, mediums and varnish.'],
        ] },
        'Dry paints and air paints are not separate types here. They are opaque paints made thicker or thinner for one job, so they count as base and layer paints above.',
      ] },
      { h: 'Base paints', body: [
        'A base paint is an opaque, heavily pigmented paint made to cover in one or two coats, even over a black or dark primer. It is the first colour on each area of the model: armour, cloth, skin, leather. Base paints tend to sit at the darker, richer end of a colour, because the shading and highlights are built from there.',
        'Citadel splits its opaque paints into Base and Layer ranges, so a Citadel base paint like [[citadel/mephiston-red]] or [[citadel/macragge-blue]] covers better than the layer paints next to it on the rack. Most other brands make one opaque range that does both jobs (Army Painter Warpaints Fanatic, Vallejo Game Color and Model Color, Pro Acryl, AK 3rd Gen, Scale75, Two Thin Coats and more), and make the darker colours a little more opaque.',
        'How to use it: thin it slightly (cream consistency) and put on <b>two thin coats</b> rather than one thick one. See <a href="/guides/thinning-paints-and-wet-palettes">thinning paints</a> for the consistencies.',
      ] },
      { h: 'Layer paints', body: [
        'A layer paint is still opaque, but made a little thinner and smoother, with a finer pigment, so it can be built up in thin coats without hiding detail. Layer paints are for the steps after the basecoat: highlights, blends and fine details. A layer range usually has lighter, brighter versions of each base colour, such as [[citadel/evil-sunz-scarlet]] over Mephiston Red.',
        'Can you basecoat with a layer paint? Yes, it just takes a coat or two more, especially over a dark primer. Can you highlight with a base paint? Yes too, thinned with a little water or medium. The labels are a guide to how the paint is made, not a rule.',
        'Two Thin Coats goes a step further and sells its opaque colours as triads (a shadow, a midtone and a highlight of each colour), and Tone Pro from Citadel has a range of tones for each colour; both are ways of handing you a ready-made ramp of layer paints.',
      ] },
      { h: 'Dry paints', body: [
        'Dry paints are made thick, almost like a paste, for <a href="/guides/drybrushing">drybrushing</a>: you wipe most of the paint off a stiff brush and dust it over raised edges and texture. Thick paint stays on the bristles as a dry film and catches the edges instead of flowing into the recesses, which is exactly what drybrushing needs.',
        'On the site that is Citadel Colour: Dry (such as [[citadel/ryza-rust]] and [[citadel/necron-compound]]) and AMMO Dio Drybrush. You don\'t need them to drybrush: any opaque paint straight from the pot works, a dry paint is just quicker and smoother. Don\'t use dry paints for normal brush painting; they are too thick to flow.',
      ] },
      { h: 'Air paints', body: [
        'Air paints are opaque paints already thinned to flow through an airbrush, with a finer pigment so they don\'t clog the needle. They also work with a brush for glazes and very smooth layers, and some painters use them for everything because they are pre-thinned. Shake them hard; the pigment settles. See <a href="/guides/airbrushing-miniatures">airbrushing basics</a> for how to spray them.',
        { ranges: 'air' },
      ] },
      { h: 'Shades and washes', body: [
        'A shade or wash is a very thin, dark, flowing paint. Brushed over a basecoat, it runs into the recesses and dries darker there, and leaves only a faint tint on the raised areas. It is the quickest way to add shadow and definition to a model, and the classic beginner method is basecoat, wash, then highlight the raised areas back up.',
        'Shades are mostly made with a medium that breaks the surface tension, so they flow into every crease. Many dry with a slight satin sheen, which a matt varnish takes away. Black and brown shades like [[citadel/nuln-oil]] and [[citadel/agrax-earthshade]] are the most used paints in many collections, because they work over almost any colour.',
        'How to use it: load the brush well, flow it into the recesses, and soak up any big puddles with a clean, damp brush so they don\'t dry as tide marks. For more control, paint it only into the lines (a <b>pin wash</b> or recess shade). Washes and shades are hidden on the wheel by default, because their swatch colour is what they add over a basecoat, not a colour they make on their own.',
        { types: 'wash' },
      ] },
      { h: 'Contrast and speed paints', body: [
        'Contrast and speed paints sit between a wash and a basecoat: thin, flowing, but heavily pigmented, so one coat over a light primer gives you a base colour with the shading already in the recesses. Citadel calls them Contrast, Army Painter calls them Speedpaint, Vallejo calls them Xpress Color, Scale75 calls them Instant Colors and Pro Acryl calls them 1-Step; the idea is the same.',
        'The primer matters most: over white or a light grey they are bright, over black they barely show. They are best on textured areas (cloth, fur, scales, skin), and harder to get smooth on big flat panels. Thin them with their own medium, not water. The full guide is <a href="/guides/contrast-and-speed-paints">contrast and speed paints</a>, with every range compared colour by colour.',
        { types: 'con' },
      ] },
      { h: 'Inks, glazes and transparents', body: [
        'These are transparent colours. Where a wash is mostly about shadow, an ink or glaze is about colour. It tints whatever is under it without hiding it.',
        { ul: [
          '<b>Inks</b> are intensely pigmented and very fluid. A drop or two tints a mix, brightens a dull colour or makes a strong wash. Thinned right down, they make glazes and filters. Some dry glossy.',
          '<b>Glazes and transparents</b> are made ready to use: thin, see-through colour for building up a smooth blend, deepening a shadow or shifting a colour slightly warmer or cooler. See <a href="/guides/glazing">glazing</a> for the method.',
          '<b>Shaders and filters</b> (common in scale modelling) are very thin tints laid over a whole area to unify the colours or add a weathered tone.',
        ] },
        'Tip: if a model looks patchy or the blends are rough, one thin glaze of the middle colour over everything pulls it together.',
        { types: 'ink' },
      ] },
      { h: 'Metallic paints', body: [
        'Metallic paints carry fine metal or mica flakes, so they catch the light and look like metal. Silvers, steels, golds, brasses, bronzes and coppers make up most of them, plus coloured metallics for candy-bright armour. A wash over a metallic gives it shadow and age; a brighter metallic on the edges gives it a shine.',
        'Metallic paint behaves differently from normal paint. The flakes settle fast (stir or shake often), they can travel and leave a sparkle in other colours, so keep a separate water pot, and they look best over a smooth, dark basecoat. Thinning too much with water spreads the flakes out and the metal looks grainy; a little medium is better.',
        'Painting metal <em>without</em> metallic paint, using normal paints to paint the reflections, is called <b>non-metallic metal</b> (NMM). It is a different technique with opaque paints; see <a href="/guides/best-paints-for-nmm">NMM</a>.',
        'Vallejo True Metallic Metal and Scale75 Metal n\' Alchemy are whole metal ranges built in light, base and shade steps, and most opaque ranges include a few metallics too. Metallics are split from normal paints in matches on the site, so a gold is only ever matched with other golds.',
        { types: 'met' },
      ] },
      { h: 'Colour-shift paints', body: [
        'Colour-shift paints (also called chameleon or chromashift paints) look like one colour from one angle and another colour as the model turns, for example green to purple or gold to red. They use special interference pigments that split the light like an oil film or a beetle\'s shell. They are a kind of metallic, and the site counts them as metallics.',
        'They work best <b>over gloss black</b> or a dark basecoat, which makes the shift strongest. Over white or a light colour the effect mostly disappears. Use them on large smooth areas where the light can roll across the surface (armour panels, vehicle hulls, crystals, beetle shells, magical weapons), and seal with a gloss or satin varnish, because matt varnish dulls the shift.',
        'On the site that is Turbo Dork TurboShift and ZeniShift (each with its recommended basecoat as its code), Green Stuff World Metallic &amp; Colorshift and Scale75 Prism Effect. Our swatches can only show one colour, so a colour-shift paint shows its main colour on the wheel; check the maker\'s photos to see the full shift.',
      ] },
      { h: 'Pearl and iridescent paints', body: [
        'Pearl and iridescent paints add a soft, milky sheen, or a faint second colour, over what is under them, like the inside of a shell. They are often semi-transparent and used over a basecoat for silk, gems, ghosts, insect wings and a magical glow. Pearls are hidden on the wheel by default, because their sheen doesn\'t show on a swatch.',
      ] },
      { h: 'Fluorescent paints', body: [
        'Fluorescent (fluo) paints are the neon brights: pinks, greens, oranges and yellows that look brighter than any normal paint and glow under UV light. They are fairly transparent, so they need a <b>white basecoat</b> underneath to look bright, and several thin coats. Use them for glowing eyes, plasma, warning stripes, mushrooms and light sources (see <a href="/guides/best-paints-for-osl">OSL</a>).',
        'Fluorescent pigment fades in strong sunlight over time, so keep finished models out of direct sun, and a UV-protective varnish helps.',
        { types: 'fx' },
      ] },
      { h: 'Technical paints', body: [
        'Technical and effect paints do one special job, and each one is a little different, so read the pot. The common kinds:',
        { ul: [
          '<b>Texture paints</b> contain grit or a crackle medium, for bases: brush on, let dry, then drybrush. [[citadel/stirland-mud]] and [[citadel/astrogranite]] are two. See <a href="/guides/basing-miniatures">basing</a>.',
          '<b>Effect paints</b> for rust, corrosion, verdigris, blood, slime, frost and ice, made to look like the real thing in one coat: [[citadel/typhus-corrosion]], [[citadel/nihilakh-oxide]] and [[citadel/blood-for-the-blood-god]], for example. See <a href="/guides/weathering-miniatures-and-models">weathering</a>.',
          '<b>Gemstone paints</b> are thick, glossy, tinted paints that pool on a silver basecoat and dry like a jewel, such as [[citadel/spiritstone-red]]. See <a href="/guides/best-paints-for-gems">gems</a>.',
          '<b>Pigments</b> are loose powders for dust, mud and rust, fixed with a fixer or thinner. The site has the dry weathering pigments from <a href="/paints/vallejo">Vallejo</a> (Pigment FX), <a href="/paints/ak-interactive">AK Interactive</a>, <a href="/paints/ammo-by-mig">AMMO by Mig</a> and <a href="/paints/pro-acryl">Pro Acryl</a>. Like other technical products, they stay off the colour wheel until you tick <b>Technical, primers &amp; mediums</b> under Paint types.',
        ] },
      ] },
      { h: 'Primers, mediums and varnish', body: [
        'These aren\'t colours, but they hold the paint job together.',
        { ul: [
          '<b>Primer</b> is the first coat on bare plastic, resin or metal. It grips the model and gives paint something to stick to. Spray primers are the quickest; brush-on primers (Pro Acryl has a range on the site) and airbrush primers work too. The colour of the primer sets the tone of everything on top, so see <a href="/guides/priming-and-varnishing-miniatures">priming</a> for which colour to pick.',
          '<b>Mediums</b> change how paint behaves without adding colour: thinning mediums, glaze mediums, flow improvers, drying retarders, and contrast or speedpaint medium for thinning those paints. See <a href="/guides/thinning-paints-and-wet-palettes">thinning</a>.',
          '<b>Varnish</b> is the last coat. It protects the paint from handling and evens out the sheen: matt for most models, satin for a slight sheen, gloss for wet effects, gems and eyes.',
        ] },
      ] },
      { h: 'Oils, enamels and lacquers', body: [
        'Almost every paint on the site is water-based acrylic, which cleans up with water and dries fast. A few ranges use other binders, mostly for scale models:',
        { ul: [
          '<b>Oil paints</b> (like AMMO Oilbrushers) stay wet for hours, so they blend very smoothly and are popular for weathering, streaks and filters on vehicles. Thin and clean with odourless thinner, and work over varnished acrylic so the thinner doesn\'t lift the paint.',
          '<b>Enamels</b> are solvent-based washes and effects for weathering; the solvent lets you wipe them back after they dry.',
          '<b>Lacquers</b> (like Mr. Color, and Tamiya\'s spray cans) are solvent-based paints that spray thin, dry fast and very hard. Use them with good ventilation and a mask, and clean with their own thinner.',
        ] },
      ] },
      { h: 'Artist acrylics, gouache, inks and markers', body: [
        'Artist paint ranges work on miniatures too, and the site lists several. <a href="/paints/liquitex">Liquitex</a> and <a href="/paints/golden">Golden</a> make heavy body acrylics in tubes, which are thick and strongly pigmented: thin them well with water or medium before they go on a model. Fluid, soft body and high flow acrylics are already closer to hobby paint. Acrylic gouache (Liquitex, and AK\'s weathering gouache) dries very matt and is good for chalky weathering and freehand. Acrylic inks behave like the hobby inks above, and acrylic paint markers are handy for edge highlights, bases and lettering.',
        'They are matched like every other paint, by type and swatch colour, so a heavy body tube can stand in for an opaque hobby paint and an artist ink for a hobby ink.',
      ] },
      { h: 'Which types do I need to start?', body: [
        'You can paint a whole army with three kinds: a set of <b>opaque base and layer paints</b> in the colours of your scheme, a <b>black or dark brown shade</b> for shadows, and one <b>silver and one gold</b> metallic. Add contrast or speed paints if you want to paint faster, a few inks or glazes when you start blending, and the special paints as each model calls for them.',
        'When you look for an equivalent of a paint on the site, pick one of the same type. A Citadel Shade is best swapped for another brand\'s wash, not an opaque paint of the same colour. The matches on each paint page say when two paints are different types.',
      ] },
    ],
    faq: [
      ['What is the difference between base and layer paint?', 'Base paints are more heavily pigmented, so they cover in one or two coats over a dark primer. Layer paints are thinner and smoother, for building up highlights and blends in thin coats. Most brands make one opaque range that does both.'],
      ['What is the difference between a shade, a wash and an ink?', 'Shades and washes are thin, dark paints that run into recesses to add shadow. Inks are more intense, transparent colours for tinting, glazing and strong washes. The names overlap between brands, and you can thin an ink into a wash.'],
      ['Are speed paints and contrast paints the same thing?', 'They are the same kind of paint from different brands: Contrast is Citadel\'s range and Speedpaint is Army Painter\'s. Both are one-coat paints that shade and colour at once over a light primer.'],
      ['What are colour-shift paints?', 'Paints with interference pigments that change colour as the viewing angle changes, such as green to purple. They work best over gloss black and on large smooth areas, and should be sealed with gloss or satin varnish rather than matt.'],
      ['Do I need dry paints to drybrush?', 'No. Any opaque paint straight from the pot will drybrush. Dry paints are made thick so they drybrush more smoothly and quickly.'],
      ['Can I use air paints with a brush?', 'Yes. Air paints are opaque paints that are already thinned, so they work well with a brush for smooth layers and glazes, though they need more coats to cover.'],
    ],
  },

  {
    slug: 'thinning-paints-and-wet-palettes', basic: 2, label: 'Thinning paints and wet palettes',
    title: 'How to thin miniature paints, and how to make a wet palette',
    blurb: 'How thin is thin enough for each job, and a wet palette you can make in five minutes.',
    desc: 'How to thin acrylic paints for miniatures: the right consistency for basecoats, layers, glazes, washes and airbrushing, water vs medium, two thin coats, and how to make and look after a wet palette.',
    intro: [
      '"Thin your paints" is the first piece of advice every new painter hears, and the least explained. Paint straight from the pot is made thick so it keeps, covers well and can be used for drybrushing. On a miniature, thick paint fills in detail, leaves brush marks and dries with a lumpy, chalky surface. Thinned paint flows off the brush, levels out as it dries and lets the sculpted detail show through.',
      'This guide gives the consistency to aim for at each stage of a model, what to thin with, and how to make a wet palette, which keeps thinned paint workable for hours instead of minutes.',
    ],
    sections: [
      { h: 'How thin is thin enough?', body: [
        'There is no single ratio, because every brand and every pot is different. A new pot is thinner than one that has been open for a year, and pigments vary even within a range. So judge by how the paint behaves, not by counting drops. The common descriptions are:',
        { table: [['Consistency', 'Roughly', 'Use it for'], [
          ['Straight from the pot', 'Paint as it comes', 'Drybrushing, texture, and a first coat on a big flat area if you are quick and careful.'],
          ['Melted ice cream or cream', 'About 2 parts paint to 1 water', 'Basecoats on figures, especially over a dark primer. Flows, but still covers in two coats.'],
          ['Whole milk', 'About 1 to 1', 'Layering and highlights. It holds a line, flows off the tip and leaves no ridges.'],
          ['Skimmed milk', 'About 1 to 2', 'Blending layers, and most airbrush work (see the <a href="/guides/airbrushing-miniatures">airbrushing guide</a>).'],
          ['Tinted water', '1 to 4, up to 1 to 10', 'Glazes and filters: transparent coats that shift a colour without hiding what is under it. See <a href="/guides/glazing">glazing</a>.'],
        ]] },
        'A quick test: pull the loaded brush across your palette or a thumbnail. Basecoat paint should leave a solid stripe that settles flat in a second or two. Layer paint should leave a stripe you can just about see through. If the paint beads up, runs away from the brush or pools like a wash, it is too thin for the job.',
      ] },
      { h: 'Two thin coats', body: [
        'The phrase you will hear most is "two thin coats". Two thin coats that each cover about 70% dry smooth and flat; one thick coat that covers in one go dries lumpy and fills in detail. Let the first coat dry completely before the second (it goes matt when it is dry), and don\'t worry if it looks streaky. The second coat evens it out.',
        'Light colours over dark (yellow, white, light grey, many reds) need more coats. Rather than thickening the paint, basecoat them over a lighter primer or a mid-tone undercoat: yellow over a light brown or bone, red over a dark red-brown, white over light grey.',
      ] },
      { h: 'Water, medium or thinner?', body: [
        { ul: [
          '<b>Clean water</b> is all you need for most brush work. Tap water is fine in most places; use distilled or filtered water if yours is very hard and you see a chalky film.',
          '<b>Mediums</b> thin the paint without diluting the binder, so very thin coats still stick and dry smoothly instead of breaking up. Glaze, lahmian, contrast and speedpaint mediums all do this; [[citadel/shading-medium]] and [[citadel/blending-medium]] are two on the site. Use them for glazes and very thin layers.',
          '<b>Flow improver</b> breaks surface tension so paint flows into recesses and off the brush tip, and slows drying. Add a little, never a lot: [[vallejo/flow-improver]] is a common one.',
          '<b>Airbrush thinner</b> is made for spraying: water, medium and flow improver in one, such as [[vallejo/airbrush-thinner]]. It is also a good all-purpose thinner for the brush.',
          '<b>Retarder</b> slows drying, which helps with wet blending and in hot or dry rooms.',
        ] },
        'Don\'t thin metallics with too much water. The flakes separate from the binder and you get a patchy, grey finish. Thin them with a medium, or only a little water. Contrast and speed paints should be thinned with their own medium, not water, or they stop flowing evenly (see <a href="/guides/contrast-and-speed-paints">contrast and speed paints</a>).',
      ] },
      { h: 'How to make a wet palette', body: [
        'A wet palette is a shallow box with a damp sponge under a sheet of paper. The paper lets just enough water through to keep the paint on top wet for hours, so thinned paint doesn\'t dry out while you work and you can come back to a colour or mix later. It is cheap to make and it is the single biggest upgrade for most beginners.',
        { ol: [
          'Take a shallow airtight plastic box, such as a food container. Wider is better than deeper.',
          'Cut a thin kitchen sponge, or a few sheets of folded kitchen roll, to fit the bottom.',
          'Soak the sponge in clean water, then squeeze it until it is damp but not dripping.',
          'Cut a sheet of baking parchment (greaseproof paper) to size. Soak it in warm water for a few minutes so it lies flat, then lay it on the sponge and smooth out the bubbles. Hydrofoil or a palette maker\'s membrane paper works the same way and lasts longer.',
          'Put small dots of paint on the paper. They stay wet; add a drop of water to thin them, and mix on the paper.',
          'Close the lid between sessions. The paint stays usable for a day or more.',
        ] },
        { h3: 'Getting it right' },
        { ul: [
          'If the paint goes runny and spreads out, the sponge is too wet: squeeze some water out.',
          'If the paint dries out, it is too dry: add a little water to the sponge, not on top of the paper.',
          'Some parchment is waxed or coated and makes paint bead up. Try another brand if paint won\'t sit on it.',
          'Change the water and rinse the sponge every week or two, and replace the paper when it is full. A dirty, warm wet palette will grow mould.',
          'Thin on the wet palette, but load drybrushes from a dry surface, such as a tile or a pot lid.',
        ] },
      ] },
      { h: 'Common mistakes', body: [{ ul: [
        'Thinning by counting drops. Every pot is different; check how the paint flows instead.',
        'Thinning so much the paint stops being paint. If it pools in the recesses like a wash, or the colour breaks up into blotches, add more paint or use a medium.',
        'Loading too much paint on the brush. Even thin paint floods detail if the brush is overloaded. Touch the side of the brush on kitchen roll before it goes on the model.',
        'Using the same water pot to thin and to rinse. Keep a second pot of clean water just for thinning.',
        'Shaking paint after opening it. Shake or stir before you open it, so the pigment is mixed back in.',
      ] }] },
    ],
    faq: [
      ['What ratio should I thin miniature paint?', 'Start at about 1 part paint to 1 part water for layers, and less water for basecoats, but judge by consistency (whole milk for layers, cream for basecoats) rather than by a ratio, because every pot is different.'],
      ['Can I use baking paper for a wet palette?', 'Yes. Baking parchment over a damp sponge is the classic home-made wet palette. Soak the parchment first so it lies flat, and try another brand if paint beads up on it.'],
      ['Why is my paint chalky or lumpy?', 'It is too thick, or it was put on in one heavy coat. Thin it a little more and use two thin coats, letting the first dry before the second.'],
    ],
  },

  {
    slug: 'priming-and-varnishing-miniatures', basic: 3, label: 'Priming and varnishing',
    title: 'How to prime and varnish miniatures (and fix frosting)',
    blurb: 'Black, grey, white or zenithal priming, gloss versus matt varnish, and how to fix a frosted model.',
    desc: 'How to prime miniatures with spray, brush-on or airbrush primer, choosing black, grey or white, zenithal priming, how to varnish miniatures with gloss, satin and matt varnish, and what causes frosting and how to fix it.',
    intro: [
      'Primer is the first coat on a model and varnish is the last. Neither is exciting, and both decide whether everything in between works. Primer gives paint something to grip, so it doesn\'t rub off plastic or metal, and it sets the starting colour of the whole model. Varnish protects the paint from handling and evens out the sheen.',
      'Most of the problems people meet with them come from the weather and from spraying too much at once. This guide covers both, including zenithal priming (also known as <i>éclairage zénithal</i> in French) and the dreaded frosting.',
    ],
    sections: [
      { h: 'Before you prime', body: [{ ul: [
        'Clean the model. Resin and some plastic kits have mould release on them; wash them in warm soapy water, rinse and let them dry.',
        'Remove mould lines and fill gaps first: primer shows up every flaw rather than hiding it.',
        'Prime on the sprue or on a holder (a cork, a bottle top, a clip) so you can turn the model and reach underneath.',
      ] }] },
      { h: 'Spray, brush-on or airbrush primer', body: [
        { table: [['Type', 'Good for', 'Watch out for'], [
          ['Spray can (rattle can)', 'Fast, even coverage on whole armies.', 'Needs a dry, mild day: spraying in cold, damp or humid air gives a rough, grainy finish. Hold the can 20 to 30 cm away and use short passes.'],
          ['Brush-on primer', 'Small batches, any weather, indoors.', 'Use two thin coats; a thick one hides detail. Let it cure fully before painting.'],
          ['Airbrush primer', 'A smooth, thin coat that keeps fine detail, and zenithal priming.', 'Needs an airbrush and ventilation; polyurethane primers like a full day to cure. See the <a href="/guides/airbrushing-miniatures">airbrushing guide</a>.'],
        ]] },
        'Whatever you use, shake it well (a spray can for at least a minute), do several light coats rather than one heavy one, and let it dry completely before you paint. Primer that looks dry can still be soft underneath.',
      ] },
      { h: 'Black, grey or white?', body: [
        { table: [['Primer', 'What it does', 'Best for'], [
          ['Black', 'Fills recesses with shadow for you and hides gaps you missed. Colours look darker and need more coats.', 'Dark armies, metallics, drybrushing, grimdark looks.'],
          ['Grey', 'A neutral middle ground. Shows detail well and suits most colours.', 'Mixed colour schemes and beginners.'],
          ['White', 'Makes colours bright and clean, and is essential under contrast and speed paints.', 'Bright schemes, yellows and reds, and <a href="/guides/contrast-and-speed-paints">contrast paints</a>.'],
          ['Coloured', 'Basecoat and primer in one coat.', 'Armies with one main colour.'],
        ]] },
        'Coloured and neutral primers on the site include:',
        { paints: ['pro-acryl/primer-black', 'pro-acryl/primer-dark-neutral-grey', 'pro-acryl/primer-white', 'pro-acryl/primer-black-brown', 'pro-acryl/primer-red-oxide', 'pro-acryl/primer-dark-camo-green', 'army-painter/matt-black-primer', 'army-painter/matt-grey-primer', 'army-painter/matt-white-primer'] },
      ] },
      { h: 'Zenithal priming', body: [
        'Zenithal priming sprays the light on before you start painting. Prime the whole model black (or a very dark grey), then spray grey from about 45 degrees above, then a quick burst of white straight down from above. The tops of every surface come out light and the undersides stay dark, as if lit by the sun.',
        'It shows you where the highlights and shadows go, and it makes a great base for contrast paints and glazes, which let the light and dark show through. You can do it with spray cans (keep them further away for the white) or, more precisely, with an airbrush. The painted version of the same idea, working up highlights on each panel, is in the <a href="/guides/zenithal-highlighting">zenithal highlighting guide</a>.',
        { ol: [
          'Prime the whole model black, from every angle. Let it dry.',
          'Spray grey from about 45 degrees above, all the way around the model, so the upper half of each surface catches it.',
          'Spray white from directly above, briefly, so only the very top surfaces turn white.',
        ] },
      ] },
      { h: 'Varnishing: gloss, satin and matt', body: [
        'Varnish protects the paint from chipping and rubbing on the tabletop and stops shiny washes and metallics making the model look patchy. It comes in spray, brush-on and airbrush versions, in three finishes:',
        { ul: [
          '<b>Gloss</b> is the toughest and clearest. Use it as the protective coat, before decals (so they sit flat with no silvering) and before oil or enamel washes (so they flow into the recesses). Then, usually, matt over the top.',
          '<b>Satin</b> has a soft sheen. Good for leather, armour and vehicles.',
          '<b>Matt</b> takes away shine and makes colours look even and natural. It is the usual last coat. It is the weakest, so many painters gloss first and matt second.',
        ] },
        'Once the varnish is dry you can put the shine back where you want it with a little gloss varnish on a brush: eyes, gems, wet blood, slime, lenses. Varnishes on the site include [[vallejo/gloss-varnish]], [[vallejo/satin-varnish]] and [[vallejo/matt-varnish]], made for the airbrush.',
      ] },
      { h: 'Frosting, and how to fix it', body: [
        'Frosting is a white, cloudy or chalky haze that appears when a matt spray varnish dries. It is almost always the conditions: humidity, cold, spraying too heavily or from too far away (so the varnish starts drying in the air), or a can that wasn\'t shaken enough. Some brush-on matt varnishes also turn cloudy if they are put on thickly.',
        { h3: 'How to avoid it' },
        { ul: [
          'Spray only on a dry, mild day, or indoors with good ventilation. Warm the can in a bowl of warm (not hot) water first.',
          'Shake the can for a full minute or two.',
          'Test on a spare model or a plastic spoon first.',
          'Use short, light passes at the distance on the can, and never flood the model.',
        ] },
        { h3: 'How to fix a frosted model' },
        { ol: [
          'Don\'t panic and don\'t strip it yet. Let it dry fully.',
          'Brush or spray a coat of <b>gloss varnish</b> over the frosted area. Gloss usually fills the tiny rough surface that causes the white haze and the frost disappears.',
          'Let the gloss dry, then put a thin matt coat over it in better conditions (or with a brush-on matt), if you want the matt finish back.',
        ] },
        'If gloss doesn\'t clear it, the haze is deeper in the varnish and the only fix is to strip the model and start again.',
      ] },
      { h: 'Common mistakes', body: [{ ul: [
        'Spraying in the cold or the damp. Rough, grainy primer and frosted varnish are both usually the weather.',
        'One thick coat. Several light coats, with a few minutes between them, keep the detail.',
        'Painting on primer that isn\'t cured. Paint can lift off in sheets later.',
        'Varnishing over paint that isn\'t dry. Give the model a day, especially after washes.',
        'Skipping varnish on gaming models. Hands, dice and foam trays wear paint off edges surprisingly fast.',
      ] }] },
    ],
    faq: [
      ['Should I prime miniatures black or white?', 'Black for dark schemes, metallics and drybrushing, white for bright colours and contrast paints, and grey if you are not sure. Zenithal priming (black, then grey and white from above) gives you some of both.'],
      ['What is zenithal priming?', 'Priming a model black, then spraying grey from about 45 degrees above and white from directly above, so the model is pre-shaded with light on the top surfaces and shadow underneath. In French it is called éclairage zénithal.'],
      ['How do I fix frosted varnish on a miniature?', 'Let it dry, then brush or spray a coat of gloss varnish over it. The gloss usually clears the white haze; then add a thin matt coat in dry, mild conditions.'],
      ['Do I need to varnish miniatures?', 'For gaming models, yes: varnish protects the paint from handling. Display pieces often get a matt coat too, to even out the sheen.'],
    ],
  },

  {
    slug: 'airbrushing-miniatures', basic: 5, label: 'Airbrushing basics',
    title: 'Airbrushing miniatures and models: a beginner\'s guide',
    blurb: 'Thinning ratios, air pressure (PSI), needles and cleaning, for figures and scale models.',
    desc: 'Airbrushing basics for miniatures and scale models: what you need, gravity vs siphon feed and needle sizes, how to thin paint for an airbrush, what PSI to use, how to prime, basecoat and zenithal highlight, cleaning, and fixing tip dry, spidering and grainy paint.',
    intro: [
      'An airbrush turns paint into a fine mist, so you can lay down a smooth, thin coat over a whole model in seconds, prime in any weather, and make soft gradients that are very hard to do with a brush: zenithal highlights, glowing light, camouflage and smooth vehicle panels.',
      'It is less difficult than it looks. Most problems come down to three things: how thin the paint is, how much air you use and how clean the airbrush is. This guide covers all three, for both miniatures and scale models.',
    ],
    sections: [
      { h: 'What you need', body: [{ ul: [
        '<b>An airbrush.</b> A dual-action, gravity-feed airbrush (a cup on top, press the trigger for air and pull it back for paint) is the usual choice for miniatures, because it sprays small amounts of thin paint at low pressure. Siphon-feed brushes, with a jar underneath, suit big areas and scale-model vehicles.',
        '<b>A compressor</b> with a tank and a pressure regulator with a gauge. The tank keeps the pressure steady; the regulator lets you set it.',
        '<b>A moisture trap</b>, to stop water from the air spitting out with the paint.',
        '<b>Airbrush paint</b> or thinner, cleaner, a cleaning pot, pipettes, and cotton buds or soft brushes for cleaning.',
        '<b>Ventilation and a mask.</b> Spray in a spray booth or near an open window, and wear a mask rated for paint particles (and for solvent vapour if you use lacquers).',
      ] }] },
      { h: 'Needle sizes', body: [
        { table: [['Needle', 'Good for'], [
          ['0.2 mm', 'Fine detail and freehand at low pressure. Clogs more easily.'],
          ['0.3 mm', 'The all-rounder for miniatures: basecoats, zenithal, glazes and some detail.'],
          ['0.35 to 0.4 mm', 'Bigger models, vehicles and thicker paints, metallics.'],
          ['0.5 mm and up', 'Primer, varnish and big areas such as terrain.'],
        ]] },
        'If you have one airbrush, a 0.3 mm or 0.35 mm needle is a good place to start.',
      ] },
      { h: 'Thinning paint for the airbrush', body: [
        'Airbrush paint should be about the consistency of skimmed milk. It should run off the stirring stick in a smooth thin stream and coat the side of the cup in a thin, see-through film. Thicker paint clogs and spits; much thinner paint runs and pools.',
        { table: [['Paint', 'Starting point'], [
          ['Air ranges (made for the airbrush)', 'Straight from the bottle, or with a few drops of thinner. Some can be thinned a little more for fine work.'],
          ['Ordinary brush acrylics', 'Roughly 1 part paint to 1 part airbrush thinner, then adjust. Many need more thinner than that.'],
          ['Inks', 'Often straight from the bottle, or thinned for glazes.'],
          ['Metallics', 'Thin with airbrush thinner, not water, so the flakes stay suspended.'],
          ['Tamiya acrylics and lacquers', 'Thin with the maker\'s own thinner; Tamiya acrylics are often thinned with X-20A or a lacquer thinner. Lacquers need good ventilation.'],
        ]] },
        'Thin with airbrush thinner rather than water where you can. It keeps the binder strong and dries more evenly. Add paint first and thinner second, mix in the cup with an old brush, and test on a plastic spoon or card before the model. Ranges made for the airbrush on the site:',
        { ranges: 'air' },
        'Ordinary paints thinned for spraying are fine too: [[vallejo/airbrush-thinner]] and a drop of [[vallejo/flow-improver]] are the usual helpers.',
      ] },
      { h: 'What PSI should I use?', body: [
        'Air pressure is measured in PSI (pounds per square inch) or bar. These are starting points, measured with the trigger pressed; every airbrush and paint is a bit different.',
        { table: [['Job', 'PSI', 'Bar'], [
          ['Priming and varnishing', '20 to 30', '1.4 to 2'],
          ['Basecoats and zenithal on figures', '15 to 25', '1 to 1.7'],
          ['Glazes, soft gradients and OSL', '10 to 15', '0.7 to 1'],
          ['Fine detail, freehand and camo lines', '8 to 12, closer to the model', '0.5 to 0.8'],
        ]] },
        'Lower pressure lets you get closer and spray finer lines, but needs thinner paint. Higher pressure atomises thicker paint and covers big areas, but blows paint around and dries it before it lands. If paint spiders (runs out in little legs), lower the pressure, move back or use less paint. If it goes on rough and grainy, it is drying in the air: thin it more, raise the pressure a little or move closer.',
      ] },
      { h: 'Your first session', body: [{ ol: [
        'Spray water first, to check the airbrush is clean and the trigger works.',
        'Load a few drops of thinned paint. Point the airbrush at a test card, press for air, then pull back gently for paint. Always start the air first and stop the paint first.',
        'Keep the airbrush moving in smooth passes, starting and stopping off the model, about 5 to 15 cm away.',
        'Build up several thin coats rather than trying to cover in one.',
        'Prime, then try a <a href="/guides/zenithal-highlighting">zenithal highlight</a>: the classic first job for an airbrush.',
        'Clean the airbrush between colours and at the end of the session (below).',
      ] }] },
      { h: 'Cleaning your airbrush', body: [
        { h3: 'Between colours' },
        { ol: [
          'Spray out the leftover paint into the cleaning pot.',
          'Add a few drops of water or airbrush cleaner, swirl it round the cup with a brush, and spray it out.',
          'Back-flush: hold a cloth over the front of the airbrush, as your airbrush\'s manual shows, and press for air, so the cleaner bubbles back into the cup. Spray it out. Repeat until it sprays clear.',
        ] },
        { h3: 'At the end of the day' },
        { ol: [
          'Do the steps above with airbrush cleaner.',
          'Take out the needle (loosen the needle chucking nut and pull it out from the back) and wipe it from the back towards the tip on a cloth with cleaner.',
          'Clean the cup and nozzle with a soft brush and cleaner. Don\'t force anything into the nozzle; it is the most fragile part.',
          'Put the needle back gently until it seats, then tighten the nut.',
        ] },
        'Every so often, strip the airbrush fully and soak the metal parts (not the seals) in cleaner. Never leave paint to dry in the airbrush.',
      ] },
      { h: 'Fixing common problems', body: [
        { table: [['Problem', 'Likely cause', 'Fix'], [
          ['Tip dry: paint stops, then spits', 'Paint drying on the needle tip.', 'Wipe the needle tip gently with a damp brush; add a drop of flow improver or retarder to the paint.'],
          ['Spidering', 'Too much paint, too close or too much pressure.', 'Move back, pull less paint, lower the pressure.'],
          ['Grainy, rough finish', 'Paint drying before it lands.', 'Thin more, move closer, or raise pressure a little.'],
          ['Spitting or splatter', 'Paint too thick, dirty nozzle or moisture.', 'Thin more, clean the airbrush, empty the moisture trap.'],
          ['Bubbles in the cup when spraying', 'Air leaking back through a loose or damaged nozzle.', 'Tighten the nozzle (gently) or replace it.'],
          ['No paint at all', 'Clogged nozzle or needle chuck too loose.', 'Back-flush and clean; check the needle is seated and tight.'],
        ]] },
      ] },
      { h: 'Common mistakes', body: [{ ul: [
        'Paint too thick. It is the cause of most airbrush problems: thin more than you think.',
        'Too much paint at once. Pull the trigger back only a little and build up coats.',
        'Not cleaning between colours. Old paint dries in the nozzle and causes spitting.',
        'Spraying without ventilation or a mask. Paint particles are bad for your lungs even when the paint is water-based.',
      ] }] },
    ],
    faq: [
      ['What PSI should I airbrush miniatures at?', 'Around 15 to 25 PSI for basecoats and zenithal highlights, lower (8 to 15) for glazes and fine detail, and 20 to 30 for primer and varnish. Thinner paint needs less pressure.'],
      ['How much should I thin paint for an airbrush?', 'To about the consistency of skimmed milk. Air ranges are close to ready from the bottle; ordinary brush paints usually need at least as much airbrush thinner as paint.'],
      ['What size airbrush needle for miniatures?', 'A 0.3 mm or 0.35 mm needle is a good all-rounder. 0.2 mm is for fine detail; 0.5 mm for primer, varnish and big areas.'],
      ['How do I stop tip dry?', 'Wipe the needle tip with a damp brush now and then, add a drop of flow improver or retarder to the paint, and keep the airbrush clean.'],
    ],
  },

  {
    slug: 'contrast-and-speed-paints', basic: 6, label: 'Contrast and speed paints',
    title: 'Contrast and speed paints: how to use them, and how the brands compare',
    blurb: 'One-coat paints that shade and highlight at once: priming, technique, mediums, and the brands side by side.',
    desc: 'How to use contrast and speed paints on miniatures: what they are, the right primer, how to apply them without pooling, thinning with medium, and Citadel Contrast, Army Painter Speedpaint, Vallejo Xpress Color, Scale75 Instant Colors and other ranges compared colour by colour.',
    intro: [
      'Contrast and speed paints are thin, heavily pigmented paints that settle into the recesses and stay thin on the raised areas, so one coat over a light primer gives you a shaded, highlighted base colour. They are the fastest way to get an army on the table, and many experienced painters use them for parts of every model.',
      'Citadel\'s Contrast range made the idea popular, and most paint makers now have their own version. This guide covers how to use them well, and compares the ranges on The Painters Desk colour by colour.',
    ],
    sections: [
      { h: 'How they work', body: [
        'A contrast-style paint is somewhere between a wash and a basecoat. It flows like a wash, so gravity and surface tension pull it into the recesses, which come out dark. On the raised areas it stays thin, so the light primer shows through as a highlight. Because it is very transparent, <b>the primer underneath matters a lot</b>: over white the result is bright, over grey it is darker and duller, and over black most colours barely show.',
        'That is also their weakness. They show every flaw and every brush mark on flat areas, they can pool and leave tide marks on big panels, and the result is never quite as smooth as layered paint. They are best on textured, detailed areas (cloth folds, fur, scales, skin, leather) and less good on big smooth panels.',
      ] },
      { h: 'How to use them', body: [{ ol: [
        'Prime white, a light grey or a bone colour, or zenithal prime (see <a href="/guides/priming-and-varnishing-miniatures">priming</a>). [[citadel/wraithbone]] and [[citadel/grey-seer]] are Citadel\'s two light undercoats for exactly this.',
        'Shake the pot well; the pigment settles fast.',
        'Load a medium or large brush fully. These paints need a lot on the brush to flow.',
        'Flow it on in one coat, working from the top of an area down, and don\'t go back over areas that have started to dry. Use the brush to move it, not to scrub it in.',
        'Watch for pooling: if a big puddle collects in a recess or on a flat area, wick a little away with a clean, damp brush.',
        'Let it dry fully (the shine goes) before a second coat or an area next to it. Contrast paint stays soluble for a while, and wet paint next to it can lift it.',
        'Finish with a few edge highlights in an opaque paint if you like. A light <a href="/guides/edge-highlighting">edge highlight</a> or <a href="/guides/drybrushing">drybrush</a> lifts a contrast model a lot.',
      ] }] },
      { h: 'Medium, and thinning', body: [
        'Thin contrast and speed paints with their own medium, not water. The medium is the same paint without the pigment, so it keeps the flow and the shading effect; water makes the paint bead up and leave blotchy edges. A mix of half paint and half medium gives a lighter, more even version of the colour, and mostly medium makes a tinted glaze.',
        'You can mix colours from the same range together, and most ranges mix with each other too, but test first.',
      ] },
      { h: 'The ranges on the site', body: [
        'These are the contrast-style ranges on The Painters Desk, with how many colours each one has on the site. Swatches are the colour each paint gives over a white or light primer, so they are estimates; the real result depends on your primer and how much paint pools.',
        { ranges: 'con' },
        'Every brand behaves a little differently. Some are thinner and pool more, some are more opaque and cover more, some dry with a sheen. Brand descriptions are on each brand\'s page, and the comparison below shows the closest colour in each range.',
      ] },
      { h: 'The brands side by side', body: [
        'For each common colour, the nearest contrast-style paint in each range by swatch colour. Use it to find the equivalent of a paint you know, or to fill a gap in your collection from another range. Matches are by colour only, not by how the paint behaves.',
        { picks: { pool: 'con', steps: [['Red', '#9a1f24'], ['Blue', '#1f3f8a'], ['Green', '#2f6a2a'], ['Yellow', '#d0a020'], ['Purple', '#4a2a6a']] } },
        { picks: { pool: 'con', steps: [['Flesh', '#c58a68'], ['Brown', '#5a3a24'], ['Bone', '#c9b88a'], ['Grey', '#6a6a6c'], ['Black', '#1c1c1e']] } },
      ] },
      { h: 'Common mistakes', body: [{ ul: [
        'Painting over a dark primer. Use white, light grey or bone, or zenithal prime.',
        'Too little paint on the brush. It drags, dries in streaks and won\'t flow into the recesses.',
        'Going back over a drying area. That leaves tide marks; let it dry and do a second coat instead.',
        'Thinning with water. Use the range\'s medium.',
        'Using it on big flat panels. Basecoat those in opaque paint, or thin the contrast heavily with medium and use several coats.',
      ] }] },
    ],
    faq: [
      ['What is the difference between Contrast paint and Speedpaint?', 'They are the same idea from different makers: Contrast is Citadel\'s range and Speedpaint is Army Painter\'s. Both are one-coat paints that shade and highlight at once over a light primer; they differ in colours, flow and finish.'],
      ['What primer should I use for contrast paints?', 'A light one: white, light grey, a bone colour or a zenithal prime. Contrast paint is transparent, so the primer shows through and sets how bright the result is.'],
      ['Can I thin contrast paint with water?', 'It is better to use the range\'s own medium. Water breaks up the flow and leaves blotchy edges.'],
    ],
  },

  {
    slug: 'how-to-paint-black-and-white', basic: 7, label: 'Painting black and white',
    title: 'How to paint black and white on miniatures',
    blurb: 'Highlighting black without turning it grey, and shading white without making it dirty, with paints in every brand.',
    desc: 'How to paint black and white on miniatures: highlighting black armour and cloth with grey ramps, cool vs warm black, how to paint white that stays white, shading white with grey or warm tones, and the closest paints in every brand for each step.',
    intro: [
      'Black and white are the two colours that look easiest and are hardest to paint. Pure black has no highlights to show its shape, so it reads as a flat hole; pure white has no shadows, so it looks like bare primer. You use very little pure black or pure white. Black is a ramp of dark greys, and white is a ramp of light greys.',
      'This guide gives the ramps for each, with the closest real paints in every brand on the site, and the mistakes that make black look grey and white look dirty.',
    ],
    sections: [
      { h: 'Painting black', body: [
        'Basecoat in black, then highlight with dark greys, keeping each step smaller than the last. Most of the model should stay black; the highlights only describe the edges and the tops of the shapes. The more steps you use and the smaller the final one is, the blacker the area still looks.',
        { ol: [
          '<b>Basecoat</b> in a true black, over black or grey primer. Two thin coats.',
          '<b>Shade</b> (optional) with a black wash to make the recesses even darker and the finish even, if you used a slightly grey black.',
          '<b>Highlight 1</b>: a very dark grey on the upper half of each panel or fold, or as a broad <a href="/guides/edge-highlighting">edge highlight</a> on armour.',
          '<b>Highlight 2</b>: a mid-dark grey, on the edges and the tops of folds only.',
          '<b>Final highlight</b>: a light grey (or a light blue-grey) as tiny points and the sharpest edges. Keep it to a few dots.',
        ] },
        { picks: { pool: 'op', steps: [['Black base', '#121214', /black/i], ['Highlight 1', '#2b2d31'], ['Highlight 2', '#4a4e55'], ['Final highlight', '#7d838b']] } },
        { h3: 'Cool, warm or coloured black' },
        'A neutral grey ramp looks like black plastic or armour. Adding a little blue to the highlights (a blue-grey) makes black look cooler and shinier, which suits armour, Space Marines and leather boots. A warm grey, or a touch of brown, suits black cloth, fur and horses. And for black that should feel like a colour (deep blue-black hair, a black dragon with a purple sheen) highlight with a very dark version of that colour instead of grey.',
        'You can build any of these on the colour wheel: tap a black or a dark blue-grey in <a href="/#/?ramp=edge">Ramps mode with Edge highlights</a> and it builds the steps from the paints you choose.',
      ] },
      { h: 'Painting white', body: [
        'Paint white from a light grey upwards, so that the shadows are grey and the pure white is only on the top. Painting straight white over black primer takes many coats and still looks chalky; a light grey basecoat over grey or white primer covers easily and gives you the shadows for free.',
        { ol: [
          '<b>Prime</b> grey or white.',
          '<b>Shadow</b>: basecoat a light grey (or wash white primer with a thinned grey or a light grey contrast paint, which pools into the recesses).',
          '<b>Light grey</b>: layer a lighter grey over most of the area, leaving the recesses in the shadow tone.',
          '<b>Off-white</b>: on the upper areas and raised folds.',
          '<b>White</b>: pure white on the highest edges and points only.',
        ] },
        { picks: { pool: 'op', steps: [['Shadow grey', '#8a8d92'], ['Light grey', '#b4b7ba'], ['Off-white', '#dcdcd6'], ['White', '#f3f3ef', /white/i]] } },
        { h3: 'Warm white: bone, parchment and old cloth' },
        'White cloth, bone, ivory and parchment look better warm. Use a warm grey-brown for the shadows and creamy off-whites for the highlights, keeping pure white only for the very last points, or leave it out altogether.',
        { picks: { pool: 'op', steps: [['Warm shadow', '#6f6250'], ['Mid', '#a8987c'], ['Cream', '#d4c8ad'], ['Warm white', '#f1ecdf']] } },
      ] },
      { h: 'Washes and contrast paints on black and white', body: [
        'A black wash such as [[citadel/nuln-oil]] over a grey basecoat is a quick way to a good tabletop black: drybrush or edge highlight back up afterwards. For white, a thinned grey contrast paint such as [[citadel/basilicanum-grey]] over white primer, or a white contrast paint like [[citadel/apothecary-white]], gives soft grey shadows in one coat. A sepia or brown wash over cream gives an old, weathered white.',
      ] },
      { h: 'Common mistakes', body: [{ ul: [
        'Highlighting black too much. If most of the area is grey, it reads as grey. Keep each step smaller.',
        'Jumping straight from black to a light grey. Use at least one very dark grey in between, or the highlights look like chalk lines.',
        'Painting white over black primer. Start from light grey on a light primer.',
        'Shading white with black. Black shadows on white look dirty; use a light grey, a blue-grey or a warm brown-grey.',
        'Using pure white everywhere. Save it for the very top points, so it has something to stand out against.',
      ] }] },
    ],
    faq: [
      ['How do you highlight black on miniatures?', 'Basecoat black, then highlight with a very dark grey, a mid-dark grey and a small, final light grey, each step smaller than the last, so most of the area stays black.'],
      ['How do you paint white on miniatures?', 'Start with a light grey over a light primer, then layer lighter greys and off-white, keeping pure white for the highest edges and points.'],
      ['Why does my white look chalky?', 'Usually the paint is too thick or it went on over a dark primer. Use a light primer, a light grey basecoat and thin layers of white.'],
    ],
  },

  {
    slug: 'basing-miniatures', basic: 9, label: 'Basing miniatures',
    title: 'How to base miniatures: texture, tufts and simple scenic bases',
    blurb: 'Texture paint or sand, a drybrushed earth ramp, tufts and rims: a finished base in an evening.',
    desc: 'How to base miniatures: sand and PVA vs texture paints, painting and drybrushing earth, mud, sand, stone and snow, adding static grass and tufts, painting the base rim, simple scenic bases, and the closest paints in every brand.',
    intro: [
      'A good base finishes a model. It frames the paint job, tells you where the model is (a desert, a forest, a ruined city) and ties an army together when every base matches. It is also one of the quickest parts of the model. A texture, a drybrush, a tuft and a painted rim take an evening for a whole unit.',
      'This guide covers the simple, reliable way to base, then a few ideas for going further.',
    ],
    sections: [
      { h: 'Texture: sand or texture paint', body: [
        { ul: [
          '<b>Sand, grit and PVA glue.</b> Spread PVA (white wood glue) on the base, dip it in a tub of sand or fine grit, tap off the extra and let it dry. Mix fine and coarse grit, and add a few small stones or cork pieces for rocks. Seal it with thinned PVA once dry, so it doesn\'t flake. Cheap, and it can look like anything.',
          '<b>Texture paints</b> are paint with grit in it: spread it on, let it dry, done. Some crack as they dry, for dry mud or desert. Citadel\'s include [[citadel/stirland-mud]], [[citadel/armageddon-dust]], [[citadel/astrogranite]], [[citadel/mordant-earth]] and the crackle paints [[citadel/agrellan-earth]] and [[citadel/martian-ironearth]]. Snow paint such as [[citadel/valhallan-blizzard]] goes on last.',
        ] },
        'Do the texture before or after painting the model? Most painters glue the model on and texture the base first, so the texture runs right up to the feet, then paint the base last so drybrushing dust doesn\'t matter.',
      ] },
      { h: 'Painting the ground', body: [
        'The quickest earth: basecoat a dark brown, wash it with a brown wash, then <a href="/guides/drybrushing">drybrush</a> up through two or three lighter browns to a bone or sand colour on the very top. Each drybrush lighter and smaller than the last.',
        { picks: { pool: 'op', steps: [['Dark earth', '#3a2a1e'], ['Mid earth', '#6a4e36'], ['Light earth', '#9a8060'], ['Dry tip', '#cdbb98']] } },
        { table: [['Ground', 'Basecoat', 'Drybrush up to'], [
          ['Earth and mud', 'Dark brown', 'Mid brown, then a pale bone'],
          ['Desert and sand', 'Mid orange-brown or tan', 'Sand, then an off-white'],
          ['Ash wastes and city rubble', 'Dark grey', 'Mid grey, then a pale grey; a rust or brown wash for grime'],
          ['Rock and stone', 'Dark grey', 'Mid grey, then a light warm grey on the edges'],
          ['Snow', 'Any ground, then snow paint or white texture', 'A little blue-white in the shadows'],
        ]] },
        'Paint rocks a different tone from the ground, usually cooler and greyer, so they stand out.',
      ] },
      { h: 'Grass, tufts and plants', body: [{ ul: [
        '<b>Static grass</b>: dab PVA in patches, sprinkle the grass on (or use a static applicator so it stands up), tap off the rest. Leave gaps so the ground shows.',
        '<b>Tufts</b> are ready-made clumps of grass on a sticky backing: peel one off with tweezers and press it on. Two or three per base, off to one side, look better than many.',
        '<b>Flowers, leaves and bushes</b>: a few small spots of colour. Use them sparingly, especially on gaming bases.',
        'Pick grass and tufts that match the ground: green for temperate, yellow-brown for autumn or dry ground, and grey or snowy tufts for winter.',
      ] }] },
      { h: 'The base rim', body: [
        'Paint the rim of the base last, with a neat coat of one colour, and use the same colour across the whole army. Black is the classic: it disappears on the table and frames the model. Dark brown, or a colour that matches the ground, is just as good. Paint it with a medium brush held flat against the rim, turning the base, and do it after the drybrushing so it stays clean.',
      ] },
      { h: 'Going further: simple scenic bases', body: [{ ul: [
        '<b>Cork</b> torn into chunks makes great rock outcrops and cliffs; glue it on before the texture.',
        '<b>Slate or bark</b> broken into flakes gives layered stone and ruins.',
        '<b>Bits</b> from your spares box (skulls, broken weapons, pipes, rubble) show what happened there. One or two per base.',
        '<b>Water</b>: paint a dark-to-light pond bed, then pour or brush on a water effect or several coats of gloss varnish.',
        '<b>Mud and blood</b>: [[citadel/stirland-mud]] mixed with a gloss varnish looks wet; [[citadel/blood-for-the-blood-god]] on boots and blades.',
      ] }] },
      { h: 'Common mistakes', body: [{ ul: [
        'A base that is brighter or busier than the model. The base should frame the model, not compete with it; keep it duller and lower in contrast.',
        'Too many tufts. Leave room for the ground.',
        'Sand that isn\'t sealed. It flakes off; seal with thinned PVA before painting.',
        'Forgetting the rim, or painting it before the drybrush. Do it last.',
      ] }] },
    ],
    faq: [
      ['What is the easiest way to base miniatures?', 'Texture paint or sand and PVA, a dark brown basecoat, a brown wash, two drybrush layers up to a bone colour, a tuft or two, and a black rim.'],
      ['Should I base before or after painting the model?', 'Most painters add the texture first, paint the model, then paint and drybrush the base last so any drybrush dust doesn\'t land on a finished model.'],
      ['What colour should I paint the base rim?', 'Black is the classic and works with everything. Brown or a colour matching the ground is fine too. Use the same one across the whole army.'],
    ],
  },

  {
    slug: 'weathering-miniatures-and-models', mod: '2026-12-14', basic: 10, label: 'Weathering',
    title: 'Weathering miniatures and models: rust, mud, chipping and pigments',
    blurb: 'Rust, mud, paint chips, washes and pigments for tanks, terrain and gritty figures.',
    desc: 'How to weather miniatures, tanks and terrain: paint chipping with a sponge, hairspray and chipping medium, rust in layers, mud and dust with pigments, oil and enamel washes and filters, streaking, and the closest paints in every brand for rust, mud and dust.',
    intro: [
      'Weathering makes models look used: paint chipped off the edges, rust running from bolts, mud splashed up the tracks, dust settling over everything. It is what makes a tank look like it has driven across a battlefield, and a model look like it lives in its world.',
      'The idea is always the same: work out where wear would happen, and do less than you think. Most weathering is layered: a little chipping, then rust, then streaks, then mud and dust, each subtle on its own. This guide covers each layer, with the paints on the site that fit.',
    ],
    sections: [
      { h: 'Before you start', body: [{ ul: [
        'Finish the main painting and the decals, then <b>gloss varnish</b> the model. Washes and filters flow better on gloss, and the varnish protects the paint underneath if you need to wipe weathering off.',
        'Look at reference photos: real vehicles, machinery, buildings. Wear happens where hands, feet, tools and weather touch: edges, hatches, steps, the lower hull, around wheels and tracks.',
        'Weather in thin layers, and step back often. It is easy to add more, and much harder to take it off.',
      ] }] },
      { h: 'Chipping', body: [
        { ul: [
          '<b>Sponge chipping</b>: tear a small piece of blister foam or sponge, dab it in a dark brown, wipe most of it off, and dab it on edges and corners. Quick, and the easiest way to start.',
          '<b>Brush chipping</b>: paint small, irregular chips with a fine brush in dark brown. Then, for the best effect, paint a lighter version of the base colour along the lower edge of each chip, as if light catches the edge of the broken paint.',
          '<b>Hairspray or chipping medium</b>: paint or spray the metal or rust colour first, then a layer of hairspray or a chipping medium such as [[vallejo/chipping-medium]], then the top colour. When dry, wet it with water and scrub with an old brush or toothpick. The top colour chips away and the metal shows through.',
        ] },
        'Chips colours: a dark, almost black brown for deep chips that show bare metal or primer, and a metallic like steel or gunmetal on the very edges that get worn shiny.',
      ] },
      { h: 'Rust', body: [
        'Rust is a layer of browns and oranges, darkest where it is deepest. Paint or stipple a dark rust over the area, then a mid rust in the middle, then a little bright orange rust on the surface. For running rust, use a thinned orange-brown wash or an oil paint streak below bolts and seams, pulled downwards.',
        { picks: { pool: 'op', steps: [['Dark rust', '#4a2418'], ['Rust', '#8a3a1a'], ['Orange rust', '#c0602a'], ['Chip brown', '#2a2020']] } },
        'There are also ready-made rust effects. [[citadel/typhus-corrosion]] stippled on and drybrushed with [[citadel/ryza-rust]] gives a fast, textured rust; [[army-painter/rust-tone]] is a rust-coloured wash; [[vallejo/rust]] is a rust effect paint; and for verdigris on brass and bronze, [[citadel/nihilakh-oxide]] goes in the recesses.',
      ] },
      { h: 'Washes, filters and streaks', body: [
        { ul: [
          '<b>Pin washes</b>: a dark brown or black wash only in the panel lines, around bolts and hatches, to bring out detail. Oil or enamel washes are popular on vehicles because they flow well and can be wiped back with thinner.',
          '<b>Filters</b>: a very thin coat of colour (a few drops of oil paint or enamel in a lot of thinner, or a very thin acrylic glaze) over the whole model to unify the colours or shift them, like a sandy filter on a green tank.',
          '<b>Streaks</b>: dots of oil paint or a streaking product pulled down with a thinner-damp brush, for rain marks, grime and rust running down vertical panels.',
        ] },
        'Oils and enamels go over a gloss varnish, never straight onto acrylic paint, and need a well-ventilated room. Use odourless thinner, and let them dry for a day before a final matt varnish.',
      ] },
      { h: 'Mud, dust and pigments', body: [
        'Mud and dust build up where vehicles and boots touch the ground: tracks, wheels, the lower hull and mudguards, boots and cloak hems. Dust is pale and dry and goes higher; mud is darker, thicker and lower.',
        { picks: { pool: 'op', steps: [['Wet mud', '#2f2418'], ['Dark mud', '#4a3826'], ['Dried mud', '#7a6248'], ['Dust', '#b8a888']] } },
        { ul: [
          '<b>Stippled or splashed paint</b>: stipple dark mud low on the hull, then dried mud higher up; flick a loaded old brush or toothbrush for splashes.',
          '<b>Texture</b>: [[citadel/stirland-mud]] for thick, wet mud on tracks and wheels, with a little gloss varnish for a fresh, wet look.',
          '<b>Pigments</b> are fine powders. Brush them on dry for dust, then fix them with a pigment fixer, thinner or thinned matt varnish dropped on with a brush. Pro Acryl\'s weathering pigments on the site include [[pro-acryl/raw-umber]], [[pro-acryl/burnt-umber-mwp-07]], [[pro-acryl/raw-sienna]], [[pro-acryl/red-iron-oxide]] and [[pro-acryl/unbleached-titanium]]. Vallejo Pigment FX ([[vallejo/european-earth]], [[vallejo/desert-dust-73-121]], [[vallejo/old-rust]]), AK Interactive ([[ak-interactive/light-dust-pigment]], [[ak-interactive/track-rust-pigment]]) and AMMO by Mig ([[ammo-by-mig/north-africa-dust]], [[ammo-by-mig/europe-earth]]) have whole ranges of earths, dusts, rusts and soot, and the Vallejo and AK pigment sets are in <b>Find my set</b>. On the colour wheel, tick <b>Technical, primers &amp; mediums</b> under Paint types to see them.',
          '<b>Drybrushing</b> a sandy colour over the lower parts is the quickest dust of all. See the <a href="/guides/drybrushing">drybrushing guide</a>.',
        ] },
      ] },
      { h: 'Order of work', body: [{ ol: [
        'Base colours, camo, details and decals.',
        'Gloss varnish.',
        'Chipping.',
        'Filters and pin washes.',
        'Rust and streaks.',
        'Mud and dust, from the ground up.',
        'Matt varnish, then a little gloss for fresh oil, fuel, water or wet mud.',
      ] }] },
      { h: 'Common mistakes', body: [{ ul: [
        'Too much. Heavy weathering everywhere hides the paint job; keep most surfaces fairly clean and put the wear where it would happen.',
        'Chips that are all the same size, or evenly spread. Real chips cluster on edges and around hatches, with a few big ones and many tiny ones.',
        'Rust everywhere. A few rust spots and streaks look more real than an all-over orange coat, unless the model is meant to be a wreck.',
        'Mud in the wrong colour. Match it to the base, so the model and the ground agree.',
        'Oils straight on acrylic paint. Varnish first, or the thinner can lift the paint.',
      ] }] },
    ],
    faq: [
      ['How do you weather miniatures for beginners?', 'Start with sponge chipping in dark brown on edges, a dark brown pin wash in recesses, and a sandy drybrush on the lower areas. Then add rust and pigments once you are comfortable.'],
      ['How do you paint rust on miniatures?', 'Stipple a dark rust brown, then a mid rust in the middle and a little bright orange on top, and pull thin orange-brown streaks down from bolts and seams. Texture paints like Typhus Corrosion with a Ryza Rust drybrush are a fast alternative.'],
      ['How do you fix weathering pigments?', 'Drop pigment fixer, odourless thinner or thinned matt varnish onto the pigment with a brush, and let it soak in and dry without touching it.'],
    ],
  },

  // ---------- Added 2026-12-05: layering and hard colours (Painting basics), more techniques and materials (more), and
  // colours, schemes and your collection (col). The same blocks as above; {picks} also takes pool 'met' (metallics) and 'wash'.

  {
    slug: 'layering-miniatures', basic: 4, label: 'Classic layering', date: '2026-12-05',
    title: 'How to paint miniatures by layering: basecoat, shade, layer and highlight',
    blurb: 'The method most painters use for most of a model: basecoat, wash, layer back up, then edge highlight.',
    desc: 'The classic way to paint a miniature: basecoat, shade with a wash, layer the midtone back over the raised areas, then edge highlight, with the closest paints in every brand for red, blue and green ramps, the order to paint a model in, and the mistakes to avoid.',
    intro: [
      "Most painted miniatures you see, from a tabletop army to a competition piece, are built the same way: a solid <b>basecoat</b>, a <b>shade</b> that puts shadow in the recesses, the <b>midtone layered back</b> over the raised areas, and one or two <b>highlights</b> on the edges. It is sometimes called the base, shade, layer, highlight method, and the paint ranges on the rack are designed around it.",
      "It is the best place to start, because every step is forgiving. The wash hides an untidy basecoat, the layer tidies up the wash, and the highlights are small. Once it feels easy, the other techniques (glazing, wet blending, NMM) are refinements of the same idea.",
    ],
    sections: [
      { h: 'The four steps', body: [
        { table: [['Step', 'What it does', 'Paint'], [
          ['1. Basecoat', 'A flat, even coat of the main colour on each area.', 'An opaque base paint, two thin coats.'],
          ['2. Shade', 'Puts shadow into the recesses and joins the colours together.', 'A wash or shade, all over the area or only in the lines.'],
          ['3. Layer', 'Brings the raised areas back to the basecoat colour, leaving the shade in the recesses.', 'The basecoat again, or a slightly lighter colour.'],
          ['4. Highlight', 'Catches the light on the edges and the tops of shapes.', 'A clearly lighter paint, on the edges only.'],
        ]] },
        "An optional fifth step is a <b>final highlight</b>: an even lighter colour on the sharpest corners and the points where light would hit hardest. It is what makes a model look crisp from across the table.",
      ] },
      { h: 'Basecoat', body: [
        "Thin the paint to a cream consistency and put on two thin coats, letting the first dry before the second (see <a href=\"/guides/thinning-paints-and-wet-palettes\">thinning paints</a>). Paint each area of the model in its own colour, and don't worry about small slips on the borders yet. You will tidy them in step 3.",
        "Choose a basecoat that is a little darker than you want the finished colour to look. The highlights will lift it, and a basecoat that starts too light leaves the highlights nowhere to go.",
      ] },
      { h: 'Shade', body: [
        "Brush a wash over the area. It runs into the recesses and dries darker there. You have two choices:",
        { ul: [
          "<b>All-over shade</b>: the whole area, quick and even. It tints the raised areas a little too, which ties the model together. Best for armour, cloth and big areas on tabletop models.",
          "<b>Recess shade</b> (pin wash): only into the lines and creases, with a fine brush. The basecoat stays clean, so the next step is quicker. Best on smooth panels and light colours.",
        ] },
        "Brown and black washes work over almost anything; a wash in a darker version of the basecoat colour (a red wash on red, a blue wash on blue) keeps the colour richer. Let the wash dry completely before you layer; it can stay tacky for a while.",
        { picks: { pool: 'wash', steps: [['Black wash', '#1c1c1e'], ['Brown wash', '#4a3a2a'], ['Red wash', '#5a1a1e'], ['Blue wash', '#1e2a4a'], ['Green wash', '#26402a']] } },
      ] },
      { h: 'Layer', body: [
        "Paint the basecoat colour back over the raised areas, leaving the shade showing in the recesses and on the lower parts of each shape. Thin it to a milk consistency so it doesn't fill the detail. On folds of cloth, paint the top two thirds of each fold; on armour panels, everything except the edges of the recesses.",
        "If you want a smoother look, layer twice: the basecoat first, then a colour halfway between the basecoat and the first highlight over a slightly smaller area.",
      ] },
      { h: 'Highlight', body: [
        "Paint a lighter colour on the edges of armour, the tops of folds and the upper faces of muscles. Use the side of the brush on edges (an <a href=\"/guides/edge-highlighting\">edge highlight</a>) and the tip for small details. Each lighter step covers a smaller area than the last.",
        "Lighten with a lighter paint of the same hue rather than white: white makes reds pink and blues chalky. The ramps below are three examples, with the nearest paint in each brand for each step.",
        { h3: 'Red' },
        { picks: { pool: 'op', steps: [['Basecoat', '#7a1a1e'], ['Layer', '#a3222a'], ['Highlight', '#cf4a3c'], ['Final highlight', '#ec8a6e']] } },
        { h3: 'Blue' },
        { picks: { pool: 'op', steps: [['Basecoat', '#1e3266'], ['Layer', '#2e4f9a'], ['Highlight', '#4f7cc4'], ['Final highlight', '#94b6e2']] } },
        { h3: 'Green' },
        { picks: { pool: 'op', steps: [['Basecoat', '#22452c'], ['Layer', '#33683c'], ['Highlight', '#5a9452'], ['Final highlight', '#9cc782']] } },
        "To build a ramp for any colour from paints you choose, tap a paint in <a href=\"/#/?ramp=edge\">Ramps mode with Edge highlights</a> on the colour wheel.",
      ] },
      { h: 'What order to paint a model in', body: [
        { ol: [
          "The areas furthest in and hardest to reach first (skin under a helmet, the inside of a cloak), because slips there are hidden by what comes later.",
          "The biggest area next (armour, a robe), so the model's main colour is set early.",
          "Smaller areas of cloth, leather and straps.",
          "Metals, which are messy and easy to tidy around.",
          "Details last: eyes, gems, lenses, purity seals and spot colours.",
          "The base, then varnish (see <a href=\"/guides/basing-miniatures\">basing</a> and <a href=\"/guides/priming-and-varnishing-miniatures\">varnishing</a>).",
        ] },
        "On an army, batch paint: do step 1 on every model, then step 2 on every model, and so on. It is faster and the models match.",
      ] },
      { h: 'Common mistakes', body: [{ ul: [
        "Layering before the wash is dry. The wash lifts and smears; give it twenty minutes or more.",
        "Covering all of the shade. If the layer goes into the recesses, the model looks flat again. Leave the shade in the lowest parts.",
        "Highlights too thick or too wide. A highlight is a line, not a stripe; thin it and use the side or the tip of the brush.",
        "Skipping the middle step. Going straight from a dark basecoat to a very light highlight looks harsh; add a layer in between.",
        "Washing a whole model in one go with a heavy wash. It pools on flat areas and dries with tide marks; use less, or shade only the recesses.",
      ] }] },
    ],
    faq: [
      ['What is the base, shade, layer, highlight method?', 'The classic way to paint miniatures: an opaque basecoat, a wash for shadow, the basecoat layered back over the raised areas, then lighter highlights on the edges.'],
      ['Do I need to layer after a wash?', 'For a quick tabletop model, a basecoat and a wash are enough. Layering the basecoat back over the raised areas makes the colour clean and bright again and makes the shading look deliberate.'],
      ['How many highlights should I do?', 'One edge highlight is enough for the tabletop. Add a second, smaller and lighter, on the sharpest corners for a crisper finish.'],
    ],
  },

  {
    slug: 'how-to-paint-red-and-yellow', basic: 8, label: 'Painting red and yellow', date: '2026-12-05',
    title: 'How to paint red, yellow and orange on miniatures (and make them cover)',
    blurb: 'Why bright reds and yellows go streaky, the undercoats that fix it, and ramps that shade without turning muddy.',
    desc: 'How to paint red, yellow and orange on miniatures: why they cover badly, which undercoat to use under each, red and yellow ramps with the closest paints in every brand, how to shade yellow without it turning green, and contrast and speed paints for bright colours.',
    intro: [
      "Bright reds, yellows and oranges are the colours most painters struggle with. Two coats leave them streaky, four coats fill the detail, and shading yellow with black turns it a sickly green. The cause is the pigment. Many of the brightest pigments are naturally transparent, so they need help from what is underneath.",
      "This guide shows how to get them to cover, how to shade and highlight each one, and the closest paints in every brand for each step. For white, see <a href=\"/guides/how-to-paint-black-and-white\">painting black and white</a>.",
    ],
    sections: [
      { h: 'Why they cover badly', body: [
        "Paint covers well when its pigment is opaque. Earth colours, greys and dark blues are; many of the cleanest reds, oranges and yellows are not, so a coat of them lets the primer show through. Over black primer that means dull, patchy colour; over white it means a bright but uneven finish.",
        "The fix is not thicker paint. It is a better <b>undercoat</b>: an opaque, lighter or warmer colour under the bright one, so the bright paint only has to tint it.",
      ] },
      { h: 'Undercoats that work', body: [
        { table: [['For', 'Undercoat with', 'Why'], [
          ['Bright red', 'A dark red-brown or a deep, opaque red, or a pink over white primer for a hot, pinkish red', 'The undercoat carries the coverage; the red only has to tint it.'],
          ['Yellow', 'White primer, or a bone, cream or light brown basecoat', 'Yellow over dark is always patchy; over light it is bright in one or two coats.'],
          ['Orange', 'A light brown or a yellow-brown, or white primer', 'Orange sits between the two; a warm brown undercoat also gives you the shadow.'],
        ]] },
        "Zenithal priming (dark from below, white from above) works well here, because the bright colour goes on in a thin coat and is already shaded. See <a href=\"/guides/priming-and-varnishing-miniatures\">priming</a>.",
      ] },
      { h: 'Painting red', body: [
        { ol: [
          "<b>Basecoat</b> a deep red over a dark undercoat, two thin coats.",
          "<b>Shade</b> with a dark red, red-brown or purple-brown wash. Black wash on red goes dirty; a dark red or brown keeps it rich.",
          "<b>Layer</b> a mid red back over the raised areas.",
          "<b>Highlight</b> with an orange-red, not white or pink, on the edges.",
          "<b>Final highlight</b> with a warm orange or a light salmon on the sharpest points.",
        ] },
        { picks: { pool: 'op', steps: [['Shadow', '#4a1218'], ['Base', '#8e1a1e'], ['Mid', '#b8262a'], ['Highlight', '#d9542e'], ['Final', '#ef8c5a']] } },
        "For a cooler crimson (vampires, cardinal robes), highlight towards pink instead of orange, and shade with purple.",
      ] },
      { h: 'Painting yellow', body: [
        { ol: [
          "<b>Undercoat</b> white, bone or a light brown.",
          "<b>Basecoat</b> a warm, slightly orange yellow. Two thin coats.",
          "<b>Shade</b> with brown or orange, never black, because black and yellow make green. A thinned brown or sepia wash in the recesses is the classic choice.",
          "<b>Layer</b> a bright yellow over the raised areas.",
          "<b>Highlight</b> with a pale lemon or cream yellow on the edges.",
        ] },
        { picks: { pool: 'op', steps: [['Shadow', '#8a5a1a'], ['Base', '#e0a020'], ['Mid', '#f4c82a'], ['Highlight', '#f8e070'], ['Final', '#fbf2c0']] } },
      ] },
      { h: 'Painting orange', body: [
        "Orange is easier than either. It covers better than yellow and shades well with brown. Basecoat a burnt orange over a brown undercoat, shade with a brown wash, layer a clean orange, highlight with orange mixed towards yellow and finish with a pale peach.",
        { picks: { pool: 'op', steps: [['Shadow', '#6a2a12'], ['Base', '#c0501a'], ['Mid', '#e07024'], ['Highlight', '#f29a40'], ['Final', '#f8c48a']] } },
      ] },
      { h: 'Contrast and speed paints for bright colours', body: [
        "Over white or very light grey primer, a yellow or red contrast or speed paint gives a bright, shaded result in one coat, and it is often the quickest way to a good yellow. Work on one panel at a time so it doesn't pool, and highlight afterwards with an opaque paint. See <a href=\"/guides/contrast-and-speed-paints\">contrast and speed paints</a>.",
      ] },
      { h: 'Common mistakes', body: [{ ul: [
        "Painting yellow over black or grey primer. Undercoat light first.",
        "Shading yellow with black or grey. It goes green; use brown, orange or sepia.",
        "Highlighting red with white. It turns pink; use orange or a warm flesh tone.",
        "Piling on thick coats to make it cover. Use a better undercoat and thin coats instead.",
        "Forgetting that the eye sees bright colours as bigger. Keep a bright spot colour small and it will draw attention on its own.",
      ] }] },
    ],
    faq: [
      ['How do you get yellow paint to cover?', 'Paint it over a light undercoat (white primer, bone or light brown) in thin coats. Yellow pigment is naturally transparent, so over dark colours it always looks patchy.'],
      ['What colour do you shade yellow with?', 'Brown, orange or sepia. Black or grey shading on yellow turns it green.'],
      ['How do you highlight red?', 'With an orange-red, then a warm orange or salmon on the sharpest edges. White turns red pink.'],
    ],
  },

  {
    slug: 'wet-blending-miniatures', more: 1, label: 'Wet blending', date: '2026-12-05',
    title: 'Wet blending and two-brush blending on miniatures',
    blurb: 'Blend two colours while they are still wet, or feather a layer out with a damp second brush, for smooth cloaks and skin.',
    desc: 'How to wet blend miniatures and how to do two-brush blending (feathering): when to use each, the paint consistency and drying time you need, retarders and mediums, a step-by-step cloak example with the closest paints in every brand, and how blending compares with layering and glazing.',
    intro: [
      "Wet blending means mixing two colours <i>on the model</i> while both are still wet, so they melt into each other with no line between them. Two-brush blending (also called feathering) gets a similar result a different way: you put down a layer and immediately soften its edge with a second, damp brush. Both give smooth transitions in a fraction of the time of thin <a href=\"/guides/glazing\">glazes</a>.",
      "They are the hardest of the blending methods to get used to, because acrylics dry fast. With the right consistency and a little practice they become the quickest way to paint a smooth cloak, banner or face.",
    ],
    sections: [
      { h: 'Which blending method to use', body: [
        { table: [['Method', 'How', 'Best for', 'Speed'], [
          ['<a href="/guides/layering-miniatures">Layering</a>', 'Each step a little lighter and smaller, dry between', 'Armour, everything at tabletop', 'Fast'],
          ['<a href="/guides/glazing">Glazing</a>', 'Many thin, transparent coats over layers', 'Smoothing any blend, adding tints', 'Slow'],
          ['Wet blending', 'Two wet colours mixed on the model', 'Big smooth areas: cloaks, banners, skies', 'Fast once learned'],
          ['Two-brush blending', 'A layer softened at the edge with a damp brush', 'Faces, muscles, small curved areas', 'Medium'],
        ]] },
      ] },
      { h: 'Get the paint right', body: [
        { ul: [
          "Paint for wet blending should be a little thicker than for layering: a smooth cream, not milk. Too thin and it runs into a puddle; too thick and it drags.",
          "Slow the drying. A drop of retarder or drying-retarder medium in each colour gives you a minute or two instead of seconds. A <a href=\"/guides/thinning-paints-and-wet-palettes\">wet palette</a> helps too.",
          "Work on one area at a time, small enough to finish before it dries, such as one side of a cloak.",
          "Use a brush with a good belly that holds paint, size 1 or 2 for most areas. A clean, damp second brush is needed for two-brush blending.",
        ] },
      ] },
      { h: 'Wet blending step by step', body: [
        { ol: [
          "Basecoat the area in the midtone and let it dry.",
          "Put the dark colour on the lower half of the area, quite generously.",
          "Straight away, put the light colour on the upper half, touching the dark.",
          "Where they meet, brush gently back and forth with a clean, barely damp brush to mix them. Short strokes, working along the line, not across it.",
          "Let it dry. If the blend is rough, repeat over the top with the same colours, or tidy it with a glaze of the midtone.",
          "Add a small highlight on the very top and a shadow in the deepest recesses once it is dry.",
        ] },
        "A blue cloak, as an example, with the nearest paint in each brand for each colour:",
        { picks: { pool: 'op', steps: [['Shadow', '#1a2650'], ['Midtone', '#2f4d8e'], ['Light', '#5f86c4'], ['Top highlight', '#a8c4e6']] } },
      ] },
      { h: 'Two-brush blending (feathering)', body: [
        { ol: [
          "Load one brush with the lighter colour, thinned to milk, and have a second clean brush that is just damp.",
          "Paint a stroke of the lighter colour where the light hits most.",
          "Immediately, before it dries, drag the damp brush along the stroke's lower edge, pulling the paint down and thinning it out to nothing.",
          "Wipe the damp brush on a tissue and repeat, building up the colour in a few thin passes.",
          "Repeat with the next lighter colour over a smaller area.",
        ] },
        "This is gentler than wet blending and works well on faces and muscles, where the areas are small and curved. The skin ramp in <a href=\"/guides/best-paints-for-skin-tones\">painting skin tones</a> blends well this way.",
      ] },
      { h: 'Troubleshooting', body: [{ ul: [
        "<b>The paint dries before you can blend.</b> Add retarder, work on a smaller area, or work in a cooler room.",
        "<b>The colours turn into one flat mix.</b> Too much brushing, or too wet. Fewer strokes, a drier brush.",
        "<b>Chalky streaks.</b> The paint is too thick or dragged once half-dry. Stop, let it dry and glaze over it.",
        "<b>Tide marks.</b> The paint was too thin. Use thicker paint and remove the excess from the brush first.",
      ] }] },
    ],
    faq: [
      ['What is wet blending in miniature painting?', 'Blending two colours together on the model while both are still wet, so they mix into a smooth transition with no visible line.'],
      ['What is two-brush blending?', 'Painting a layer with one brush and immediately feathering its edge out with a second, damp brush, so the layer fades smoothly into the colour underneath.'],
      ['Do I need retarder to wet blend?', 'Not always, but it helps a lot with acrylics, which dry in seconds. A drop of retarder or a wet palette gives you time to blend.'],
    ],
  },

  {
    slug: 'painting-metallic-metal', more: 2, label: 'True metallic metal (TMM)', date: '2026-12-05',
    title: 'How to paint true metallic metal (TMM): steel, gold, bronze and copper',
    blurb: 'Steel, gold and bronze with metallic paints: dark basecoats, coloured washes and bright edges, with metallics from every brand.',
    desc: 'How to paint true metallic metal (TMM) on miniatures: steel, silver, gold, brass, bronze and copper with metallic paints, the basecoats, washes and highlights for each, the closest metallic paints in every brand, coloured metals, colour-shift paints and how to varnish metallics.',
    intro: [
      "True metallic metal, or TMM, means painting metal with metallic paint, which has real metal or mica flakes in it that catch the light. It is the opposite of <a href=\"/guides/best-paints-for-nmm\">non-metallic metal (NMM)</a>, where the reflections are painted with normal colours. TMM is quicker, looks right from every angle and is how most armies get their armour and weapons done.",
      "Metallics behave a little differently from other paints, and the difference between a flat grey sword and a shining one is mostly in the shading and the edges. This guide covers both, with the nearest metallic paints in every brand for each step.",
    ],
    sections: [
      { h: 'Handling metallic paint', body: [{ ul: [
        "Shake or stir often; the flakes settle in minutes.",
        "Thin with a little medium rather than lots of water, or the flakes separate and the metal looks grainy.",
        "Keep a separate water pot for metallics, or flakes will sparkle in your next colour.",
        "Paint metallics late in the model, after most of the other colours, so stray flakes don't end up in them.",
        "Metallics cover best over a dark, smooth basecoat. A black or dark brown under steel, a dark brown or red-brown under gold.",
      ] }] },
      { h: 'Steel and silver', body: [
        { ol: [
          "<b>Basecoat</b> a dark steel or gunmetal over black.",
          "<b>Shade</b> with a black or blue-black wash, all over or in the recesses.",
          "<b>Layer</b> the steel back over the raised areas.",
          "<b>Highlight</b> with a bright silver on the edges and corners.",
          "Optional: a tiny dot or line of white or the brightest silver where the light hits the hardest.",
        ] },
        { picks: { pool: 'met', steps: [['Dark steel', '#4a4c50'], ['Steel', '#7a7e84'], ['Bright silver', '#b8bcc2']] } },
        "For blued or oiled steel, glaze the steel with a thinned blue ink or a blue-black wash; for a warm, ancient look, use a brown wash instead of black.",
      ] },
      { h: 'Gold and brass', body: [
        { ol: [
          "<b>Basecoat</b> a dark, warm gold over a dark brown or red-brown.",
          "<b>Shade</b> with a brown, sepia or red-brown wash. A purple or deep red wash makes gold look rich and royal.",
          "<b>Layer</b> a mid gold back over the raised areas.",
          "<b>Highlight</b> with a bright gold, then a touch of silver mixed in for the brightest edges.",
        ] },
        { picks: { pool: 'met', steps: [['Dark gold', '#6e5022'], ['Gold', '#b08a2e'], ['Bright gold', '#d8c070']] } },
      ] },
      { h: 'Bronze and copper', body: [
        "Bronze and copper sit between gold and red. Basecoat a dark bronze or copper, shade with a brown wash, layer back up and highlight with a brighter copper or a gold. For old bronze, finish with verdigris: a thinned turquoise or blue-green paint run into the recesses, or a verdigris effect paint, and wipe it off the raised areas.",
        { picks: { pool: 'met', steps: [['Dark bronze', '#5a3a22'], ['Copper', '#9a5a32'], ['Bright copper', '#c88a5a']] } },
      ] },
      { h: 'Coloured metals and colour-shift', body: [
        "For candy-coloured armour (red, blue or green metal), paint a bright silver, then glaze it with thinned ink or a transparent paint of the colour you want; the silver shines through the colour. Several thin glazes look better than one heavy one.",
        "Colour-shift paints change colour as the model turns. Use them over gloss black on large smooth areas; see <a href=\"/guides/miniature-paint-types#colour-shift-paints\">colour-shift paints</a>.",
      ] },
      { h: 'Varnish and metallics', body: [
        "Matt varnish dulls metallics. Varnish the whole model matt, then brush a satin or gloss varnish over the metal areas only to bring the shine back. See <a href=\"/guides/priming-and-varnishing-miniatures\">varnishing</a>.",
      ] },
      { h: 'Metallic ranges on the site', body: [
        "Matches on The Painters Desk keep metallics apart from normal paints, so a gold is only ever matched with other golds. The ranges with the most metallics:",
        { types: 'met' },
      ] },
    ],
    faq: [
      ['What is TMM in miniature painting?', 'True metallic metal: painting metal areas with metallic paints, as opposed to non-metallic metal (NMM), which paints the reflections with ordinary colours.'],
      ['What wash should I use on silver?', 'A black or blue-black wash for steel and iron; a brown wash for an older, warmer metal.'],
      ['What wash should I use on gold?', 'A brown, sepia or red-brown wash. Purple or deep red shading makes gold look richer.'],
      ['Does varnish ruin metallic paint?', 'Matt varnish dulls it. Varnish matt first, then put gloss or satin varnish over just the metal areas.'],
    ],
  },

  {
    slug: 'how-to-paint-bone', more: 3, label: 'Painting bone', date: '2026-12-05',
    title: 'How to paint bone, skulls and ivory on miniatures',
    blurb: 'Skeletons, skulls, horns and ivory: a warm brown shadow, bone midtones and a creamy highlight, plus the one-coat way.',
    desc: 'How to paint bone on miniatures: skeletons, skulls, horns, teeth and ivory, a warm bone ramp with the closest paints in every brand, the quick wash method, contrast paints for bone, old and fresh bone, and common mistakes.',
    intro: [
      "Bone turns up on almost every fantasy army: skeletons, skulls on banners, horns, teeth, tusks, ivory and parchment. It is a warm, off-white colour with lots of texture, which makes it ideal for quick methods. A wash and a drybrush will do a whole skeleton army.",
      "This guide gives a bone ramp with the nearest paint in every brand for each step, the quick way and the neat way, and how to make bone look old, fresh or polished.",
    ],
    sections: [
      { h: 'The bone ramp', body: [
        "Bone runs from a warm brown in the deepest recesses, through a sandy beige, to a cream highlight. Pure white is rarely used.",
        { picks: { pool: 'op', steps: [['Shadow', '#5a4632'], ['Dark bone', '#9a8662'], ['Bone', '#c6b68e'], ['Light bone', '#ddd2b0'], ['Highlight', '#f0ead6']] } },
      ] },
      { h: 'The quick way: basecoat, wash, drybrush', body: [
        { ol: [
          "Basecoat a mid bone colour, or prime with a bone or white spray.",
          "Wash all over with a brown or sepia wash; it runs into the cracks and eye sockets.",
          "When dry, drybrush or layer the bone colour back over the raised areas.",
          "A light drybrush or edge highlight of a cream or off-white on the top surfaces.",
        ] },
        "A bone-coloured contrast or speed paint over white primer does steps 1 and 2 in one coat. A skeleton army is a good place to try one.",
      ] },
      { h: 'The neat way', body: [
        "For a character or a big skull, layer it: basecoat dark bone, shade the recesses with brown, layer the bone over the raised areas, then two highlights of light bone and cream on the top edges, keeping each smaller. Paint the deepest holes (eye sockets, nostrils) with the darkest brown.",
      ] },
      { h: 'Old, fresh and polished bone', body: [{ ul: [
        "<b>Old bone</b>: add a green-brown or grey-brown wash in places and keep the highlights dull and dusty.",
        "<b>Fresh bone and teeth</b>: a cleaner, paler bone, a little pink or red in the recesses near gums.",
        "<b>Ivory and polished horn</b>: smoother blends from cream to warm brown at the base of the horn, finished with satin varnish.",
        "<b>Parchment and scrolls</b>: the same ramp, with a brown glaze on the edges to make them look burnt or aged, and fine dark lines for writing.",
      ] }] },
      { h: 'Common mistakes', body: [{ ul: [
        "Using pure white. Bone is warm; white makes it look like plaster.",
        "Shading with black. Use brown or sepia so it stays warm.",
        "Drybrushing too heavily. Wipe most of the paint off; the shade should still show.",
      ] }] },
    ],
    faq: [
      ['What colour is bone for miniatures?', 'A warm, sandy off-white. Shade it with brown or sepia and highlight with a cream, rather than black and white.'],
      ['How do you paint skeletons quickly?', 'Basecoat or prime in a bone colour, wash with a brown or sepia wash, then drybrush the bone colour and a cream back over the raised areas.'],
    ],
  },

  {
    slug: 'how-to-paint-leather', more: 4, label: 'Painting leather', date: '2026-12-05',
    title: 'How to paint leather on miniatures: brown, black and worn leather',
    blurb: 'Belts, boots, straps and saddles: dark brown basecoats, scratches and worn edges, and black leather that still has shape.',
    desc: 'How to paint leather on miniatures: brown, tan and black leather ramps with the closest paints in every brand, worn edges, scratches and creases, quick leather with washes and contrast paints, and common mistakes.',
    intro: [
      "Leather is everywhere on a miniature: belts, boots, pouches, straps, gloves, saddles and book covers. Done well, it gives a model texture and wear; done in one flat brown, it all blends together. It needs a strong dark basecoat, warm highlights and a few small signs of wear.",
      "This guide gives brown, tan and black leather ramps with the closest paint in every brand for each step, and the quick way for an army.",
    ],
    sections: [
      { h: 'Brown leather', body: [
        { ol: [
          "<b>Basecoat</b> a dark, warm brown.",
          "<b>Shade</b> with a dark brown or black wash.",
          "<b>Layer</b> a mid brown over the raised areas.",
          "<b>Highlight</b> the edges of straps and the top of creases with a tan or light brown.",
          "<b>Wear</b>: a few small scratches and scuffs of the highlight colour, and a dot of the lightest colour where a strap bends.",
        ] },
        { picks: { pool: 'op', steps: [['Shadow', '#2e1c14'], ['Base', '#4e2e1e'], ['Mid', '#74462a'], ['Highlight', '#a06e44'], ['Scuffs', '#c49a6e']] } },
      ] },
      { h: 'Tan and light leather', body: [
        "Saddles, gloves and new boots look good in tan: basecoat an orange-brown, shade with a red-brown wash and highlight towards a sandy beige.",
        { picks: { pool: 'op', steps: [['Shadow', '#5a3018'], ['Base', '#8e5426'], ['Highlight', '#c08650'], ['Edges', '#dcb486']] } },
      ] },
      { h: 'Black leather', body: [
        "Black leather is painted like any black (see <a href=\"/guides/how-to-paint-black-and-white\">painting black</a>), with a warm or brown-grey highlight instead of a cool blue-grey, so it reads as leather rather than plastic or armour. Small edge highlights on stitching and straps are enough.",
        { picks: { pool: 'op', steps: [['Black', '#141210'], ['Highlight 1', '#2e2a26'], ['Highlight 2', '#524a42']] } },
      ] },
      { h: 'The quick way', body: [
        "Basecoat a mid brown, wash with a dark brown wash, and edge highlight the straps in one lighter brown. Or use a brown contrast or speed paint over a light primer and pick out the edges. For an army, choose one or two leather colours and use them on every model so the force looks unified.",
      ] },
      { h: 'Common mistakes', body: [{ ul: [
        "Using the same brown for leather, wood and hair. Vary the browns: redder for leather, greyer for wood, yellower for hair.",
        "Too much wear. A few small scuffs on edges and bends look real; scratches everywhere look messy.",
        "Leaving leather flat. Even a quick model benefits from one line of highlight along each strap.",
      ] }] },
    ],
    faq: [
      ['What colour should I paint leather?', 'Start with a dark, warm brown and highlight towards tan. For variety, use a red-brown for some items and a darker, greyer brown for others.'],
      ['How do you make leather look worn?', 'Paint a few small scratches and scuffs on edges and bends with a lighter brown, and a tiny dot of the lightest colour where a strap folds.'],
    ],
  },

  {
    slug: 'how-to-paint-wood', more: 5, label: 'Painting wood', date: '2026-12-05',
    title: 'How to paint wood and wood grain on miniatures',
    blurb: 'Spear shafts, shields, barrels and old planks: drybrushed grain, painted grain and weathered grey wood.',
    desc: 'How to paint wood on miniatures and terrain: fresh and weathered wood ramps with the closest paints in every brand, drybrushing sculpted grain, painting grain on smooth wood, old grey wood, painted wood and common mistakes.',
    intro: [
      "Wood shows up on spear shafts, bows, shields, barrels, wagons, doors and whole buildings of terrain. Sculpted wood grain is perfect for a quick drybrush; smooth wood needs the grain painted on. Both look better when the brown is a little greyer or yellower than your leather, so the materials read as different.",
    ],
    sections: [
      { h: 'Fresh wood', body: [
        { picks: { pool: 'op', steps: [['Dark', '#3a281c'], ['Base', '#6a4a30'], ['Mid', '#8e6a46'], ['Light', '#b49270']] } },
      ] },
      { h: 'Sculpted grain: drybrush it', body: [
        { ol: [
          "Basecoat the dark brown.",
          "Drybrush the base brown along the grain, in the direction of the grain.",
          "A lighter drybrush of the mid colour, lighter still.",
          "Optional: a brown wash over the top to blend, then a very light drybrush of the light colour on the ends and edges.",
        ] },
        "See <a href=\"/guides/drybrushing\">drybrushing</a> for the technique.",
      ] },
      { h: 'Smooth wood: paint the grain', body: [
        "Basecoat the mid brown, then paint fine, slightly wavy lines of the dark colour along the length, with a few small knots. Add finer lines of the light colour next to some of the dark ones. Finish with a thin brown glaze over everything so the lines sit together. Keep the lines thin and irregular; perfectly straight stripes look painted on.",
      ] },
      { h: 'Old and weathered wood', body: [
        "Wood left outside goes grey. Use a grey-brown basecoat, drybrush warm grey and then a pale bone grey, and add a little green in the recesses for moss. This is a great look for terrain, fences, ships and old crates.",
        { picks: { pool: 'op', steps: [['Dark', '#3a3630'], ['Grey-brown', '#6a6256'], ['Weathered', '#958c7e'], ['Bleached', '#c2bcae']] } },
      ] },
      { h: 'Painted wood', body: [
        "For painted shields, doors and wagons, paint the wood first, then paint the colour over it and chip it back: dab small patches of the wood colour on the edges and where hands would touch. See <a href=\"/guides/weathering-miniatures-and-models\">weathering</a> for chipping.",
      ] },
    ],
    faq: [
      ['How do you paint wood grain on miniatures?', 'On sculpted grain, drybrush lighter browns along the grain. On smooth wood, paint fine, wavy dark lines along the length, a few lighter lines beside them, and a thin brown glaze to blend.'],
      ['What colour is old wood?', 'Grey-brown. Weathered wood loses its warm colour, so use warm greys and a pale bone grey for the highlights.'],
    ],
  },

  {
    slug: 'how-to-paint-cloth', more: 6, label: 'Painting cloth and robes', date: '2026-12-05',
    title: 'How to paint cloth, cloaks and robes on miniatures',
    blurb: 'Where the light hits each fold, heavy versus thin fabric, and patterns, texture and trim, in any colour.',
    desc: 'How to paint cloth on miniatures: cloaks, robes, tabards and banners, where to place shadows and highlights on folds, heavy wool versus silk, a neutral cloth ramp with the closest paints in every brand, stippled texture, patterns and trim, and contrast paints on cloth.',
    intro: [
      "Cloth is often the biggest area of a model, so it is where the shading shows most. Folds are a series of ridges and valleys. Once you know where the light falls on them, any colour of cloth is painted the same way.",
    ],
    sections: [
      { h: 'Reading the folds', body: [
        "Imagine light from above. The top of every fold catches light; the valley between two folds is in shadow; and the whole garment is darker towards the bottom and in the places tucked under other parts (under the arms, behind the legs). Paint your highlights along the ridges, wider on the upper part of the model and narrower and fewer towards the hem.",
        "<a href=\"/guides/zenithal-highlighting\">Zenithal highlighting</a> explains this light-from-above idea in detail, and a zenithal prime gives you a map of where everything should go.",
      ] },
      { h: 'Heavy cloth and silk', body: [
        { table: [['Fabric', 'How it looks', 'How to paint it'], [
          ['Heavy wool, canvas', 'Soft, matt, gentle transitions', 'Smooth blends, small value range, matt varnish.'],
          ['Linen, cotton', 'Crisper folds, slightly brighter', 'Clear highlights on ridges, medium contrast.'],
          ['Silk, satin', 'Sharp, bright highlights, deep shadows', 'High contrast: very light highlights on a narrow line, dark right next to them, satin varnish.'],
        ]] },
      ] },
      { h: 'A ramp for any colour', body: [
        "Pick the cloth colour, then build a ramp on the <a href=\"/#/?ramp=zen\">colour wheel in Ramps mode</a>: tap the paint you want as the midtone and it finds shadow and highlight steps from the paints you show. As a neutral example, a grey-brown travelling cloak:",
        { picks: { pool: 'op', steps: [['Shadow', '#2e2a26'], ['Base', '#504840'], ['Mid', '#756a5c'], ['Highlight', '#9e927e'], ['Top', '#c8bea8']] } },
      ] },
      { h: 'Texture, patterns and trim', body: [{ ul: [
        "<b>Rough cloth</b>: stipple (dab) the highlights with an old brush instead of blending them, for a woven, hairy look.",
        "<b>Checks, stripes and tartans</b>: paint the pattern after the shading, and follow the folds, so the lines bend and disappear into the valleys. Then glaze over it lightly with the shadow colour in the recesses.",
        "<b>Trim and hems</b>: a contrasting band of colour or a metallic edge makes a robe look finished. Keep it thin.",
        "<b>Wear</b>: lighter, dusty colour at the hem, and a few frayed edges.",
      ] }] },
      { h: 'Contrast paints on cloth', body: [
        "Contrast and speed paints suit cloth well. The deep folds take the dark pigment and the ridges stay lighter. Over a white or light grey prime, one coat gives a shaded cloak, and an opaque highlight on the ridges finishes it. See <a href=\"/guides/contrast-and-speed-paints\">contrast and speed paints</a>.",
      ] },
    ],
    faq: [
      ['Where do you highlight cloth on miniatures?', 'Along the top ridge of each fold, more on the upper parts of the garment, with the valleys between folds and the lower areas left in shadow.'],
      ['How do you paint silk versus wool?', 'Silk has high contrast: narrow, very light highlights next to deep shadows. Wool has soft, gentle transitions and a smaller range from dark to light.'],
    ],
  },

  {
    slug: 'choosing-a-colour-scheme', mod: '2026-12-14', col: 1, label: 'Choosing a colour scheme', date: '2026-12-05',
    title: 'How to choose a colour scheme for your miniatures and army',
    blurb: 'The 60/30/10 rule, picking a harmony, value contrast and spot colours, then testing it on the colour wheel.',
    desc: 'How to choose a colour scheme for miniatures and a whole army: start from a story or a reference, the 60/30/10 rule, complementary, analogous, split complementary and triadic schemes, why value contrast matters most, spot colours, metals and bases, and how to test a scheme with the tools on The Painters Desk.',
    intro: [
      "Choosing the colours is often harder than painting them. Almost any scheme can work, but the ones that look good from across the table share a few simple habits: one colour clearly in charge, colours that belong together, strong differences between light and dark, and a small, bright accent where you want the eye to go.",
      "This guide walks through those habits in order, then shows how to try a scheme out on the colour wheel before you paint a single model. For the theory behind it, see <a href=\"/guides/colour-theory\">colour theory for miniature painters</a>; for worked examples, the army colour scheme guides break down schemes such as the <a href=\"/guides/how-to-paint-ultramarines\">Ultramarines</a> and <a href=\"/guides/how-to-paint-death-guard\">Death Guard</a>.",
    ],
    sections: [
      { h: 'Start from a feeling or a reference', body: [
        "Before choosing colours, decide what the army should feel like: noble, sinister, ancient, toxic, cold, fiery, natural. That one word rules out most colours and suggests others. A cold, sinister army might be pale blue-grey with a sickly green; a noble one, deep blue with gold and white.",
        "References help: a film still, a painting, a photo of a landscape or a bird. On the colour wheel, <b>From a photo</b> picks the main colours out of any picture and finds the nearest paints. The Palettes tab in <a href=\"/#/recipes/palette\">Tutorials &amp; Community</a> has more than a hundred inspiration circles named by feeling (Summer, Powerful, Sorrow, Necromancer and more).",
      ] },
      { h: 'The 60/30/10 rule', body: [
        "Give one colour most of the model, a second colour a smaller share and a third colour just a touch:",
        { table: [['Share', 'Role', 'Where it goes'], [
          ['About 60%', 'Main colour', 'Armour, robes, the big areas. It names the army: “the blue ones”.'],
          ['About 30%', 'Secondary colour', 'Cloaks, trim, weapons, a second big area that supports the main colour.'],
          ['About 10%', 'Accent (spot) colour', 'Eyes, gems, lenses, a plume, a shield emblem: small and bright.'],
        ]] },
        "The numbers are a guide, not a rule. What matters is that one colour is clearly the most important; an army split half and half between two strong colours tends to look busy. Each inspiration circle on the site shows its own split as a ring.",
      ] },
      { h: 'Pick a harmony', body: [
        "A colour harmony is a set of colours that sit in a pattern on the colour wheel. Each one has a different feel:",
        { table: [['Harmony', 'What it is', 'Feel'], [
          ['Complementary', 'Two colours opposite on the wheel (blue and orange, red and green)', 'Bold, high energy. Use one as the main colour and the other as the accent.'],
          ['Analogous', 'Three neighbours on the wheel (yellow, orange, red)', 'Calm and unified. Add value contrast so it doesn\'t go flat.'],
          ['Split complementary', 'One colour plus the two either side of its opposite', 'Lively but easier to balance than a straight complement.'],
          ['Triadic', 'Three colours evenly spaced (red, yellow, blue)', 'Colourful and heraldic. Let one lead and mute the others.'],
          ['Monochrome', 'One hue in many shades', 'Moody and simple. Relies entirely on light and dark.'],
        ]] },
        "On the colour wheel, the <b>Scheme</b> button shows any of these (plus four-colour rectangle and square schemes) for the paint you tap, and the 🎡 <b>Theory wheel</b> lets you spin a classic wheel to see each harmony and the closest paints you own. If the harmonies look lopsided, switch the <b>Wheel</b> menu to <b>OKLab</b>, which spaces hues by how different they look to the eye.",
      ] },
      { h: 'Value contrast matters most', body: [
        "From a distance the eye reads light and dark before it reads colour. A scheme where the main and secondary colours are about as light as each other (a mid blue next to a mid red) blurs into one mass across the table; the same colours with one clearly darker than the other read crisply.",
        "A quick test: take a photo of a test model and turn it black and white. If the areas still stand apart, the scheme works. If not, make one colour darker or lighter.",
      ] },
      { h: 'Neutrals, metals and the base', body: [
        { ul: [
          "Neutrals (black, white, grey, bone, brown leather) don't count towards the three colours. They give the eye a rest and make the colours stand out.",
          "Metals count as neutrals too, but gold reads warm and steel reads cool, so pick the one that fits the scheme.",
          "The base should contrast with the model: a blue army on a desert or brown base, a desert-coloured army on a dark or green base. See <a href=\"/guides/basing-miniatures\">basing</a>.",
          "Skin is part of the scheme. A warm skin tone sits well with cool armour and the other way round; see <a href=\"/guides/best-paints-for-skin-tones\">skin tones</a>.",
        ] },
      ] },
      { h: 'An example scheme', body: [
        "A split complementary scheme: deep blue armour (main), bone cloth (secondary, a neutral), red-orange spot colour, with gold trim. The nearest paint in each brand for each colour:",
        { picks: { pool: 'op', steps: [['Main: deep blue', '#1f3a73'], ['Secondary: bone', '#cbbd94'], ['Accent: red-orange', '#d2462a'], ['Neutral: dark leather', '#4a2e1e']] } },
      ] },
      { h: 'Test it before you paint', body: [
        { ol: [
          "Tap your main colour on the <a href=\"/\">colour wheel</a> and look at its complements and neighbours, or open <b>Scheme</b>.",
          "In the Palettes tab, tick <b>Ready to paint</b> to see the inspiration circles your paints already cover, or tap <b>🎲 Surprise me</b>. On the wheel, <b>🎲 Challenge</b> deals a random palette from your own paints that still follows a harmony.",
          "On My collection, <b>What can I paint?</b> checks every army guide, Inspiration palette and colour circle against your paints and lists the ones you can paint now first. <b>Plan for a project</b> then shows, colour by colour, the paint you own, a close one, a mix, or what to buy.",
          "Save the colours as a palette card so you can find it again. <b>🎡 Pick colours from the wheel</b> fills the card by tapping paints on a wheel of your paints or any brand.",
          "Paint one test model, or a spare shield or base, and look at it from arm's length and from across the room.",
          "Adjust one thing at a time: a darker main colour, a smaller accent.",
        ] },
      ] },
    ],
    faq: [
      ['What is the 60/30/10 rule for miniatures?', 'About 60% of the model in a main colour, 30% in a secondary colour and 10% in a small, bright accent colour, so one colour is clearly in charge.'],
      ['How many colours should an army scheme have?', 'Two or three main colours plus neutrals (black, white, grey, bone, metals, leather) is plenty. More than that tends to look busy from a distance.'],
      ['How do I make my army stand out on the table?', 'Use strong value contrast between the main and secondary colours, a small bright spot colour, and a base that contrasts with the model.'],
    ],
  },

  {
    slug: 'first-miniature-paints-to-buy', mod: '2026-12-14', col: 2, label: 'Your first paints', date: '2026-12-05',
    title: 'The first miniature paints to buy, and how to build a collection',
    blurb: 'A starter list of about fifteen paints that covers most models, the closest pot in every brand, and how to grow from there.',
    desc: 'Which miniature paints to buy first: a starter list of colours, washes and metallics that covers most models, the closest paint in every brand for each, starter sets versus single pots, choosing a brand, and how to grow and track your collection on The Painters Desk.',
    intro: [
      "A paint rack can hold hundreds of colours, and it is easy to spend a lot before you have painted a model. You don't need much to start. Around fifteen paints, a couple of washes and two metallics will paint almost any miniature, and you can mix or add the rest as each project needs them.",
      "This guide gives a starter list, the nearest paint in every brand for each one, and the tools on The Painters Desk that help you grow a collection without buying the same colour twice.",
    ],
    sections: [
      { h: 'The starter list', body: [
        "These colours cover the basics: skin, cloth, leather, wood, bone, armour and spot colours. Each column is a target colour; each row is the nearest paint in that brand.",
        { picks: { pool: 'op', steps: [['Black', '#151515', /black/i], ['White', '#f2f2f0', /white/i], ['Mid grey', '#7a7c80'], ['Dark brown', '#4a2e1e'], ['Light brown', '#9a6a3e'], ['Bone', '#cbbd94']] } },
        { picks: { pool: 'op', steps: [['Red', '#a3222a'], ['Yellow', '#f0b820'], ['Blue', '#2e4f9a'], ['Green', '#33683c'], ['Skin', '#d09a78'], ['Purple', '#5a3270']] } },
        "If your first army has a main colour that isn't on the list (a turquoise, a pink), add that colour and a lighter version of it for highlights.",
      ] },
      { h: 'Washes and metallics', body: [
        "Two washes do most of the shading on a first army: a black one for metals, greys and cold colours, and a brown one for everything warm.",
        { picks: { pool: 'wash', steps: [['Black wash', '#1c1c1e'], ['Brown wash', '#4a3a2a']] } },
        "Then one silver and one gold:",
        { picks: { pool: 'met', steps: [['Silver', '#8a8e94'], ['Gold', '#b08a2e']] } },
        "See <a href=\"/guides/miniature-paint-types\">paint types explained</a> for what washes, metallics and the other kinds do, and <a href=\"/guides/painting-metallic-metal\">true metallic metal</a> for how to paint them.",
      ] },
      { h: 'Starter set or single pots?', body: [
        "Starter sets are usually cheaper per paint and include a brush, sometimes a model. They are a good first buy if the colours suit what you want to paint. Single pots let you buy exactly the colours of your army. Many painters do both: a starter set for the basics, then single pots for the army's main colours.",
        "Already have a set? On your <a href=\"/#/collection\">My collection</a> page, <b>Add a paint set</b> (or <b>Find my set</b>) adds every paint in the box in one go. It covers starter sets, triads and mega sets from most brands on the site; search by the set's name, code or brand.",
      ] },
      { h: 'Choosing a brand', body: [
        "Every major brand makes good paint, and you can mix brands freely, because they are all water-based acrylics. The practical differences are:",
        { ul: [
          "<b>What your local shop stocks</b>. The paint you can buy when you run out is the one you'll keep using.",
          "<b>Pots or dropper bottles</b>: Citadel uses open pots, which are easy to dip into but dry out faster; most other brands (Army Painter, Vallejo, Pro Acryl, AK, Two Thin Coats and more) use dropper bottles, which keep longer and make mixes repeatable.",
          "<b>Which guides you follow</b>: if a tutorial uses one brand, start there, and find the others with the <a href=\"/guides/conversion-chart\">conversion chart</a>.",
        ] },
      ] },
      { h: 'Growing your collection', body: [
        { ul: [
          "Add the paints you own to <a href=\"/#/collection\">My collection</a>: tick them in the list, <b>Scan paints</b> with your camera or <b>Import from CSV</b>. New painters get <b>Set up your desk</b> after signing up, a two-step start that picks the quickest of these for you.",
          "Homemade mixes and paints from brands the site doesn't list can go in too: <b>Add custom paint</b> takes the colour from a photo of a swatch or a hex code, and the paint then shows on your wheel.",
          "<b>What can I paint?</b> on My collection shows which army schemes, palettes and colour circles your paints already cover, so you can see what a new pot would unlock.",
          "<b>Suggested paints</b> on My collection looks at what you have and suggests the paints that fill the biggest gaps, from the brands you already use first.",
          "<b>Paint sets that fill your gaps</b> ranks real boxed sets by how many of those gaps they would fill.",
          "Mark paints <b>Ran out</b> or <b>Running low</b> to put them on your shopping list, or, signed in, tap ☆ next to any paint in a brand list to add it.",
          "Before buying a new colour, tap it on the colour wheel: <b>Mix it from your paints</b> may already have it covered (see <a href=\"/guides/mixing-miniature-paints\">mixing your own colours</a>).",
        ] },
      ] },
    ],
    faq: [
      ['How many paints do I need to start painting miniatures?', 'About fifteen opaque colours, a black and a brown wash, and one silver and one gold will paint most models. Add colours as each project needs them.'],
      ['Can I mix paint brands?', 'Yes. Almost all miniature paints are water-based acrylics, so you can use and mix brands together.'],
      ['Should I buy a starter set?', 'A starter set is good value for the basic colours and usually includes a brush. Add single pots for your army\'s main colours.'],
    ],
  },

  {
    slug: 'replacing-a-discontinued-paint', mod: '2026-12-14', col: 3, label: 'Replacing a paint', date: '2026-12-05',
    title: 'How to replace a discontinued or hard-to-find miniature paint',
    blurb: 'Find the closest paint in another brand, read how close a match is, and keep an army looking the same.',
    desc: 'How to find a replacement for a discontinued, renamed or hard-to-find miniature paint: finding equivalents across brands, how close each match is, chart equivalents versus colour matches, matching the paint type, old Army Painter Warpaints and Vallejo names, mixing a replacement and checking before you buy.',
    intro: [
      "Sooner or later every painter runs out of a paint they can't buy again: the range was discontinued, the colour was renamed, the shop doesn't stock it, or it is a pot from a brand that isn't sold where you live. If it is the main colour of a half-painted army, that matters.",
      "This guide shows how to find the closest replacement on The Painters Desk, how to tell how close a match is, and what to do when nothing is close enough. As with everything on the site, the swatch colours are estimates from charts and photos, so a match is a strong starting point, not a guarantee.",
    ],
    sections: [
      { h: 'Find the paint', body: [
        "Search for the paint by name or code in the box at the top of <a href=\"/paints\">every brand page</a>. You can also search by maker (Games Workshop finds Citadel, Monument finds Pro Acryl). Each paint page lists its closest paint in every other brand, and the colour wheel shows the same matches when you tap the paint.",
        "Old names are on the site too. Army Painter's original Warpaints are listed as Warpaints Legacy, each with the Fanatic paint that replaced it, such as [[army-painter/arid-earth]]. Older Vallejo Model Color and Game Color paints that have left the current charts, such as [[vallejo/light-green-70-942]], are kept so you can still find their matches.",
      ] },
      { h: 'How close is the match?', body: [
        "Every match shows how close the two swatch colours are, from Perfect to Poor. The levels come from ΔE (delta E), a standard measure of how different two colours look:",
        { table: [['Level', 'ΔE', 'What it means'], [
          ['Perfect', 'under 1.5', 'You would struggle to see a difference.'],
          ['Very close', 'under 4', 'A difference you notice side by side, not across the table.'],
          ['Close', 'under 7', 'Fine for new models or a new unit; may show next to old ones.'],
          ['Fair', 'under 11', 'The same family of colour. Good for highlights or a refresh.'],
          ['Loose and beyond', '11 and up', 'A different colour. Look at mixing instead.'],
        ]] },
        "Two more labels help. A <b>✓</b> means the paint makers' own conversion charts list the two as equivalents. And a <b>different hue</b> tag warns when the nearest swatch leans a different way (greener, redder), even if it is close in lightness.",
      ] },
      { h: 'Match the type, not just the colour', body: [
        "A replacement should be the same kind of paint. A wash should be replaced with a wash, a contrast paint with another one-coat paint, and a metallic with a metallic; the site's matches already keep metallics apart from normal paints and say when two paints are different types. An opaque paint of the same colour as a wash will cover the model instead of shading it.",
        "See <a href=\"/guides/miniature-paint-types\">paint types explained</a> for what each type does.",
      ] },
      { h: 'Check before you buy', body: [
        { ol: [
          "Put the two paints side by side: open the comparison page (the <b>vs</b> link on each match), or tap <b>⇄ Compare</b> in a paint's pop-up and type any paint. It shows how close they are and whether the new one is lighter, darker, warmer or more muted.",
          "Remember that screens differ, and so does light. Look at the swatch on a phone and a computer if you can.",
          "Buy one pot first and test it on a spare model, a sprue or the underside of a base, next to the old colour.",
          "Ask in the community: someone else may have already made the switch.",
          "Once you've chosen, <b>☆ Add to shopping list</b> on the paint's page or pop-up keeps it on your list for the next shop.",
        ] },
      ] },
      { h: 'Keeping an army consistent', body: [
        "If the replacement is close but not perfect, a few tricks hide the difference:",
        { ul: [
          "Use the new paint on a whole new unit rather than half of an old one. Units side by side look fine; one odd model in a unit doesn't.",
          "Keep the same wash and highlights. The shade and edge highlights do a lot to make models look like a set.",
          "Use the replacement for a highlight or a layer over the old colour, and keep the last of the old pot for the basecoat.",
          "A thin glaze of one colour over both old and new models pulls them together.",
        ] },
      ] },
      { h: 'When nothing is close enough', body: [
        "Mix it. On the colour wheel, tap the paint you need: if you don't own it, <b>Mix it from your paints</b> suggests two- and three-paint mixes from your collection that come close. See <a href=\"/guides/mixing-miniature-paints\">mixing your own colours</a>. Write the ratio down and mix a large batch in an empty dropper bottle, so the colour is the same every time.",
        "Got the last of an old pot? <b>Add custom paint</b> on My collection saves its colour from a photo of a swatch (or a hex code). It shows on your wheel with a dotted outline and lists the closest paints on the site, and <b>Suggest for main list</b> asks us to add it for everyone.",
      ] },
      { h: 'Conversion charts', body: [
        "To see a whole brand at once, use the <a href=\"/guides/conversion-chart\">conversion chart for every brand</a>, which lists every paint with its closest match in all the others and downloads as a spreadsheet. The brand-to-brand charts on <a href=\"/guides\">the guides page</a> do the same for the most common pairs.",
      ] },
    ],
    faq: [
      ['How do I find a replacement for a discontinued paint?', 'Search for the old paint on The Painters Desk, open its page and look at the closest match in each brand, checking how close it is and that it is the same type of paint. Test one pot before buying more.'],
      ['What does ΔE mean on a paint match?', 'ΔE (delta E) measures how different two colours look. Under 4 is very close, under 7 close and under 11 fair; above that it is a different colour.'],
      ['Are paint conversion charts accurate?', 'They are close, never exact. Paint makers\' charts list official equivalents, and colour matches are measured on swatch estimates, so always check a pot before repainting an army.'],
    ],
  },

  {
    slug: 'mixing-miniature-paints', mod: '2026-12-14', col: 4, label: 'Mixing your own colours', date: '2026-12-05',
    title: 'How to mix miniature paints: lighten, darken, desaturate and match colours',
    blurb: 'Why white makes colours chalky, how to darken without going muddy, mixing a missing colour, and steps for smooth blends.',
    desc: 'How to mix acrylic miniature paints: lightening without chalkiness, darkening without mud, desaturating with the complement, mixing a missing colour from paints you own, ratios for blend steps, mixing with inks and mediums, and keeping mixes repeatable.',
    intro: [
      "You don't need a pot of every colour. With a few good paints you can mix most of the rest, make smooth steps between two colours for a blend, and match a paint you have run out of. Mixing paint works differently from mixing light on a screen, though, and a few rules save a lot of muddy mixes.",
    ],
    sections: [
      { h: 'Lightening a colour', body: [
        "Adding white makes most colours lighter, but also cooler and chalkier. Red goes pink, and brown goes grey-beige. That is fine for blues, greys and pastel highlights, but for warm colours, lighten with a lighter neighbour instead:",
        { table: [['To lighten', 'Add', 'Not'], [
          ['Red', 'Orange, then a warm flesh or salmon', 'White (turns pink)'],
          ['Yellow', 'A pale lemon or ivory', 'White alone (turns chalky)'],
          ['Brown', 'A tan or bone', 'White (turns grey)'],
          ['Green', 'A yellow-green, then a bone or pale yellow', 'Pure white (turns minty)'],
          ['Blue', 'A lighter blue, then white or a pale blue-grey', ''],
        ]] },
      ] },
      { h: 'Darkening a colour', body: [
        "Adding black makes colours darker, but also dirtier, and turns yellow green. Darken with a darker version of the same colour, or a dark colour next to it on the wheel: red with a dark red-brown or purple, yellow with brown or orange-brown, green with a dark blue-green, blue with a navy or dark purple. A touch of the complement also darkens and dulls a colour at once.",
      ] },
      { h: 'Desaturating with the complement', body: [
        "To make a colour less bright, add a little of the colour opposite it on the wheel: a touch of green in red, purple in yellow, orange in blue. Mixed in small amounts, complements give rich, natural greys and browns instead of the flat grey you get from adding grey. Find any paint's complements by tapping it on the <a href=\"/\">colour wheel</a>, and read why it works in <a href=\"/guides/colour-theory\">colour theory</a>.",
      ] },
      { h: 'Mixing a colour you don\'t have', body: [
        "Tap any paint on the colour wheel. If it isn't in your collection, <b>Mix it from your paints</b> looks for two- and three-paint mixes of the opaque paints you own that come close, with the ratio of each. It mixes the way pigments do (blue and yellow head towards green, not grey), but it works from swatch estimates, so treat every suggestion as a starting point and adjust by eye. Save the ones you like to <b>My mixes</b>. To keep a batch you've mixed as a paint of its own, use <b>Add custom paint</b> on My collection. It goes on your wheel and finds its closest paints.",
        "Mix in drops from dropper bottles, or with a brush-load as one part, and write the ratio down. For a colour you will use a lot (the main colour of an army), mix a big batch in an empty dropper bottle with a few mixing balls, so every model matches.",
      ] },
      { h: 'Mixing steps for a blend', body: [
        "To make a smooth ramp between two paints, mix steps between them on a wet palette:",
        { table: [['Step', 'Dark paint', 'Light paint'], [
          ['1', '4 parts', '0'],
          ['2', '3 parts', '1 part'],
          ['3', '1 part', '1 part'],
          ['4', '1 part', '3 parts'],
          ['5', '0', '4 parts'],
        ]] },
        "Paint each step over a smaller area than the last. Five steps over a large cloak look smooth; three are plenty for an edge highlight. <a href=\"/guides/layering-miniatures\">Layering</a> and <a href=\"/guides/wet-blending-miniatures\">wet blending</a> both use these mixes, and <b>Blends</b> mode on the wheel shows the paints between any two you choose.",
      ] },
      { h: 'Inks, glazes and mediums in mixes', body: [{ ul: [
        "A drop of ink makes a mix more saturated without making it more opaque: good for reviving a dull colour.",
        "Glaze or thinning medium makes a mix more transparent while keeping it binding to the model, for glazes and filters (see <a href=\"/guides/glazing\">glazing</a>).",
        "Don't mix metallics into normal paint for highlights unless you want a sparkle; the flakes show.",
        "Contrast and speed paints mix with each other and with their own medium, but go streaky mixed with opaque paint.",
      ] }] },
      { h: 'Common mistakes', body: [{ ul: [
        "Mixing too little. Running out halfway and remixing never matches. Mix more than you need.",
        "Adding the dark colour to the light. A little dark colour changes a light colour a lot; add light to dark, a little at a time.",
        "Mixing too many paints. Two or three paints mix clean; five turn grey-brown.",
        "Forgetting the ratio. Write it down, or save it in My mixes.",
      ] }] },
    ],
    faq: [
      ['How do you lighten paint without white?', 'Mix in a lighter colour next to it on the colour wheel, such as orange into red, ivory into yellow or bone into brown. White makes most colours cooler and chalky.'],
      ['How do you darken paint without black?', 'Mix in a darker version of the same colour, a dark neighbour (purple or red-brown for red, brown for yellow), or a touch of its complement.'],
      ['Can I mix a paint I don\'t have?', 'Usually, yes, from two or three paints. The colour wheel\'s Mix it from your paints panel suggests mixes from your own collection as a starting point.'],
    ],
  },

  {
    slug: 'military-and-scale-model-colours', mod: '2026-12-14', col: 5, label: 'Military and scale model colours', date: '2026-12-05',
    title: 'Military and scale model colours: RAL, RLM and FS paints, and the ranges to use',
    blurb: 'WWII vehicle and aircraft colours by standard number, the ranges made for scale models, and the scale effect.',
    desc: 'Painting military models and historical miniatures: RAL, RLM and FS colour standards and the paints labelled for them, the scale modelling ranges (Tamiya, Vallejo Model Color and Model Air, AK Real Colors and AFV, AMMO, Mr. Hobby, Army Painter Warpaints Historical), common WWII colours with the closest paint in every brand, the scale effect and camouflage.',
    intro: [
      "Scale modellers and historical wargamers paint to a standard. A German tank was painted in a specific RAL colour, a Luftwaffe aircraft in RLM colours, an American one to an FS number. Paint makers label many of their paints with these numbers, and The Painters Desk lists them so you can find every paint made for a colour.",
      "This guide explains the standards, the ranges made for military models, and the closest paint in every brand for common WWII colours. One warning up front: there is rarely a single correct shade. Original paint varied between factories and faded in service, and references disagree, so treat any match as a sensible starting point.",
    ],
    sections: [
      { h: 'Colour standards', body: [
        { table: [['Standard', 'Used for', 'Examples'], [
          ['RAL', 'German Army vehicles and equipment', '<a href="/paints/colour-standards/ral-7028">RAL 7028 Dunkelgelb</a>, <a href="/paints/colour-standards/ral-6003">RAL 6003 Olivgrün</a>, <a href="/paints/colour-standards/ral-8017">RAL 8017 Rotbraun</a>, <a href="/paints/colour-standards/ral-7021">RAL 7021 Dunkelgrau</a>'],
          ['RLM', 'German Air Ministry (Luftwaffe) aircraft colours', '<a href="/paints/colour-standards/rlm-02">RLM 02</a>, <a href="/paints/colour-standards/rlm-70">RLM 70</a>, <a href="/paints/colour-standards/rlm-71">RLM 71</a>, <a href="/paints/colour-standards/rlm-76">RLM 76</a>'],
          ['FS 595', 'US aircraft and vehicles', '<a href="/paints/colour-standards/fs-34087">FS 34087 Olive Drab</a>'],
        ]] },
        "The <a href=\"/paints/colour-standards\">colour standards page</a> lists every RAL, RLM and FS number that paint makers use in their paint names, with the paints labelled for each and the nearest colours in other brands.",
      ] },
      { h: 'Ranges made for military models', body: [{ ul: [
        "<b>Tamiya</b> XF (flat) and X (gloss) acrylics, and TS and PS sprays: the classic scale modelling paints, often named in kit instructions.",
        "<b>Vallejo Model Color and Model Air</b>: brush and airbrush ranges with a large set of military colours. The <a href=\"/guides/tamiya-to-vallejo\">Tamiya to Vallejo chart</a> matches the two.",
        "<b>AK Interactive</b>: Real Colors (lacquer-based, named by standard) and the 3rd Gen AFV and Figure series.",
        "<b>AMMO by Mig</b>: ATOM and Acrylic Colors, plus washes, filters, oils and pigments for weathering.",
        "<b>Mr. Hobby</b>: Mr. Color lacquers and Aqueous Hobby Color.",
        "<b><a href=\"/paints/mission-models\">Mission Models</a></b>: Mission Paints, acrylics made for the airbrush and the brush, with many colours named by RAL, FS and RLM number, such as [[mission-models/graugrun-khakibrun-ral-7008]], plus primers, chrome and colour change paints.",
        "<b>Army Painter Warpaints Historical</b> and <b>Scale75 War Front</b>: uniform, camouflage and skin colours for historical wargaming at 15 to 28mm.",
      ] }] },
      { h: 'Common WWII colours', body: [
        "Target colours are approximate, for a fresh coat of paint; each row is the nearest paint in that brand. Use a brand's own labelled paint (on the colour standards pages) where it has one.",
        { picks: { pool: 'op', steps: [['Dunkelgelb', '#b4a06a'], ['Olivgrün', '#4c5034'], ['Rotbraun', '#5a3c2e'], ['Panzer grey', '#34383a']] } },
        { picks: { pool: 'op', steps: [['US olive drab', '#4f4b36'], ['Russian green', '#4b5a2e'], ['British khaki', '#7a6a48'], ['Field grey', '#545a4c']] } },
      ] },
      { h: 'The scale effect', body: [
        "A full-size tank seen from a distance looks lighter and greyer than its paint chip, because of the air and light between you and it. A 1/35 or 1/72 model seen at arm's length doesn't get that effect, so painted in the exact colour it looks too dark. Many modellers lighten the base colour by 10 to 30% for smaller scales, with a lighter paint of the same family or a little white or buff.",
      ] },
      { h: 'Camouflage', body: [{ ul: [
        "<b>Hard-edged</b> patterns (most US and British schemes, many aircraft): mask with tape or putty, or paint carefully by brush.",
        "<b>Soft-edged</b> patterns (most late-war German schemes): airbrush freehand with a fine spray, or stipple with a brush at small scales. See <a href=\"/guides/airbrushing-miniatures\">airbrushing basics</a>.",
        "Paint the lightest colour first, then the darker bands over it.",
        "Pull the colours together afterwards with a filter or a wash, and see <a href=\"/guides/weathering-miniatures-and-models\">weathering</a> for chipping, mud and rust.",
      ] }] },
      { h: 'Why references disagree', body: [
        "Original military paint was mixed in many factories, often from whatever pigments were available, and then faded, dusted and repainted in the field. Photos from the time are often black and white, and colour photos have shifted with age. Paint makers interpret all this differently, so two paints labelled with the same RAL number can look noticeably different. That is normal: choose the one that looks right to you and use it consistently.",
      ] },
    ],
    faq: [
      ['What is RAL 7028?', 'RAL 7028 Dunkelgelb (dark yellow) is the base colour used on German Army vehicles from 1943. Several brands make paints labelled with it; the colour standards page lists them.'],
      ['What paint do I use for Luftwaffe colours?', 'Paints labelled with the RLM number, such as RLM 74, 75 and 76. The colour standards page on The Painters Desk lists the paints for each RLM number.'],
      ['Should I lighten colours for scale models?', 'Many modellers lighten base colours by 10 to 30% for smaller scales, to make up for the scale effect, so the model looks right at arm\'s length.'],
    ],
  },
  {
    slug: 'how-to-paint-gundam-assemble', more: 7, label: 'Painting Gundam Assemble mecha', date: '2026-12-20',
    title: 'How to paint Gundam Assemble miniatures: mecha armour, panel lines and the Gundam Assemble Color paints',
    blurb: 'Cleaning and priming the 5cm mobile suits, clean white armour, panel lining, sensors and the Gundam Assemble Color range.',
    desc: 'How to paint Gundam Assemble tabletop miniatures: removing mould lines, priming, painting white armour that stays clean, Federation, Zeon and frame colours with the Gundam Assemble Color paints and the closest paints in every other brand, panel lining with shades, glowing sensors, metal parts, varnish and hex bases.',
    intro: [
      "Gundam Assemble is Bandai's tabletop skirmish game, played with mobile suits that stand about 5cm (2 inches) tall. They come unpainted in hard plastic and mostly snap together. That is a bit bigger than a 28mm infantry miniature but far smaller than a Gunpla kit, so the big flat armour panels and crisp panel lines take paint well and reward a clean, simple finish.",
      "Mr. Hobby makes Gundam Assemble Color for the game: 45 matt base colours (NGA01 to NGA45, including four metals and six fluorescents) and four shades (NGA201 to NGA204), in 10ml pots. This guide paints the mobile suits step by step with those paints, and the tables find the closest paint in every other brand, so you can use what you already own. Swatch colours are estimates, so check against the real pots. This is an unofficial fan guide: Gundam and Gundam Assemble are trademarks of Sotsu, Sunrise and Bandai, and The Painters Desk is not linked to or endorsed by them.",
    ],
    sections: [
      { h: 'Before you paint: clean up and prime', body: [{ ol: [
        "<b>Cut the parts off cleanly.</b> Use sharp side cutters and leave a little nub, then trim it flush with a hobby knife. Pale plastic stresses white around a nub cut too close.",
        "<b>Remove mould lines.</b> Mould lines run along the legs and arms, and on flat armour they show through paint. Sanding sticks or a fine file work better than scraping with a knife on these flat panels.",
        "<b>Decide what to paint off the model.</b> The parts are few and some, like the Zaku's arms, are fixed in place. Paint a separate part on its own when it is a different colour and hard to reach once fitted (weapons, shields, backpacks), and glue it at the end. A dab of plastic glue on each joint stops a snug fit from loosening with play.",
        "<b>Prime.</b> White or light grey under white, yellow and pink armour, because light colours cover badly over black. Grey or black for dark, metal-heavy or Zeon green suits. Two thin coats beat one thick one, which fills the panel lines. See <a href=\"/guides/priming-and-varnishing-miniatures\">priming and varnishing</a>.",
        "<b>Base coat the biggest colour first,</b> then the smaller armour colours, then the frame and details. Thin the paint so two coats give a smooth, even colour: brush marks show on flat panels far more than on cloth or fur. See <a href=\"/guides/thinning-paints-and-wet-palettes\">thinning paints</a>.",
      ] }] },
      { h: 'White armour that stays clean', body: [
        "Most Gundams are mainly white, and white is the colour people find hardest. Never shade white with grey-brown or black, which looks dirty. Shade it with a cool blue-grey, the way the anime does, and keep the brightest white for the upper edges.",
        { ol: [
          "Over a white or light grey prime, paint [[mr-hobby/white-nga01]] in two or three thin coats. It is a slightly cool white, so it stays crisp next to the shading.",
          "Shade the recesses and the undersides of panels with a thin blue-grey, or a thinned [[mr-hobby/shade-blue]] carefully placed in the panel lines only.",
          "Tidy up with White again on the flat faces, leaving the shading only where panels meet and on the undersides.",
          "Edge highlight the top edges with [[mr-hobby/pure-white]]. Keep it thin: on a white model the highlight is felt more than seen. See <a href=\"/guides/edge-highlighting\">edge highlighting</a>.",
        ] },
        "The nearest paint in each brand for each step of a clean white:",
        { picks: { pool: 'op', steps: [['Shadow', '#8e9aab'], ['Mid', 'mr-hobby/light-gray-nga10'], ['Base', 'mr-hobby/white-nga01'], ['Highlight', 'mr-hobby/pure-white']] } },
        "<a href=\"/guides/how-to-paint-black-and-white\">Painting black and white</a> covers white in more depth.",
      ] },
      { h: 'Federation colours: blue, red and yellow', body: [
        "The classic Gundam scheme is a white body with a blue chest and shins, red on the shield, chin and feet, and yellow vents and V-fin. It is the colour theory of a primary triad (red, yellow and blue) held together by lots of white, so each colour stays small and pure. Keep the colours bright and flat, and let the panel lines do the shading. On the red and yellow, see <a href=\"/guides/how-to-paint-red-and-yellow\">painting red and yellow</a>: both need a light undercoat.",
        { picks: { pool: 'op', steps: [['Blue', 'mr-hobby/blue-nga02'], ['Deep blue', 'mr-hobby/deep-blue'], ['Red', 'mr-hobby/red-nga04'], ['Yellow', 'mr-hobby/yellow-nga03']] } },
      ] },
      { h: 'Zeon colours: Zaku green and Char\u2019s red', body: [
        "Zeon suits use darker, more muted armour. The mass-produced Zaku is two greens, a light one on the armour and a darker one on the legs, shoulders and helmet trim. Char Aznable's custom Zaku swaps them for pink armour with darker wine-red parts. Both are an analogous scheme (two shades of one colour), so the light and dark parts need a clear gap in value to read on the table.",
        { picks: { pool: 'op', steps: [['Zaku light green', 'mr-hobby/light-green-nga08'], ['Zaku green', 'mr-hobby/green-nga09'], ['Char\u2019s pink', 'mr-hobby/chars-pink'], ['Char\u2019s red', 'mr-hobby/chars-red']] } },
      ] },
      { h: 'The frame, joints and weapons', body: [
        "The inner frame, joints, hands and most weapons are grey to near-black. A cool grey frame pushes the coloured armour forward, so don't paint it pure black: a dark grey gives the panel lines and highlights somewhere to show.",
        { picks: { pool: 'op', steps: [['Dark frame', 'mr-hobby/black-nga05'], ['Frame', 'mr-hobby/gray-nga14'], ['Blue-grey', 'mr-hobby/grayish-blue'], ['Light grey', 'mr-hobby/light-gray-nga10']] } },
        "Thrusters, beam saber hilts and exposed machinery can take metal. The nearest metallic in each brand:",
        { picks: { pool: 'met', steps: [['Silver', 'mr-hobby/silver-nga12'], ['Gold', 'mr-hobby/gold-nga13'], ['Burnt iron', 'mr-hobby/burnt-iron-nga42'], ['Steel', 'mr-hobby/steel-nga43']] } },
        "Inside a thruster bell, paint the metal and then a little [[mr-hobby/shade-brown]] or an orange-blue glaze for heat staining. See <a href=\"/guides/painting-metallic-metal\">true metallic metal</a>.",
      ] },
      { h: 'Panel lines', body: [
        "Panel lining is what makes a mobile suit look like a machine. Run a thin, dark shade into each line and let it flow along by itself, rather than washing the whole model.",
        { ol: [
          "Varnish the armour with a gloss or satin varnish first. The shade then flows along the lines and wipes off the flat panels cleanly.",
          "Touch a fine brush loaded with shade to the line and let it run. Use [[mr-hobby/shade-black]] on dark colours and frames, [[mr-hobby/shade-blue]] or a grey on white, [[mr-hobby/shade-brown]] on yellow, red and green, and [[mr-hobby/shade-purple]] on pink, purple and deep red.",
          "Wipe away any spill with a damp brush or a cotton bud before it dries.",
          "Finish with a matt varnish to bring back the even finish of the paint.",
        ] },
        "Enamel panel liners from Gunpla building work well too, as their thinner wipes off over acrylic and gloss varnish. Use them sparingly on joints and pegs: enamel thinner can make stressed plastic crack.",
        "The nearest shade or wash in each brand:",
        { picks: { pool: 'wash', steps: [['Black', 'mr-hobby/shade-black'], ['Brown', 'mr-hobby/shade-brown'], ['Blue', 'mr-hobby/shade-blue'], ['Purple', 'mr-hobby/shade-purple']] } },
      ] },
      { h: 'Eyes, sensors and beam sabers', body: [
        "Eyes, mono-eyes and sensors are tiny, so make them bright. Paint the lens white first, then the colour over it: a fluorescent such as [[mr-hobby/fluorescent-green-nga32]] for Gundam eyes, [[mr-hobby/fluorescent-pink-nga31]] or [[mr-hobby/fluorescent-red-nga33]] for a Zeon mono-eye. Add a dot of white in the upper corner as a reflection.",
        "For a glowing beam saber or thruster flame, the <a href=\"/guides/best-paints-for-osl\">object source lighting guide</a> shows how to cast that light onto nearby armour.",
      ] },
      { h: 'The Starter Set 01 mobile suits', body: [
        "The first starter set has six mobile suits. Follow your box art for the exact layout; this is where the colours above fit, with the Gundam Assemble Color paints for each. Each paint name opens its page, with the closest paints in other brands.",
        { table: [['Mobile suit', 'Armour colours', 'Gundam Assemble Color'], [
          ['RX-78-2 Gundam', 'White, blue chest, red and yellow details, grey frame', '[[mr-hobby/white-nga01]], [[mr-hobby/blue-nga02]], [[mr-hobby/red-nga04]], [[mr-hobby/yellow-nga03]]'],
          ["Char's Zaku II (MS-06S)", 'Pink armour, wine-red legs, shoulders and trim, dark frame', '[[mr-hobby/chars-pink]], [[mr-hobby/chars-red]], [[mr-hobby/black-nga05]]'],
          ['Wing Gundam Zero Custom', 'White with large white wings, blue, red and yellow details', '[[mr-hobby/white-nga01]], [[mr-hobby/blue-nga02]], [[mr-hobby/red-nga04]], [[mr-hobby/yellow-nga03]]'],
          ['Gundam Barbatos Lupus Rex', 'White armour, dark blue and red accents, grey frame and mace', '[[mr-hobby/white-nga01]], [[mr-hobby/deep-blue]], [[mr-hobby/red-nga04]], [[mr-hobby/gray-nga14]]'],
          ['Gundam Epyon', 'Deep red armour, dark frame', '[[mr-hobby/wine-red-nga24]], [[mr-hobby/red-nga04]], [[mr-hobby/black-nga05]]'],
          ['Gundam Vidar (ASW-G-XX)', 'Blue armour, dark grey to black frame, wings and weapons, red sensors', '[[mr-hobby/blue-nga02]], [[mr-hobby/gray-nga14]], [[mr-hobby/black-nga05]], [[mr-hobby/fluorescent-red-nga33]]'],
        ]] },
        "Want your own colours instead? A Gundam scheme is easy to change: pick a main armour colour, a contrast colour for the chest and shield, and keep the white or grey and the frame. <a href=\"/guides/choosing-a-colour-scheme\">Choosing a colour scheme</a> and the <a href=\"/#/\">colour wheel</a> help you choose colours that work together.",
      ] },
      { h: 'Varnish and bases', body: [
        "Gaming pieces get handled a lot, and the sharp edges of armour rub first. Finish with a matt varnish once the panel lines and details are done, or a satin one for a slightly glossy, toy-like finish. Seal any decals between two coats.",
        "The hex bases can stay plain (a solid colour that suits your team works well), or take rubble, cork or a little texture paste for a battlefield. Prime and paint the base with the model, and a coat of <a href=\"/guides/drybrushing\">drybrushing</a> finishes texture fast. See <a href=\"/guides/basing-miniatures\">basing miniatures</a>.",
      ] },
      { h: 'Common mistakes', body: [{ ul: [
        "<b>Thick paint on flat armour.</b> Brush marks and filled panel lines show at once. Thin coats, and more of them.",
        "<b>Grey or brown shading on white.</b> It looks dirty. Use a cool blue-grey, and keep it in the recesses.",
        "<b>Washing the whole model.</b> A wash all over muddies the bright armour colours. Line the panels instead.",
        "<b>Red or yellow straight over black.</b> They take many coats and go dull. Prime light, or undercoat them in white.",
        "<b>Skipping the mould lines.</b> They are easy to miss in bare plastic and obvious once painted.",
      ] }] },
    ],
    faq: [
      ['What paint do you use for Gundam Assemble?', 'Any acrylic miniature paint works. Mr. Hobby makes Gundam Assemble Color for the game, 45 matt colours and 4 shades in 10ml pots, and The Painters Desk lists the closest paint to each of them in every other brand.'],
      ['Do you have to paint Gundam Assemble miniatures?', 'No, you can play with them unpainted. They come unpainted in plain plastic, so painting is what gives each mobile suit its colours.'],
      ['How big are Gundam Assemble miniatures?', 'About 5cm (2 inches) tall, a little bigger than a 28mm wargaming miniature and much smaller than a 1/144 Gunpla kit.'],
      ['How do you panel line a Gundam Assemble miniature?', 'Gloss varnish the armour, run a thin dark shade into each panel line with a fine brush, wipe off any spill, then matt varnish. Use black on dark colours and a blue or grey on white.'],
    ],
  },
];
