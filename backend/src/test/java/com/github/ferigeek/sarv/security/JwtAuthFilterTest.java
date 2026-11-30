package com.github.ferigeek.sarv.security;

import com.github.ferigeek.sarv.service.CustomUserDetailsService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class JwtAuthFilterTest {

    @Mock
    private JwtUtil jwtUtil;
    @Mock
    private CustomUserDetailsService customUserDetailsService;

    private JwtAuthFilter filter;

    @BeforeEach
    void setUp() {
        filter = new JwtAuthFilter(jwtUtil, customUserDetailsService);
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    private MockHttpServletRequest requestWithToken() {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader("Authorization", "Bearer token");
        return request;
    }

    @Test
    @DisplayName("should authenticate an enabled active account")
    void shouldAuthenticateActiveAccount() throws Exception {
        UserDetails active = new User("alice", "hash", List.of());
        when(jwtUtil.getValidatedUsername("token")).thenReturn("alice");
        when(customUserDetailsService.loadUserByUsername("alice")).thenReturn(active);

        filter.doFilter(
                requestWithToken(),
                new MockHttpServletResponse(),
                new MockFilterChain());

        assertThat(SecurityContextHolder.getContext().getAuthentication())
                .isNotNull()
                .extracting(auth -> auth.getPrincipal())
                .isEqualTo(active);
    }

    @Test
    @DisplayName("should not authenticate a disabled account with an existing token")
    void shouldRejectDisabledAccount() throws Exception {
        UserDetails banned = new User("bob", "hash", false, true, true, true, List.of());
        when(jwtUtil.getValidatedUsername("token")).thenReturn("bob");
        when(customUserDetailsService.loadUserByUsername("bob")).thenReturn(banned);

        filter.doFilter(
                requestWithToken(),
                new MockHttpServletResponse(),
                new MockFilterChain());

        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
    }

    @Test
    @DisplayName("should not authenticate a locked account with an existing token")
    void shouldRejectLockedAccount() throws Exception {
        UserDetails suspended =
                new User("bob", "hash", true, true, true, false, List.of());
        when(jwtUtil.getValidatedUsername("token")).thenReturn("bob");
        when(customUserDetailsService.loadUserByUsername("bob")).thenReturn(suspended);

        filter.doFilter(
                requestWithToken(),
                new MockHttpServletResponse(),
                new MockFilterChain());

        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
    }
}
