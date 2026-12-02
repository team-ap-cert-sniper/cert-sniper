package com.certsniper.admin.service;

import com.certsniper.admin.dto.AdminReportResponse;
import com.certsniper.admin.dto.ReviewRequest;
import com.certsniper.auth.service.AuthService;
import com.certsniper.global.common.PageResponse;
import com.certsniper.global.exception.BusinessException;
import com.certsniper.global.exception.ErrorCode;
import com.certsniper.passstory.dto.PassStoryDetailResponse;
import com.certsniper.passstory.service.PassStoryService;
import com.certsniper.rank.service.RankService;
import com.certsniper.report.entity.PassStoryReport;
import com.certsniper.report.service.ReportService;
import com.certsniper.user.service.UserService;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * ADMIN-05 신고 검토, ADMIN-06 재검토.
 * 글 상태·신고 상태·누적 숨김·등급은 각 담당 서비스가 바꾸고, 여기서는 순서·처리 이력·관리자 이력만 담당
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdminReportService {

    private static final Set<String> REPORT_STATUSES = Set.of("PENDING", "CONFIRMED", "DISMISSED");
    private static final Set<String> REVIEW_ACTIONS = Set.of("CONFIRM_HIDE", "DISMISS");
    /** 재검토: 숨김 기각(UNHIDE) · 숨김 유지(CONFIRM_HIDE). 이력 action CHECK 값 그대로 */
    private static final Set<String> RE_REVIEW_ACTIONS = Set.of("UNHIDE", "CONFIRM_HIDE");
    /** 재검토는 작성자가 고친 뒤 검토를 기다리는 글만 */
    private static final String REVIEW_PENDING = "REVIEW_PENDING";
    private static final int MAX_PAGE_SIZE = 100;
    private static final String TARGET_TABLE = "pass_stories";
    private static final String ACTOR_ROLE = "ADMIN";
    private static final String DELETED = "DELETED";

    private final ReportService reportService;
    private final PassStoryService passStoryService;
    private final UserService userService;
    private final AuthService authService;
    private final RankService rankService;
    private final AuditLogService auditLogService;
    private final ObjectMapper objectMapper;

    /** 대기 신고는 오래된 순(먼저 들어온 신고부터 처리), 그 밖에는 최신순 */
    public PageResponse<AdminReportResponse> getReports(String status, int page, int size) {
        if (page < 0 || size < 1 || size > MAX_PAGE_SIZE) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR);
        }
        String s = status == null || status.isBlank() ? null : status;
        if (s != null && !REPORT_STATUSES.contains(s)) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR);
        }
        Sort.Direction direction = "PENDING".equals(s) ? Sort.Direction.ASC : Sort.Direction.DESC;
        PageRequest pageable = PageRequest.of(page, size, Sort.by(direction, "createdAt", "id"));
        Page<PassStoryReport> reports = reportService.getReportsForAdmin(s, pageable);
        // 자격증 이름은 글 여러 건을 한 번에 조회 (삭제·숨김 글 포함). 글이 없으면 이름 null
        Map<Long, PassStoryDetailResponse> stories = reports.isEmpty() ? Map.of()
                : passStoryService.getPassStoriesForAdmin(
                        reports.stream().map(PassStoryReport::getStoryId).collect(Collectors.toSet()));
        return PageResponse.of(reports.map(r -> toResponse(r, stories.get(r.getStoryId()))));
    }

    @Transactional
    public void reviewReport(Long userId, Long reportId, ReviewRequest request) {
        String action = request.action();
        if (!REVIEW_ACTIONS.contains(action)) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR);
        }
        boolean confirm = "CONFIRM_HIDE".equals(action);
        // 숨김 확정은 관리자 이력(STORY_HIDE) 사유가 필수. 아무것도 바꾸기 전에 막음
        if (confirm && isBlank(request.reasonText())) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "숨김 확정 사유를 입력해 주세요.");
        }
        PassStoryReport report = reportService.getReport(reportId);
        if (!"PENDING".equals(report.getStatus())) {
            throw new BusinessException(ErrorCode.DUPLICATE, "이미 처리된 신고입니다.");
        }
        Long storyId = report.getStoryId();
        PassStoryDetailResponse story = passStoryService.getPassStoryForAdmin(storyId);
        Long authorId = story.userId();
        String previous = story.status();
        // 신고 뒤 작성자가 지운 글은 삭제 그대로 두고 신고만 처리. 숨김 확정이면 누적 숨김은 올림 (삭제로 제재 회피 방지)
        boolean deleted = DELETED.equals(previous);
        String next = deleted ? DELETED : confirm ? "HIDDEN" : "PUBLISHED";

        reportService.resolve(reportId, confirm ? "CONFIRMED" : "DISMISSED");
        if (!deleted) {
            passStoryService.changeStatus(storyId, next, null);
        }
        if (confirm) {
            if (userService.addConfirmedHidden(authorId)) {
                authService.revokeAllTokens(authorId);
            }
            rankService.recalculate(authorId);
        }
        reportService.recordModeration(storyId, action, userId, ACTOR_ROLE, reportId, report.getReportType(),
                previous, next);
        auditLogService.record(userId, authorId, confirm ? "STORY_HIDE" : "STORY_KEEP", TARGET_TABLE,
                String.valueOf(storyId), statusJson(previous, null), statusJson(next, reportId),
                request.reasonText());
    }

    /**
     * 작성자가 숨김 글을 고친 뒤(재검토 대기) 관리자 판단.
     * 숨김 기각(UNHIDE): 공개 + 숨김 확정 때 올린 누적 숨김 −1 → 결과적으로 누적 없음.
     * 숨김 유지(CONFIRM_HIDE): 다시 숨김 확정 상태로, 작성자가 또 고칠 수 있음. 누적은 그대로 (이미 +1)
     */
    @Transactional
    public void reReviewPassStory(Long userId, Long storyId, ReviewRequest request) {
        String action = request.action();
        if (!RE_REVIEW_ACTIONS.contains(action)) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR);
        }
        boolean unhide = "UNHIDE".equals(action);
        // 숨김 유지는 관리자 이력(STORY_HIDE) 사유가 필수. 아무것도 바꾸기 전에 막음
        if (!unhide && isBlank(request.reasonText())) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "숨김 유지 사유를 입력해 주세요.");
        }
        PassStoryDetailResponse story = passStoryService.getPassStoryForAdmin(storyId);
        String previous = story.status();
        if (!REVIEW_PENDING.equals(previous)) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "작성자가 고친 뒤 재검토를 요청한 글만 재검토할 수 있습니다.");
        }
        String next = unhide ? "PUBLISHED" : "HIDDEN";
        Long authorId = story.userId();

        passStoryService.changeStatus(storyId, next, null);
        Long reportId = null;
        if (unhide) {
            userService.subtractConfirmedHidden(authorId);
            reportId = reportService.dismissLatestConfirmed(storyId);
        }
        rankService.recalculate(authorId);
        reportService.recordModeration(storyId, action, userId, ACTOR_ROLE, reportId, null, previous, next);
        auditLogService.record(userId, authorId, unhide ? "STORY_UNHIDE" : "STORY_HIDE", TARGET_TABLE,
                String.valueOf(storyId), statusJson(previous, null), statusJson(next, null), request.reasonText());
    }

    private static AdminReportResponse toResponse(PassStoryReport r, PassStoryDetailResponse story) {
        return new AdminReportResponse(r.getId(), r.getStoryId(), story == null ? null : story.jmfldnm(), r.getReporterId(), r.getReportType(),
                r.getStatus(), r.getCreatedAt());
    }

    private String statusJson(String status, Long reportId) {
        Map<String, Object> values = new LinkedHashMap<>();
        values.put("status", status);
        if (reportId != null) {
            values.put("report_id", reportId);
        }
        try {
            return objectMapper.writeValueAsString(values);
        } catch (JsonProcessingException e) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR);
        }
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
