package com.github.ferigeek.sarv.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.List;
import java.util.Optional;

@Slf4j
@Service
public class FeedCacheService {

    private static final String VERSION_KEY = "sarv:feed:version";

    private final StringRedisTemplate redis;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final Duration ttl;
    private final Counter hits;
    private final Counter misses;
    private final Counter failures;

    public FeedCacheService(
            StringRedisTemplate redis,
            MeterRegistry meterRegistry,
            @Value("${feed.cache.ttl-seconds:15}") long ttlSeconds) {
        this.redis = redis;
        this.ttl = Duration.ofSeconds(Math.max(ttlSeconds, 1));
        this.hits = meterRegistry.counter("sarv.feed.cache", "result", "hit");
        this.misses = meterRegistry.counter("sarv.feed.cache", "result", "miss");
        this.failures = meterRegistry.counter("sarv.feed.cache", "result", "error");
    }

    public Optional<CachedFeed> get(String feedKey) {
        try {
            String version = currentVersion();
            String value = redis.opsForValue().get(key(version, feedKey));
            if (value == null) {
                misses.increment();
                return Optional.empty();
            }
            hits.increment();
            return Optional.of(objectMapper.readValue(value, CachedFeed.class));
        } catch (Exception ex) {
            failures.increment();
            log.warn("Feed cache read failed; serving from database: {}", ex.toString());
            return Optional.empty();
        }
    }

    public void put(String feedKey, List<Long> ids, long total) {
        try {
            String version = currentVersion();
            redis.opsForValue().set(
                    key(version, feedKey),
                    objectMapper.writeValueAsString(new CachedFeed(ids, total)),
                    ttl);
        } catch (JsonProcessingException ex) {
            failures.increment();
            log.warn("Feed cache serialization failed: {}", ex.toString());
        } catch (Exception ex) {
            failures.increment();
            log.warn("Feed cache write failed: {}", ex.toString());
        }
    }

    public void invalidate() {
        try {
            redis.opsForValue().increment(VERSION_KEY);
        } catch (Exception ex) {
            failures.increment();
            log.warn("Feed cache invalidation failed: {}", ex.toString());
        }
    }

    private String currentVersion() {
        String version = redis.opsForValue().get(VERSION_KEY);
        if (version != null) {
            return version;
        }
        redis.opsForValue().setIfAbsent(VERSION_KEY, "1");
        return Optional.ofNullable(redis.opsForValue().get(VERSION_KEY))
                .orElse("1");
    }

    private String key(String version, String feedKey) {
        return "sarv:feed:v" + version + ":" + feedKey;
    }

    public record CachedFeed(List<Long> ids, long total) {
    }
}
