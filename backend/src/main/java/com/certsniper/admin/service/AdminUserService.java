package com.certsniper.admin.service;

import com.certsniper.admin.dto.AdminUserDetailResponse;
import com.certsniper.admin.dto.ProfileCorrectionRequest;
import com.certsniper.admin.dto.SuspendRequest;
import com.certsniper.auth.service.AuthService;
import com.certsniper.global.common.PageResponse;
import com.certsniper.global.exception.BusinessException;
import com.certsniper.global.exception.ErrorCode;
import com.certsniper.user.entity.User;
import com.certsniper.user.service.UserService;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** ADMIN-02 회원 관리, ADMIN-07 정지·해제. 회원 데이터 변경은 UserService가 하고 여기서는 순서·이력만 담당 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdminUserService {

    private static final Set<String> USER_STATUSES = Set.of("ACTIVE", "SUSPENDED", "WITHDRAWN");
    private static final int MAX_PAGE_SIZE = 100;
    private static final String TARGET_TABLE = "users";
    /** 해제 API에는 사유 입력이 없음. UserService.unsuspend의 상태 이력 문구와 같게 남김 */
    private static final String UNSUSPEND_REASON = "관리자 정지 해제";

    private final UserService userService;
    private final AuthService authService;
    private final AuditLogService auditLogService;
    private final ObjectMapper objectMapper;

    public PageResponse<AdminUserDetailResponse> getUsers(String keyword, String status, int page, int size) {
        if (page < 0 || size < 1 || size > MAX_PAGE_SIZE) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR);
        }
        String s = status == null || status.isBlank() ? null : status;
        if (s != null && !USER_STATUSES.contains(s)) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR);
        }
        PageRequest pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt", "id"));
        return PageResponse.of(userService.searchUsers(keyword, s, pageable).map(AdminUserService::toResponse));
    }

    public AdminUserDetailResponse getUser(Long targetUserId) {
        return toResponse(userService.getUser(targetUserId));
    }

    @Transactional
    public void correctUser(Long userId, Long targetUserId, ProfileCorrectionRequest request) {
        String before = profileJson(userService.getUser(targetUserId));
        userService.correctProfile(targetUserId, request.name(), request.nickname(),
                request.universityId(), request.collegeId(), request.majorId(), request.grade());
        String after = profileJson(userService.getUser(targetUserId));
        auditLogService.record(userId, targetUserId, "UPDATE_PROFILE", TARGET_TABLE, String.valueOf(targetUserId),
                before, after, request.reason());
    }

    @Transactional
    public void suspendUser(Long userId, Long targetUserId, SuspendRequest request) {
        User target = userService.getUser(targetUserId);
        // 관리자 계정은 정지하지 않음 (자기 자신을 정지하면 관리자 화면에 다시 들어올 수 없음)
        if ("ADMIN".equals(target.getRole())) {
            throw new BusinessException(ErrorCode.FORBIDDEN);
        }
        String before = statusJson(target);
        userService.suspend(targetUserId, request.suspendedUntil(), request.reason(), userId);
        authService.revokeAllTokens(targetUserId);
        String after = statusJson(userService.getUser(targetUserId));
        auditLogService.record(userId, targetUserId, "SUSPEND", TARGET_TABLE, String.valueOf(targetUserId),
                before, after, request.reason());
    }

    @Transactional
    public void unsuspendUser(Long userId, Long targetUserId) {
        String before = statusJson(userService.getUser(targetUserId));
        userService.unsuspend(targetUserId, userId);
        String after = statusJson(userService.getUser(targetUserId));
        auditLogService.record(userId, targetUserId, "UNSUSPEND", TARGET_TABLE, String.valueOf(targetUserId),
                before, after, UNSUSPEND_REASON);
    }

    private static AdminUserDetailResponse toResponse(User u) {
        return new AdminUserDetailResponse(
                u.getId(),
                u.getEmail(),
                u.getName(),
                u.getNickname(),
                u.getRole(),
                u.getStatus(),
                u.getUniversityId(),
                u.getCollegeId(),
                u.getMajorId(),
                u.getGrade(),
                u.getConfirmedHiddenCount() == null ? 0 : u.getConfirmedHiddenCount(),
                u.getSuspendedUntil(),
                u.getCreatedAt());
    }

    /** 정정 이력: 관리자가 바꿀 수 있는 값만 (이메일·비밀번호는 넣지 않음) */
    private String profileJson(User u) {
        Map<String, Object> values = new LinkedHashMap<>();
        values.put("name", u.getName());
        values.put("nickname", u.getNickname());
        values.put("university_id", u.getUniversityId());
        values.put("college_id", u.getCollegeId());
        values.put("major_id", u.getMajorId());
        values.put("grade", u.getGrade());
        return toJson(values);
    }

    private String statusJson(User u) {
        Map<String, Object> values = new LinkedHashMap<>();
        values.put("status", u.getStatus());
        values.put("suspended_until", u.getSuspendedUntil() == null ? null : u.getSuspendedUntil().toString());
        return toJson(values);
    }

    private String toJson(Map<String, Object> values) {
        try {
            return objectMapper.writeValueAsString(values);
        } catch (JsonProcessingException e) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR);
        }
    }
}
