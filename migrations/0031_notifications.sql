-- Notifications (the bell in the nav). Nothing is stored per event: the list is worked out when asked from comments,
-- upvotes, saves, follows and the public posts of painters you follow (worker/index.js noteRows), so deleted
-- comments and posts simply drop out.
-- notes_seen: when the bell was last opened (newer notifications count as unread). Starts a week back, so the
--   first visit after launch shows the last week.
-- notes_off: kinds turned off on the account page, comma-separated (comment,reply,vote,follow,post).
-- digest: 1 = a weekly email of unread notifications (Mondays). digest_at: when the last one went out.
ALTER TABLE users ADD COLUMN notes_seen INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN notes_off TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN digest INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN digest_at INTEGER NOT NULL DEFAULT 0;
UPDATE users SET notes_seen = CAST(strftime('%s', 'now') AS INTEGER) * 1000 - 7 * 86400000;
-- "Replies": comments on a post you commented on, found through your own comments.
CREATE INDEX IF NOT EXISTS comments_user ON comments(user_id, recipe_id);
