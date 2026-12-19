-- Gear painters suggest for reviews when it isn't in the curated list (worker/gear.js). id starts with 'u-'.
-- status: 'pending' (only its suggester's reviews of it, shown only to them), 'ok' (listed like curated gear) or
-- 'no' (refused, or merged into another item: merged_into then holds that item's id and its reviews were moved there).
CREATE TABLE gear (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  brand TEXT NOT NULL DEFAULT '',
  cat TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  merged_into TEXT NOT NULL DEFAULT '',
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX gear_status ON gear(status, created_at);
