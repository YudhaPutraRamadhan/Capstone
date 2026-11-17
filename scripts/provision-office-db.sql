-- Run once with psql as the PostgreSQL administrator on the office cluster.
\set ON_ERROR_STOP on
CREATE ROLE dpupkp_owner LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
CREATE ROLE dpupkp_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
\password dpupkp_owner
\password dpupkp_app
CREATE DATABASE dpupkp OWNER dpupkp_owner;
REVOKE CONNECT, TEMPORARY ON DATABASE dpupkp FROM PUBLIC;
GRANT CONNECT ON DATABASE dpupkp TO dpupkp_app;
