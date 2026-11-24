-- Existing archives receive an initial revision without changing their content.
-- updated_at starts at migration time; earlier edit timestamps are unknown.
ALTER TABLE project_data
    ADD COLUMN version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
    ADD COLUMN updated_at TIMESTAMPTZ NOT NULL DEFAULT statement_timestamp();

CREATE FUNCTION archive_stamp_revision() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        NEW.version := 1;
    ELSE
        NEW.version := OLD.version + 1;
    END IF;
    NEW.updated_at := clock_timestamp();
    RETURN NEW;
END;
$$;

-- Covers edits, division moves, soft delete, restore and direct SQL updates.
-- A submitted version/updated_at cannot reset the revision maintained by PostgreSQL.
CREATE TRIGGER project_revision_stamp
BEFORE INSERT OR UPDATE ON project_data
FOR EACH ROW EXECUTE FUNCTION archive_stamp_revision();
