package com.example.devopsac1.af.internal;

import java.io.IOException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import tools.jackson.databind.ObjectMapper;

@Component
@Order(1)
@ConditionalOnProperty(name = "af.enabled", havingValue = "true")
public class AfSecurityFilter extends OncePerRequestFilter {
    private final AfIdentity identity;
    private final ObjectMapper json;
    private final boolean protectLegacy;
    public AfSecurityFilter(AfIdentity identity, ObjectMapper json, @Value("${af.protect-legacy:false}") boolean protectLegacy) {
        this.identity = identity; this.json = json; this.protectLegacy = protectLegacy;
    }
    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain) throws ServletException, IOException {
        String path = request.getRequestURI();
        boolean af = path.startsWith("/af/");
        boolean legacy = protectLegacy && (path.startsWith("/students") || path.startsWith("/courses") || path.startsWith("/enrollments") || path.startsWith("/ranking") || path.startsWith("/rewards") || path.equals("/learning-space"));
        if ((af && !path.equals("/af/login")) || legacy) {
            try {
                AfIdentity.User user = identity.authenticate(request.getHeader("Authorization"));
                if (legacy) { user.admin(); }
                request.setAttribute("af.user", user);
            } catch (AfException e) {
                response.setStatus(e.status()); response.setContentType("application/json;charset=UTF-8");
                response.getWriter().write(json.writeValueAsString(java.util.Map.of("message", e.getMessage())));
                return;
            }
        }
        chain.doFilter(request, response);
    }
}
