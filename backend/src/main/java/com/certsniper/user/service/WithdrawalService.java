package com.certsniper.user.service;

import com.certsniper.auth.service.AuthService;
import com.certsniper.favorite.service.FavoriteService;
import com.certsniper.global.exception.BusinessException;
import com.certsniper.global.exception.ErrorCode;
import com.certsniper.global.util.DateUtils;
import com.certsniper.planner.service.PlannerService;
import com.certsniper.support.service.InquiryService;
import com.certsniper.targetexam.service.TargetExamService;
import com.certsniper.user.dto.WithdrawRequest;
import com.certsniper.user.entity.AccountStatusHistory;
import com.certsniper.user.entity.User;
import com.certsniper.user.repository.AccountStatusHistoryRepository;
import com.certsniper.user.repository.UserCertificateRepository;
import com.certsniper.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class WithdrawalService {

    private static final int WITHDRAWAL_GRACE_DAYS = 7;

    private final UserRepository userRepository;
    private final AccountStatusHistoryRepository accountStatusHistoryRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthService authService;
    private final UserCertificateRepository userCertificateRepository;
    private final FavoriteService favoriteService;
    private final TargetExamService targetExamService;
    private final PlannerService plannerService;
    private final InquiryService inquiryService;

    /** 현재 비밀번호 확인 → 탈퇴 대기(7일 유예) → 이력 → 모든 기기 로그아웃 */
    @Transactional
    public void requestWithdrawal(Long userId, WithdrawRequest request) {
        User u = findUser(userId);
        if ("WITHDRAWAL_PENDING".equals(u.getStatus())) {
            throw new BusinessException(ErrorCode.DUPLICATE);
        }
        if (!"ACTIVE".equals(u.getStatus())) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR);
        }
        if (!passwordEncoder.matches(request.password(), u.getPassword())) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "비밀번호가 일치하지 않습니다.");
        }
        u.requestWithdrawal(DateUtils.now());
        accountStatusHistoryRepository.save(AccountStatusHistory.of(
                userId, "WITHDRAW_REQUEST", "ACTIVE", "WITHDRAWAL_PENDING", null, null, null));
        authService.revokeAllTokens(userId);
    }

    @Transactional
    public void cancelWithdrawal(Long userId) {
        User u = findUser(userId);
        if (!"WITHDRAWAL_PENDING".equals(u.getStatus())) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR);
        }
        u.activate();
        accountStatusHistoryRepository.save(AccountStatusHistory.of(
                userId, "WITHDRAW_CANCEL", "WITHDRAWAL_PENDING", "ACTIVE", null, null, null));
    }

    /**
     * 7일 유예가 끝난 탈퇴 계정 정리 (스케줄러).
     * 합격수기(신고·숨김 이력, 저격 등급 포함)와 닉네임은 남기고, 나머지 개인 데이터는 삭제한다.
     */
    @Transactional
    public void deleteExpiredWithdrawals() {
        for (Long userId : userRepository.findExpiredWithdrawalIds(DateUtils.now().minusDays(WITHDRAWAL_GRACE_DAYS))) {
            // 벌크 삭제가 영속성 컨텍스트를 비우므로, 회원 정보는 삭제를 마친 뒤 다시 읽어서 바꾼다
            favoriteService.deleteAllByUser(userId);
            inquiryService.deleteAllByUser(userId);
            userCertificateRepository.deleteAllByUserId(userId);
            plannerService.deleteAllByUser(userId);
            targetExamService.deleteAllByUser(userId);
            findUser(userId).withdraw();
            accountStatusHistoryRepository.save(AccountStatusHistory.of(
                    userId, "WITHDRAW_CONFIRM", "WITHDRAWAL_PENDING", "WITHDRAWN", null, null, null));
        }
    }

    private User findUser(Long userId) {
        return userRepository.findById(userId).orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND));
    }
}
