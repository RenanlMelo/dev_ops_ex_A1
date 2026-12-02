package com.example.devopsac1.af.internal;

import java.util.List;
import java.util.Map;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@ConditionalOnProperty(name = "af.enabled", havingValue = "true")
public class AfTrainingService {
    private final AfStore store;
    public AfTrainingService(AfStore store) { this.store = store; }
    @Transactional
    public Map<String, Object> create(AfIdentity.User user) {
        user.admin(); String jobId = AfStore.id(); String eventId = AfStore.id();
        store.jdbc().update("INSERT INTO af_training_job (id, owner_id, status, version, created_at) VALUES (?, ?, 'QUEUED', 0, ?)", jobId, user.id(), AfStore.now());
        store.jdbc().update("INSERT INTO af_outbox VALUES (?, ?, false, ?)", eventId, store.encode(Map.of("eventId", eventId, "jobId", jobId, "schemaVersion", 1, "datasetVersion", "synthetic-v1")), AfStore.now());
        return Map.of("id", jobId, "status", "QUEUED");
    }
    List<Map<String, Object>> jobs(AfIdentity.User user) { user.admin(); return store.list("SELECT * FROM af_training_job WHERE owner_id=? ORDER BY created_at DESC LIMIT 100", user.id()); }
    Map<String, Object> job(AfIdentity.User user, String id) { user.admin(); return store.one("SELECT * FROM af_training_job WHERE id=? AND owner_id=?", id, user.id()); }

    @Transactional
    public void result(Map<String, Object> event) {
        String status = String.valueOf(event.get("status"));
        if (!List.of("RUNNING", "SUCCEEDED", "FAILED").contains(status) || !(event.get("version") instanceof Number version)) { throw new IllegalArgumentException("Invalid training result"); }
        // Atomic monotonic update handles duplicate/out-of-order Rabbit deliveries across replicas.
        store.jdbc().update("UPDATE af_training_job SET status=?, version=?, result=? WHERE id=? AND version<? AND status NOT IN ('SUCCEEDED', 'FAILED')", status, version.intValue(), store.encode(event), event.get("jobId"), version.intValue());
    }
}
