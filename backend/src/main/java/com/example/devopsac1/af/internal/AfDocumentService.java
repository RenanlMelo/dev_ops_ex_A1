package com.example.devopsac1.af.internal;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.text.PDFTextStripper;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

@Service
@ConditionalOnProperty(name = "af.enabled", havingValue = "true")
public class AfDocumentService {
    private final AfStore store;
    private final AfGateways gateways;
    public AfDocumentService(AfStore store, AfGateways gateways) { this.store = store; this.gateways = gateways; }
    List<Map<String, Object>> list(AfIdentity.User user) {
        return store.list("SELECT id, title, visibility, status, created_at FROM af_document WHERE owner_id=? OR visibility='PUBLIC' ORDER BY created_at DESC LIMIT 100", user.id());
    }
    Map<String, Object> upload(AfIdentity.User user, String title, String visibility, MultipartFile file) throws IOException {
        if (title == null || title.isBlank() || title.length() > 160 || file.isEmpty() || file.getSize() > 10_000_000) { throw new AfException(400, "Título obrigatório; arquivo TXT/PDF deve ter até 10 MB."); }
        if (!List.of("PRIVATE", "PUBLIC").contains(visibility)) { throw new AfException(400, "Visibilidade inválida."); }
        if ("PUBLIC".equals(visibility)) { user.admin(); }
        byte[] bytes = file.getBytes();
        String text;
        if (new String(bytes, 0, Math.min(bytes.length, 5), StandardCharsets.US_ASCII).equals("%PDF-")) {
            try (var document = Loader.loadPDF(bytes)) { text = new PDFTextStripper().getText(document); }
        } else if (file.getOriginalFilename() != null && file.getOriginalFilename().toLowerCase(java.util.Locale.ROOT).endsWith(".txt")) {
            text = new String(bytes, StandardCharsets.UTF_8);
        } else { throw new AfException(400, "Use PDF com texto ou TXT UTF-8."); }
        if (text.isBlank() || text.length() > 200_000 || text.indexOf('\0') >= 0) { throw new AfException(400, "Documento sem texto ou acima de 200.000 caracteres."); }
        String id = AfStore.id();
        store.jdbc().update("INSERT INTO af_document VALUES (?, ?, ?, ?, 'PENDING', ?, ?)", id, user.id(), title, visibility, text, AfStore.now());
        // Metadata/content are durable even while the indexer or Ollama is unavailable.
        return index(user, id);
    }
    Map<String, Object> index(AfIdentity.User user, String id) {
        Map<String, Object> row = store.one("SELECT * FROM af_document WHERE id=? AND owner_id=?", id, user.id());
        String status = "INDEXED";
        try {
            gateways.ai("/documents", Map.of("id", id, "ownerId", user.id(), "title", row.get("title"), "visibility", row.get("visibility"), "text", row.get("content")));
        } catch (AfException e) { status = "PENDING"; }
        store.jdbc().update("UPDATE af_document SET status=? WHERE id=?", status, id);
        return Map.of("id", id, "status", status);
    }
}
