package com.example.devopsac1.af.internal;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Supplier;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;

/** Learning owns permission to its resources; identity only authenticates the caller. */
@Service
@ConditionalOnProperty(name = "af.enabled", havingValue = "true")
public class AfLearningConsentService {
    static final Set<String> TOOLS = Set.of("read_assessments", "list_courses", "create_plan");
    private final AfStore store;
    public AfLearningConsentService(AfStore store) { this.store = store; }

    Map<String, Object> grant(AfIdentity.User user, List<String> scopes) {
        if (scopes == null || scopes.isEmpty() || !TOOLS.containsAll(scopes)) { throw new AfException(400, "Selecione ferramentas válidas para autorizar."); }
        String id = AfStore.id(); long expiry = AfStore.now() + 1_800_000L;
        store.jdbc().update("INSERT INTO af_consent VALUES (?, ?, ?, ?, false)", id, user.id(), String.join(",", scopes), expiry);
        return Map.of("id", id, "expiresAt", expiry, "scopes", scopes);
    }
    void revoke(AfIdentity.User user, String id) {
        store.jdbc().update("UPDATE af_consent SET revoked=true WHERE id=? AND owner_id=?", id, user.id());
    }
    void require(AfIdentity.User user, String id, String tool) {
        Map<String, Object> row;
        try { row = store.one("SELECT * FROM af_consent WHERE id=? AND owner_id=? AND revoked=false AND expires_at>?", id, user.id(), AfStore.now()); }
        catch (AfException e) { throw new AfException(403, "Consentimento ausente, expirado ou revogado."); }
        if (tool != null && (!TOOLS.contains(tool) || !List.of(((String) row.get("scopes")).split(",")).contains(tool))) {
            throw new AfException(403, "Ferramenta fora do consentimento.");
        }
    }
    <T> T execute(AfIdentity.User user, String consent, String requestId, String tool, Supplier<T> action) {
        try {
            require(user, consent, tool);
            T result = action.get();
            audit(user, tool, "ALLOWED", requestId); return result;
        } catch (AfException e) { audit(user, tool, "DENIED", requestId); throw e; }
    }
    private void audit(AfIdentity.User user, String tool, String outcome, String requestId) {
        store.jdbc().update("INSERT INTO af_audit (id, owner_id, tool, outcome, created_at, request_id) VALUES (?, ?, ?, ?, ?, ?)", AfStore.id(), user.id(), tool, outcome, AfStore.now(), requestId);
    }
    List<Map<String, Object>> audit(AfIdentity.User user) {
        return store.list("SELECT tool, outcome, created_at, request_id FROM af_audit WHERE owner_id=? ORDER BY created_at DESC LIMIT 100", user.id());
    }
}
