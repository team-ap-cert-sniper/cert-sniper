package com.certsniper.auth.service;

import com.certsniper.auth.dto.LoginRequest;
import com.certsniper.auth.dto.LoginResponse;
import com.certsniper.auth.dto.NicknameCheckResponse;
import com.certsniper.auth.dto.RegisterRequest;
import com.certsniper.auth.dto.TokenRefreshRequest;
import com.certsniper.auth.entity.UserToken;
import com.certsniper.auth.repository.UserTokenRepository;
import com.certsniper.global.exception.BusinessException;
import com.certsniper.global.exception.ErrorCode;
import com.certsniper.global.security.JwtTokenProvider;
import com.certsniper.global.security.TokenRevocationStore;
import com.certsniper.global.util.DateUtils;
import com.certsniper.option.service.OptionService;
import com.certsniper.qualification.service.QualificationCatalog;
import com.certsniper.user.entity.User;
import com.certsniper.user.service.UserService;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AuthService {

    /** 이메일 인증 용도: 회원가입 */
    public static final String PURPOSE_REGISTER = "REGISTER";

    private final UserTokenRepository userTokenRepository;
    private final UserService userService;
    private final EmailVerificationService emailVerificationService;
    private final OptionService optionService;
    private final QualificationCatalog qualificationCatalog;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider jwtTokenProvider;
    private final LoginAttemptStore loginAttemptStore;
    private final TokenRevocationStore tokenRevocationStore;

    private static final String STATUS_SUSPENDED = "SUSPENDED";
    private static final String STATUS_WITHDRAWN = "WITHDRAWN";

    /**
     * 회원가입 (AUTH-01). 화면 검사와 별개로 서버에서 다시 검증한다.
     * 1) 이메일 규칙(허용 도메인 9개 포함) 2) 비밀번호 규칙 3) 닉네임 규칙
     * 4) 이메일 인증 완료 여부 5) 대학·전공·학년 묶음 6) 보유 자격 종목코드(중복·빈 값·없는 코드)
     * 7) 저장 직전 이메일·닉네임 중복 재확인 후 BCrypt 해시로 저장.
     * 자동 로그인은 하지 않는다.
     */
    @Transactional
    public void register(RegisterRequest request) {
        String email = AuthRules.normalizeEmail(request.email());
        String nickname = AuthRules.normalizeNickname(request.nickname());
        AuthRules.requireValidEmail(email);
        AuthRules.requireValidPassword(request.password());
        AuthRules.requireValidNickname(nickname);

        emailVerificationService.checkVerified(email, PURPOSE_REGISTER);
        optionService.validateSchoolInfo(
                request.universityId(), request.collegeId(), request.majorId(), request.grade());
        // 없는 종목코드가 DB까지 가지 않도록 저장 전에 막음 (문제 있으면 400 "보유 자격을 다시 확인해 주세요.")
        qualificationCatalog.owned(request.ownedJmcds());

        if (userService.findByEmail(email) != null) {
            throw new BusinessException(ErrorCode.DUPLICATE, "이미 가입된 이메일입니다.");
        }
        if (!userService.isNicknameAvailable(nickname)) {
            throw new BusinessException(ErrorCode.DUPLICATE, "이미 사용 중인 닉네임입니다.");
        }

        // 소문자로 바꾼 이메일·앞뒤 공백을 뺀 닉네임으로 저장
        RegisterRequest normalized = new RegisterRequest(
                email, request.password(), request.name().trim(), nickname,
                request.universityId(), request.collegeId(), request.majorId(), request.grade(),
                request.ownedJmcds(), request.ownedCertNames());
        userService.createUser(normalized, passwordEncoder.encode(request.password()));
        emailVerificationService.clearVerified(email, PURPOSE_REGISTER);
    }

    /** 닉네임 중복 확인 (2~10자, 공백 제거 후 비교) */
    public NicknameCheckResponse checkNickname(String nickname) {
        String normalized = AuthRules.normalizeNickname(nickname);
        AuthRules.requireValidNickname(normalized);
        return new NicknameCheckResponse(normalized, userService.isNicknameAvailable(normalized));
    }

    /**
     * 로그인 (AUTH-02).
     * 이메일이 없거나 비밀번호가 틀리거나 탈퇴 확정 계정이면 같은 문구(LOGIN_FAILED)로 막는다.
     * 정지 기간이 끝났으면 ACTIVE로 되돌린 뒤, 아직 정지 중이면 정지 종료 일시를 안내한다.
     * 탈퇴 대기(7일 유예) 중에 로그인하면 탈퇴 신청을 철회한다.
     * 5회 연속 실패하면 5분 동안 로그인을 막는다 (LoginAttemptStore, 없는 이메일도 똑같이 셈).
     */
    @Transactional
    public LoginResponse login(LoginRequest request) {
        String email = AuthRules.normalizeEmail(request.email());
        requireNotLocked(email);
        User user = userService.findByEmail(email);
        if (user == null
                || STATUS_WITHDRAWN.equals(user.getStatus())
                || !passwordEncoder.matches(request.password(), user.getPassword())) {
            if (email != null && loginAttemptStore.recordFailure(email)) {
                requireNotLocked(email);
            }
            throw new BusinessException(ErrorCode.LOGIN_FAILED);
        }
        loginAttemptStore.reset(email);
        userService.releaseExpiredSuspension(user.getId());
        requireNotSuspended(user);
        boolean withdrawalCanceled = userService.cancelWithdrawal(user.getId());
        return issueTokens(user, UUID.randomUUID().toString(), withdrawalCanceled);
    }

    private void requireNotLocked(String email) {
        Duration locked = email == null ? null : loginAttemptStore.lockedFor(email);
        if (locked != null) {
            long minutes = Math.max(1, (locked.getSeconds() + 59) / 60);
            throw new BusinessException(ErrorCode.TOO_MANY_REQUESTS,
                    "비밀번호를 " + LoginAttemptStore.MAX_FAILURES + "회 잘못 입력해 로그인이 잠시 제한됐어요.\n"
                            + minutes + "분 후에 다시 시도해 주세요.");
        }
    }

    /**
     * 토큰 재발급. Refresh Token은 한 번 쓰면 폐기하고 새 것을 준다(같은 로그인 = 같은 family).
     * 없거나 만료된 토큰은 INVALID_TOKEN → 화면은 로그아웃 처리.
     * 이미 쓴 토큰이 다시 들어오면(탈취 의심) 그 로그인(family)의 토큰을 전부 끊는다.
     */
    @Transactional(noRollbackFor = BusinessException.class)
    public LoginResponse refreshToken(TokenRefreshRequest request) {
        String hash = jwtTokenProvider.hash(request.refreshToken());
        UserToken saved = userTokenRepository.findByTokenHash(hash).orElse(null);
        if (saved == null) {
            String reused = tokenRevocationStore.reusedFamily(hash);
            if (reused != null) {
                userTokenRepository.deleteByTokenFamily(reused);
                tokenRevocationStore.revokeFamily(reused);
            }
            throw new BusinessException(ErrorCode.INVALID_TOKEN);
        }
        userTokenRepository.delete(saved);
        tokenRevocationStore.markUsed(hash, saved.getTokenFamily(),
                saved.getExpiresAt().atZone(DateUtils.ZONE).toInstant());
        if (saved.isExpired(DateUtils.now())) {
            throw new BusinessException(ErrorCode.INVALID_TOKEN);
        }
        User user = userService.getUser(saved.getUserId());
        if (STATUS_WITHDRAWN.equals(user.getStatus())) {
            throw new BusinessException(ErrorCode.INVALID_TOKEN);
        }
        userService.releaseExpiredSuspension(user.getId());
        requireNotSuspended(user);
        return issueTokens(user, saved.getTokenFamily(), false);
    }

    /** 로그아웃: 이 기기의 Refresh Token 폐기 + 이 기기 Access Token도 바로 막음 (이미 없으면 그냥 성공) */
    @Transactional
    public void logout(TokenRefreshRequest request) {
        userTokenRepository.findByTokenHash(jwtTokenProvider.hash(request.refreshToken()))
                .ifPresent(token -> {
                    tokenRevocationStore.revokeFamily(token.getTokenFamily());
                    userTokenRepository.delete(token);
                });
    }

    /** 탈퇴·비밀번호 변경·재설정·정지 시 모든 로그인 토큰 폐기 (Access Token도 만료 전에 바로 막음) */
    @Transactional
    public void revokeAllTokens(Long userId) {
        userTokenRepository.findByUserId(userId)
                .forEach(token -> tokenRevocationStore.revokeFamily(token.getTokenFamily()));
        userTokenRepository.deleteByUserId(userId);
    }

    private void requireNotSuspended(User user) {
        if (STATUS_SUSPENDED.equals(user.getStatus())) {
            LocalDateTime until = user.getSuspendedUntil();
            String message = "운영정책 위반(신고 누적 등)으로 현재 계정의 로그인이 제한됩니다.";
            if (until != null) {
                message += "\n정지 해제까지 " + remaining(DateUtils.now(), until) + " 남았으며, 해제 후 정상 이용이 가능합니다.";
            }
            throw new BusinessException(ErrorCode.ACCOUNT_SUSPENDED, message);
        }
    }

    /** 남은 정지 시간 "2일 14시간 30분" (0인 단위는 생략, 분은 올림이라 최소 1분) */
    static String remaining(LocalDateTime now, LocalDateTime until) {
        long minutes = Math.max(1, (Duration.between(now, until).getSeconds() + 59) / 60);
        long days = minutes / (24 * 60);
        long hours = minutes / 60 % 24;
        long mins = minutes % 60;
        return ((days > 0 ? days + "일 " : "") + (hours > 0 ? hours + "시간 " : "") + (mins > 0 ? mins + "분" : "")).trim();
    }

    private LoginResponse issueTokens(User user, String tokenFamily, boolean withdrawalCanceled) {
        String accessToken = jwtTokenProvider.createAccessToken(user.getId(), user.getRole(), tokenFamily);
        String refreshToken = jwtTokenProvider.createRefreshToken();
        userTokenRepository.save(UserToken.issue(
                user.getId(),
                jwtTokenProvider.hash(refreshToken),
                tokenFamily,
                DateUtils.now().plus(jwtTokenProvider.getRefreshTokenValidity())));
        return new LoginResponse(accessToken, refreshToken, user.getId(), user.getNickname(), user.getRole(),
                withdrawalCanceled);
    }
}