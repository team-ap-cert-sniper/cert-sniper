package com.certsniper.auth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.certsniper.auth.dto.PasswordChangeRequest;
import com.certsniper.auth.service.AuthService;
import com.certsniper.auth.service.EmailVerificationService;
import com.certsniper.auth.service.PasswordService;
import com.certsniper.global.exception.BusinessException;
import com.certsniper.global.exception.ErrorCode;
import com.certsniper.user.entity.User;
import com.certsniper.user.service.UserService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.password.PasswordEncoder;

class PasswordServiceTest {

    private static final String NEW_PW = "NewPass1!";

    private final UserService userService = mock(UserService.class);
    private final EmailVerificationService verification = mock(EmailVerificationService.class);
    private final AuthService authService = mock(AuthService.class);
    private final PasswordEncoder encoder = mock(PasswordEncoder.class);
    private final PasswordService service = new PasswordService(userService, verification, authService, encoder);

    @BeforeEach
    void setUp() {
        when(userService.getUser(1L)).thenReturn(User.create("a@naver.com", "hash", "홍길동", "길동", null, null, null, null));
        when(encoder.matches("Current1!", "hash")).thenReturn(true);
        when(encoder.encode(NEW_PW)).thenReturn("newHash");
    }

    private void assertRejected(String current, String next) {
        assertEquals(ErrorCode.VALIDATION_ERROR, assertThrows(BusinessException.class,
                () -> service.changePassword(1L, new PasswordChangeRequest(current, next))).getErrorCode());
        verify(userService, never()).updatePassword(anyLong(), anyString());
    }

    @Test
    void 규칙에_맞지_않는_새_비밀번호는_거절() {
        assertRejected("Current1!", "short");
    }

    @Test
    void 현재_비밀번호가_틀리면_거절() {
        assertRejected("Wrong1!!", NEW_PW);
    }

    @Test
    void 현재와_같은_비밀번호는_거절() {
        when(encoder.matches("Current1!", "hash")).thenReturn(true);
        assertRejected("Current1!", "Current1!");
    }

    @Test
    void 변경하면_저장_후_모든_기기_로그아웃() {
        service.changePassword(1L, new PasswordChangeRequest("Current1!", NEW_PW));
        verify(verification).checkVerified("a@naver.com", EmailVerificationService.PURPOSE_PASSWORD_CHANGE);
        verify(userService).updatePassword(1L, "newHash");
        verify(authService).revokeAllTokens(1L);
    }
}
