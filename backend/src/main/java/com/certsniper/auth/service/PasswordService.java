package com.certsniper.auth.service;

import com.certsniper.auth.dto.PasswordChangeRequest;
import com.certsniper.auth.dto.PasswordResetRequest;
import com.certsniper.global.exception.BusinessException;
import com.certsniper.global.exception.ErrorCode;
import com.certsniper.user.entity.User;
import com.certsniper.user.service.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class PasswordService {

    private final UserService userService;
    private final EmailVerificationService emailVerificationService;
    private final AuthService authService;
    private final PasswordEncoder passwordEncoder;

    /**
     * 비밀번호 재설정 (AUTH-05, 로그인 전).
     * 1) 새 비밀번호 규칙 2) PASSWORD_RESET 이메일 인증 완료 여부 3) 가입된 이메일인지
     * → BCrypt로 저장하고, 다른 기기의 로그인은 모두 끊는다.
     */
    @Transactional
    public void resetPassword(PasswordResetRequest request) {
        String email = AuthRules.normalizeEmail(request.email());
        AuthRules.requireValidPassword(request.newPassword());
        emailVerificationService.checkVerified(email, EmailVerificationService.PURPOSE_PASSWORD_RESET);

        User user = userService.findByEmail(email);
        if (user == null || "WITHDRAWN".equals(user.getStatus())) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "가입되지 않은 이메일입니다.");
        }
        userService.updatePassword(user.getId(), passwordEncoder.encode(request.newPassword()));
        authService.revokeAllTokens(user.getId());
        emailVerificationService.clearVerified(email, EmailVerificationService.PURPOSE_PASSWORD_RESET);
    }

    /**
     * 비밀번호 변경 (AUTH-06, 마이페이지 · 담당: 최기완).
     * 1) 새 비밀번호 규칙 2) PASSWORD_CHANGE 이메일 인증 3) 현재 비밀번호 일치 4) 현재와 다른 값
     * → 저장 후 모든 기기 로그아웃
     */
    @Transactional
    public void changePassword(Long userId, PasswordChangeRequest request) {
        AuthRules.requireValidPassword(request.newPassword());
        User user = userService.getUser(userId);
        emailVerificationService.checkVerified(user.getEmail(), EmailVerificationService.PURPOSE_PASSWORD_CHANGE);
        if (!passwordEncoder.matches(request.currentPassword(), user.getPassword())) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "현재 비밀번호가 일치하지 않습니다.");
        }
        if (passwordEncoder.matches(request.newPassword(), user.getPassword())) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "현재 비밀번호와 다른 비밀번호를 입력해 주세요.");
        }
        userService.updatePassword(userId, passwordEncoder.encode(request.newPassword()));
        authService.revokeAllTokens(userId);
        emailVerificationService.clearVerified(user.getEmail(), EmailVerificationService.PURPOSE_PASSWORD_CHANGE);
    }
}