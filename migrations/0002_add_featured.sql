ALTER TABLE research_items ADD COLUMN featured INTEGER NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS idx_research_featured ON research_items(featured,status);