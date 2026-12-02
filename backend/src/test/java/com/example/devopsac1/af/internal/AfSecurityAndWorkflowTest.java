package com.example.devopsac1.af.internal;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import java.util.List;
import java.util.Map;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest(properties = {"af.enabled=true", "af.protect-legacy=true", "af.messaging-enabled=false", "af.demo-enabled=false"})
@AutoConfigureMockMvc
@Transactional
class AfSecurityAndWorkflowTest {
    @Autowired MockMvc mvc;
    @Autowired AfStore store;
    @Autowired AfAgentService agents;
    @Autowired AfLearningConsentService consents;
    @Autowired AfStudyPlanService plans;
    @Autowired AfLearningService learning;
    @Autowired AfTrainingService training;
    @MockitoBean AfGateways gateways;
    @Autowired com.example.devopsac1.curso.api.CourseCommand courseCommand;
    private AfIdentity.User learner;
    private String token;
    @BeforeEach void login() throws Exception {
        learner = new AfIdentity.User(AfStore.id(), "test-learner", "Learner", "LEARNER", null);
        store.jdbc().update("INSERT INTO af_account VALUES (?, ?, ?, ?, ?, null)", learner.id(), learner.username(), learner.name(), AfIdentity.hash("secret"), learner.role());
        String response = mvc.perform(post("/af/login").contentType(MediaType.APPLICATION_JSON).content("{\"username\":\"test-learner\",\"password\":\"secret\"}"))
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        token = "Bearer " + JsonPath.read(response, "$.token");
    }
    @Test void requiresIdentityAndProtectsLegacyPersonalData() throws Exception {
        mvc.perform(get("/af/assessments")).andExpect(status().isUnauthorized());
        mvc.perform(get("/students").header("Authorization", token)).andExpect(status().isForbidden());
        String consent = (String) consents.grant(learner, List.of("read_assessments")).get("id");
        consents.revoke(learner, consent);
        mvc.perform(post("/af/guidance").header("Authorization", token).contentType(MediaType.APPLICATION_JSON)
            .content("{\"consentId\":\"" + consent + "\",\"question\":\"Oriente meus estudos\"}"))
            .andExpect(status().isForbidden());
        mvc.perform(post("/af/logout").header("Authorization", token)).andExpect(status().isOk());
        mvc.perform(get("/af/me").header("Authorization", token)).andExpect(status().isUnauthorized());
    }
    @Test void serverScoresAnswersAndDoesNotExposeOtherUsersAssessment() throws Exception {
        String response = mvc.perform(post("/af/assessments").header("Authorization", token).contentType(MediaType.APPLICATION_JSON)
            .content("{\"answers\":{\"java-1\":0,\"java-2\":1,\"sql-1\":2,\"sql-2\":0,\"devops-1\":1,\"devops-2\":2}}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.scores.java").value(100)).andReturn().getResponse().getContentAsString();
        String id = JsonPath.read(response, "$.id");
        when(gateways.classify(anyMap())).thenThrow(new AfException(503, "unavailable"));
        mvc.perform(post("/af/assessments/" + id + "/classification").header("Authorization", token)).andExpect(status().isServiceUnavailable());
        assertEquals(1, store.jdbc().queryForObject("SELECT COUNT(*) FROM af_assessment WHERE id=?", Integer.class, id));
        store.jdbc().update("UPDATE af_assessment SET owner_id=? WHERE id=?", AfStore.id(), id);
        mvc.perform(get("/af/assessments/" + id + "/classification").header("Authorization", token)).andExpect(status().isNotFound());
    }
    @Test void everyToolChecksScopesRevocationAndAudit() {
        String consent = (String) consents.grant(learner, List.of("read_assessments")).get("id");
        assertNotNull(agents.tool(learner, "af-local-service-key", consent, AfStore.id(), "read_assessments", Map.of()));
        assertEquals(403, assertThrows(AfException.class, () -> agents.tool(learner, "af-local-service-key", consent, AfStore.id(), "create_plan", Map.of())).status());
        consents.revoke(learner, consent);
        assertEquals(403, assertThrows(AfException.class, () -> agents.tool(learner, "af-local-service-key", consent, AfStore.id(), "read_assessments", Map.of())).status());
        assertEquals(2, store.jdbc().queryForObject("SELECT COUNT(*) FROM af_audit WHERE owner_id=? AND outcome='DENIED'", Integer.class, learner.id()));
    }
    @Test void expiredOrForeignConsentCannotBeUsed() {
        String consent = (String) consents.grant(learner, List.of("list_courses")).get("id");
        var other = new AfIdentity.User(AfStore.id(), "other", "Other", "LEARNER", null);
        assertThrows(AfException.class, () -> agents.tool(other, "af-local-service-key", consent, AfStore.id(), "list_courses", Map.of()));
        store.jdbc().update("UPDATE af_consent SET expires_at=0 WHERE id=?", consent);
        assertThrows(AfException.class, () -> agents.tool(learner, "af-local-service-key", consent, AfStore.id(), "list_courses", Map.of()));
    }
    @Test void savingPlanRequiresScopeUsesRealCoursesAndIsIdempotent() {
        Long courseId = courseCommand.create("Curso para plano AF").id();
        String consent = (String) consents.grant(learner, List.of("create_plan")).get("id");
        String request = AfStore.id();
        Map<String, Object> arguments = Map.of("courseIds", List.of(courseId), "description", "Estudar o curso selecionado");
        Object first = agents.tool(learner, "af-local-service-key", consent, request, "create_plan", arguments);
        Object second = agents.tool(learner, "af-local-service-key", consent, request, "create_plan", arguments);
        assertEquals(first, second);
        assertEquals(1, store.jdbc().queryForObject("SELECT COUNT(*) FROM af_plan WHERE owner_id=?", Integer.class, learner.id()));
        var saved = store.one("SELECT content FROM af_plan WHERE owner_id=?", learner.id());
        var content = store.decode((String) saved.get("content"));
        var courses = (List<?>) content.get("courses");
        assertEquals("Curso para plano AF", ((Map<?, ?>) courses.getFirst()).get("name"));
        assertThrows(AfException.class, () -> agents.tool(learner, "af-local-service-key", consent, AfStore.id(), "create_plan", Map.of("courseIds", List.of(-1L))));
        assertThrows(AfException.class, () -> agents.tool(learner, "af-local-service-key", consent, AfStore.id(), "create_plan", Map.of("courseIds", List.of(courseId + 0.5))));
    }
    @Test void trainingAcceptsWithoutMlAndResultsNeverRegress() {
        var admin = new AfIdentity.User(learner.id(), learner.username(), learner.name(), "ADMIN", null);
        String id = (String) training.create(admin).get("id");
        assertEquals(1, store.jdbc().queryForObject("SELECT COUNT(*) FROM af_outbox WHERE delivered=false", Integer.class));
        training.result(Map.of("jobId", id, "status", "SUCCEEDED", "version", 2));
        training.result(Map.of("jobId", id, "status", "RUNNING", "version", 1));
        training.result(Map.of("jobId", id, "status", "SUCCEEDED", "version", 2));
        assertEquals("SUCCEEDED", training.job(admin, id).get("status"));
        assertThrows(AfException.class, () -> training.create(learner));
    }

    @Test void learningProtectsPlansEvenWhenTheAgentAdapterIsBypassed() {
        Long course = courseCommand.create("Plano autorizado por Aprendizagem").id();
        var arguments = Map.<String, Object>of("courseIds", List.of(course), "description", "Proposta da IA");
        String readOnly = (String) consents.grant(learner, List.of("read_assessments")).get("id");
        assertEquals(403, assertThrows(AfException.class, () -> plans.create(learner, readOnly, AfStore.id(), arguments)).status());
        assertNotNull(learning.delegatedRead(learner, readOnly, AfStore.id(), "read_assessments"));

        String write = (String) consents.grant(learner, List.of("create_plan")).get("id");
        String request = AfStore.id();
        plans.create(learner, write, request, arguments);
        assertEquals(1, plans.list(learner).size());
        var other = new AfIdentity.User(AfStore.id(), "other", "Other", "LEARNER", null);
        assertTrue(plans.list(other).isEmpty());
        assertEquals(403, assertThrows(AfException.class, () -> plans.create(other, write, request, arguments)).status());
        consents.revoke(learner, write);
        assertEquals(403, assertThrows(AfException.class, () -> plans.create(learner, write, request, arguments)).status());
        assertEquals(1, plans.list(learner).size());
    }
}
