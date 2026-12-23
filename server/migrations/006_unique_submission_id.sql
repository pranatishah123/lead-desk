-- Keep old duplicate leads, but leave the submission_id on the first one only.
UPDATE leads SET submission_id = NULL
WHERE submission_id IS NOT NULL
  AND id NOT IN (SELECT MIN(id) FROM leads WHERE submission_id IS NOT NULL GROUP BY submission_id);

-- From now on, one submission can create only one lead.
CREATE UNIQUE INDEX leads_submission_id ON leads (submission_id);