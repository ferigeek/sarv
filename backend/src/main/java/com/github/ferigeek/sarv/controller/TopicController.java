package com.github.ferigeek.sarv.controller;

import com.github.ferigeek.sarv.client.AnalyticsClient;
import com.github.ferigeek.sarv.dto.response.HotTopicsResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/topics")
public class TopicController {

    private final AnalyticsClient analyticsClient;

    @Autowired
    public TopicController(AnalyticsClient analyticsClient) {
        this.analyticsClient = analyticsClient;
    }

    @GetMapping("/hot")
    public HotTopicsResponse getHotTopics() {
        return analyticsClient.getHotTopics();
    }
}
