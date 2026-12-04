package com.certsniper.global.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.certsniper.user.entity.User;
import com.certsniper.user.repository.UserRepository;
import java.time.LocalDateTime;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

class LoginUserCacheTest {

    private static final Long USER_ID = 1L;
    private static final LocalDateTime NOW = LocalDateTime.of(2026, 12, 4, 12, 0);

    private final UserRepository userRepository = mock(UserRepository.class);
    private final LoginUserCache cache = new LoginUserCache(userRepository);

    @Test
    void 같은_회원은_DB를_한_번만_읽는다() {
        when(userRepository.findById(USER_ID)).thenReturn(Optional.of(user()));

        cache.get(USER_ID);
        LoginUserCache.Account account = cache.get(USER_ID);

        assertThat(account.role()).isEqualTo("USER");
        verify(userRepository, times(1)).findById(USER_ID);
    }

    @Test
    void 회원_정보가_바뀌면_다시_읽는다() {
        User user = user();
        when(userRepository.findById(USER_ID)).thenReturn(Optional.of(user));
        cache.get(USER_ID);

        user.suspend(NOW.plusDays(1));
        cache.evict(USER_ID);
        LoginUserCache.Account account = cache.get(USER_ID);

        assertThat(account.isSuspended(NOW)).isTrue();
        verify(userRepository, times(2)).findById(USER_ID);
    }

    @Test
    void 없는_회원은_null() {
        when(userRepository.findById(USER_ID)).thenReturn(Optional.empty());

        assertThat(cache.get(USER_ID)).isNull();
    }

    @Test
    void 정지_기간이_지나면_정지가_아니다() {
        LoginUserCache.Account account = new LoginUserCache.Account("USER", "SUSPENDED", NOW.minusMinutes(1));

        assertThat(account.isSuspended(NOW)).isFalse();
        assertThat(new LoginUserCache.Account("USER", "SUSPENDED", null).isSuspended(NOW)).isTrue();
    }

    private static User user() {
        User user = User.create("hong@example.com", "encoded", "홍길동", "길동이", 1L, null, 2L, "3");
        ReflectionTestUtils.setField(user, "id", USER_ID);
        return user;
    }
}
