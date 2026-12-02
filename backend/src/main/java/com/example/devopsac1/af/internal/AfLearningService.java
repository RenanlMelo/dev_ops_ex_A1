package com.example.devopsac1.af.internal;

import java.util.List;
import java.util.Map;
import com.example.devopsac1.curso.api.CourseCatalog;
import com.example.devopsac1.curso.api.CourseView;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;

@Service
@ConditionalOnProperty(name = "af.enabled", havingValue = "true")
public class AfLearningService {
    record Question(String id, String competence, String text, List<String> options) { }
    private static final List<Question> QUESTIONS = List.of(
        new Question("java-1", "java", "Qual recurso define um contrato implementado por classes?", List.of("Interface", "Variável local", "Comentário")),
        new Question("java-2", "java", "O que try-with-resources faz?", List.of("Cria threads", "Fecha recursos automaticamente", "Ignora exceções")),
        new Question("sql-1", "sql", "Como consultar registros sem duplicatas?", List.of("SELECT ALL", "DELETE", "SELECT DISTINCT")),
        new Question("sql-2", "sql", "Qual operação confirma uma transação?", List.of("COMMIT", "ROLLBACK", "SELECT")),
        new Question("devops-1", "devops", "Qual prática valida mudanças automaticamente a cada integração?", List.of("Backup mensal", "Integração contínua", "Publicação manual")),
        new Question("devops-2", "devops", "O que um healthcheck verifica?", List.of("Salário do usuário", "Código fonte", "Disponibilidade do serviço")));
    private static final int[] ANSWERS = {0, 1, 2, 0, 1, 2};
    private final AfStore store;
    private final AfGateways gateways;
    private final CourseCatalog courses;
    private final AfLearningConsentService consents;
    public AfLearningService(AfStore store, AfGateways gateways, CourseCatalog courses, AfLearningConsentService consents) {
        this.store = store; this.gateways = gateways; this.courses = courses; this.consents = consents;
    }

    List<Question> questionnaire() { return QUESTIONS; }
    List<CourseView> courses() { return courses.list(100); }

    Object delegatedRead(AfIdentity.User user, String consent, String requestId, String tool) {
        return consents.execute(user, consent, requestId, tool, () -> switch (tool) {
            case "read_assessments" -> assessments(user);
            case "list_courses" -> courses();
            default -> throw new AfException(403, "Ferramenta não autorizada.");
        });
    }

    Map<String, Object> assess(AfIdentity.User user, Map<String, Integer> answers) {
        if (answers.size() != QUESTIONS.size()) { throw new AfException(400, "Responda todas as seis questões."); }
        Map<String, Object> scores = new java.util.LinkedHashMap<>(Map.of("java", 0, "sql", 0, "devops", 0));
        for (int i = 0; i < QUESTIONS.size(); i++) {
            Question question = QUESTIONS.get(i);
            Integer answer = answers.get(question.id());
            if (answer == null || answer < 0 || answer > 2) { throw new AfException(400, "Alternativa inválida."); }
            if (answer == ANSWERS[i]) { scores.put(question.competence(), ((Number) scores.get(question.competence())).intValue() + 50); }
        }
        String id = AfStore.id();
        store.jdbc().update("INSERT INTO af_assessment (id, owner_id, scores, created_at) VALUES (?, ?, ?, ?)", id, user.id(), store.encode(scores), AfStore.now());
        return Map.of("id", id, "scores", scores);
    }

    List<Map<String, Object>> assessments(AfIdentity.User user) {
        return store.list("SELECT id, scores, created_at, classification FROM af_assessment WHERE owner_id=? ORDER BY created_at DESC LIMIT 100", user.id());
    }
    Map<String, Object> classify(AfIdentity.User user, String id, boolean persist) {
        Map<String, Object> row = store.one("SELECT scores FROM af_assessment WHERE id=? AND owner_id=?", id, user.id());
        Map<String, Object> result = gateways.classify(store.decode((String) row.get("scores")));
        if (persist) { store.jdbc().update("UPDATE af_assessment SET classification=? WHERE id=? AND owner_id=?", store.encode(result), id, user.id()); }
        return result;
    }
    Map<String, Object> recommendations(AfIdentity.User user, String question) {
        if (question == null || question.isBlank() || question.length() > 2000) { throw new AfException(400, "Informe uma pergunta de até 2.000 caracteres."); }
        return gateways.ai("/recommendations", Map.of("ownerId", user.id(), "question", question, "courses", courses(), "assessments", assessments(user)));
    }
}
