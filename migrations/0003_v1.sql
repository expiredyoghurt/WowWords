-- v1.0: what a pupil tapped when wrong, phrases a teacher saw in writing, and when a class was archived (for the retention rule).
ALTER TABLE answers ADD COLUMN chosen TEXT;
CREATE TABLE IF NOT EXISTS writing_spots (
  pupil_id INTEGER NOT NULL,
  item_id TEXT NOT NULL,
  class_id INTEGER NOT NULL,
  ts INTEGER NOT NULL,
  teacher TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (pupil_id, item_id)
);
CREATE INDEX IF NOT EXISTS writing_spots_class ON writing_spots(class_id);
ALTER TABLE classes ADD COLUMN archived_at INTEGER;
INSERT INTO meta (k, v) VALUES ('schema_version', 3) ON CONFLICT(k) DO UPDATE SET v = 3;
