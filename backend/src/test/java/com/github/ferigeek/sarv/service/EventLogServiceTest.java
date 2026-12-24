package com.github.ferigeek.sarv.service;

import com.github.ferigeek.sarv.dto.request.DwellSource;
import com.github.ferigeek.sarv.entity.EventLog;
import com.github.ferigeek.sarv.entity.Post;
import com.github.ferigeek.sarv.entity.User;
import com.github.ferigeek.sarv.entity.type.EventType;
import com.github.ferigeek.sarv.entity.type.Gender;
import com.github.ferigeek.sarv.entity.type.PostCategory;
import com.github.ferigeek.sarv.entity.type.UserStatus;
import com.github.ferigeek.sarv.repository.EventLogRepository;
import com.github.ferigeek.sarv.repository.PostRepository;
import com.github.ferigeek.sarv.repository.UserRepository;
import com.github.ferigeek.sarv.support.PostgresContainerBase;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.test.annotation.DirtiesContext;

import java.time.OffsetDateTime;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
@DisplayName("EventLogService persistence")
class EventLogServiceTest extends PostgresContainerBase {

    @Autowired
    private EventLogRepository eventLogRepository;
    @Autowired
    private UserRepository userRepository;
    @Autowired
    private PostRepository postRepository;

    private EventLogService service;
    private User user;
    private Post post;

    @BeforeEach
    void setUp() {
        eventLogRepository.deleteAll();
        postRepository.deleteAll();
        userRepository.deleteAll();

        user = new User();
        user.setUsername("analyst");
        user.setDisplayName("Analyst");
        user.setEmail("analyst@example.com");
        user.setPasswordHash("hash");
        user.setCreatedAt(OffsetDateTime.now());
        user.setStatus(UserStatus.ACTIVE);
        user.setGender(Gender.MALE);
        user = userRepository.saveAndFlush(user);

        post = new Post();
        post.setUser(user);
        post.setPostCategory(PostCategory.NORMAL);
        post.setContent("hello");
        post.setCreatedAt(OffsetDateTime.now());
        post.setViewCount(0L);
        post.setLikeCount(0L);
        post.setDislikeCount(0L);
        post.setCommentCount(0L);
        post = postRepository.saveAndFlush(post);

        service = new EventLogService(
                eventLogRepository,
                userRepository,
                new SimpleMeterRegistry());
    }

    @Test
    @DisplayName("should persist a login event")
    void shouldPersistLogin() {
        service.logLogin("analyst");

        assertThat(eventLogRepository.findAll())
                .singleElement()
                .satisfies(event -> {
                    assertThat(event.getEventType()).isEqualTo(EventType.LOGIN);
                    assertThat(event.getUser().getId()).isEqualTo(user.getId());
                });
    }

    @Test
    @DisplayName("should persist post dwell metadata and session")
    void shouldPersistPostDwell() {
        UUID sessionId = UUID.randomUUID();

        service.logPostDwell("analyst", post, 4500L, sessionId, DwellSource.FEED);

        assertThat(eventLogRepository.findAll())
                .singleElement()
                .satisfies(event -> {
                    assertThat(event.getEventType()).isEqualTo(EventType.VIEW_POST);
                    assertThat(event.getSessionId()).isEqualTo(sessionId);
                    assertThat(event.getMetadata())
                            .containsEntry("duration_ms", 4500L)
                            .containsEntry("source", "FEED");
                });
    }

    @Test
    @DisplayName("should persist feed dwell metadata and session")
    void shouldPersistFeedDwell() {
        UUID sessionId = UUID.randomUUID();

        service.logFeedDwell("analyst", "following", 9000L, sessionId);

        assertThat(eventLogRepository.findAll())
                .singleElement()
                .satisfies(event -> {
                    assertThat(event.getEventType()).isEqualTo(EventType.FEED_DWELL);
                    assertThat(event.getSessionId()).isEqualTo(sessionId);
                    assertThat(event.getMetadata())
                            .containsEntry("feed_type", "following")
                            .containsEntry("duration_ms", 9000L);
                });
    }
}
