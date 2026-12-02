package com.certsniper.admin.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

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
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InOrder;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.test.util.ReflectionTestUtils;

@ExtendWith(MockitoExtension.class)
class AdminReportServiceTest {

    private static final Long ADMIN_ID = 1L;
    private static final Long REPORT_ID = 30L;
    private static final Long STORY_ID = 20L;
    private static final Long AUTHOR_ID = 9L;

    @Mock
    private ReportService reportService;

    @Mock
    private PassStoryService passStoryService;

    @Mock
    private UserService userService;

    @Mock
    private AuthService authService;

    @Mock
    private RankService rankService;

    @Mock
    private AuditLogService auditLogService;

    @Spy
    private ObjectMapper objectMapper = new ObjectMapper();

    @InjectMocks
    private AdminReportService adminReportService;

    @Test
    void 대기_신고는_오래된_순으로_조회한다() {
        when(reportService.getReportsForAdmin(eq("PENDING"), any(Pageable.class)))
                .thenAnswer(invocation -> new PageImpl<>(List.of(report("PENDING")), invocation.getArgument(1), 1));
        when(passStoryService.getPassStoriesForAdmin(Set.of(STORY_ID))).thenReturn(Map.of(STORY_ID, story("HIDDEN")));

        PageResponse<AdminReportResponse> result = adminReportService.getReports("PENDING", 0, 10);

        assertThat(result.items()).singleElement().satisfies(item -> {
            assertThat(item.reportId()).isEqualTo(REPORT_ID);
            assertThat(item.storyId()).isEqualTo(STORY_ID);
            assertThat(item.jmfldnm()).isEqualTo("정보처리기사");
        });
        ArgumentCaptor<Pageable> pageable = ArgumentCaptor.forClass(Pageable.class);
        verify(reportService).getReportsForAdmin(eq("PENDING"), pageable.capture());
        assertThat(pageable.getValue().getSort().toString()).isEqualTo("createdAt: ASC,id: ASC");
    }

    @Test
    void 전체_신고는_최신순으로_조회한다() {
        when(reportService.getReportsForAdmin(isNull(), any(Pageable.class)))
                .thenAnswer(invocation -> new PageImpl<>(List.of(), invocation.getArgument(1), 0));

        adminReportService.getReports("", 0, 10);
        verifyNoInteractions(passStoryService);

        ArgumentCaptor<Pageable> pageable = ArgumentCaptor.forClass(Pageable.class);
        verify(reportService).getReportsForAdmin(isNull(), pageable.capture());
        assertThat(pageable.getValue().getSort().toString()).isEqualTo("createdAt: DESC,id: DESC");
    }

    @Test
    void 신고_목록_조건이_잘못되면_입력_오류() {
        assertErrorCode(() -> adminReportService.getReports("HIDDEN", 0, 10), ErrorCode.VALIDATION_ERROR);
        assertErrorCode(() -> adminReportService.getReports(null, 0, 0), ErrorCode.VALIDATION_ERROR);
        verifyNoInteractions(reportService);
    }

    @Test
    void 숨김_확정은_신고_처리_후_누적_숨김과_등급을_갱신하고_기록한다() {
        when(reportService.getReport(REPORT_ID)).thenReturn(report("PENDING"));
        when(passStoryService.getPassStoryForAdmin(STORY_ID)).thenReturn(story("HIDDEN"));

        adminReportService.reviewReport(ADMIN_ID, REPORT_ID, new ReviewRequest("CONFIRM_HIDE", "욕설 포함"));

        InOrder order = inOrder(reportService, passStoryService, userService, rankService, auditLogService);
        order.verify(reportService).resolve(REPORT_ID, "CONFIRMED");
        order.verify(passStoryService).changeStatus(STORY_ID, "HIDDEN", null);
        order.verify(userService).addConfirmedHidden(AUTHOR_ID);
        order.verify(rankService).recalculate(AUTHOR_ID);
        order.verify(reportService).recordModeration(STORY_ID, "CONFIRM_HIDE", ADMIN_ID, "ADMIN", REPORT_ID, "ABUSE",
                "HIDDEN", "HIDDEN");
        order.verify(auditLogService).record(eq(ADMIN_ID), eq(AUTHOR_ID), eq("STORY_HIDE"), eq("pass_stories"),
                eq("20"), anyString(), anyString(), eq("욕설 포함"));
        verify(authService, never()).revokeAllTokens(anyLong());
    }

