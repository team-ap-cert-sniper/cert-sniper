package com.certsniper.auth.service;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import org.junit.jupiter.api.Test;

class LoginAttemptStoreTest {

    private static final String EMAIL = "user@naver.com";
    private Instant now = Instant.parse("2026-12-04T01:00:00Z");
    private final LoginAttemptStore store = new LoginAttemptStore(new Clock() {
        @Override public ZoneId getZone() { return ZoneId.of("UTC"); }
        @Override public Clock withZone(ZoneId zone) { return this; }
        @Override public Instant instant() { return now; }
    });

    @Test
    void 다섯_번_틀리면_5분_잠김() {
        for (int i = 1; i < LoginAttemptStore.MAX_FAILURES; i++) {
            assertFalse(store.recordFailure(EMAIL));
            assertNull(store.lockedFor(EMAIL));
        }
        assertTrue(store.recordFailure(EMAIL));
        assertNotNull(store.lockedFor(EMAIL));

        now = now.plus(LoginAttemptStore.LOCK_TIME);
        assertNull(store.lockedFor(EMAIL));
    }

    @Test
    void 성공하면_실패_횟수_초기화() {
        for (int i = 1; i < LoginAttemptStore.MAX_FAILURES; i++) {
            store.recordFailure(EMAIL);
        }
        store.reset(EMAIL);
        assertFalse(store.recordFailure(EMAIL));
    }

    @Test
    void 오래전_실패는_다시_셈() {
        for (int i = 1; i < LoginAttemptStore.MAX_FAILURES; i++) {
            store.recordFailure(EMAIL);
        }
        now = now.plus(LoginAttemptStore.FAILURE_WINDOW).plus(Duration.ofSeconds(1));
        assertFalse(store.recordFailure(EMAIL));
    }
}
