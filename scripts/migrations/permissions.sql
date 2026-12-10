-- Run as the schema owner after migration or restore.
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM dpupkp_app;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM dpupkp_app;
GRANT USAGE ON SCHEMA public TO dpupkp_app;

GRANT SELECT ON roles TO dpupkp_app;
GRANT SELECT ON archive_classifications TO dpupkp_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON divisions, users, project_data, feedbacks, project_news TO dpupkp_app;
GRANT SELECT, INSERT ON guest_books, activity_logs TO dpupkp_app;
GRANT INSERT ON site_access_logs TO dpupkp_app;
GRANT SELECT, INSERT, UPDATE ON archive_file_cleanup TO dpupkp_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON auth_rate_limits TO dpupkp_app;
GRANT SELECT, INSERT, DELETE ON auth_session_revocations TO dpupkp_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON archive_pending_uploads TO dpupkp_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON guest_visit_windows TO dpupkp_app;
GRANT SELECT ON audit_archive_receipts TO dpupkp_app;
GRANT USAGE ON SEQUENCE divisions_id_seq, users_id_seq, project_data_id_seq, feedbacks_id_seq,
    guest_books_id_seq, activity_logs_id_seq, site_access_logs_id_seq, project_news_id_seq TO dpupkp_app;

-- Give access to the application connection only. End-user RBAC stays in the API.
DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY['roles','divisions','users','project_data','feedbacks',
                                'site_access_logs','guest_books','activity_logs','archive_file_cleanup','auth_rate_limits',
                                'auth_session_revocations','archive_pending_uploads','guest_visit_windows','audit_archive_receipts','project_news','archive_classifications']
    LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
        EXECUTE format('DROP POLICY IF EXISTS dpupkp_app_access ON public.%I', tbl);
        EXECUTE format('CREATE POLICY dpupkp_app_access ON public.%I TO dpupkp_app USING (true) WITH CHECK (true)', tbl);
    END LOOP;
END;
$$;

-- Optional scheduled-maintenance account, provisioned separately by the DBA.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'dpupkp_retention') THEN
        GRANT USAGE ON SCHEMA public TO dpupkp_retention;
        GRANT SELECT, DELETE ON activity_logs TO dpupkp_retention;
        GRANT SELECT ON guest_books, site_access_logs, audit_archive_receipts TO dpupkp_retention;
        GRANT UPDATE (user_id, user_name, user_role, division_name, entity_id, description, ip_address) ON activity_logs TO dpupkp_retention;
        GRANT UPDATE (nama, alamat, no_telp, keperluan, ip_address, user_agent, anonymized_at) ON guest_books TO dpupkp_retention;
        GRANT UPDATE (ip_hash, user_agent, user_id) ON site_access_logs TO dpupkp_retention;
        GRANT INSERT ON audit_archive_receipts TO dpupkp_retention;
        GRANT UPDATE (purge_started_at, purged_at) ON audit_archive_receipts TO dpupkp_retention;
        DROP POLICY IF EXISTS dpupkp_retention_access ON activity_logs;
        CREATE POLICY dpupkp_retention_access ON activity_logs TO dpupkp_retention USING (NOT retention_hold) WITH CHECK (NOT retention_hold);
        DROP POLICY IF EXISTS dpupkp_retention_access ON guest_books;
        CREATE POLICY dpupkp_retention_access ON guest_books TO dpupkp_retention USING (NOT retention_hold) WITH CHECK (NOT retention_hold);
        DROP POLICY IF EXISTS dpupkp_retention_access ON audit_archive_receipts;
        CREATE POLICY dpupkp_retention_access ON audit_archive_receipts TO dpupkp_retention USING (NOT retention_hold) WITH CHECK (NOT retention_hold);
        DROP POLICY IF EXISTS dpupkp_retention_access ON site_access_logs;
        CREATE POLICY dpupkp_retention_access ON site_access_logs TO dpupkp_retention USING (true) WITH CHECK (true);
    END IF;
END;
$$;