    @Test
    void 숨김_확정으로_자동_정지되면_로그인_토큰을_폐기한다() {
        when(reportService.getReport(REPORT_ID)).thenReturn(report("PENDING"));
        when(passStoryService.getPassStoryForAdmin(STORY_ID)).thenReturn(story("HIDDEN"));
        when(userService.addConfirmedHidden(AUTHOR_ID)).thenReturn(true);

        adminReportService.reviewReport(ADMIN_ID, REPORT_ID, new ReviewRequest("CONFIRM_HIDE", "욕설 포함"));

        verify(authService).revokeAllTokens(AUTHOR_ID);
    }

    @Test
    void 숨김_확정_사유가_없으면_아무것도_바꾸지_않는다() {
        assertErrorCode(() -> adminReportService.reviewReport(ADMIN_ID, REPORT_ID, new ReviewRequest("CONFIRM_HIDE", " ")),
                ErrorCode.VALIDATION_ERROR);
        verifyNoInteractions(reportService, passStoryService, userService, rankService, auditLogService);
    }

    @Test
    void 기각은_글을_다시_공개하고_누적_숨김은_올리지_않는다() {
        when(reportService.getReport(REPORT_ID)).thenReturn(report("PENDING"));
        when(passStoryService.getPassStoryForAdmin(STORY_ID)).thenReturn(story("HIDDEN"));

        adminReportService.reviewReport(ADMIN_ID, REPORT_ID, new ReviewRequest("DISMISS", null));

        verify(reportService).resolve(REPORT_ID, "DISMISSED");
        verify(passStoryService).changeStatus(STORY_ID, "PUBLISHED", null);
        verify(userService, never()).addConfirmedHidden(anyLong());
        verify(reportService).recordModeration(STORY_ID, "DISMISS", ADMIN_ID, "ADMIN", REPORT_ID, "ABUSE",
                "HIDDEN", "PUBLISHED");
        verify(auditLogService).record(eq(ADMIN_ID), eq(AUTHOR_ID), eq("STORY_KEEP"), eq("pass_stories"), eq("20"),
                anyString(), anyString(), isNull());
    }

    @Test
    void 삭제된_글의_숨김_확정은_글을_되살리지_않고_누적_숨김만_올린다() {
        when(reportService.getReport(REPORT_ID)).thenReturn(report("PENDING"));
        when(passStoryService.getPassStoryForAdmin(STORY_ID)).thenReturn(story("DELETED"));

        adminReportService.reviewReport(ADMIN_ID, REPORT_ID, new ReviewRequest("CONFIRM_HIDE", "욕설 포함"));

        verify(reportService).resolve(REPORT_ID, "CONFIRMED");
        verify(passStoryService, never()).changeStatus(anyLong(), anyString(), any());
        verify(userService).addConfirmedHidden(AUTHOR_ID);
        verify(rankService).recalculate(AUTHOR_ID);
        verify(reportService).recordModeration(STORY_ID, "CONFIRM_HIDE", ADMIN_ID, "ADMIN", REPORT_ID, "ABUSE",
                "DELETED", "DELETED");
    }

    @Test
    void 삭제된_글의_기각은_글을_되살리지_않는다() {
        when(reportService.getReport(REPORT_ID)).thenReturn(report("PENDING"));
        when(passStoryService.getPassStoryForAdmin(STORY_ID)).thenReturn(story("DELETED"));

        adminReportService.reviewReport(ADMIN_ID, REPORT_ID, new ReviewRequest("DISMISS", null));

        verify(reportService).resolve(REPORT_ID, "DISMISSED");
        verify(passStoryService, never()).changeStatus(anyLong(), anyString(), any());
        verify(userService, never()).addConfirmedHidden(anyLong());
    }

    @Test
    void 이미_처리된_신고는_다시_처리하지_않는다() {
        when(reportService.getReport(REPORT_ID)).thenReturn(report("CONFIRMED"));

        assertErrorCode(() -> adminReportService.reviewReport(ADMIN_ID, REPORT_ID, new ReviewRequest("DISMISS", null)),
                ErrorCode.DUPLICATE);
        verify(reportService, never()).resolve(anyLong(), anyString());
        verifyNoInteractions(passStoryService, userService, rankService, auditLogService);
    }

    @Test
    void 검토와_재검토의_조치_값이_섞이면_입력_오류() {
        assertErrorCode(() -> adminReportService.reviewReport(ADMIN_ID, REPORT_ID, new ReviewRequest("UNHIDE", "x")),
                ErrorCode.VALIDATION_ERROR);
        assertErrorCode(() -> adminReportService.reReviewPassStory(ADMIN_ID, STORY_ID, new ReviewRequest("DISMISS", "x")),
                ErrorCode.VALIDATION_ERROR);
        verifyNoInteractions(reportService, passStoryService);
    }

