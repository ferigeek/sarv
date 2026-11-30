package com.github.ferigeek.sarv.service;

import com.github.ferigeek.sarv.dto.request.UserUpdateRequest;
import com.github.ferigeek.sarv.dto.response.UserResponse;
import com.github.ferigeek.sarv.dto.response.UserStatsResponse;
import com.github.ferigeek.sarv.dto.response.UserSummaryResponse;
import com.github.ferigeek.sarv.entity.Media;
import com.github.ferigeek.sarv.entity.User;
import com.github.ferigeek.sarv.exception.MediaNotFoundException;
import com.github.ferigeek.sarv.exception.UserNotFoundException;
import com.github.ferigeek.sarv.repository.FollowRepository;
import com.github.ferigeek.sarv.repository.MediaRepository;
import com.github.ferigeek.sarv.repository.UserRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

@Slf4j
@Service
public class UserService {

    private final UserRepository userRepository;
    private final MediaRepository mediaRepository;
    private final FollowRepository followRepository;
    private final EventLogService eventLogService;

    @Autowired
    public UserService(
            UserRepository userRepository,
            MediaRepository mediaRepository,
            FollowRepository followRepository,
            EventLogService eventLogService) {
        this.userRepository = userRepository;
        this.mediaRepository = mediaRepository;
        this.followRepository = followRepository;
        this.eventLogService = eventLogService;
    }

    public UserResponse getUser(Long id, String username) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new UserNotFoundException("User not found with ID: %d".formatted(id)));
        logProfileViewSafely(username, user);
        return new UserResponse(user);
    }

    public UserResponse getUserByUsername(String username) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new UserNotFoundException("User not found with username: %s".formatted(username)));
        logProfileViewSafely(username, user);
        return new UserResponse(user);
    }

    public UserResponse updateUser(String username, UserUpdateRequest userUpdateRequest) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new UserNotFoundException("User not found with username: %s".formatted(username)));

        if (userUpdateRequest.getDisplayName() == null || userUpdateRequest.getDisplayName().isBlank()) {
            throw new IllegalArgumentException("Display name can not be empty");
        }
        user.setDisplayName(userUpdateRequest.getDisplayName());

        // If bio and location are given as null or empty string, they will be deleted.

        if (userUpdateRequest.getBio() == null || userUpdateRequest.getBio().isBlank()) {
            user.setBio(null);
        } else {
            user.setBio(userUpdateRequest.getBio().trim());
        }

        if (userUpdateRequest.getLocation() == null || userUpdateRequest.getLocation().isBlank()) {
            user.setLocation(null);
        } else {
            user.setLocation(userUpdateRequest.getLocation().trim());
        }

        // Gender can not be null, instead it can be `RATHER_NOT_TO_SAY`.
        if (userUpdateRequest.getGender() == null) {
            throw new IllegalArgumentException("Gender can not be empty");
        }
        user.setGender(userUpdateRequest.getGender());


        if (userUpdateRequest.getProfilePictureId() == null) {
            user.setProfilePicture(null);
        } else {
            Media picture = mediaRepository.findById(userUpdateRequest.getProfilePictureId())
                    .orElseThrow(() -> new MediaNotFoundException(userUpdateRequest.getProfilePictureId()));
            if (picture.getOwner() != null
                    && !picture.getOwner().getId().equals(user.getId())) {
                throw new MediaNotFoundException(userUpdateRequest.getProfilePictureId());
            }
            user.setProfilePicture(picture);
        }

        log.info("User profile updated username={}, ID={}", username, user.getId());
        return new UserResponse(userRepository.save(user));
    }

    public Page<UserSummaryResponse> searchUsers(String query, Pageable pageable) {
        return userRepository.searchUsers(query, pageable).map(UserSummaryResponse::new);
    }

    public UserStatsResponse getUserStats(Long id) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new UserNotFoundException("User not found with ID: %d".formatted(id)));
        long followerCount = followRepository.countByFollowed(user);
        long followingCount = followRepository.countByFollower(user);
        return new UserStatsResponse(user.getId(), followerCount, followingCount);
    }

    private void logProfileViewSafely(String username, User targetUser) {
        if (username == null) {
            return;
        }
        try {
            eventLogService.logProfileView(username, targetUser);
        } catch (Exception e) {
            log.warn("Failed to log profile view event username={} targetId={}", username, targetUser.getId(), e);
        }
    }

    public UserSummaryResponse getUserSummaryByUsername(String username) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new UserNotFoundException("User not found with username: %s".formatted(username)));
        return new UserSummaryResponse(user);
    }
}
