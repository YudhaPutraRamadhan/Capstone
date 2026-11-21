\set ON_ERROR_STOP on
-- Run once as the PostgreSQL administrator, then rerun db:migrate as schema owner.
CREATE ROLE dpupkp_retention LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
\password dpupkp_retention