    @Test
    void 재검토_숨김_기각은_공개로_바꾸고_등급을_다시_계산한다() {
        when(passStoryService.getPassStoryForAdmin(STORY_ID)).thenReturn(story("REVIEW_PENDING"));
        when(reportService.dismissLatestConfirmed(STORY_ID)).thenReturn(REPORT_ID);

        adminReportService.reReviewPassStory(ADMIN_ID, STORY_ID, new ReviewRequest("UNHIDE", null));

        verify(passStoryService).changeStatus(STORY_ID, "PUBLISHED", null);
        verify(userService).subtractConfirmedHidden(AUTHOR_ID);
        verify(rankService).recalculate(AUTHOR_ID);
        verify(reportService).recordModeration(STORY_ID, "UNHIDE", ADMIN_ID, "ADMIN", REPORT_ID, null, "REVIEW_PENDING",
                "PUBLISHED");
        verify(auditLogService).record(eq(ADMIN_ID), eq(AUTHOR_ID), eq("STORY_UNHIDE"), eq("pass_stories"), eq("20"),
                anyString(), anyString(), isNull());
    }

    @Test
    void 재검토_숨김_유지는_다시_숨김_확정으로_바꾸고_누적은_그대로() {
        when(passStoryService.getPassStoryForAdmin(STORY_ID)).thenReturn(story("REVIEW_PENDING"));

        adminReportService.reReviewPassStory(ADMIN_ID, STORY_ID, new ReviewRequest("CONFIRM_HIDE", "욕설 그대로"));

        verify(passStoryService).changeStatus(STORY_ID, "HIDDEN", null);
        verify(userService, never()).addConfirmedHidden(anyLong());
        verify(userService, never()).subtractConfirmedHidden(anyLong());
        verify(reportService, never()).dismissLatestConfirmed(anyLong());
        verify(reportService).recordModeration(STORY_ID, "CONFIRM_HIDE", ADMIN_ID, "ADMIN", null, null,
                "REVIEW_PENDING", "HIDDEN");
        verify(auditLogService).record(eq(ADMIN_ID), eq(AUTHOR_ID), eq("STORY_HIDE"), eq("pass_stories"), eq("20"),
                anyString(), anyString(), eq("욕설 그대로"));
    }

    @Test
    void 재검토_숨김_유지_사유가_없으면_아무것도_바꾸지_않는다() {
        assertErrorCode(() -> adminReportService.reReviewPassStory(ADMIN_ID, STORY_ID, new ReviewRequest("CONFIRM_HIDE", "")),
                ErrorCode.VALIDATION_ERROR);
        verifyNoInteractions(passStoryService, rankService, reportService, auditLogService);
    }

    @Test
    void 관리자_삭제는_재검토_조치가_아니다() {
        assertErrorCode(() -> adminReportService.reReviewPassStory(ADMIN_ID, STORY_ID, new ReviewRequest("DELETE", "x")),
                ErrorCode.VALIDATION_ERROR);
        verifyNoInteractions(passStoryService);
    }

    @Test
    void 재검토_대기가_아닌_글은_재검토하지_않는다() {
        for (String status : List.of("PUBLISHED", "HIDDEN", "DELETED")) {
            when(passStoryService.getPassStoryForAdmin(STORY_ID)).thenReturn(story(status));

            assertErrorCode(() -> adminReportService.reReviewPassStory(ADMIN_ID, STORY_ID, new ReviewRequest("UNHIDE", null)),
                    ErrorCode.VALIDATION_ERROR);
        }
        verify(passStoryService, never()).changeStatus(anyLong(), anyString(), any());
        verifyNoInteractions(rankService, auditLogService);
    }

    private static PassStoryReport report(String status) {
        PassStoryReport report = PassStoryReport.of(STORY_ID, 5L, "ABUSE");
        ReflectionTestUtils.setField(report, "id", REPORT_ID);
        ReflectionTestUtils.setField(report, "status", status);
        return report;
    }

    private static PassStoryDetailResponse story(String status) {
        return new PassStoryDetailResponse(STORY_ID, AUTHOR_ID, "작성자", "TRAINEE", "1320", "정보처리기사", null,
                null, null, null, null, null, null, status, null, false, false, null);
    }

    private static void assertErrorCode(Runnable action, ErrorCode errorCode) {
        assertThatThrownBy(action::run)
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode")
                .isEqualTo(errorCode);
    }
}
