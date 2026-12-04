package com.certsniper.auth.service;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import org.junit.jupiter.api.Test;

class EmailCodeStoreResendTest {

    private static final String KEY = "REGISTER:user@naver.com";
    private Instant now = Instant.parse("2026-12-04T01:00:00Z");
    private final EmailCodeStore store = new EmailCodeStore(new Clock() {
        @Override public ZoneId getZone() { return ZoneId.of("UTC"); }
        @Override public Clock withZone(ZoneId zone) { return this; }
        @Override public Instant instant() { return now; }
    });

    @Test
    void 보낸_뒤_60초_동안은_재발송_대기() {
        assertEquals(0, store.secondsUntilResend(KEY));
        store.saveCode(KEY, "123456");
        assertEquals(60, store.secondsUntilResend(KEY));

        now = now.plus(Duration.ofMillis(59_500));
        assertEquals(1, store.secondsUntilResend(KEY));

        now = now.plus(Duration.ofMillis(500));
        assertEquals(0, store.secondsUntilResend(KEY));
    }

    @Test
    void 발송_실패로_되돌리면_바로_다시_보낼_수_있음() {
        store.saveCode(KEY, "123456");
        store.cancelCode(KEY);
        assertEquals(0, store.secondsUntilResend(KEY));
    }
}
