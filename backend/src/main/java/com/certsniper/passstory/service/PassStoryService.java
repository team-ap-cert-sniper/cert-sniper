package com.certsniper.passstory.service;

import com.certsniper.global.common.PageResponse;
import com.certsniper.global.exception.BusinessException;
import com.certsniper.global.exception.ErrorCode;
import com.certsniper.global.util.DateUtils;
import com.certsniper.global.util.HtmlSanitizer;
import com.certsniper.passstory.dto.PassStoryCardResponse;
import com.certsniper.passstory.dto.PassStoryDetailResponse;
import com.certsniper.passstory.dto.PassStoryRequest;
import com.certsniper.passstory.entity.PassStory;
import com.certsniper.passstory.repository.PassStoryRepository;
import com.certsniper.qualification.service.QualificationService;
import com.certsniper.rank.dto.RankUpResponse;
import com.certsniper.rank.service.RankService;
import com.certsniper.report.service.ReportService;
import com.certsniper.user.service.UserService;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Collection;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class PassStoryService {

    private static final int PREVIEW_LENGTH = 100;
    private static final int MAX_PAGE_SIZE = 50;
    private static final int MAX_BODY_LENGTH = 1500;
    private static final Set<String> STATUSES = Set.of("PUBLISHED", "HIDDEN", "REVIEW_PENDING", "DELETED");
    private static final Set<String> REASONS = Set.of("IRRELEVANT", "ABUSE", "PRIVACY", "AD", "ETC");
    private static final ObjectMapper JSON = new ObjectMapper();

    private final PassStoryRepository passStoryRepository;
    private final RankService rankService;
    private final ReportService reportService;
    private final UserService userService;
    private final QualificationService qualificationService;

    /**
     * 전체: 공개 글만 / jmcds: 해당 종목 공개 글 / mine: 삭제 제외 내 글 전부(숨김·재검토 대기 포함).
     * mine + hidden: true면 숨김·재검토 대기만, false면 공개만 (마이페이지 분리 표시).
     * keyword: 자격증 이름 부분 일치 (jmcds 대신 씀, mine과 함께 쓸 수 있음)
     */
    public PageResponse<PassStoryCardResponse> getPassStories(
            Long userId,
            String keyword,
            List<String> jmcds,
            boolean mine,
            Boolean hidden,
            String sort,
            int page,
            int size) {
        if (!"LATEST".equals(sort) || page < 0 || size < 1 || size > MAX_PAGE_SIZE) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR);
        }
        PageRequest pageable = latest(page, size);
        if (keyword != null && !keyword.isBlank()) {
            jmcds = qualificationService.findJmcdsByName(keyword);
            if (jmcds.isEmpty()) {
                return PageResponse.of(Page.empty(pageable));
            }
        }
        boolean byJmcd = jmcds != null && !jmcds.isEmpty();
        Page<PassStory> stories;
        if (mine) {
            // 삭제 글 제외. hidden이 있으면 숨김·재검토 대기 / 공개 중 한쪽만
            List<String> statuses = hidden == null ? List.of("PUBLISHED", "HIDDEN", "REVIEW_PENDING")
                    : hidden ? List.of("HIDDEN", "REVIEW_PENDING") : List.of("PUBLISHED");
            stories = byJmcd
                    ? passStoryRepository.findByUserIdAndJmcdInAndStatusIn(userId, jmcds, statuses, pageable)
                    : passStoryRepository.findByUserIdAndStatusIn(userId, statuses, pageable);
        } else if (byJmcd) {
            stories = passStoryRepository.findByJmcdInAndStatus(jmcds, "PUBLISHED", pageable);
        } else {
            stories = passStoryRepository.findByStatus("PUBLISHED", pageable);
        }
        return PageResponse.of(toCards(stories));
    }

    private Page<PassStoryCardResponse> toCards(Page<PassStory> stories) {
        Set<Long> userIds = stories.stream().map(PassStory::getUserId).collect(Collectors.toSet());
        Map<Long, String> nicknames = userService.getNicknames(userIds);
        Map<Long, String> ranks = rankService.getCurrentRanks(userIds);
        Map<String, String> names = new HashMap<>();
        return stories.map(s -> new PassStoryCardResponse(
                s.getId(),
                s.getJmcd(),
                names.computeIfAbsent(s.getJmcd(), this::qualificationName),
                nicknames.get(s.getUserId()),
                ranks.get(s.getUserId()),
                preview(s.getBody()),
                s.getPrepPeriod(),
                s.getAttemptBand(),
                s.getStatus(),
                s.getCreatedAt()));
    }

    private static String preview(String body) {
        String text = HtmlSanitizer.toText(body);
        return text.length() <= PREVIEW_LENGTH ? text : text.substring(0, PREVIEW_LENGTH);
    }

    /** 없는 종목이면 getInfo가 NOT_FOUND */
    private String qualificationName(String jmcd) {
        return qualificationService.getInfo(jmcd).jmfldnm();
    }

    /** 타인의 숨김·재검토 대기 글은 본문·교재명을 빼고 반환 (화면은 status로 숨김 안내) */
    public PassStoryDetailResponse getPassStory(Long userId, Long storyId) {
        PassStory s = findActive(storyId);
        boolean mine = s.getUserId().equals(userId);
        boolean visible = mine || "PUBLISHED".equals(s.getStatus());
        return toDetail(s, userService.getNicknames(List.of(s.getUserId())).get(s.getUserId()),
                rankService.getCurrentRank(s.getUserId()), qualificationName(s.getJmcd()), visible, mine);
    }

    /** admin 신고 검토: 삭제·숨김 글 포함, 본문 그대로. 없으면 NOT_FOUND */
    public PassStoryDetailResponse getPassStoryForAdmin(Long storyId) {
        PassStory s = passStoryRepository.findById(storyId)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND));
        return toAdminDetails(List.of(s)).get(storyId);
    }

    /** admin 신고 목록: 글 ID → 상세 (삭제·숨김 글 포함). 없는 ID는 결과에서 빠짐 */
    public Map<Long, PassStoryDetailResponse> getPassStoriesForAdmin(Collection<Long> storyIds) {
        return toAdminDetails(passStoryRepository.findAllById(storyIds));
    }

    private Map<Long, PassStoryDetailResponse> toAdminDetails(List<PassStory> stories) {
        Set<Long> userIds = stories.stream().map(PassStory::getUserId).collect(Collectors.toSet());
        Map<Long, String> nicknames = userService.getNicknames(userIds);
        Map<Long, String> ranks = rankService.getCurrentRanks(userIds);
        Map<String, String> names = new HashMap<>();
        return stories.stream().collect(Collectors.toMap(PassStory::getId, s -> toDetail(s,
                nicknames.get(s.getUserId()), ranks.get(s.getUserId()),
                names.computeIfAbsent(s.getJmcd(), this::qualificationName), true, false)));
    }

    private static PassStoryDetailResponse toDetail(
            PassStory s, String nickname, String rank, String jmfldnm, boolean visible, boolean mine) {
        return new PassStoryDetailResponse(
                s.getId(),
                s.getUserId(),
                nickname,
                rank,
                s.getJmcd(),
                jmfldnm,
                visible ? s.getBody() : null,
                s.getExamineeBase(),
                s.getPrepPeriod(),
                s.getAttemptBand(),
                visible ? s.getTextbookName() : null,
                s.getPassScore(),
                s.getExamDate(),
                s.getStatus(),
                s.getHiddenReason(),
                s.getHiddenConfirmedAt() != null,
                mine,
                s.getCreatedAt());
    }

    @Transactional
    public RankUpResponse createPassStory(Long userId, PassStoryRequest request) {
        qualificationName(request.jmcd());
        requireNewCert(userId, request.jmcd(), null);
        passStoryRepository.save(PassStory.create(userId, request, sanitizeBody(request.body())));
        return rankService.recalculate(userId);
    }

    /**
     * 공개 글은 그대로 공개, 숨김 확정 글은 재검토 대기로. 종목이 바뀔 수 있어 등급도 다시 계산.
     * 신고 직후(관리자 검토 전)와 재검토 대기 중에는 결과가 나올 때까지 수정 불가
     */
    @Transactional
    public void updatePassStory(Long userId, Long storyId, PassStoryRequest request) {
        PassStory s = findOwnedActive(userId, storyId);
        if ("REVIEW_PENDING".equals(s.getStatus())
                || ("HIDDEN".equals(s.getStatus()) && s.getHiddenConfirmedAt() == null)) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "관리자 검토 결과가 나온 뒤에 수정할 수 있습니다.");
        }
        qualificationName(request.jmcd());
        requireNewCert(userId, request.jmcd(), storyId);
        String previous = s.getStatus();
        boolean published = "PUBLISHED".equals(previous);
        String next = published ? "PUBLISHED" : "REVIEW_PENDING";
        String previousContent = content(s);
        s.edit(request, sanitizeBody(request.body()));
        s.changeStatus(next);
        reportService.recordModeration(storyId, published ? "AUTHOR_EDIT" : "RESUBMIT", userId, "AUTHOR",
                null, null, previous, next, previousContent);
        rankService.recalculate(userId);
    }

    @Transactional
    public void deletePassStory(Long userId, Long storyId) {
        PassStory s = findOwnedActive(userId, storyId);
        String previous = s.getStatus();
        s.changeStatus("DELETED");
        reportService.recordModeration(storyId, "AUTHOR_DELETE", userId, "AUTHOR", null, null, previous, "DELETED");
        rankService.recalculate(userId);
    }

    /** admin 전체 글: 닉네임 부분 일치·상태 필터 (각각 비우면 조건 없음, 삭제 글 포함), 최신순 */
    public PageResponse<PassStoryCardResponse> getPassStoriesForAdmin(
            String nickname,
            String status,
            int page,
            int size) {
        String n = nickname == null || nickname.isBlank() ? null : nickname.trim();
        String s = status == null || status.isBlank() ? null : status;
        if ((s != null && !STATUSES.contains(s)) || page < 0 || size < 1 || size > MAX_PAGE_SIZE) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR);
        }
        return PageResponse.of(toCards(passStoryRepository.searchForAdmin(n, s, latest(page, size))));
    }

    private static PageRequest latest(int page, int size) {
        return PageRequest.of(page, size, Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id")));
    }

    /** report 신고: 즉시 숨김 (신고는 공개 글만 받음). 공개 글이 아니면 상태 유지 */
    @Transactional
    public void hideByReport(Long storyId, String reportType) {
        PassStory s = findActive(storyId);
        if ("PUBLISHED".equals(s.getStatus())) {
            s.hide(reportType);
        }
    }

    /**
     * admin 신고 검토·재검토: 게시 상태 변경.
     * HIDDEN = 숨김 확정(확정 시각 기록), PUBLISHED = 숨김 해제(사유·확정 시각 삭제).
     * 이력 기록·등급 재계산은 admin이 recordModeration·recalculate로 직접 호출
     */
    @Transactional
    public void changeStatus(Long storyId, String newStatus, String hiddenReason) {
        if (!STATUSES.contains(newStatus) || (hiddenReason != null && !REASONS.contains(hiddenReason))) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR);
        }
        PassStory s = passStoryRepository.findById(storyId)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND));
        switch (newStatus) {
            case "HIDDEN" -> {
                s.hide(hiddenReason != null ? hiddenReason : s.getHiddenReason());
                s.confirmHidden(DateUtils.now());
            }
            case "PUBLISHED" -> {
                s.changeStatus(newStatus);
                s.clearHidden();
            }
            default -> s.changeStatus(newStatus);
        }
    }

    /** 한 계정은 자격증당 후기 1개 (삭제 글 제외). 숨김 글도 포함해 막음 */
    private void requireNewCert(Long userId, String jmcd, Long excludeId) {
        if (passStoryRepository.existsActiveByUserAndJmcd(userId, jmcd, excludeId)) {
            throw new BusinessException(ErrorCode.DUPLICATE, "이미 후기를 작성한 자격증입니다.");
        }
    }

    private PassStory findActive(Long storyId) {
        return passStoryRepository.findById(storyId)
                .filter(s -> !"DELETED".equals(s.getStatus()))
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND));
    }

    private PassStory findOwnedActive(Long userId, Long storyId) {
        PassStory s = findActive(storyId);
        if (!s.getUserId().equals(userId)) {
            throw new BusinessException(ErrorCode.FORBIDDEN);
        }
        return s;
    }

    /** 재검토 수정 전·후 비교용 previous_content (작성 화면 입력 항목, 요청 필드명과 같은 키) */
    private static String content(PassStory s) {
        Map<String, Object> c = new LinkedHashMap<>();
        c.put("jmcd", s.getJmcd());
        c.put("body", s.getBody());
        c.put("examineeBase", s.getExamineeBase());
        c.put("prepPeriod", s.getPrepPeriod());
        c.put("attemptBand", s.getAttemptBand());
        c.put("textbookName", s.getTextbookName());
        c.put("passScore", s.getPassScore());
        c.put("examDate", s.getExamDate() == null ? null : s.getExamDate().toString());
        try {
            return JSON.writeValueAsString(c);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException(e);
        }
    }

    /** 허용 태그만 남긴 뒤 길이 재확인 (이스케이프로 늘어나면 DB CHECK 1~1500 위반) */
    private static String sanitizeBody(String body) {
        String clean = HtmlSanitizer.sanitize(body);
        if (HtmlSanitizer.toText(clean).isBlank() || clean.length() > MAX_BODY_LENGTH) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR);
        }
        return clean;
    }
}
