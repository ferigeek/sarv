package com.github.ferigeek.sarv.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.jspecify.annotations.NonNull;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Duration;
import java.util.List;

@Slf4j
@Component
@ConditionalOnProperty(
        name = "rate-limit.enabled",
        havingValue = "true",
        matchIfMissing = true)
public class RateLimitFilter extends OncePerRequestFilter {

    private static final Duration WINDOW = Duration.ofMinutes(1);

    private final StringRedisTemplate redis;
    private final List<Rule> rules;

    public RateLimitFilter(
            StringRedisTemplate redis,
            @Value("${rate-limit.login-per-minute:10}") long loginLimit,
            @Value("${rate-limit.register-per-minute:5}") long registerLimit,
            @Value("${rate-limit.upload-per-minute:20}") long uploadLimit) {
        this.redis = redis;
        this.rules = List.of(
                new Rule("/api/auth/login", "login", loginLimit),
                new Rule("/api/auth/register", "register", registerLimit),
                new Rule("/api/media", "upload", uploadLimit)
        );
    }

    @Override
    protected void doFilterInternal(
            @NonNull HttpServletRequest request,
            @NonNull HttpServletResponse response,
            @NonNull FilterChain filterChain)
            throws ServletException, IOException {
        if (!"POST".equals(request.getMethod())) {
            filterChain.doFilter(request, response);
            return;
        }

        Rule rule = rules.stream()
                .filter(candidate -> candidate.path().equals(request.getRequestURI()))
                .findFirst()
                .orElse(null);
        if (rule == null) {
            filterChain.doFilter(request, response);
            return;
        }

        try {
            String key = "sarv:rate:%s:%s".formatted(rule.name(), request.getRemoteAddr());
            Long count = redis.opsForValue().increment(key);
            if (count != null && count == 1L) {
                redis.expire(key, WINDOW);
            }
            if (count != null && count > rule.limit()) {
                response.setStatus(429);
                response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
                response.setHeader("Retry-After", "60");
                response.getWriter().write("""
                        {"status":429,"title":"Too Many Requests","detail":"Rate limit exceeded. Try again later."}
                        """);
                return;
            }
        } catch (RuntimeException ex) {
            log.warn("Rate limiter unavailable; allowing request: {}", ex.toString());
        }

        filterChain.doFilter(request, response);
    }

    private record Rule(String path, String name, long limit) {
    }
}
