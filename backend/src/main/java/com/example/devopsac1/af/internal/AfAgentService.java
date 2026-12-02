package com.example.devopsac1.af.internal;

import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;

/** Coordinates AI calls; resource owners authorize every delegated operation. */
@Service
@ConditionalOnProperty(name = "af.enabled", havingValue = "true")
public class AfAgentService {
    private final AfLearningService learning;
    private final AfStudyPlanService plans;
    private final AfLearningConsentService consents;
    private final AfGateways gateways;
    private final String serviceKey;
    public AfAgentService(AfLearningService learning, AfStudyPlanService plans, AfLearningConsentService consents,
                          AfGateways gateways, @Value("${af.service-key:af-local-service-key}") String serviceKey) {
        this.learning = learning; this.plans = plans; this.consents = consents;
        this.gateways = gateways; this.serviceKey = serviceKey;
    }
    Map<String, Object> guidance(AfIdentity.User user, String authorization, String consent, String question, boolean savePlan) {
        consents.require(user, consent, null);
        if (savePlan) { for (String tool : AfLearningConsentService.TOOLS) { consents.require(user, consent, tool); } }
        if (question == null || question.isBlank() || question.length() > 2000) { throw new AfException(400, "Informe uma solicitação de até 2.000 caracteres."); }
        return gateways.ai("/guidance", Map.of("authorization", authorization, "consentId", consent, "requestId", AfStore.id(), "question", question, "savePlan", savePlan));
    }
    Object tool(AfIdentity.User user, String key, String consent, String requestId, String tool, Map<String, Object> args) {
        if (!java.security.MessageDigest.isEqual(serviceKey.getBytes(java.nio.charset.StandardCharsets.UTF_8), key.getBytes(java.nio.charset.StandardCharsets.UTF_8))) { throw new AfException(403, "Serviço não autorizado."); }
        if ("create_plan".equals(tool)) { return plans.create(user, consent, requestId, args); }
        return learning.delegatedRead(user, consent, requestId, tool);
    }
}
