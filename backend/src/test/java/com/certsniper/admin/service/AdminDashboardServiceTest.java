package com.certsniper.admin.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

import com.certsniper.admin.dto.DashboardResponse;
import com.certsniper.qualification.service.QualificationService;
import com.certsniper.report.service.ReportService;
import com.certsniper.support.service.InquiryService;
import com.certsniper.support.service.NoticeService;
import com.certsniper.user.service.UserService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class AdminDashboardServiceTest {

    @Mock
    private NoticeService noticeService;

    @Mock
    private InquiryService inquiryService;

    @Mock
    private ReportService reportService;

    @Mock
    private UserService userService;

    @Mock
    private QualificationService qualificationService;

    @InjectMocks
    private AdminDashboardService adminDashboardService;

    @Test
    void 각_담당_서비스의_건수를_모은다() {
        when(noticeService.countNotices()).thenReturn(3L);
        when(inquiryService.countUnanswered()).thenReturn(2L);
        when(reportService.countPending()).thenReturn(1L);
        when(userService.countUsers()).thenReturn(40L);
        when(qualificationService.countQualifications()).thenReturn(500L);

        assertThat(adminDashboardService.getDashboard()).isEqualTo(new DashboardResponse(3L, 2L, 1L, 40L, 500L));
    }
}
