package com.autospot.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/**
 * Global CORS configuration.
 *
 * Allows all origins so the frontend served from any port (including the
 * Spring Boot static server on 8080) can call the /api/* endpoints.
 * Tighten the Access-Control-Allow-Origin header for production.
 */
@Configuration
public class CorsConfig {

    @Bean
    public jakarta.servlet.Filter corsFilter() {
        return new OncePerRequestFilter() {
            @Override
            protected void doFilterInternal(HttpServletRequest req,
                                            HttpServletResponse res,
                                            FilterChain chain)
                    throws ServletException, IOException {

                res.setHeader("Access-Control-Allow-Origin", "*");
                res.setHeader("Access-Control-Allow-Methods", "GET,POST,DELETE,PUT,OPTIONS");
                res.setHeader("Access-Control-Allow-Headers", "*");

                if ("OPTIONS".equalsIgnoreCase(req.getMethod())) {
                    res.setStatus(200);
                    return;
                }
                chain.doFilter(req, res);
            }
        };
    }
}
