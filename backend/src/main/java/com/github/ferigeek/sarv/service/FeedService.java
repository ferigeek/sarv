package com.github.ferigeek.sarv.service;

import com.github.ferigeek.sarv.client.RecommendationClient;
import com.github.ferigeek.sarv.client.RecommendationException;
import com.github.ferigeek.sarv.client.RecommendationResponse;
import com.github.ferigeek.sarv.dto.response.PostResponse;
import com.github.ferigeek.sarv.entity.Post;
import com.github.ferigeek.sarv.exception.UserNotFoundException;
import com.github.ferigeek.sarv.repository.PostRepository;
import com.github.ferigeek.sarv.repository.UserRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@Slf4j
public class FeedService {

    private final PostRepository postRepository;
    private final UserRepository userRepository;
    private final RecommendationClient recommendationClient;
    private final EventLogService eventLogService;
    private final FeedCacheService feedCacheService;

    public FeedService(
            PostRepository postRepository,
            UserRepository userRepository,
            RecommendationClient recommendationClient,
            EventLogService eventLogService,
            FeedCacheService feedCacheService) {
        this.postRepository = postRepository;
        this.userRepository = userRepository;
        this.recommendationClient = recommendationClient;
        this.eventLogService = eventLogService;
        this.feedCacheService = feedCacheService;
    }

    @Transactional
    public Page<PostResponse> getChronological(Pageable pageable, String username) {
        Page<PostResponse> page = fetchChronological(pageable);
        logFeedRequestSafely(username, "chronological");
        return page;
    }

    @Transactional
    public Page<PostResponse> getFollowing(Pageable pageable, String username) {
        Long userId = userRepository.findByUsername(username)
                .orElseThrow(() -> new UserNotFoundException("User not found with username: %s".formatted(username)))
                .getId();
        String cacheKey = "following:%d:%d:%d".formatted(
                userId, pageable.getPageNumber(), pageable.getPageSize());
        Optional<FeedCacheService.CachedFeed> cached = feedCacheService.get(cacheKey);
        if (cached.isPresent()) {
            Page<PostResponse> page = hydrateCached(cached.get(), pageable);
            logFeedRequestSafely(username, "following");
            return page;
        }

        Page<Post> page = postRepository.findFollowingFeed(userId, pageable);
        List<Long> postIds = page.getContent().stream().map(Post::getId).toList();
        feedCacheService.put(cacheKey, postIds, page.getTotalElements());
        recordViews(postIds);
        logFeedRequestSafely(username, "following");
        return page.map(this::withRecordedView);
    }

    @Transactional
    public Page<PostResponse> getRecommended(String username, Pageable pageable) {
        Long userId = userRepository.findByUsername(username)
                .orElseThrow(() -> new UserNotFoundException("User not found with username: %s".formatted(username)))
                .getId();

        try {
            RecommendationResponse response = recommendationClient.getRecommendations(userId, pageable.getPageNumber(), pageable.getPageSize());
            List<Long> rankedIds = extractIds(response);

            if (rankedIds.isEmpty()) {
                log.info("Recommendation returned empty for userId={}, falling back to chronological", userId);
                Page<PostResponse> fallback = fetchChronological(pageable);
                logFeedRequestSafely(username, "recommended");
                return fallback;
            }

            List<Post> hyd = postRepository.findAllByIdsFiltered(rankedIds);
            Map<Long, Post> map = hyd.stream().collect(Collectors.toMap(Post::getId, Function.identity(), (a, b) -> a));

            List<Post> visible = rankedIds.stream()
                    .map(map::get)
                    .filter(p -> p != null && p.getDeletedAt() == null)
                    .toList();
            recordViews(visible.stream().map(Post::getId).toList());

            List<PostResponse> content = visible.stream()
                    .map(this::withRecordedView)
                    .toList();

            // Use total from recommendation service for Page metadata; fallback to content size if missing
            long total = response.total() > 0 ? response.total() : content.size();
            // If recommendation service did not provide total (legacy), estimate from page
            if (response.total() == 0 && !content.isEmpty()) {
                total = content.size();
            }

            logFeedRequestSafely(username, "recommended");
            return new PageImpl<>(content, pageable, total);
        } catch (RecommendationException ex) {
            log.warn("Failed to fetch recommended feed for user {} (page {} size {}), falling back to chronological: {}", username, pageable.getPageNumber(), pageable.getPageSize(), ex.toString());
            Page<PostResponse> fallback = fetchChronological(pageable);
            logFeedRequestSafely(username, "recommended");
            return fallback;
        }
    }

    public void reportDwell(String username, String feedType, long durationMs, java.util.UUID sessionId) {
        try {
            eventLogService.logFeedDwell(username, feedType, durationMs, sessionId);
        } catch (Exception e) {
            log.warn("Failed to log feed dwell event username={} feedType={}", username, feedType, e);
        }
    }

    private Page<PostResponse> fetchChronological(Pageable pageable) {
        String cacheKey = "chronological:%d:%d".formatted(
                pageable.getPageNumber(), pageable.getPageSize());
        Optional<FeedCacheService.CachedFeed> cached = feedCacheService.get(cacheKey);
        if (cached.isPresent()) {
            return hydrateCached(cached.get(), pageable);
        }

        Page<Post> page = postRepository.findChronologicalFeed(pageable);
        List<Long> postIds = page.getContent().stream().map(Post::getId).toList();
        feedCacheService.put(cacheKey, postIds, page.getTotalElements());
        recordViews(postIds);
        return page.map(this::withRecordedView);
    }

    private Page<PostResponse> hydrateCached(
            FeedCacheService.CachedFeed cached, Pageable pageable) {
        List<Long> ids = cached.ids();
        if (ids.isEmpty()) {
            return new PageImpl<>(List.of(), pageable, cached.total());
        }
        Map<Long, Post> byId = postRepository.findAllByIdsFiltered(ids).stream()
                .collect(Collectors.toMap(Post::getId, Function.identity()));
        List<Post> visible = ids.stream().map(byId::get)
                .filter(Objects::nonNull)
                .toList();
        recordViews(visible.stream().map(Post::getId).toList());
        List<PostResponse> content = visible.stream()
                .map(this::withRecordedView)
                .toList();
        return new PageImpl<>(content, pageable, cached.total());
    }

    private void logFeedRequestSafely(String username, String feedType) {
        if (username == null) {
            return;
        }
        try {
            AfterCommit.run(() -> eventLogService.logFeedRequest(username, feedType));
        } catch (Exception e) {
            log.warn("Failed to log feed request event username={} feedType={}", username, feedType, e);
        }
    }

    private void recordViews(List<Long> postIds) {
        if (postIds.isEmpty()) {
            return;
        }
        try {
            postRepository.incrementViewCounts(postIds);
        } catch (Exception ex) {
            log.warn("Failed to record views for {} posts: {}", postIds.size(), ex.toString());
        }
    }

    private PostResponse withRecordedView(Post post) {
        PostResponse response = new PostResponse(post);
        response.setViewCount((response.getViewCount() == null ? 0L : response.getViewCount()) + 1);
        return response;
    }

    private List<Long> extractIds(RecommendationResponse response) {
        if (response == null || response.posts() == null || response.posts().isEmpty()) {
            return List.of();
        }
        return response.posts().stream()
                .map(p -> {
                    try {
                        return Long.parseLong(p.postId());
                    } catch (NumberFormatException e) {
                        log.warn("Skipping invalid post_id {}", p.postId());
                        return null;
                    }
                })
                .filter(Objects::nonNull)
                .toList();
    }
}
