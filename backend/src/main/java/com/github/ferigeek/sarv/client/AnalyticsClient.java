package com.github.ferigeek.sarv.client;

import com.github.ferigeek.sarv.dto.response.HotTopicResponse;
import com.github.ferigeek.sarv.dto.response.HotTopicsResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.util.List;

@Component
public class AnalyticsClient {

    private static final Logger log = LoggerFactory.getLogger(AnalyticsClient.class);

    private final RestClient restClient;

    public AnalyticsClient(@Qualifier("analyticsRestClient") RestClient restClient) {
        this.restClient = restClient;
    }

    public HotTopicsResponse getHotTopics() {
        try {
            AnalyticsTopicsResponse response = restClient.get()
                    .uri("/api/analytics/public/topics")
                    .retrieve()
                    .body(AnalyticsTopicsResponse.class);

            if (response == null || response.topics() == null) {
                throw new AnalyticsException("Empty topic response from analytics service");
            }

            List<HotTopicResponse> topics = response.topics().stream()
                    .map(topic -> new HotTopicResponse(topic.term(), topic.documentFrequency()))
                    .toList();
            return new HotTopicsResponse(topics);
        } catch (RestClientException ex) {
            log.warn("Analytics service call failed for hot topics: {}", ex.getMessage());
            throw new AnalyticsException("Analytics service unavailable", ex);
        } catch (AnalyticsException ex) {
            throw ex;
        } catch (Exception ex) {
            log.warn("Unexpected error calling analytics service for hot topics", ex);
            throw new AnalyticsException("Unexpected analytics error", ex);
        }
    }
}
