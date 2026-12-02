package com.example.devopsac1.af.internal;

import java.io.IOException;
import java.util.List;
import java.util.Map;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/af")
@ConditionalOnProperty(name = "af.enabled", havingValue = "true")
public class AfController {
    public record Login(@NotBlank @Size(max = 80) String username, @NotBlank @Size(max = 200) String password) { }
    public record Answers(Map<String, Integer> answers) { }
    public record Question(@NotBlank @Size(max = 2000) String question) { }
    public record Consent(List<String> scopes) { }
    public record Guidance(String consentId, @NotBlank @Size(max = 2000) String question, Boolean savePlan) { }
    private final AfIdentity identity;
    private final AfLearningService learning;
    private final AfAgentService agents;
    private final AfStudyPlanService plans;
    private final AfLearningConsentService consents;
    public AfController(AfIdentity identity, AfLearningService learning, AfAgentService agents,
                        AfStudyPlanService plans, AfLearningConsentService consents) {
        this.identity = identity; this.learning = learning; this.agents = agents;
        this.plans = plans; this.consents = consents;
    }
    private static AfIdentity.User user(HttpServletRequest request) { return (AfIdentity.User) request.getAttribute("af.user"); }
    @PostMapping("/login") Object login(@Valid @RequestBody Login body) { return identity.login(body.username(), body.password()); }
    @PostMapping("/logout") void logout(@RequestHeader("Authorization") String authorization) { identity.logout(authorization); }
    @GetMapping("/me") Object me(HttpServletRequest request) { return user(request); }
    @GetMapping("/courses") Object courses() { return learning.courses(); }
    @GetMapping("/questionnaires/current") Object questionnaire() { return learning.questionnaire(); }
    @PostMapping("/assessments") Object assess(HttpServletRequest request, @RequestBody Answers body) {
        if (body.answers() == null) { throw new AfException(400, "Responda todas as questões."); }
        return learning.assess(user(request), body.answers());
    }
    @GetMapping("/assessments") Object assessments(HttpServletRequest request) { return learning.assessments(user(request)); }
    @PostMapping("/agent-consents") Object consent(HttpServletRequest request, @RequestBody Consent body) { return consents.grant(user(request), body.scopes()); }
    @DeleteMapping("/agent-consents/{id}") void revoke(HttpServletRequest request, @PathVariable String id) { consents.revoke(user(request), id); }
    @PostMapping("/guidance") Object guidance(HttpServletRequest request, @RequestHeader("Authorization") String authorization, @Valid @RequestBody Guidance body) { return agents.guidance(user(request), authorization, body.consentId(), body.question(), Boolean.TRUE.equals(body.savePlan())); }
    @PostMapping("/tools/{tool}") Object tool(HttpServletRequest request, @PathVariable String tool, @RequestHeader("X-AF-Service-Key") String key, @RequestHeader("X-Consent-Id") String consent, @RequestHeader("X-Request-Id") String requestId, @RequestBody Map<String, Object> args) { return agents.tool(user(request), key, consent, requestId, tool, args); }
    @GetMapping("/study-plans") Object plans(HttpServletRequest request) { return plans.list(user(request)); }
    @GetMapping("/audit") Object audit(HttpServletRequest request) { return consents.audit(user(request)); }
    @ExceptionHandler(AfException.class) ResponseEntity<?> error(AfException error) { return ResponseEntity.status(error.status()).body(Map.of("message", error.getMessage())); }
    @ExceptionHandler(IOException.class) ResponseEntity<?> invalidDocument(IOException error) { return ResponseEntity.badRequest().body(Map.of("message", "Arquivo inválido ou PDF ilegível. Use PDF com texto ou TXT UTF-8.")); }
}
