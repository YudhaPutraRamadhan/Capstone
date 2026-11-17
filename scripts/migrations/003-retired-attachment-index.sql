CREATE INDEX archive_file_cleanup_retired_name
ON archive_file_cleanup(lower(filename))
WHERE retired_at IS NOT NULL;
