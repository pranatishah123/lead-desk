-- 003 copied nothing (wrong WHERE), so copy the old text now.
UPDATE notes SET content = body WHERE content IS NULL;