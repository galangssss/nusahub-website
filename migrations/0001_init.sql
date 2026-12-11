CREATE TABLE IF NOT EXISTS research_items (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 title TEXT NOT NULL,
 url TEXT NOT NULL UNIQUE,
 source TEXT NOT NULL,
 category TEXT NOT NULL,
 summary TEXT,
 published_at TEXT,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','published','rejected')),
 created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_research_status_date ON research_items(status,published_at DESC);
CREATE INDEX IF NOT EXISTS idx_research_category ON research_items(category);
