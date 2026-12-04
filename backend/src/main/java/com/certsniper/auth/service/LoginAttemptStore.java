package com.certsniper.auth.service;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;

/**
 * 로그인 실패 횟수 메모리 저장 (키 = 이메일, DB 저장 없음 → 서버를 다시 켜면 초기화).
 * 비밀번호를 계속 바꿔 넣어 보는 공격을 막으려고 MAX_FAILURES번 틀리면 LOCK_TIME 동안 로그인을 막는다.
 * 실패는 마지막 실패부터 FAILURE_WINDOW 안에서만 이어서 센다. 로그인에 성공하면 초기화.
 */
@Component
public class LoginAttemptStore {

    /** 연속 실패 허용 횟수 */
    static final int MAX_FAILURES = 5;
    /** 잠금 시간 */
    static final Duration LOCK_TIME = Duration.ofMinutes(5);
    /** 이 시간 동안 실패가 없으면 횟수를 처음부터 다시 셈 */
    static final Duration FAILURE_WINDOW = Duration.ofMinutes(10);

    private final Map<String, Attempt> attempts = new ConcurrentHashMap<>();
    private final Clock clock;

    public LoginAttemptStore() {
        this(Clock.systemUTC());
    }

    LoginAttemptStore(Clock clock) {
        this.clock = clock;
    }

    /** 잠겨 있으면 남은 시간, 아니면 null */
    public synchronized Duration lockedFor(String email) {
        Attempt attempt = attempts.get(email);
        if (attempt == null || attempt.lockedUntil() == null) {
            return null;
        }
        Instant now = clock.instant();
        if (!now.isBefore(attempt.lockedUntil())) {
            attempts.remove(email);
            return null;
        }
        return Duration.between(now, attempt.lockedUntil());
    }

    /** 실패 1회 기록. 이번 실패로 잠기면 true */
    public synchronized boolean recordFailure(String email) {
        Instant now = clock.instant();
        Attempt attempt = attempts.get(email);
        int failures = (attempt == null || now.isAfter(attempt.lastFailure().plus(FAILURE_WINDOW)))
                ? 1
                : attempt.failures() + 1;
        Instant lockedUntil = failures >= MAX_FAILURES ? now.plus(LOCK_TIME) : null;
        attempts.put(email, new Attempt(failures, now, lockedUntil));
        return lockedUntil != null;
    }

    /** 로그인 성공 → 실패 기록 지움 */
    public synchronized void reset(String email) {
        attempts.remove(email);
    }

    private record Attempt(int failures, Instant lastFailure, Instant lockedUntil) {}
}
