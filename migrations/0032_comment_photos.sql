-- Photos in comments: a JSON array of photo ids (see uploadImage) posted with a comment, '[]' for none.
-- The Worker checks for this column, so comments stay text only until it is applied.
ALTER TABLE comments ADD COLUMN images TEXT NOT NULL DEFAULT '[]';
