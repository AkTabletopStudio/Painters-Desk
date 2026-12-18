-- Painted swatches: a painter's own photo of a catalogue paint brushed out, shown on that paint's page
-- (/paints/<brand>/<paint>). hex is the colour the painter picked from their photo. It never changes the catalogue
-- swatch in data.js, which stays the site's estimate. base is what it was painted over: white, grey or black primer,
-- or '' (not said). image is an images.id they uploaded. One swatch per painter per paint: a new one replaces the old.
-- Open reports (kind 'swatch', target_id = id) hide a swatch until an admin deals with them.
CREATE TABLE paint_swatches (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  paint_key TEXT NOT NULL,
  image TEXT NOT NULL,
  hex TEXT NOT NULL,
  base TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX paint_swatches_one ON paint_swatches(user_id, paint_key);
CREATE INDEX paint_swatches_paint ON paint_swatches(paint_key, created_at);
CREATE INDEX paint_swatches_image ON paint_swatches(image);
