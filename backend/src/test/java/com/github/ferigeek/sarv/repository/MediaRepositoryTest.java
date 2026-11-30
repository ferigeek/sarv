package com.github.ferigeek.sarv.repository;

import com.github.ferigeek.sarv.entity.Media;
import com.github.ferigeek.sarv.entity.User;
import com.github.ferigeek.sarv.entity.type.Gender;
import com.github.ferigeek.sarv.entity.type.UserStatus;
import com.github.ferigeek.sarv.support.PostgresContainerBase;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.dao.DataIntegrityViolationException;

import java.time.OffsetDateTime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@org.springframework.test.annotation.DirtiesContext(
        classMode = org.springframework.test.annotation.DirtiesContext.ClassMode.AFTER_CLASS)
@DisplayName("MediaRepository")
class MediaRepositoryTest extends PostgresContainerBase {

    @Autowired
    private MediaRepository mediaRepository;

    @Autowired
    private UserRepository userRepository;

    private User alice;
    private User bob;

    @BeforeEach
    void setUp() {
        mediaRepository.deleteAll();
        userRepository.deleteAll();
        alice = newUser("alice", "alice@example.com");
        bob = newUser("bob", "bob@example.com");
    }

    private User newUser(String username, String email) {
        User user = new User();
        user.setUsername(username);
        user.setDisplayName(username);
        user.setEmail(email);
        user.setPasswordHash("hash");
        user.setCreatedAt(OffsetDateTime.now());
        user.setStatus(UserStatus.ACTIVE);
        user.setGender(Gender.MALE);
        return userRepository.saveAndFlush(user);
    }

    private Media newMedia(User owner) {
        Media media = new Media();
        media.setSize(10L);
        media.setName("image.png");
        media.setMimeType("image/png");
        media.setSha256("same-sha");
        media.setCreatedAt(OffsetDateTime.now());
        media.setOwner(owner);
        return media;
    }

    @Test
    @DisplayName("allows different owners to store identical content")
    void allowsSameContentForDifferentOwners() {
        mediaRepository.saveAndFlush(newMedia(alice));
        mediaRepository.saveAndFlush(newMedia(bob));

        assertThat(mediaRepository.count()).isEqualTo(2);
        assertThat(mediaRepository.findBySha256AndOwner("same-sha", alice)).isPresent();
        assertThat(mediaRepository.findBySha256AndOwner("same-sha", bob)).isPresent();
    }

    @Test
    @DisplayName("rejects duplicate content metadata for one owner")
    void rejectsDuplicateContentForSameOwner() {
        mediaRepository.saveAndFlush(newMedia(alice));

        assertThatThrownBy(() -> mediaRepository.saveAndFlush(newMedia(alice)))
                .isInstanceOf(DataIntegrityViolationException.class);
    }
}
