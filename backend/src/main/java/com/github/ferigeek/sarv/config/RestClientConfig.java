package com.github.ferigeek.sarv.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

@Configuration
public class RestClientConfig {

    @Bean
    public RestClient recommendationRestClient(
            @Value("${recommendation.base-url:http://recommendation:8000}") String baseUrl,
            @Value("${recommendation.timeout-ms:1500}") int timeoutMs) {
        return buildRestClient(baseUrl, timeoutMs);
    }

    @Bean
    public RestClient analyticsRestClient(
            @Value("${analytics.base-url:http://analytics_api:8001}") String baseUrl,
            @Value("${analytics.timeout-ms:2000}") int timeoutMs) {
        return buildRestClient(baseUrl, timeoutMs);
    }

    private RestClient buildRestClient(String baseUrl, int timeoutMs) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(timeoutMs);
        factory.setReadTimeout(timeoutMs);
        return RestClient.builder()
                .baseUrl(baseUrl)
                .requestFactory(factory)
                .build();
    }
}
