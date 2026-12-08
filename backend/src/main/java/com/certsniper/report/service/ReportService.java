package com.certsniper.report.service;

import com.certsniper.global.common.PageResponse;
import com.certsniper.global.exception.BusinessException;
import com.certsniper.global.exception.ErrorCode;
import com.certsniper.passstory.entity.PassStory;
import com.certsniper.passstory.repository.PassStoryRepository;
import com.certsniper.passstory.service.PassStoryService;
import com.certsniper.qualification.service.QualificationService;
import com.certsniper.report.dto.MyReportResponse;
import com.certsniper.report.dto.ReportRequest;
import com.certsniper.report.entity.PassStoryModerationLog;
import com.certsniper.report.entity.PassStoryReport;
import com.certsniper.report.repository.PassStoryModerationLogRepository;
import com.certsniper.report.repository.PassStoryReportRepository;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.context.annotation.Lazy;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class ReportService {

    private static final Set<String> REPORT_STATUSES = Set.of("PENDING", "CONFIRMED", "DISMISSED");
    private static final Set<String> RESOLVE_STATUSES = Set.of("CONFIRMED", "DISMISSED");
    private static final int MAX_PAGE_SIZE = 50;

    private final PassStoryReportRepository passStoryReportRepository;
    private final PassStoryModerationLogRepository passStoryModerationLogRepository;
    private final PassStoryRepository passStoryRepository;
    private final PassStoryService passStoryService;
    private final QualificationService qualificationService;

    // PassStoryService도 recordModeration 때문에 이 서비스를 받으므로 @Lazy로 순환 참조를 끊는다
    public ReportService(
            PassStoryReportRepository passStoryReportRepository,
            PassStoryModerationLogRepository passStoryModerationLogRepository,
            PassStoryRepository passStoryRepository,
            @Lazy PassStoryService passStoryService,
            QualificationService qualificationService) {
        this.passStoryReportRepository = passStoryReportRepository;
        this.passStoryModerationLogRepository = passStoryModerationLogRepository;
        this.passStoryRepository = passStoryRepository;
        this.passStoryService = passStoryService;
        this.qualificationService = qualificationService;
    }

    /**
     * 본인 글 FORBIDDEN, 이미 숨김·재검토 대기 ALREADY_HIDDEN.
     * 같은 글 재신고는 예전 신고가 기각됐으면(숨김 해제 뒤) 그 신고를 다시 검토 대기로, 숨김 확정 신고면 DUPLICATE
     * (대기 신고가 쌓이면 확정마다 작성자 누적 숨김이 중복으로 오름). 즉시 숨김 + 이력
     */
    @Transactional
    public void reportPassStory(Long userId, Long storyId, ReportRequest request) {
        PassStory story = passStoryRepository.findById(storyId)
                .filter(s -> !"DELETED".equals(s.getStatus()))
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND));
        if (story.getUserId().equals(userId)) {
            throw new BusinessException(ErrorCode.FORBIDDEN);
        }
        if (!"PUBLISHED".equals(story.getStatus())) {
            throw new BusinessException(ErrorCode.ALREADY_HIDDEN);
        }
        PassStoryReport previous = passStoryReportRepository.findByStoryIdAndReporterId(storyId, userId).orElse(null);
        if (previous != null && !"DISMISSED".equals(previous.getStatus())) {
            throw new BusinessException(ErrorCode.DUPLICATE);
        }
        PassStoryReport report;
        if (previous != null) {
            previous.reopen(request.reportType());
            report = previous;
        } else {
            report = passStoryReportRepository.save(PassStoryReport.of(storyId, userId, request.reportType()));
        }

        passStoryService.hideByReport(storyId, request.reportType());
        recordModeration(storyId, "REPORT_HIDE", userId, "REPORTER", report.getId(), request.reportType(),
                "PUBLISHED", "HIDDEN");
    }

    /** 마이페이지 신고내역: 내 글에 들어온 신고, 최신순 (status가 null이면 전부) */
    public PageResponse<MyReportResponse> getMyReports(Long userId, String status, int page, int size) {
        if ((status != null && !REPORT_STATUSES.contains(status)) || page < 0 || size < 1 || size > MAX_PAGE_SIZE) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR);
        }
        Page<PassStoryReport> reports = passStoryReportRepository.findReportsOnUserStories(userId, status,
                PageRequest.of(page, size, Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"))));
        Map<Long, String> jmcdByStory = passStoryRepository
                .findAllById(reports.stream().map(PassStoryReport::getStoryId).collect(Collectors.toSet()))
                .stream()
                .collect(Collectors.toMap(PassStory::getId, PassStory::getJmcd));
        Map<String, String> names = new HashMap<>();
        return PageResponse.of(reports.map(r -> new MyReportResponse(
                r.getStoryId(),
                names.computeIfAbsent(jmcdByStory.get(r.getStoryId()), j -> qualificationService.getInfo(j).jmfldnm()),
                r.getReportType(),
                r.getStatus(),
                r.getCreatedAt())));
    }

    /** admin 대시보드: 미처리 신고 수 */
    public long countPending() {
        return passStoryReportRepository.countByStatus("PENDING");
    }

    /** passstory 수정·삭제, admin 검토·재검토: 게시글 상태 변경 이력 기록 */
    @Transactional
    public void recordModeration(Long storyId, String action, Long actorId, String actorRole, Long reportId, String reasonCode, String previousStatus, String newStatus) {
        recordModeration(storyId, action, actorId, actorRole, reportId, reasonCode, previousStatus, newStatus, null);
    }

    /** previousContent: 수정 전 글 내용 JSON (passstory 수정 시, 재검토 수정 전·후 비교용) */
    @Transactional
    public void recordModeration(Long storyId, String action, Long actorId, String actorRole, Long reportId, String reasonCode, String previousStatus, String newStatus, String previousContent) {
        passStoryModerationLogRepository.save(PassStoryModerationLog.of(
                storyId, action, actorId, actorRole, reportId, reasonCode, previousStatus, newStatus, previousContent));
    }

    /** admin 신고 목록 (status가 null이면 전체) */
    public Page<PassStoryReport> getReportsForAdmin(String status, Pageable pageable) {
        return status == null
                ? passStoryReportRepository.findAll(pageable)
                : passStoryReportRepository.findByStatus(status, pageable);
    }

    /** admin 신고 검토: 신고 1건 (글 번호·상태 등). 없으면 NOT_FOUND */
    public PassStoryReport getReport(Long reportId) {
        return passStoryReportRepository.findById(reportId)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND));
    }

    /**
     * admin 재검토 숨김 기각: 이 글의 마지막 숨김 확정 신고를 기각으로 바꿈.
     * 마이페이지 숨김 확정 횟수는 CONFIRMED 신고 수라서 누적 −1과 맞추려면 신고 상태도 바꿔야 함. 바꾼 신고 ID (없으면 null)
     */
    @Transactional
    public Long dismissLatestConfirmed(Long storyId) {
        return passStoryReportRepository.findFirstByStoryIdAndStatusOrderByCreatedAtDescIdDesc(storyId, "CONFIRMED")
                .map(r -> {
                    r.resolve("DISMISSED");
                    return r.getId();
                })
                .orElse(null);
    }

    /** admin 신고 처리 결과 (CONFIRMED · DISMISSED) */
    @Transactional
    public void resolve(Long reportId, String status) {
        if (!RESOLVE_STATUSES.contains(status)) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR);
        }
        passStoryReportRepository.findById(reportId)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND))
                .resolve(status);
    }
}
