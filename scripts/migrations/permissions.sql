-- Run as the schema owner after migration or restore.
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM dpupkp_app;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM dpupkp_app;
GRANT USAGE ON SCHEMA public TO dpupkp_app;

GRANT SELECT ON roles TO dpupkp_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON divisions, users, project_data, feedbacks TO dpupkp_app;
GRANT SELECT, INSERT ON guest_books, activity_logs TO dpupkp_app;
GRANT INSERT ON site_access_logs TO dpupkp_app;
GRANT SELECT, INSERT, UPDATE ON archive_file_cleanup TO dpupkp_app;
GRANT USAGE ON SEQUENCE divisions_id_seq, users_id_seq, project_data_id_seq, feedbacks_id_seq,
    guest_books_id_seq, activity_logs_id_seq, site_access_logs_id_seq TO dpupkp_app;

-- Give access to the application connection only. End-user RBAC stays in the API.
DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY['roles','divisions','users','project_data','feedbacks',
                                'site_access_logs','guest_books','activity_logs','archive_file_cleanup']
    LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
        EXECUTE format('DROP POLICY IF EXISTS dpupkp_app_access ON public.%I', tbl);
        EXECUTE format('CREATE POLICY dpupkp_app_access ON public.%I TO dpupkp_app USING (true) WITH CHECK (true)', tbl);
    END LOOP;
END;
$$;
