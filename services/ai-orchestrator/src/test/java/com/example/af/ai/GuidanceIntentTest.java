package com.example.af.ai;

import static org.junit.jupiter.api.Assertions.*;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.web.client.RestClient;

class GuidanceIntentTest {
    @Test void readOnlyGuidanceCannotWriteEvenIfModelRequestsTheTool() {
        var context = new GuidanceService.Request("Bearer test", "consent", "request", "Dê orientação", false);
        var tools = new GuidanceService.LearnerTools(RestClient.create("http://unreachable.invalid"), context);
        assertTrue(tools.plan(List.of(1L), "Proposta").startsWith("Tool denied"));
        assertEquals(0, tools.calls.get());
        assertFalse(tools.saved);
    }
}
