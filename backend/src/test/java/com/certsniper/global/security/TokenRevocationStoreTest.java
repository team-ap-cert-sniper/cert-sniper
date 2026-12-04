package com.certsniper.global.security;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import org.junit.jupiter.api.Test;

class TokenRevocationStoreTest {

    private Instant now = Instant.parse("2026-12-04T01:00:00Z");
    private final TokenRevocationStore store = new TokenRevocationStore(Duration.ofMinutes(30), new Clock() {
        @Override public ZoneId getZone() { return ZoneId.of("UTC"); }
        @Override public Clock withZone(ZoneId zone) { return this; }
        @Override public Instant instant() { return now; }
    });

    @Test
    void 끊은_로그인은_Access_Token_유효시간_동안_막힘() {
        store.revokeFamily("fam-1");
        assertTrue(store.isRevoked("fam-1"));
        assertFalse(store.isRevoked("fam-2"));
        assertFalse(store.isRevoked(null));

        now = now.plus(Duration.ofMinutes(30));
        assertFalse(store.isRevoked("fam-1"));
    }

    @Test
    void 이미_쓴_Refresh_Token이_다시_오면_그_로그인_반환() {
        store.markUsed("hash", "fam-1", now.plus(Duration.ofDays(14)));
        // 동시 요청(여유 시간 안)은 끊지 않음
        assertNull(store.reusedFamily("hash"));

        now = now.plus(TokenRevocationStore.REUSE_GRACE);
        assertEquals("fam-1", store.reusedFamily("hash"));
        assertNull(store.reusedFamily("other"));
    }
}
