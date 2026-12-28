-- Shareable wishlist link (/w/<token>, worker/wishlist.js): one private read-only link per painter showing their
-- shopping list and the backlog models still to paint. enabled = 0 keeps the token so switching back on restores it;
-- "Make a new link" replaces the token, which stops the old address.
CREATE TABLE wishlist_links (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  enabled INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
