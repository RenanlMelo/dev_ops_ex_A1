#!/bin/sh
set -eu
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres \
  --set=core_password="$AF_CORE_PASSWORD" --set=ai_password="$AF_AI_PASSWORD" <<'SQL'
CREATE ROLE af_core LOGIN PASSWORD :'core_password';
CREATE ROLE af_ai LOGIN PASSWORD :'ai_password';
CREATE DATABASE af_core OWNER af_core;
CREATE DATABASE af_ai OWNER af_ai;
REVOKE CONNECT ON DATABASE af_core FROM PUBLIC;
REVOKE CONNECT ON DATABASE af_ai FROM PUBLIC;
GRANT CONNECT ON DATABASE af_core TO af_core;
GRANT CONNECT ON DATABASE af_ai TO af_ai;
SQL
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname af_ai <<'SQL'
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS hstore;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
SQL
