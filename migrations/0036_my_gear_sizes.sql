-- Which sizes or models of a gear item a painter owns (My collection > Gear), as a JSON array of labels from the item's
-- size list in worker/gear.js. Empty means they own it but haven't said which.
ALTER TABLE my_gear ADD COLUMN sizes TEXT NOT NULL DEFAULT '[]';
