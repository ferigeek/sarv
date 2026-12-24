package com.github.ferigeek.sarv.service;

import com.github.ferigeek.sarv.dto.request.PostRequest;
import com.github.ferigeek.sarv.dto.request.DwellSource;
import com.github.ferigeek.sarv.dto.request.PostUpdateRequest;
import com.github.ferigeek.sarv.dto.request.ReactionFilter;
import com.github.ferigeek.sarv.dto.response.PostResponse;
import com.github.ferigeek.sarv.dto.response.UserSummaryResponse;
import com.github.ferigeek.sarv.entity.Media;
import com.github.ferigeek.sarv.entity.Post;
import com.github.ferigeek.sarv.entity.User;
import com.github.ferigeek.sarv.entity.type.PostCategory;
import com.github.ferigeek.sarv.exception.*;
import com.github.ferigeek.sarv.repository.MediaRepository;
import com.github.ferigeek.sarv.repository.PostRepository;
import com.github.ferigeek.sarv.repository.UserRepository;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.UUID;

@Slf4j
@Service
public class PostService {

    private final PostRepository postRepository;
    private final UserRepository userRepository;
    private final MediaRepository mediaRepository;
    private final EventLogService eventLogService;
    private final FeedCacheService feedCacheService;

    @Autowired
    public PostService(
            PostRepository postRepository,
            UserRepository userRepository,
            MediaRepository mediaRepository,
            EventLogService eventLogService,
            FeedCacheService feedCacheService) {
        this.postRepository = postRepository;
        this.userRepository = userRepository;
        this.mediaRepository = mediaRepository;
        this.eventLogService = eventLogService;
        this.feedCacheService = feedCacheService;
    }

    public PostResponse getPost(Long postId, String username) {
        return getPost(postId, username, null);
    }

    @Transactional
    public PostResponse getPost(Long postId, String username, UUID sessionId) {
        Post post = postRepository.findVisibleByIdForUpdate(postId)
                .orElseThrow(() -> new PostNotFoundException(postId));
        post.setViewCount((post.getViewCount() == null ? 0L : post.getViewCount()) + 1);
        postRepository.save(post);
        logPostViewSafely(username, post, sessionId);
        return new PostResponse(post);
    }

    public PostResponse getPostPreview(Long postId) {
        Post post = postRepository.findByIdAndDeletedAtIsNull(postId)
                .orElseThrow(() -> new PostNotFoundException(postId));
        return new PostResponse(post);
    }

    public void reportPostDwell(Long postId, String username, long durationMs, UUID sessionId, DwellSource source) {
        Post post = postRepository.findByIdAndDeletedAtIsNull(postId)
                .orElseThrow(() -> new PostNotFoundException(postId));
        logPostDwellSafely(username, post, durationMs, sessionId, source);
    }

