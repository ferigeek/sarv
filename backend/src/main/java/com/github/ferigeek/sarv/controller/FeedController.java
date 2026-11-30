package com.github.ferigeek.sarv.controller;

import com.github.ferigeek.sarv.dto.request.FeedDwellRequest;
import com.github.ferigeek.sarv.dto.response.PostResponse;
import com.github.ferigeek.sarv.service.FeedService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.bind.annotation.RequestHeader;

import java.util.UUID;

@RestController
@RequestMapping("/api/feed")
public class FeedController {

    private final FeedService feedService;

    @Autowired
    public FeedController(FeedService feedService) {
        this.feedService = feedService;
    }

    @GetMapping("/chronological")
    public Page<PostResponse> getChronological(
            @AuthenticationPrincipal UserDetails userDetails,
            @PageableDefault(size = 20) Pageable pageable) {
        String username = userDetails != null ? userDetails.getUsername() : null;
        Pageable sanitized = PageRequest.of(pageable.getPageNumber(), pageable.getPageSize());
        return feedService.getChronological(sanitized, username);
    }

    @GetMapping("/following")
    public Page<PostResponse> getFollowing(
            @AuthenticationPrincipal UserDetails userDetails,
            @PageableDefault(size = 20) Pageable pageable) {
        Pageable sanitized = PageRequest.of(pageable.getPageNumber(), pageable.getPageSize());
        return feedService.getFollowing(sanitized, userDetails.getUsername());
    }

    @PostMapping("/dwell")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void reportDwell(
            @Valid @RequestBody FeedDwellRequest request,
            @RequestHeader(value = "X-Session-Id", required = false) UUID headerSessionId,
            @AuthenticationPrincipal UserDetails userDetails) {
        UUID sessionId = headerSessionId != null ? headerSessionId : request.getSessionId();
        feedService.reportDwell(
                userDetails.getUsername(),
                request.getFeedType(),
                request.getDurationMs(),
                sessionId);
    }

    @GetMapping("/recommended")
    public Page<PostResponse> getRecommended(
            @AuthenticationPrincipal UserDetails userDetails,
            @PageableDefault(size = 20) Pageable pageable) {
        // Sorting is done by the recommendation server (score desc); ignore any client sort
        Pageable sanitized = PageRequest.of(pageable.getPageNumber(), pageable.getPageSize());
        return feedService.getRecommended(userDetails.getUsername(), sanitized);
    }
}
