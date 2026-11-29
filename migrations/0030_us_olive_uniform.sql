-- Paint name fix (owner OK 2026-11-29): AK Quick Gen AK17074 'Us Olive Uniform' -> 'US Olive Uniform'. Paint keys are
-- "<range>|<code>|<name>", so rewrite every stored key (same pattern as 0025, plus backups and backlog added since).

UPDATE OR IGNORE collection SET paint_key = 'K|AK17074|US Olive Uniform' WHERE paint_key = 'K|AK17074|Us Olive Uniform';
DELETE FROM collection WHERE paint_key = 'K|AK17074|Us Olive Uniform';
UPDATE OR IGNORE wants SET paint_key = 'K|AK17074|US Olive Uniform' WHERE paint_key = 'K|AK17074|Us Olive Uniform';
DELETE FROM wants WHERE paint_key = 'K|AK17074|Us Olive Uniform';
UPDATE recipes SET paints = REPLACE(paints, '"K|AK17074|Us Olive Uniform"', '"K|AK17074|US Olive Uniform"') WHERE paints LIKE '%"K|AK17074|Us Olive Uniform"%';
UPDATE recipes SET steps = REPLACE(steps, '"K|AK17074|Us Olive Uniform"', '"K|AK17074|US Olive Uniform"') WHERE steps LIKE '%"K|AK17074|Us Olive Uniform"%';
UPDATE users SET favourites = REPLACE(favourites, '"K|AK17074|Us Olive Uniform"', '"K|AK17074|US Olive Uniform"') WHERE favourites LIKE '%"K|AK17074|Us Olive Uniform"%';
UPDATE users SET wheel = REPLACE(wheel, '"K|AK17074|Us Olive Uniform"', '"K|AK17074|US Olive Uniform"') WHERE wheel LIKE '%"K|AK17074|Us Olive Uniform"%';
UPDATE mixes SET parts = REPLACE(parts, '"K|AK17074|Us Olive Uniform"', '"K|AK17074|US Olive Uniform"') WHERE parts LIKE '%"K|AK17074|Us Olive Uniform"%';
UPDATE collection_backups SET paints = REPLACE(paints, '"K|AK17074|Us Olive Uniform"', '"K|AK17074|US Olive Uniform"') WHERE paints LIKE '%"K|AK17074|Us Olive Uniform"%';
UPDATE backlog SET paints = REPLACE(paints, '"K|AK17074|Us Olive Uniform"', '"K|AK17074|US Olive Uniform"') WHERE paints LIKE '%"K|AK17074|Us Olive Uniform"%';
