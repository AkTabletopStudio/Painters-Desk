-- The brushes, airbrushes and tools each painter owns (My collection > Gear). gear_id is a curated id from
-- worker/gear.js or a 'u-' id from table gear. Kept apart from collection, which holds paint keys only.
CREATE TABLE my_gear (user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, gear_id TEXT NOT NULL, added_at INTEGER NOT NULL, PRIMARY KEY (user_id, gear_id));
