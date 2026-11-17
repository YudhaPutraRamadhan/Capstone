CREATE TABLE archive_file_cleanup (
    filename TEXT PRIMARY KEY,
    queued_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    retired_at TIMESTAMPTZ,
    purged_at TIMESTAMPTZ
);
CREATE INDEX archive_file_cleanup_pending ON archive_file_cleanup(queued_at) WHERE purged_at IS NULL;

CREATE FUNCTION archive_attachment_names(project public.project_data) RETURNS SETOF TEXT
LANGUAGE sql IMMUTABLE STRICT SET search_path = pg_catalog, public AS $$
    SELECT DISTINCT regexp_replace(path, '^/docs/', '')
    FROM unnest(ARRAY[project.file_spk, project.file_spmk, project.file_ba, project.file_spektek,
                      project.file_rab, project.file_asb_drawing]) AS files(path)
    WHERE path ~ '^(/docs/)?[A-Za-z0-9][A-Za-z0-9._-]*\.[A-Za-z0-9]+$';
$$;

CREATE FUNCTION archive_attachment_lock() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
    PERFORM pg_advisory_xact_lock(478240, 2);
    RETURN NULL;
END;
$$;

CREATE FUNCTION archive_track_attachments() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE
    previous TEXT[] := ARRAY[]::TEXT[];
    current_files TEXT[] := ARRAY[]::TEXT[];
BEGIN
    IF TG_OP <> 'INSERT' THEN
        previous := ARRAY(SELECT public.archive_attachment_names(OLD));
    END IF;
    IF TG_OP <> 'DELETE' THEN
        current_files := ARRAY(SELECT public.archive_attachment_names(NEW));
        IF EXISTS (
            SELECT 1 FROM public.archive_file_cleanup q JOIN unnest(current_files) AS f(name)
                ON lower(q.filename) = lower(f.name)
            WHERE q.retired_at IS NOT NULL AND NOT (f.name = ANY(previous))
        ) THEN
            RAISE EXCEPTION 'Lampiran telah dihapus. Unggah kembali berkas tersebut.' USING ERRCODE = 'P0002';
        END IF;
    END IF;

    INSERT INTO public.archive_file_cleanup(filename)
    SELECT name FROM unnest(previous) AS f(name) WHERE NOT (name = ANY(current_files))
    ON CONFLICT DO NOTHING;
    RETURN NULL;
END;
$$;

CREATE TRIGGER project_attachment_write_lock
BEFORE INSERT OR UPDATE OR DELETE ON project_data
FOR EACH STATEMENT EXECUTE FUNCTION archive_attachment_lock();

CREATE TRIGGER project_attachment_changes
AFTER INSERT OR UPDATE OF file_spk, file_spmk, file_ba, file_spektek, file_rab, file_asb_drawing OR DELETE ON project_data
FOR EACH ROW EXECUTE FUNCTION archive_track_attachments();
