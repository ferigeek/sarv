package com.github.ferigeek.sarv.controller;

import com.github.ferigeek.sarv.dto.response.FollowStatusResponse;
import com.github.ferigeek.sarv.dto.response.UserSummaryResponse;
import com.github.ferigeek.sarv.service.FollowService;
import jakarta.validation.constraints.Positive;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/users")
public class FollowController {

    private final FollowService followService;

    @Autowired
    public FollowController(FollowService followService) {
        this.followService = followService;
    }

    @GetMapping("/{userId}/followers")
    public Page<UserSummaryResponse> getFollowers(
            @Positive @PathVariable Long userId,
            @PageableDefault(size = 20, sort = "follower.username") Pageable pageable) {
        return followService.getFollowers(userId, pageable);
    }

    @GetMapping("/{userId}/following")
    public Page<UserSummaryResponse> getFollowings(
            @Positive @PathVariable Long userId,
            @PageableDefault(size = 20, sort = "followed.username") Pageable pageable) {
        return followService.getFollowing(userId, pageable);
    }

    @GetMapping("/{userId}/followers/status")
    public FollowStatusResponse getFollowStatus(
            @Positive @PathVariable Long userId,
            @AuthenticationPrincipal UserDetails userDetails) {
        return followService.getFollowStatus(userDetails.getUsername(), userId);
    }

    @PostMapping("/{userId}/followers")
    @ResponseStatus(HttpStatus.CREATED)
    public void followUser(@Positive @PathVariable Long userId, @AuthenticationPrincipal UserDetails userDetails) {
        followService.followUser(userDetails.getUsername(), userId);
    }

    @DeleteMapping("/{userId}/followers")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unfollowUser(@Positive @PathVariable Long userId, @AuthenticationPrincipal UserDetails userDetails) {
        followService.unfollowUser(userDetails.getUsername(), userId);
    }
}
