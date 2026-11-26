-- Junior mode (0.5.0): a class can be switched to the P2/P3 Words zone. Off by default, so existing classes are unchanged.
ALTER TABLE classes ADD COLUMN junior INTEGER NOT NULL DEFAULT 0;
INSERT INTO meta (k, v) VALUES ('schema_version', 2) ON CONFLICT(k) DO UPDATE SET v = 2;
