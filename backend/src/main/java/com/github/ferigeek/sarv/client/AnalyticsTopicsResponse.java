package com.github.ferigeek.sarv.client;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.List;

public record AnalyticsTopicsResponse(
        @JsonProperty("topics") List<AnalyticsTopic> topics
) {
    public record AnalyticsTopic(
            @JsonProperty("term") String term,
            @JsonProperty("document_frequency") int documentFrequency
    ) {
    }
}
