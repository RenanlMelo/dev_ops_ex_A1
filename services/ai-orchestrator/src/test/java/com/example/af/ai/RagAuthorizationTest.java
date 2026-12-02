package com.example.af.ai;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.vectorstore.SearchRequest;
import org.springframework.ai.vectorstore.VectorStore;

class RagAuthorizationTest {
    @Test void retrievalAlwaysFiltersOwnerAndPublicDocumentsAndDoesNotInventSources() {
        VectorStore vectors = mock(VectorStore.class);
        ChatClient.Builder builder = mock(ChatClient.Builder.class);
        ChatClient chat = mock(ChatClient.class);
        when(builder.build()).thenReturn(chat);
        when(vectors.similaritySearch(any(SearchRequest.class))).thenReturn(List.of());
        RagService rag = new RagService(vectors, builder);
        String owner = UUID.randomUUID().toString();
        var result = rag.recommend(new RagService.Request(owner, "Me recomende cursos", List.of(), List.of()));
        ArgumentCaptor<SearchRequest> request = ArgumentCaptor.forClass(SearchRequest.class);
        verify(vectors).similaritySearch(request.capture());
        String filter = request.getValue().getFilterExpression().toString();
        assertTrue(filter.contains(owner)); assertTrue(filter.contains("PUBLIC"));
        assertEquals(List.of(), result.get("sources"));
        verifyNoInteractions(chat);
    }
}
