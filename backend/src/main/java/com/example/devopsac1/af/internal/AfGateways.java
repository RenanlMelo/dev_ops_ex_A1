package com.example.devopsac1.af.internal;

import java.time.Duration;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

@Component
@ConditionalOnProperty(name = "af.enabled", havingValue = "true")
public class AfGateways {
    private final RestClient ml;
    private final RestClient ai;
    public AfGateways(@Value("${af.ml-url:http://localhost:18001}") String mlUrl,
                      @Value("${af.ai-url:http://localhost:18002}") String aiUrl,
                      @Value("${af.service-key:af-local-service-key}") String key) {
        ml = client(mlUrl, key, Duration.ofMillis(1500));
        ai = client(aiUrl, key, Duration.ofSeconds(180));
    }
    private static RestClient client(String base, String key, Duration timeout) {
        var http = java.net.http.HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(2)).build();
        var factory = new JdkClientHttpRequestFactory(http); factory.setReadTimeout(timeout);
        return RestClient.builder().baseUrl(base).defaultHeader("X-AF-Service-Key", key).requestFactory(factory).build();
    }
    @SuppressWarnings("unchecked")
    Map<String, Object> classify(Map<String, Object> scores) {
        try { return ml.post().uri("/classifications").body(Map.of("schemaVersion", 1, "scores", scores)).retrieve().body(Map.class); }
        catch (RestClientException e) { throw new AfException(503, "Classificador indisponível. Sua avaliação continua salva; tente novamente."); }
    }
    @SuppressWarnings("unchecked")
    Map<String, Object> ai(String path, Object payload) {
        try { return ai.post().uri(path).body(payload).retrieve().body(Map.class); }
        catch (RestClientException e) { throw new AfException(503, "Serviço de IA indisponível ou modelo ainda iniciando. Tente novamente."); }
    }
}