    @Transactional
    public PostResponse createPost(PostRequest postRequest, String username) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new UserNotFoundException(
                        "User not found with username: %s".formatted(username))
                );

        Post post = new Post();

        post.setUser(user);
        post.setCreatedAt(OffsetDateTime.now());
        PostCategory postCategory = postRequest.getPostCategory();
        post.setPostCategory(postCategory);
        post.setContent(postRequest.getContent());

        switch (postCategory) {
            case NORMAL:
                if ((postRequest.getContent() == null || postRequest.getContent().isBlank())
                        && postRequest.getMediaId() == null) {
                    throw new PostNotValidException(
                            "Post with category NORMAL should have at least text or media attached to it"
                    );
                }

                if (postRequest.getParentId() != null) {
                    throw new PostNotValidException(
                            "Post with category NORMAL cannot have a parent"
                    );
                }

                if (postRequest.getRepostOfId() != null) {
                    throw new PostNotValidException(
                            "Post with category NORMAL cannot be a repost"
                    );
                }

                break;

            case COMMENT:
                if ((postRequest.getContent() == null || postRequest.getContent().isBlank())
                        && postRequest.getMediaId() == null) {
                    throw new PostNotValidException(
                            "Post with category COMMENT should have at least text or media attached to it"
                    );
                }

                if (postRequest.getParentId() == null) {
                    throw new PostNotValidException(
                            "Post with category COMMENT should have a parent post"
                    );
                }

                /*
                If the `repostOfId` is not null, then the comment is a quote
                sent as a comment. But a repost as a comment is not permitted.
                 */

                break;

            case QUOTE:
                if ((postRequest.getContent() == null || postRequest.getContent().isBlank())
                        && postRequest.getMediaId() == null) {
                    throw new PostNotValidException(
                            "Post with category QUOTE should have at least text or media attached to it"
                    );
                }

                if (postRequest.getRepostOfId() == null) {
                    throw new PostNotValidException(
                            "Post with category QUOTE should reference a post"
                    );
                }

                if (postRequest.getParentId() != null) {
                    throw new  PostNotValidException(
                            "Post with category QUOTE cannot have a parent"
                    );
                }

                break;

            case REPOST:
                if ((postRequest.getContent() != null && !postRequest.getContent().isBlank())
                        || postRequest.getMediaId() != null) {
                    throw new PostNotValidException(
                            "Post with category REPOST cannot have text or media attached to it"
                    );
                }

                if (postRequest.getRepostOfId() == null) {
                    throw new PostNotValidException(
                            "Post with category REPOST should reference a post"
                    );
                }

                if (postRequest.getParentId() != null) {
                    throw new  PostNotValidException(
                            "Post with category REPOST cannot have a parent"
                    );
                }

                break;
        }

        if (postRequest.getMediaId() != null) {
            post.setMedia(resolveOwnedMedia(postRequest.getMediaId(), user));
        }

        if (postRequest.getParentId() != null) {
            Post parentPost = postRepository.findVisibleByIdForUpdate(postRequest.getParentId())
                    .orElseThrow(() -> new PostNotFoundException(postRequest.getParentId()));
            post.setParent(parentPost);
        }

        if (postRequest.getRepostOfId() != null) {
            Post repostOfPost = postRepository.findVisibleByIdForUpdate(postRequest.getRepostOfId())
                    .orElseThrow(() -> new PostNotFoundException(postRequest.getRepostOfId()));
            post.setRepostOf(repostOfPost);
        }

        if (post.getParent() != null) {
            postRepository.incrementCommentCount(post.getParent().getId());
        }

        Post saved = postRepository.save(post);
        AfterCommit.run(feedCacheService::invalidate);
        logPostCreationSafely(username, saved, postCategory);
        PostResponse response = new PostResponse(saved);
        log.info("Post created ID={} by username={}", response.getId(), username);
        return response;
    }

    @Transactional
    public void deletePost(Long postId, String username) {
        Post post = postRepository.findVisibleByIdForUpdate(postId)
                .orElseThrow(() -> new PostNotFoundException(postId));

        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new UserNotFoundException(
                        "User not found with username: %s".formatted(username))
                );

        if (!post.getUser().getId().equals(user.getId())) {
            throw new UnAuthorizedUpdateException(
                    "User with ID: %d is not the owner of post with ID: %d".formatted(user.getId(), post.getId())
            );
        }
        post.setDeletedAt(OffsetDateTime.now());
        postRepository.save(post);

        if (post.getParent() != null) {
            postRepository.decrementCommentCount(post.getParent().getId());
        }
        AfterCommit.run(feedCacheService::invalidate);

        log.info("Post ID={} deleted", postId);
    }

    @Transactional
    public PostResponse updatePost(Long postId, PostUpdateRequest postUpdateRequest, String username) {
        Post post = postRepository.findVisibleByIdForUpdate(postId)
                .orElseThrow(() -> new PostNotFoundException(postId));

        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new UserNotFoundException(
                        "User not found with username: %s".formatted(username))
                );

        if (!post.getUser().getId().equals(user.getId())) {
            throw new UnAuthorizedUpdateException(
                    "User with ID: %d is not the owner of post with ID: %d".formatted(user.getId(), post.getId())
            );
        }

        if (post.getPostCategory() == PostCategory.REPOST) {
            throw new PostNotValidException("Reposts cannot be edited");
        }

        if ((postUpdateRequest.getContent() == null || postUpdateRequest.getContent().isBlank())
                && postUpdateRequest.getMediaId() == null) {
            throw new PostNotValidException(
                    "Updating post should have at least text or media attached to it"
            );
        }

        if (postUpdateRequest.getContent() == null || postUpdateRequest.getContent().isBlank()) {
            post.setContent(null);
        } else {
            post.setContent(postUpdateRequest.getContent());
        }

        if (postUpdateRequest.getMediaId() == null) {
            post.setMedia(null);
        } else {
            post.setMedia(resolveOwnedMedia(postUpdateRequest.getMediaId(), user));
        }

        post.setUpdatedAt(OffsetDateTime.now());
        AfterCommit.run(feedCacheService::invalidate);
        log.info("Post ID={} updated", postId);

        return new PostResponse(postRepository.save(post));
    }

    public Page<PostResponse> getUserPosts(Long userId, Pageable pageable) {
        return postRepository.findPostsByUserId(userId, pageable)
                .map(PostResponse::new);
    }

    public Page<PostResponse> getReactedPosts(Long userId, ReactionFilter filter, Pageable pageable) {
        return postRepository.findReactedPosts(userId, filter.toReactionType(), pageable)
                .map(PostResponse::new);
    }

    public Page<PostResponse> searchPosts(String query, Pageable pageable) {
        if (query == null || query.isBlank()) {
            throw new PostNotValidException("Search query must not be blank");
        }
        return postRepository.searchPosts(query, pageable)
                .map(PostResponse::new);
    }

    public Page<PostResponse> getPostComments(Long postId, Pageable pageable) {
        if (!postRepository.existsByIdAndDeletedAtIsNull(postId)) {
            throw new PostNotFoundException(postId);
        }
        return postRepository.findCommentsByParentId(postId, pageable)
                .map(PostResponse::new);
    }

    private Media resolveOwnedMedia(Long mediaId, User user) {
        Media media = mediaRepository.findById(mediaId)
                .orElseThrow(() -> new MediaNotFoundException(mediaId));
        if (media.getOwner() != null && !media.getOwner().getId().equals(user.getId())) {
            throw new MediaNotFoundException(mediaId);
        }
        return media;
    }

    private void logPostViewSafely(String username, Post post, UUID sessionId) {
        if (username == null) {
            return;
        }
        try {
            AfterCommit.run(() -> eventLogService.logPostView(username, post, sessionId));
        } catch (Exception e) {
            log.warn("Failed to log post view event postId={} username={}", post.getId(), username, e);
        }
    }

    private void logPostDwellSafely(String username, Post post, long durationMs, UUID sessionId, DwellSource source) {
        if (username == null) {
            return;
        }
        try {
            eventLogService.logPostDwell(username, post, durationMs, sessionId, source);
        } catch (Exception e) {
            log.warn("Failed to log post dwell event postId={} username={}", post.getId(), username, e);
        }
    }

    private void logPostCreationSafely(String username, Post post, PostCategory postCategory) {
        if (username == null) {
            return;
        }
        try {
            AfterCommit.run(() ->
                    eventLogService.logPostCreation(username, post, postCategory));
        } catch (Exception e) {
            log.warn("Failed to log post creation event username={}", username, e);
        }
    }

    public UserSummaryResponse getPostAuthor(Long postId) {
        Post post = postRepository.findByIdAndDeletedAtIsNull(postId)
                .orElseThrow(() -> new PostNotFoundException(postId));
        User user = post.getUser();
        if (user == null) {
            throw new UserNotFoundException("Author of the post with ID: %d not found".formatted(postId));
        }
        return new UserSummaryResponse(user);
    }
}
