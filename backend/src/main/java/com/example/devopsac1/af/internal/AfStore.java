package com.example.devopsac1.af.internal;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.ObjectMapper;

/** Tables owned by the business service; AI services never access them directly. */
@Repository
@ConditionalOnProperty(name = "af.enabled", havingValue = "true")
public class AfStore {
    private final JdbcTemplate jdbc;
    private final ObjectMapper json;

    public AfStore(JdbcTemplate jdbc, ObjectMapper json) {
        this.jdbc = jdbc;
        this.json = json;
        for (String ddl : List.of(
            "CREATE TABLE IF NOT EXISTS af_account (id VARCHAR(36) PRIMARY KEY, username VARCHAR(80) UNIQUE NOT NULL, name VARCHAR(120) NOT NULL, password VARCHAR(300) NOT NULL, role VARCHAR(20) NOT NULL, student_id BIGINT)",
            "CREATE TABLE IF NOT EXISTS af_session (token_hash VARCHAR(64) PRIMARY KEY, account_id VARCHAR(36) NOT NULL, expires_at BIGINT NOT NULL)",
            "CREATE TABLE IF NOT EXISTS af_assessment (id VARCHAR(36) PRIMARY KEY, owner_id VARCHAR(36) NOT NULL, scores TEXT NOT NULL, created_at BIGINT NOT NULL, classification TEXT)",
            "CREATE TABLE IF NOT EXISTS af_document (id VARCHAR(36) PRIMARY KEY, owner_id VARCHAR(36) NOT NULL, title VARCHAR(160) NOT NULL, visibility VARCHAR(20) NOT NULL, status VARCHAR(20) NOT NULL, content TEXT NOT NULL, created_at BIGINT NOT NULL)",
            "CREATE TABLE IF NOT EXISTS af_consent (id VARCHAR(36) PRIMARY KEY, owner_id VARCHAR(36) NOT NULL, scopes VARCHAR(300) NOT NULL, expires_at BIGINT NOT NULL, revoked BOOLEAN NOT NULL)",
            "CREATE TABLE IF NOT EXISTS af_plan (id VARCHAR(36) PRIMARY KEY, owner_id VARCHAR(36) NOT NULL, request_id VARCHAR(36) NOT NULL, content TEXT NOT NULL, created_at BIGINT NOT NULL, UNIQUE(owner_id, request_id))",
            "CREATE TABLE IF NOT EXISTS af_audit (id VARCHAR(36) PRIMARY KEY, owner_id VARCHAR(36) NOT NULL, tool VARCHAR(60) NOT NULL, outcome VARCHAR(30) NOT NULL, created_at BIGINT NOT NULL)",
            "ALTER TABLE af_audit ADD COLUMN IF NOT EXISTS request_id VARCHAR(36)",
            "CREATE TABLE IF NOT EXISTS af_training_job (id VARCHAR(36) PRIMARY KEY, owner_id VARCHAR(36) NOT NULL, status VARCHAR(30) NOT NULL, version INT NOT NULL, result TEXT, created_at BIGINT NOT NULL)",
            "CREATE TABLE IF NOT EXISTS af_outbox (id VARCHAR(36) PRIMARY KEY, payload TEXT NOT NULL, delivered BOOLEAN NOT NULL, created_at BIGINT NOT NULL)",
            "CREATE INDEX IF NOT EXISTS af_assessment_owner ON af_assessment(owner_id, created_at)",
            "CREATE INDEX IF NOT EXISTS af_outbox_pending ON af_outbox(delivered, created_at)")) {
            jdbc.execute(ddl);
        }
    }

    public JdbcTemplate jdbc() { return jdbc; }
    public String encode(Object value) { return json.writeValueAsString(value); }
    @SuppressWarnings("unchecked")
    public Map<String, Object> decode(String value) { return json.readValue(value, Map.class); }
    static String id() { return UUID.randomUUID().toString(); }
    static long now() { return Instant.now().toEpochMilli(); }

    public Map<String, Object> one(String sql, Object... args) {
        List<Map<String, Object>> rows = jdbc.queryForList(sql, args);
        if (rows.isEmpty()) { throw new AfException(404, "Registro não encontrado."); }
        // JDBC column casing differs between H2 and PostgreSQL.
        Map<String, Object> normalized = new java.util.LinkedHashMap<>();
        rows.getFirst().forEach((key, value) -> normalized.put(key.toLowerCase(java.util.Locale.ROOT), value));
        return normalized;
    }

    public List<Map<String, Object>> list(String sql, Object... args) {
        return jdbc.query(sql, (rs, index) -> {
            Map<String, Object> row = new java.util.LinkedHashMap<>();
            for (int c = 1; c <= rs.getMetaData().getColumnCount(); c++) {
                row.put(rs.getMetaData().getColumnLabel(c).toLowerCase(java.util.Locale.ROOT), rs.getObject(c));
            }
            return row;
        }, args);
    }
}
