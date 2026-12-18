// Text for the technique guides (/guides/<slug>), one per technique in the wheel's Ramps mode (TQ in app.js).
// The pages are built in seo.js (techPage): the ramps, charts and paint picks come from the data, this file is only the words.
// HTML is allowed (it's our own text). Step text is keyed by the step names the Ramps mode uses, so keep the two in step.
// label and blurb are for the /guides list; level orders it, easiest first.
// bases: example colours for techniques that have no fixed bases in SG_FIX (app.js). They're target colours, not paints.
// stepNote replaces the usual "thin to milk" line on the step-by-step list.

export const TECH_TEXT = {
  dry: {
    slug: 'drybrushing', label: 'Drybrushing', level: 0, blurb: 'Fur, stone, chainmail and texture in minutes: almost-dry paint dusted over the raised detail.', short: 'Drybrushing', name: 'drybrushing',
    title: 'How to drybrush miniatures, with paint ramps',
    desc: 'How to drybrush miniatures: the basecoat and three drybrush layers for fur, stone and scales, the colour theory behind a drybrush ramp, the best drybrushes, the common mistakes, and the closest paints in every brand.',
    bases: [['Grey stone', '#4a4b50'], ['Brown fur', '#4b3626'], ['Green scales', '#2f4a2c']],
    stepNote: 'Don\'t thin the paint: drybrushing uses paint straight from the pot, with almost all of it wiped off the brush. Let the basecoat dry completely, then work up through the drybrush steps, each lighter, softer and smaller than the last.',
    faq: [
      ["Why does my drybrushing look chalky?", "Usually the top layer is too light and too bright, or the brush had too much paint. Finish with a muted, slightly warm colour rather than pure white, wipe the brush drier, and a thin wash or glaze over the top will tie it back together."],
      ["What should I drybrush, and what should I paint by hand?", "Drybrush texture: fur, hair, stone, scales, chainmail, bases and terrain. Smooth armour panels and faces show the streaks, so layer or edge highlight those instead."],
      ["Where do the drybrush paints on this page come from?", "Each ramp is picked from the {pool} opaque paints on the colour wheel, with a list for each of the {rampbrands} brands that have at least 40 of them. Swatches are estimates, so try your ramp on a spare base first."],
    ],
    intro: [
      'Drybrushing picks out raised detail with a brush that has almost no paint left on it. You load the brush, wipe nearly all the paint off onto kitchen roll, then flick it lightly across the model. The few pigment grains left on the bristles catch only on the ridges and edges, and the recesses stay dark. Fur, hair, stone, scales, chainmail, bases and rough terrain take on shape and texture in minutes.',
      'It is the first highlighting technique most painters learn, because it is fast, forgiving and works best on exactly the textured surfaces that are slow to highlight by hand. Two or three drybrush layers, each lighter and lighter-handed than the last, over a dark basecoat (and a wash, if you like) is a complete, tabletop-ready finish.',
    ],
    need: [
      'A dark basecoat and two or three lighter paints in the same colour family for the drybrush layers (the ramps below). Thick, cheap paint is fine; Citadel\'s Dry range and similar "dry" paints are made thick for exactly this, but any ordinary paint works.',
      'A drybrush: a soft, round, domed one gives smooth results, a stiff flat one gives a rougher, grittier look. Never use your good brush, as drybrushing wears hair out fast. See <a href="/guides/miniature-paint-brushes">brush types</a> and <a href="/guides/best-brushes-for-miniature-painting#drybrushes">the best drybrushes</a>.',
      'Kitchen roll or a paper towel to wipe the brush on, and a dry palette or a pot lid to load from (not a wet palette: the paint needs to be dry, not damp).',
      'Optional: a dark wash over the basecoat before you start, to deepen the recesses.',
    ],
    steps: {
      'Basecoat': 'Paint the whole area in the dark basecoat and let it dry. This is the colour the recesses will stay. If you like, give it a dark wash and let that dry too. It fills the deepest gaps and makes the drybrush layers stand out more.',
      'Drybrush 1': 'Dip just the tips of the bristles in the first drybrush colour, then wipe almost all of it off on kitchen roll, until a stroke on the back of your hand leaves only a faint dusty mark. Flick the brush back and forth across the area, firmly enough to catch every raised texture. Build it up over several passes rather than loading more paint.',
      'Drybrush 2': 'Wipe the brush even drier and use lighter strokes, so this layer catches only the higher ridges and edges. Leave the first drybrush showing on the lower texture. On fur, brush across the direction of the hair, not along it, so the bristles catch the strands.',
      'Final dusting': 'Barely any paint and the lightest touch, only on the highest points and on the areas that face the light: the tops of shoulders and heads, the upper edges of rocks, the tips of fur. A small brush helps keep it where you want it.',
    },
    colour: [
      'A drybrush ramp is a value ramp. Each layer is lighter than the one below, because it only shows on the raised texture that would catch the light. The basecoat is dark on purpose (around lightness 25 to 35 for most colours) so the recesses read as shadow, and the final dusting climbs toward lightness 80 to 90.',
      'Saturation drops as the layers get lighter, down to about a third of the basecoat\'s by the final dusting. Drybrushing lays dry, broken specks of paint over a rough surface, which already looks dusty and slightly chalky; a bright, saturated light layer makes that worse. A muted, slightly warm light colour (a bone or a pale sand, rather than pure white) looks like light falling on the texture, the same warm-light idea as in the <a href="/guides/colour-theory">colour theory guide</a>.',
      'Because each layer only shows where the texture is high enough to catch it, the jumps between drybrush steps can be bigger than between layering steps. The texture does the blending: the eye mixes the specks of each colour with the colour underneath.',
    ],
    wheel: [
      'The Drybrushing technique in Ramps mode starts from your basecoat as the darkest step. The two drybrush steps climb a third and two thirds of the way from it toward lightness 82, losing saturation as they go (to 85% and 70% of the basecoat\'s), and the final dusting is 80% of the way from your basecoat to lightness 92, at a third of its saturation. The hue turns 15% of the way toward yellow by the final dusting (only a few degrees for most colours): the warm light that keeps the top layers from looking chalky.',
      'Pick 2 or 3 drybrush layers: with 2, a single drybrush step sits halfway between the basecoat and the final dusting. If you already have the paint you want to drybrush with, tap that and tick <b>My pick is the first drybrush layer</b>: the ramp keeps your paint as the first layer and finds a darker, slightly duller basecoat to go under it, at a little under half its lightness.',
    ],
    mistakes: [
      'Too much paint on the brush. If the stroke leaves a smooth line or a patch rather than dusty specks, wipe more off. It is the most common drybrushing mistake, and the easiest to fix: keep wiping.',
      'Going straight to white. A white final layer on a dark basecoat looks chalky and grey. Use a light, muted version of the colour, or a bone, and keep it small.',
      'Drybrushing everything the same. Keep the top layers to the parts that face up and out; the undersides stay darker, which makes the model read as lit from above.',
      'Using a good brush. Drybrushing splays and wears the hair. Keep a separate drybrush, or an old brush you have retired.',
      'Getting dust on smooth areas. Drybrushing looks great on texture and blotchy on smooth panels and faces. Drybrush first, then paint the smooth parts, so you can tidy up any stray dust.',
    ],
  },
  nmm: {
    slug: 'best-paints-for-nmm', label: 'Non-metallic metal (NMM)', level: 7, blurb: 'Gold and steel from ordinary paints: extreme contrast from near black to a white glint.', short: 'NMM', name: 'non-metallic metal',
    title: 'How to paint non-metallic metal (NMM), with the best paints',
    desc: 'How to paint non-metallic metal (NMM) on miniatures: the seven steps from deep shadow to glint, the colour theory behind gold and steel NMM, how The Painters Desk builds an NMM ramp, and the closest paints in every brand.',
    faq: [
      ["Is NMM harder than using metallic paint?", "Yes. You have to plan where the reflections go and blend from near black to near white over a short distance. A flat sword blade or a pauldron rim in gold is the easiest place to start."],
      ["What colours do I need for gold NMM?", "A very dark brown, a warm mid brown or ochre, a strong yellow, a pale cream and white for the glint. Steel is the same idea with blue-black, cool greys and a near-white."],
      ["Why does my NMM look flat?", "Not enough contrast. Push the darkest step almost to black, keep the brightest spot small and put it right next to a dark reflection. That sharp jump is what reads as polished metal. The brand lists on this page pick from {pool} opaque paints, so you can build the ramp from one brand."],
    ],
    intro: [
      'Non-metallic metal, or NMM, paints metal with ordinary opaque paints instead of metallic ones. Real metal is shiny because it mirrors its surroundings. It shows very dark reflections right next to very bright ones. NMM fakes that with extreme contrast, going from almost black to almost white over a short distance, so the eye reads the surface as polished metal even though the paint is matt.',
      'It takes practice, but it has real advantages. Metallic paint looks different in every light and photographs badly; NMM looks the same everywhere, sits in harmony with the rest of the model, and lets you decide exactly where the light falls. Gold is the most popular NMM, followed by steel and silver; bronze and copper work the same way with a warmer, redder base.',
    ],
    need: [
      'Five to seven opaque paints running from near black to near white, all in the metal\'s colour family (the ramps below are a good start).',
      'A brush with a good point. A size 1 or 0 is plenty; the glints need the tip.',
      'A wet palette, so you can thin paints to milk and keep small mixes between steps.',
      'A reference: a photo of a polished sword or a gold ring under a single lamp shows you where the darks and lights go.',
    ],
    steps: {
      'Deep shadow': 'Start with the darkest step over the parts of the metal facing away from the light and in the deepest recesses. On a flat blade, that is usually a band along one side or across the middle, where the blade "reflects" the dark ground.',
      'Shadow': 'Cover most of the shaded half with the shadow step. Keep its edge against the lighter steps fairly crisp: polished metal has hard transitions, so NMM looks more convincing with tight blends than with soft ones.',
      'Dark mid': 'Blend the shadow into the base with thin layers or a two-brush blend. This step stops the jump from dark to mid looking like a stripe.',
      'Base': 'The base is the colour the metal reads as from a distance: the gold or steel itself. Paint it over the lit half of every surface.',
      'Highlight': 'Paint a narrower band of the highlight where the light falls, leaving base showing all around it. On a sword, this is often a line near the edge or a patch near the tip.',
      'Bright highlight': 'A smaller band inside the highlight. By now you are near white, so keep it tight. The smaller the brightest area, the shinier the metal looks.',
      'Glint': 'Finish with tiny dots or a short sharp line of the glint on the edges and corners that catch the most light. Two or three well-placed glints do more than a dozen.',
    },
    colour: [
      'NMM uses the full value range, from about 9 to 98 on the CIELAB lightness scale (0 is black, 100 is white). That contrast is what makes it read as metal. A ramp that stops at a mid grey or starts at a mid brown looks like painted cloth, not metal.',
      'Saturation drops at both ends. Shadows lose most of their colour, falling to about a third of the base\'s saturation at the deepest step, and the highlights fade toward an ivory or white glint. Only the middle of the ramp carries the full colour, which is how real gold looks too.',
      'Warm metals shift hue as well. Gold, bronze and brass lean toward a red-brown in the shadows and toward a pale yellow, almost ivory, in the highlights. That warm-to-cool and dark-to-light shift is the same idea as in the <a href="/guides/colour-theory">colour theory guide</a>. It makes the ramp look lit, rather than only darker and lighter. Steel and silver stay a cool, nearly neutral grey all the way up.',
    ],
    wheel: [
      'For NMM, the Ramps mode treats a paint as a warm metal when it is reasonably saturated and sits between red and yellow-green (gold, bronze, brass, copper). Its shadows then turn up to 60% of the way toward a red-brown, and its highlights up to half way toward a pale yellow. Anything else, steel or a coloured metal, keeps its own hue.',
      'The deepest step sits at lightness 9 with 30% of the base\'s saturation, and the steps between rise evenly to the base. The highlights climb toward lightness 96, losing saturation as they go, and the glint is a near white at lightness 98.',
      '<b>Tint the deepest shadow</b> swaps the darkest step for a coloured shadow: a purple under gold and other warm metals, a warm brown under steel and greys, and the complement under anything else. Many NMM painters use a tinted shadow so the metal picks up the colours around it.',
    ],
    mistakes: [
      'Not going dark or light enough. If the darkest step is a mid brown or the lightest a pale yellow, it will read as yellow cloth. Push both ends.',
      'Too many highlights. Keep the bright steps small; if half the blade is near white, it looks chalky.',
      'Light coming from everywhere. Pick one light direction for the whole model and put the highlights and glints on the side facing it.',
      'Soft, even blends all over. Polished metal has some sharp transitions between dark and light; leave a few.',
    ],
  },

  osl: {
    slug: 'best-paints-for-osl', label: 'Object source lighting (OSL)', level: 6, blurb: 'Paint the glow a lantern, sword or spell casts on the model around it.', short: 'OSL', name: 'object source lighting',
    title: 'How to paint object source lighting (OSL), with the best paints',
    desc: 'How to paint object source lighting (OSL) on miniatures: building a glow from an unlit surface to a hot core, the colour theory behind OSL, how The Painters Desk builds an OSL ramp, and the closest paints in every brand.',
    faq: [
      ["Why doesn't my OSL look like it is glowing?", "The area around the source is too bright. Light only looks strong against darkness, so paint the surroundings a step or two darker than usual and let the glow fall off quickly with distance."],
      ["Should I layer or glaze OSL?", "Both: thin glazes of the glow colour for the soft fall-off on nearby surfaces, then opaque layers right at the source, ending in a near-white core with a hint of the glow colour."],
    ],
    intro: [
      'Object source lighting, or OSL, paints the light that something on the model gives off: a glowing sword, a lantern, a plasma coil, fire, magic or the eyes of a spirit. Instead of lighting the whole model from above, you paint the glow that the source casts on the surfaces around it.',
      'Two things sell OSL. The glow has to be the brightest thing in its area, so the surroundings need to be darker than usual, and the light has to fall off with distance: strongest and whitest right at the source, a saturated colour on nearby surfaces, and fading out to nothing a short way off.',
    ],
    need: [
      'A glow colour: a saturated, fairly bright paint in the colour of the light (green, orange, blue and so on).',
      'Paints for the steps between the unlit surface and a near-white hot core (the ramps below).',
      'Thin paint and patience. OSL is built in many thin layers or glazes so the glow fades smoothly.',
      'A clear idea of where the light goes. It only hits surfaces that face the source and nothing in the source\'s shadow.',
    ],
    steps: {
      'Unlit surface': 'Paint the area around the light in the unlit step first: a dark, fairly dull version of the light\'s colour. Everything the glow will touch should start darker than it would without OSL, or the glow won\'t show.',
      'Falloff': 'Feather the falloff step softly outward over the surfaces that face the source, stopping well short of the edge of the unlit area. This is where the light is fading out, so blend it as smoothly as you can.',
      'Glow edge': 'A ring of strongly saturated light on the nearest surfaces, where the glow first gets bright enough to show its colour clearly.',
      'Glow': 'The light colour itself, on the surfaces facing the source and closest to it.',
      'Bright glow': 'Closer in, and on the edges and raised details that face the source directly.',
      'Hot core': 'Right around the source, kept small. It is pale and only faintly coloured.',
      'Light source': 'The source itself: the brightest point on the model, nearly white. A tiny dot or line is enough.',
    },
    colour: [
      'The glow ramp is saturation first and lightness second. It starts from a dark surface with very little colour, the saturation climbs steeply through the falloff and glow edge to the full glow colour, and then the highlights fade to a near-white core. This is how real light behaves. A bright light washes out to white at its centre and is most colourful a little way out from it.',
      'The hottest steps lean a little toward yellow, the way a flame or a bright bulb looks warmer and paler at its core. The unlit surface can lean toward the glow\'s complement instead (an option on the wheel), which makes the glow look even brighter by contrast. That is the same complementary contrast described in the <a href="/guides/colour-theory">colour theory guide</a>.',
      'Keep the rest of the model a step or two darker and duller than usual. OSL is relative: a glow on a brightly lit model just looks like a coloured patch.',
    ],
    wheel: [
      'In OSL mode, tap the colour of the light, not the model\'s colour. The paint you tap becomes the Glow step in the middle of the ramp.',
      'The unlit surface sits at lightness 16 with very little saturation (at most 10, about a quarter of the glow\'s). Saturation then climbs steeply through the falloff and glow edge up to the glow colour. The lights climb toward lightness 94, losing more and more saturation as they go and turning slightly toward yellow, and the light source is a near white at lightness 97.',
      '<b>Cool the unlit surface</b> gives the darkest step a dull tint of the glow\'s complement instead of a dark version of the glow, so a green glow sits on a slightly purple-grey surface. The wheel\'s preview draws the ramp as light spreading out from a point.',
    ],
    mistakes: [
      'Lighting the wrong surfaces. The glow only falls on faces that point toward the source; the far side of a shoulder pad stays unlit.',
      'A glow that\'s too big. Keep the brightest steps close to the source and let the falloff do the work.',
      'Too bright a model. If the area around the light isn\'t darker than the rest, the OSL disappears.',
      'Hard rings. The falloff should be smooth; use thin glazes rather than single bands.',
    ],
  },

  gem: {
    slug: 'best-paints-for-gems', label: 'Gems and lenses', level: 5, blurb: 'Dark near the light, bright on the far side, and one sharp glint.', short: 'Gems', name: 'gems and lenses',
    title: 'How to paint gems and lenses, with the best paints',
    desc: 'How to paint gems and lenses on miniatures: the back-to-front ramp from deep shadow to reflected light and glint, the colour theory behind it, how The Painters Desk builds a gem ramp, and the closest paints in every brand.',
    faq: [
      ["Which side of a gem is light?", "The side away from the light source. A gem is transparent, so light passes through and brightens its far edge, while the near side stays dark. Then add a white glint on the dark side, where light bounces off the surface."],
      ["How do I make a painted gem look glossy?", "Varnish the model matt as usual, then add a dot of gloss varnish over the gem only. The contrast between matt and gloss makes it look like glass."],
      ["Can I paint a gem with only two paints?", "Yes. A dark and a light paint of the same colour, mixed together for the middle steps, plus white for the glint, is enough on a small stone."],
    ],
    intro: [
      'Gems, lenses, eyepieces and glowing orbs are some of the smallest details on a miniature and some of the most eye-catching. They are painted the opposite way round to almost everything else: dark on the side nearest the light and bright on the far side.',
      'That is because a gem is transparent. Light enters through the top, passes through the stone and lights up its far side from inside, while the near side stays dark. A sharp white glint on the near side, where the light reflects off the surface, finishes the illusion of a glassy, curved stone.',
    ],
    need: [
      'Five to seven paints of one colour from very dark to light, staying saturated (the ramps below).',
      'Your finest brush, or the tip of a size 0.',
      'Pure white (or the glint step) for the final dot.',
      'Optional: gloss varnish to make the gem shine after painting.',
    ],
    steps: {
      'Deep shadow': 'Fill the whole gem with the deepest shadow first. When the steps go on, keep this step on the side nearest the light (usually the top).',
      'Shadow': 'Paint a crescent of the shadow step that blends away from the deep shadow, toward the far side.',
      'Dark mid': 'Blend toward the middle of the gem with a slightly larger crescent.',
      'Base': 'The middle band of the gem, the colour the stone reads as.',
      'Reflected light': 'On the side away from the light (usually the bottom), paint a crescent of the reflected light. This is the light that passed through the stone and comes out here.',
      'Bright reflection': 'A smaller crescent inside the reflected light, hugging the rim.',
      'Glint': 'A single white dot on the side nearest the light, opposite the reflection. Make it sharp and small. Add a gloss varnish when the model is finished if you like.',
    },
    colour: [
      'Unlike most ramps, a gem ramp keeps its colour almost the whole way. The deepest shadow still has about 70% of the base\'s saturation and the reflected light keeps more than three quarters of it, so the stone stays rich and jewel-like. Only the glint is near white.',
      'Its value range is wide, from lightness 8 in the deepest shadow toward 86 in the reflections, with a near-white glint at 98. That contrast inside a tiny area is what makes a gem look like it sparkles. A gem also stands out best when the colours around it contrast with it: a red gem on green or blue armour, a green lens on red, the complementary pairs from the <a href="/guides/colour-theory">colour theory guide</a>.',
      'The hue stays the same all the way through, because coloured glass doesn\'t change hue as it gets lighter or darker; it only gets denser or thinner.',
    ],
    wheel: [
      'In Gems mode, tap the colour of the stone. The shadows run evenly from lightness 8 up to your paint, keeping 70% to 100% of its saturation, and the reflected light climbs toward lightness 86, losing only a little saturation. Every step keeps your paint\'s hue. The glint is a near white at lightness 98.',
      '<b>Cool the deepest shadow</b> leans the darkest step half way toward a blue-violet, a trick some painters use to make red, green and orange gems look deeper.',
      'The wheel\'s preview draws the ramp on a round gem, with the dark side at the top, the reflected light at the bottom and the glint opposite it.',
    ],
    mistakes: [
      'Painting it like a dome. A gem that is light on top and dark at the bottom reads as a bead or a stud, not a jewel. Flip it.',
      'A glint on the same side as the reflection. Keep them opposite each other.',
      'Too many glints. One dot is enough; two make it look wet.',
      'Losing the colour. If the shadow steps go grey or black, the gem looks dull; keep them saturated.',
    ],
  },

  skin: {
    slug: 'best-paints-for-skin-tones', label: 'Skin tones', level: 4, blurb: 'Warm shadows and pale highlights, with ramps for six skin tones from pale to very dark.', short: 'Skin', name: 'skin tones',
    title: 'How to paint skin tones, with the best paints',
    bases: [['Pale skin', '#e8b89a'], ['Olive skin', '#c49a72'], ['Mid skin', '#c08060'], ['Brown skin', '#9a6446'], ['Dark skin', '#6a4030'], ['Very dark skin', '#4a2a20']],
    desc: 'How to paint skin on miniatures: shading and highlighting pale, olive, mid, brown, dark and very dark skin from deep shadow to top highlight, the colour theory behind skin ramps, how The Painters Desk builds a skin ramp, and the closest paints in every brand.',
    faq: [
      ["How do I paint dark skin without it looking grey?", "Highlight with warmer, slightly more saturated tones instead of adding white, which turns brown skin chalky and grey. Keep the deepest shadows a rich near-black brown."],
      ["What paints do I need for skin?", "A base, a warm brown or red-brown wash or shade, and two highlights, plus a little red for lips and cheeks. The six example tones on this page run from pale to very dark."],
      ["Is there a skin ramp for my brand?", "Each example skin tone has a ramp for each of the {rampbrands} brands with at least 40 opaque paints, all picked from {pool} paints in total. On the colour wheel you can build one from the paints you own."],
    ],
    intro: [
      'Skin is the part of a miniature people look at first, especially the face. A good skin ramp gives the face shape (brow, cheekbones, nose and chin), and keeps it looking like living skin, warm and slightly red in the shadows, paler and a little more yellow on the highest points.',
      'The same ramp shape works for every skin tone, from pale to dark, and for fantasy skin too: orcs, undead, daemons or blue-skinned aliens. Pick the base skin colour, and the ramp builds the shadows and highlights around it. Below are ramps for six human skin tones, from pale to very dark, with the closest real paints in every brand; for any other skin, tap its colour on the wheel.',
    ],
    need: [
      'A base skin colour, plus paints for the shadows and highlights (the ramps below, for six skin tones from pale to very dark).',
      'A brush with a good point for the face, and a slightly bigger one for arms and legs.',
      'Optional: a reddish or purple glaze for lips, knuckles and the area around the eyes.',
    ],
    steps: {
      'Deep shadow': 'Paint the deepest creases: the eye sockets, under the brow, nose and chin, between the fingers and in the corners of the mouth.',
      'Shadow': 'The recesses and the underside of muscles and features, blended out from the deep shadow.',
      'Dark mid': 'Blend the shadow up into the base, so there is no hard line between them.',
      'Base': 'The skin colour itself. Cover all of the skin, leaving the deepest shadows showing if you painted them first, or paint the base first and work down into the shadows.',
      'Highlight': 'The raised areas: brow, cheekbones, the bridge of the nose, the chin, knuckles and the tops of muscles.',
      'Bright highlight': 'Smaller, on the highest points of those areas.',
      'Top highlight': 'Tiny points only: the tip of the nose, the top of the cheekbones, the lower lip and a knuckle or two.',
    },
    colour: [
      'Skin is translucent, and blood shows through it most where it is thin or shaded. That is why skin shadows look warmer and redder than the base, not just darker. The highlights go the other way: paler, a little more yellow and less saturated, because light bounces off the surface before it can pick up much colour.',
      'The ramp runs from about lightness 18 in the deepest shadow to 91 at the top highlight, and keeps most of its saturation in the shadows. A grey or black shadow on skin looks dirty or dead, which is fine for zombies but not for heroes.',
      'Every skin tone uses the same shape of ramp, so the six ramps below differ in where they start, not in how they work. Olive skin leans more yellow-green in the base and highlights, so keep its shadows a warm brown rather than red. Brown, dark and very dark skin have less room below the base for shadows, so the contrast comes mostly from the highlights: make them clearly lighter and warmer, and keep the deepest shadow close to a rich dark brown rather than black.',
      'Many painters add a cool or purple tint to the deepest shadows for extra depth, especially on pale skin. It is a hint of the complement, the same method as in the <a href="/guides/colour-theory">colour theory guide</a>. For dark skin, keep the highlights warm and lean them toward a soft golden or coppery tone rather than grey.',
    ],
    wheel: [
      'In Skin mode, tap a skin colour (or any colour for alien skin). The shadows run evenly from lightness 18 up to your paint, keeping at least 85% of its saturation, and lean up to half way toward a warm red at the deepest step. The highlights climb toward lightness 90, getting paler and turning gradually toward yellow. The top highlight is a pale, barely-coloured version at lightness 91.',
      '<b>Cool or purple deepest shadow</b> swaps the darkest step for a dark purple, a classic choice for eye sockets and under the chin.',
    ],
    mistakes: [
      'Grey or black shadows. Keep the shadows warm unless the skin is meant to look dead.',
      'Highlights everywhere. Faces need a few small, bright points; too many make the face look shiny.',
      'Forgetting the eyes. Shade the eye sockets before painting the eyes, and keep the whites of the eyes off-white, not pure white.',
      'Lips the same as the face. A slightly redder, darker lower lip with a small highlight adds a lot of life.',
    ],
  },

  zen: {
    slug: 'zenithal-highlighting', label: 'Zenithal highlights', level: 2, blurb: 'Light from above: every panel and fold dark at the bottom, light at the top.', short: 'Zenithal', name: 'zenithal and volumetric highlights',
    title: 'Zenithal and volumetric highlighting: how to paint it, with paint ramps',
    desc: 'How to paint zenithal and volumetric highlights on miniatures: light from above on panels, folds and armour, the colour theory behind the ramp, how The Painters Desk builds a zenithal ramp, and the closest paints in every brand.',
    bases: [['Blue armour', '#2b4f8f'], ['Red cloak', '#8e1f24'], ['Green fatigues', '#4f6630']],
    faq: [
      ["What is the difference between zenithal and volumetric highlighting?", "Zenithal lights the model from directly above. Volumetric lighting picks a direction and lights each shape, such as a head, a shoulder pad or a fold, as its own rounded volume."],
      ["Do I need an airbrush for zenithal?", "No. Prime black, then spray white from above with a rattle can, or drybrush grey and white from above. The painted ramp on this page works with only a brush."],
      ["Does zenithal priming work with contrast paints?", "Yes, it is one of the best uses for it. Contrast and speed paints are translucent, so the light and dark of the zenithal shows through and does the shading for you."],
    ],
    intro: [
      'Zenithal highlighting paints a model as if it were lit by a single light directly overhead, the way the sun lights things at noon (the zenith is the point straight above you). Surfaces facing up are lightest, surfaces facing down are darkest, and every panel, fold and muscle gets its own small gradient from dark at the bottom to light at the top.',
      'Volumetric highlighting is the same idea taken further. Each separate shape (a shoulder pad, a fold of cloth, a helmet) is treated as its own volume and given its own light-to-dark gradient. Many painters start with a zenithal spray of white over black primer to map the light, then glaze or layer colour on top. The steps below are for painting the light in with paint, which works over any primer.',
    ],
    need: [
      'A base colour and paints for two shadow steps and up to four highlight steps (the ramps below).',
      'Optional: black and white spray or airbrush primer for a zenithal undercoat.',
      'A medium and a small brush: the big areas want a bigger brush, the top highlights a fine one.',
    ],
    steps: {
      'Deep shadow': 'The underside of each panel or fold, facing the ground, and the deepest recesses.',
      'Shadow': 'Blend the shadow up from the deep shadow into the base on the lower part of each shape.',
      'Base': 'Cover the whole area in the base colour, or the middle of each shape if you started with the shadows.',
      'Highlight': 'The upper half of each panel or fold, facing the light.',
      'Highlight 1': 'The upper two thirds of each panel or fold.',
      'Highlight 2': 'The upper third, on the tops of folds and panels.',
      'Highlight 3': 'The highest ridges and the tops of the upper panels.',
      'Top highlight': 'Only the highest points, nearest the light: the top of the head, shoulders, the crests of the highest folds.',
    },
    colour: [
      'A zenithal ramp is mostly about value. The hue stays the same, the lights rise toward lightness 92 and the shadows drop to about a third of the base\'s lightness. Saturation drops at both ends, to about 60% in the deepest shadow and to about a third at the top highlight, which keeps the extremes from looking garish.',
      'The ramp has more highlight steps than shadow steps on purpose. From the tabletop, most of what you see of a model is its top half, so the steps you can see best are the highlights. That also means the whole model reads as lit from above, which helps the eye make sense of its shape from a distance.',
      'For extra depth, lean the deepest shadow toward the colour\'s complement (an option on the wheel): a blue with a hint of orange-brown in the shadows, a red with a hint of green. See the <a href="/guides/colour-theory">colour theory guide</a> for why that works.',
    ],
    wheel: [
      'In Zenithal mode, tap your base colour. The two shadow steps run evenly from about a third of your paint\'s lightness (never below 6) up to it, keeping 60% to 100% of its saturation. The highlights climb toward lightness 92, losing some saturation as they go, and the top highlight is 85% of the way from your paint to lightness 95, at a third of its saturation. The hue doesn\'t change.',
      'Seven steps give you three highlights (Highlight 1, 2 and 3); five steps give you one. <b>Lean the deepest shadow to the complement</b> gives the darkest step a dark, dull version of the complement instead.',
    ],
    mistakes: [
      'Lighting everything from the front. Keep the light above: the tops of shapes are lightest, the undersides darkest.',
      'The same gradient everywhere. Shapes higher on the model (head, shoulders) can go brighter than shapes near the base.',
      'Shadows that are too dark. Zenithal shadows only need to be a step or two darker than the base; the highlights do most of the work.',
    ],
  },

  edge: {
    slug: 'edge-highlighting', label: 'Edge highlighting', level: 1, blurb: 'Crisp lines along armour and vehicle edges: the quickest way to a sharp, finished model.', short: 'Edge highlights', name: 'edge highlights',
    title: 'How to edge highlight miniatures, with paint ramps',
    desc: 'How to edge highlight miniatures: one, two or three edge highlights and fine dots on armour and vehicles, the colour theory behind them, how The Painters Desk picks edge highlights for a base colour, and the closest paints in every brand.',
    bases: [['Black armour', '#2b2b30'], ['Blue armour', '#2b4f8f'], ['Red armour', '#8e1f24']],
    faq: [
      ["Which edges should I highlight?", "The sharp edges that face up and towards the light: the tops of armour plates, weapon edges and the rims of shoulder pads. Upper edges get brighter highlights than lower ones."],
      ["Why do my edge highlights look messy?", "Usually the paint is too thick or the brush too full. Thin the paint a little, wipe the brush, and use the side of the tip along the edge. Tidy mistakes with the basecoat colour."],
    ],
    intro: [
      'Edge highlighting paints a thin line of a lighter colour along the edges of armour panels, weapons, vehicles and anything else with hard corners. It is the quickest way to make a model look sharp and finished on the tabletop, and it is the classic way to paint power armour and tanks.',
      'An edge catches more light than the flat surfaces either side of it, so a light line along it tells the eye where one surface ends and the next begins. One edge highlight is enough for a battle-ready army; two or three get finer and lighter for display pieces.',
    ],
    need: [
      'A base colour, already painted and shaded (a wash is fine), and one to three lighter paints for the edges (the ramps below).',
      'A brush with a good point and a fine one for the final dots. Many painters use the side of the brush rather than the tip for long edges.',
      'Paint thinned a little, but not as thin as for layering: it should flow off the brush in a clean line without flooding.',
    ],
    steps: {
      'Base': 'The base colour, already painted. Shade it first if you like. A wash in the recesses makes the edges stand out more.',
      'Edge': 'Run a line along every edge and raised line with the side of the brush. Drag the brush along the edge rather than painting with the tip.',
      'Edge 1': 'Run a line along every edge and raised line with the side of the brush. Drag the brush along the edge rather than painting with the tip.',
      'Edge 2': 'A thinner line inside the first, only on the edges that face the light (usually the top edges).',
      'Fine edge': 'Dots on the corners and the sharpest, highest edges: the points of a shoulder pad, the tips of a helmet crest, the corners of a vehicle hull.',
    },
    colour: [
      'Edge highlights are about value contrast. The edges rise from your base colour toward lightness 90, and the fine edge goes 85% of the way to near-white. Their saturation drops a little at each step (and to a third of the base\'s at the fine edge) so the edges look lit rather than like a different, brighter colour.',
      'A common trap is edging with a colour that is the same lightness as the base but more saturated. It looks like piping, not light. Another is going straight to white. A pure white edge on dark blue looks like a chalk line. The steps in between keep it believable.',
      'Black is a special case. A pure grey edge on black can look cold and flat, so many painters edge black with a dark blue-grey or a dark brown-grey to give it a little colour. You can tap a slightly coloured near-black on the wheel to get that.',
    ],
    wheel: [
      'In Edge highlights mode, tap your base colour. There are no shadow steps, since edging goes on top of a finished base. The edges climb from your paint toward lightness 90, losing a little saturation at each step, and the fine edge is 85% of the way from your paint to lightness 96, at a third of its saturation. The hue doesn\'t change.',
      'The Steps setting reads 2 edges or 3 edges: 2 edges gives one edge highlight and a fine edge, 3 edges gives two edge highlights and a fine edge. There is no tint option for edges.',
    ],
    mistakes: [
      'Thick edges. The line should be thinner than the panel it sits on; thin your paint and use the side of the brush.',
      'Edging every edge the same. Edges facing up get the brightest steps; edges facing down can skip the later ones.',
      'Wobbly lines. Rest your hands together or on the table, and turn the model rather than your brush.',
      'Too bright too soon. Two moderate edges look better than one stark white one.',
    ],
  },

  glaze: {
    slug: 'glazing', label: 'Glazing', level: 3, blurb: 'Smooth blends from thin, transparent layers, with a water ratio for each step.', short: 'Glazing', name: 'glazing',
    title: 'How to glaze miniatures: glazing blends with water ratios',
    desc: 'How to glaze miniatures: smooth blends built from thin, transparent layers, with a paint-to-water ratio for each step, the colour theory behind glazing, how The Painters Desk builds a glazing blend, and the closest paints in every brand.',
    bases: [['Red cloth', '#9a2328'], ['Blue cloth', '#2d4f99'], ['Green cloth', '#3f7a3a']],
    faq: [
      ["What is the difference between a glaze and a wash?", "A glaze is a very thin, translucent layer brushed over an area to tint it or smooth a blend, and it shouldn't pool. A wash is meant to run into the recesses."],
      ["What should I thin a glaze with?", "Water works, at the ratios on this page, but glaze or lahmian medium keeps the paint from breaking up into specks and gives you longer to work."],
      ["Why does my glaze leave tide marks?", "Too much glaze on the brush, so it pools and dries with a hard edge. Dab the brush on a tissue first, work in thin coats and let each one dry."],
    ],
    intro: [
      'Glazing builds up a colour with very thin, almost transparent layers of paint. Each layer only tints the one below it a little, so where layers overlap the colour gets stronger, and where they stop the edge melts away. It is the most reliable way to get smooth blends on cloaks, skin and large panels without an airbrush.',
      'A glaze is just paint with a lot of water (or a glaze medium) in it. The thinner it is, the more coats you need, but the smoother the result. The Painters Desk gives each step a paint-to-water ratio as a starting point: thicker in the middle of the ramp, thinner for the deepest shadows and the brightest highlights.',
    ],
    need: [
      'A base colour and paints for one or two shadow glazes and up to four highlight glazes (the ramps below).',
      'Water, or a glaze or lahmian-style medium, which keeps thin paint from drying patchy.',
      'A wet palette to mix and hold the thinned paints.',
      'Kitchen roll or a tissue: wipe most of the paint off the brush before each stroke.',
    ],
    steps: {
      'Deep glaze': 'Very thin, built up in the deepest recesses over several coats. Let each coat dry completely before the next.',
      'Shadow glaze': 'Thin coats over the shaded areas, letting each dry. Each coat should be a little smaller than the last.',
      'Base': 'Thinned a little so it goes on smooth. Cover the whole area; two thin coats are better than one thick one.',
      'Glaze 1': 'Thin coats over the lit two thirds. Wipe most of the paint off the brush first, so you are painting with the tip, not flooding the surface.',
      'Glaze 2': 'Thinner, over a smaller area inside the last glaze.',
      'Glaze 3': 'Thinner again, over a smaller area.',
      'Final glaze': 'The thinnest glaze, only on the highest points. It takes several coats to show, which is what makes it smooth.',
    },
    colour: [
      'Because each glaze only partly covers the one below, glazing mixes colours on the model. A glaze of a lighter colour over a dark one lands somewhere in between, which is why a glazing ramp can use bigger jumps between paints than a layering ramp. The glaze fills in the steps for you.',
      'The ramp runs from about 40% of the base\'s lightness (never below 8) up to 85% of the way to lightness 90, losing a little saturation at each end. A glaze of the complement is a classic way to dull or deepen a colour, which is why you can lean the deepest glaze toward the complement; see the <a href="/guides/colour-theory">colour theory guide</a>.',
      'The water ratios follow one rule. The further a step is from the base, the thinner it goes. The base is 1:1, the first highlight and shadow glazes 1:3 to 1:4, and the outer steps 1:5 to 1:6.',
    ],
    wheel: [
      'In Glazing mode, tap your base colour. The shadow glazes run evenly from 40% of your paint\'s lightness (never below 8) up to it, keeping 75% to 100% of its saturation; the highlight glazes climb toward a point 85% of the way from your paint to lightness 90, losing a little saturation at each step, and the final glaze sits at that point with half your paint\'s saturation. The hue doesn\'t change.',
      'Each step shows a water ratio, like 1:4 💧 (one part paint to four parts water), and Save as recipe puts the water into each step\'s mix. With 7 steps the ratios are 1:5 and 1:4 for the two shadow glazes, 1:1 for the base, then 1:3, 1:4, 1:5 and 1:6 for the highlights; with 5 steps, 1:4, 1:1, 1:3, 1:4 and 1:5.',
      '<b>Lean the deepest glaze to the complement</b> gives the darkest glaze a dark, dull version of the complement instead.',
    ],
    mistakes: [
      'A loaded brush. Too much paint on the brush makes pools and tide marks; wipe it almost dry.',
      'Rushing. A glaze that isn\'t dry gets lifted by the next one. Let each coat dry.',
      'Glazing over a big area every time. Each coat should cover a little less than the last, so the colour builds where you want it.',
      'Expecting one coat to show. A thin glaze needs three, four or more coats; that is the point.',
    ],
  },
};
