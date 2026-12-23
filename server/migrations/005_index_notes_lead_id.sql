-- Lets the database find a lead's notes without reading the whole table.
CREATE INDEX notes_lead_id ON notes (lead_id);