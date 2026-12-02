package com.example.devopsac1.af.internal;

import com.example.devopsac1.curso.api.CourseCatalog;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;

/** Plans belong to learning. AI proposes content; learning authorizes and persists it. */
@Service
@ConditionalOnProperty(name = "af.enabled", havingValue = "true")
public class AfStudyPlanService {
    private final AfStore store;
    private final CourseCatalog courses;
    private final AfLearningConsentService consents;
    public AfStudyPlanService(AfStore store, CourseCatalog courses, AfLearningConsentService consents) {
        this.store = store; this.courses = courses; this.consents = consents;
    }
    Map<String, Object> create(AfIdentity.User user, String consent, String requestId, Map<String, Object> args) {
        return consents.execute(user, consent, requestId, "create_plan", () -> persist(user, requestId, args));
    }
    private Map<String, Object> persist(AfIdentity.User user, String requestId, Map<String, Object> args) {
        try { java.util.UUID.fromString(requestId); } catch (RuntimeException e) { throw new AfException(400, "Identificador inválido."); }
        List<Map<String, Object>> existing = store.list("SELECT id, content FROM af_plan WHERE owner_id=? AND request_id=?", user.id(), requestId);
        if (!existing.isEmpty()) { return existing.getFirst(); }
        Object raw = args.get("courseIds");
        if (!(raw instanceof List<?> ids) || ids.isEmpty() || ids.size() > 5) { throw new AfException(400, "Selecione de um a cinco cursos."); }
        var catalog = courses.list(100);
        Set<Long> valid = catalog.stream().map(com.example.devopsac1.curso.api.CourseView::id).collect(java.util.stream.Collectors.toSet());
        for (Object item : ids) { if (!(item instanceof Number number) || number.doubleValue() != number.longValue() || !valid.contains(number.longValue())) { throw new AfException(400, "Curso inexistente ou identificador inválido."); } }
        List<Long> courseIds = ids.stream().map(item -> ((Number) item).longValue()).distinct().toList();
        var selectedCourses = catalog.stream().filter(course -> courseIds.contains(course.id())).toList();
        String description = String.valueOf(args.getOrDefault("description", "Plano de estudos"));
        if (description.length() > 6000) { throw new AfException(400, "Plano muito extenso."); }
        String id = AfStore.id();
        String content = store.encode(Map.of("courseIds", courseIds, "courses", selectedCourses, "description", description));
        try { store.jdbc().update("INSERT INTO af_plan VALUES (?, ?, ?, ?, ?)", id, user.id(), requestId, content, AfStore.now()); }
        catch (org.springframework.dao.DuplicateKeyException e) { return store.one("SELECT id, content FROM af_plan WHERE owner_id=? AND request_id=?", user.id(), requestId); }
        return Map.of("id", id, "content", content);
    }
    List<Map<String, Object>> list(AfIdentity.User user) {
        return store.list("SELECT id, content, created_at FROM af_plan WHERE owner_id=? ORDER BY created_at DESC LIMIT 100", user.id());
    }
}
