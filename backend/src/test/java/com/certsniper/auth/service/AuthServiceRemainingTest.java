package com.certsniper.auth.service;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.time.LocalDateTime;
import org.junit.jupiter.api.Test;

class AuthServiceRemainingTest {

    private static final LocalDateTime NOW = LocalDateTime.of(2026, 12, 2, 10, 0, 0);

    @Test
    void 남은_정지_시간_표기() {
        assertEquals("2일 14시간 30분", AuthService.remaining(NOW, NOW.plusDays(2).plusHours(14).plusMinutes(30)));
        assertEquals("3일", AuthService.remaining(NOW, NOW.plusDays(3)));
        assertEquals("5분", AuthService.remaining(NOW, NOW.plusMinutes(4).plusSeconds(1)));
        assertEquals("1분", AuthService.remaining(NOW, NOW.plusSeconds(1)));
    }
}
