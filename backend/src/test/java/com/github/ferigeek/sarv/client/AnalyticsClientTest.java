package com.github.ferigeek.sarv.client;

import com.github.ferigeek.sarv.dto.response.HotTopicsResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

@DisplayName("AnalyticsClient")
class AnalyticsClientTest {

    private static final String TOPICS_URL = "http://analytics.test/api/analytics/public/topics";

    private MockRestServiceServer server;
    private AnalyticsClient analyticsClient;

    @BeforeEach
    void setUp() {
        RestClient.Builder builder = RestClient.builder().baseUrl("http://analytics.test");
        server = MockRestServiceServer.bindTo(builder).build();
        analyticsClient = new AnalyticsClient(builder.build());
    }

    @Test
    @DisplayName("should map analytics topic fields to the public contract")
    void shouldMapTopics() {
        server.expect(requestTo(TOPICS_URL))
                .andRespond(withSuccess("""
                        {
                          "topics": [
                            {"term": "redis", "score": 3.2, "document_frequency": 17},
                            {"term": "python", "score": 2.1, "document_frequency": 9}
                          ]
                        }
                        """, MediaType.APPLICATION_JSON));

        HotTopicsResponse response = analyticsClient.getHotTopics();

        assertThat(response.topics()).hasSize(2);
        assertThat(response.topics().getFirst().term()).isEqualTo("redis");
        assertThat(response.topics().getFirst().documentFrequency()).isEqualTo(17);
        server.verify();
    }

    @Test
    @DisplayName("should support an empty topic list")
    void shouldSupportEmptyTopics() {
        server.expect(requestTo(TOPICS_URL))
                .andRespond(withSuccess("{\"topics\": []}", MediaType.APPLICATION_JSON));

        assertThat(analyticsClient.getHotTopics().topics()).isEmpty();
        server.verify();
    }

    @Test
    @DisplayName("should translate an upstream error to AnalyticsException")
    void shouldTranslateUpstreamError() {
        server.expect(requestTo(TOPICS_URL))
                .andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE));

        assertThatThrownBy(() -> analyticsClient.getHotTopics())
                .isInstanceOf(AnalyticsException.class)
                .hasMessage("Analytics service unavailable");
        server.verify();
    }

    @Test
    @DisplayName("should reject a response without topics")
    void shouldRejectMissingTopics() {
        server.expect(requestTo(TOPICS_URL))
                .andRespond(withSuccess("{}", MediaType.APPLICATION_JSON));

        assertThatThrownBy(() -> analyticsClient.getHotTopics())
                .isInstanceOf(AnalyticsException.class)
                .hasMessage("Empty topic response from analytics service");
        server.verify();
    }
}
