package com.github.ferigeek.sarv.service;

import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

import java.time.Duration;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class FeedCacheServiceTest {

    @Mock
    private StringRedisTemplate redis;
    @Mock
    private ValueOperations<String, String> values;

    private FeedCacheService cache;

    @BeforeEach
    void setUp() {
        cache = new FeedCacheService(
                redis,
                new SimpleMeterRegistry(),
                15);
    }

    @Test
    @DisplayName("should deserialize a versioned cache hit")
    void shouldReadHit() {
        when(redis.opsForValue()).thenReturn(values);
        when(values.get("sarv:feed:version")).thenReturn("3");
        when(values.get("sarv:feed:v3:following:1:20"))
                .thenReturn("{\"ids\":[4,2],\"total\":8}");

        Optional<FeedCacheService.CachedFeed> result =
                cache.get("following:1:20");

        assertThat(result).isPresent();
        assertThat(result.orElseThrow().ids()).containsExactly(4L, 2L);
        assertThat(result.orElseThrow().total()).isEqualTo(8L);
    }

    @Test
    @DisplayName("should store with a TTL under the current version")
    void shouldWriteWithTtl() throws Exception {
        when(redis.opsForValue()).thenReturn(values);
        when(values.get("sarv:feed:version")).thenReturn("1");

        cache.put("chronological:0:20", List.of(9L), 1);

        verify(values).set(
                eq("sarv:feed:v1:chronological:0:20"),
                eq("{\"ids\":[9],\"total\":1}"),
                eq(Duration.ofSeconds(15)));
    }

    @Test
    @DisplayName("should bump the version to invalidate cached pages")
    void shouldInvalidateByVersion() {
        when(redis.opsForValue()).thenReturn(values);

        cache.invalidate();

        verify(values).increment("sarv:feed:version");
    }

    @Test
    @DisplayName("should fail open when Redis is unavailable")
    void shouldFailOpen() {
        when(redis.opsForValue()).thenThrow(new IllegalStateException("down"));

        assertThat(cache.get("chronological:0:20")).isEmpty();
        cache.put("chronological:0:20", List.of(1L), 1);
        cache.invalidate();
    }
}
