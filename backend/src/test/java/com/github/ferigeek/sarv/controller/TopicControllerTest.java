package com.github.ferigeek.sarv.controller;

import com.github.ferigeek.sarv.client.AnalyticsClient;
import com.github.ferigeek.sarv.client.AnalyticsException;
import com.github.ferigeek.sarv.dto.response.HotTopicResponse;
import com.github.ferigeek.sarv.dto.response.HotTopicsResponse;
import com.github.ferigeek.sarv.repository.EventLogRepository;
import com.github.ferigeek.sarv.repository.PostRepository;
import com.github.ferigeek.sarv.repository.UserRepository;
import com.github.ferigeek.sarv.security.JwtAuthFilter;
import com.github.ferigeek.sarv.security.JwtUtil;
import com.github.ferigeek.sarv.security.SecurityConfig;
import com.github.ferigeek.sarv.service.CustomUserDetailsService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(TopicController.class)
@Import({SecurityConfig.class, TopicControllerTest.TestJwtFilterConfig.class})
@DisplayName("TopicController")
class TopicControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private AnalyticsClient analyticsClient;

    @MockitoBean
    private JwtUtil jwtUtil;
    @MockitoBean
    private CustomUserDetailsService customUserDetailsService;
    @MockitoBean
    private EventLogRepository eventLogRepository;
    @MockitoBean
    private UserRepository userRepository;
    @MockitoBean
    private PostRepository postRepository;

    @TestConfiguration
    static class TestJwtFilterConfig {
        @Bean
        JwtAuthFilter jwtAuthFilter(JwtUtil jwtUtil, CustomUserDetailsService customUserDetailsService) {
            return new JwtAuthFilter(jwtUtil, customUserDetailsService);
        }
    }

    @Test
    @DisplayName("should return hot topics for an authenticated user")
    void shouldReturnHotTopics() throws Exception {
        when(analyticsClient.getHotTopics()).thenReturn(new HotTopicsResponse(List.of(
                new HotTopicResponse("redis", 17),
                new HotTopicResponse("python", 9))));

        mockMvc.perform(get("/api/topics/hot")
                        .with(user("alice").roles("USER")))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.topics.length()").value(2))
                .andExpect(jsonPath("$.topics[0].term").value("redis"))
                .andExpect(jsonPath("$.topics[0].documentFrequency").value(17))
                .andExpect(jsonPath("$.topics[1].term").value("python"));
    }

    @Test
    @DisplayName("should return an empty list when no topics are available")
    void shouldReturnEmptyTopics() throws Exception {
        when(analyticsClient.getHotTopics()).thenReturn(new HotTopicsResponse(List.of()));

        mockMvc.perform(get("/api/topics/hot")
                        .with(user("alice").roles("USER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.topics.length()").value(0));
    }

    @Test
    @DisplayName("should return 403 without authentication")
    void shouldRequireAuthentication() throws Exception {
        mockMvc.perform(get("/api/topics/hot"))
                .andExpect(status().isForbidden());

        verifyNoInteractions(analyticsClient);
    }

    @Test
    @DisplayName("should return 502 when analytics is unavailable")
    void shouldReturnBadGateway() throws Exception {
        when(analyticsClient.getHotTopics())
                .thenThrow(new AnalyticsException("Analytics service unavailable"));

        mockMvc.perform(get("/api/topics/hot")
                        .with(user("alice").roles("USER")))
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.detail").value("Analytics service unavailable"));
    }
}
