package com.certsniper.global.security;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

/**
 * 끊은 로그인(token family)과 이미 쓴 Refresh Token 메모리 저장 (DB 저장 없음 → 서버를 다시 켜면 초기화).
 *
 * Access Token(JWT)은 서버에 저장하지 않아서 만료(30분) 전까지는 그냥 통과된다.
 * 그래서 로그아웃·비밀번호 변경·탈퇴·정지로 끊은 로그인의 family를 Access Token 유효 시간 동안 기억해 두고,
 * 그 family로 발급된 Access Token은 JwtAuthenticationFilter에서 바로 막는다.
 *
 * Refresh Token은 한 번 쓰면 폐기하는데, 폐기된 토큰이 다시 들어오면 누가 훔쳐 쓴 것일 수 있으므로
 * 그 로그인(family) 전체를 끊는다 (AuthService.refreshToken).
 */
@Component
public class TokenRevocationStore {

    /** 여러 탭이 동시에 재발급을 요청하는 정상 상황은 끊지 않도록 두는 여유 시간 */
    static final Duration REUSE_GRACE = Duration.ofSeconds(10);

    private final Map<String, Instant> revokedFamilies = new ConcurrentHashMap<>();
    private final Map<String, UsedToken> usedTokens = new ConcurrentHashMap<>();
    private final Duration accessTokenValidity;
    private final Clock clock;

    @Autowired
    public TokenRevocationStore(JwtTokenProvider jwtTokenProvider) {
        this(jwtTokenProvider.getAccessTokenValidity(), Clock.systemUTC());
    }

    public TokenRevocationStore(Duration accessTokenValidity, Clock clock) {
        this.accessTokenValidity = accessTokenValidity;
        this.clock = clock;
    }

    /** 이 로그인으로 발급된 Access Token을 지금부터 막는다 */
    public void revokeFamily(String family) {
        Instant now = clock.instant();
        revokedFamilies.values().removeIf(until -> until.isBefore(now));
        revokedFamilies.put(family, now.plus(accessTokenValidity));
    }

    public boolean isRevoked(String family) {
        if (family == null) {
            return false;
        }
        Instant until = revokedFamilies.get(family);
        return until != null && clock.instant().isBefore(until);
    }

    /** 재발급에 쓴 Refresh Token 기록 (원문 대신 해시, 그 토큰의 원래 만료 시각까지만 보관) */
    public void markUsed(String tokenHash, String family, Instant expiresAt) {
        Instant now = clock.instant();
        usedTokens.values().removeIf(used -> used.expiresAt().isBefore(now));
        usedTokens.put(tokenHash, new UsedToken(family, now, expiresAt));
    }

    /**
     * 이미 쓴 Refresh Token이 다시 들어왔으면 그 family, 아니면 null.
     * 쓴 지 REUSE_GRACE 안이면(동시 요청) null로 보고 끊지 않는다.
     */
    public String reusedFamily(String tokenHash) {
        UsedToken used = usedTokens.get(tokenHash);
        Instant now = clock.instant();
        if (used == null || used.expiresAt().isBefore(now) || now.isBefore(used.usedAt().plus(REUSE_GRACE))) {
            return null;
        }
        return used.family();
    }

    private record UsedToken(String family, Instant usedAt, Instant expiresAt) {}
}
