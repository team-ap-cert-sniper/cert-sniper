package com.certsniper.global.security;

import com.certsniper.user.entity.User;
import com.certsniper.user.repository.UserRepository;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;

/**
 * 토큰 확인에 쓰는 회원 권한·상태. 요청마다 DB를 읽지 않도록 메모리에 둔다.
 * 회원 정보가 바뀌면 커밋 뒤 바로 지우고(UserChangeListener), 그 밖의 변경은 1분 안에 다시 읽는다.
 */
@Component
public class LoginUserCache {

    private static final Duration TTL = Duration.ofMinutes(1);

    /** 로그인 회원 권한·상태 */
    public record Account(String role, String status, LocalDateTime suspendedUntil) {

        public boolean isWithdrawn() {
            return "WITHDRAWN".equals(status);
        }

        public boolean isSuspended(LocalDateTime now) {
            return "SUSPENDED".equals(status) && (suspendedUntil == null || suspendedUntil.isAfter(now));
        }
    }

    private record Entry(Account account, Instant loadedAt) {}

    private final UserRepository userRepository;
    private final Map<Long, Entry> entries = new ConcurrentHashMap<>();

    public LoginUserCache(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    /** 회원 권한·상태 (없는 회원이면 null) */
    public Account get(Long userId) {
        Instant now = Instant.now();
        Entry entry = entries.get(userId);
        if (entry != null && entry.loadedAt().plus(TTL).isAfter(now)) {
            return entry.account();
        }
        User user = userRepository.findById(userId).orElse(null);
        if (user == null) {
            entries.remove(userId);
            return null;
        }
        Account account = new Account(user.getRole(), user.getStatus(), user.getSuspendedUntil());
        entries.put(userId, new Entry(account, now));
        return account;
    }

    /** 회원 정보가 바뀌었을 때 */
    public void evict(Long userId) {
        entries.remove(userId);
    }
}
