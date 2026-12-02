package com.example.af.ai;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
public class ServiceAuthentication extends OncePerRequestFilter {
    private final byte[] secret;
    public ServiceAuthentication(@Value("${af.service-key:af-local-service-key}") String key) { secret = key.getBytes(StandardCharsets.UTF_8); }
    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain) throws ServletException, IOException {
        if (!request.getRequestURI().startsWith("/actuator/")) {
            String key = request.getHeader("X-AF-Service-Key");
            if (key == null || !MessageDigest.isEqual(secret, key.getBytes(StandardCharsets.UTF_8))) { response.sendError(403); return; }
        }
        chain.doFilter(request, response);
    }
}
