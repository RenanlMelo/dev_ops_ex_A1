package com.example.af.ai;

import java.util.Map;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
public class AiController {
    private final RagService rag;
    private final GuidanceService guidance;
    public AiController(RagService rag, GuidanceService guidance) { this.rag = rag; this.guidance = guidance; }
    @PostMapping("/documents") Object index(@Valid @RequestBody RagService.InputDocument document) { return rag.index(document); }
    @PostMapping("/recommendations") Object recommend(@Valid @RequestBody RagService.Request request) { return rag.recommend(request); }
    @PostMapping("/guidance") Object guide(@Valid @RequestBody GuidanceService.Request request) { return guidance.guide(request); }
    @ExceptionHandler({IllegalStateException.class, org.springframework.web.client.RestClientException.class}) ResponseEntity<?> unavailable(Exception error) {
        return ResponseEntity.status(503).body(Map.of("message", "Modelo indisponível ou resposta inválida. Tente novamente."));
    }
}
