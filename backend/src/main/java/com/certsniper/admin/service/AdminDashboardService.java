package com.certsniper.admin.service;

import com.certsniper.admin.dto.DashboardResponse;
import com.certsniper.qualification.service.QualificationService;
import com.certsniper.report.service.ReportService;
import com.certsniper.support.service.InquiryService;
import com.certsniper.support.service.NoticeService;
import com.certsniper.user.service.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** ADMIN-10 대시보드: 각 담당 서비스의 건수 메서드를 모아서 반환 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdminDashboardService {

    private final NoticeService noticeService;
    private final InquiryService inquiryService;
    private final ReportService reportService;
    private final UserService userService;
    private final QualificationService qualificationService;

    public DashboardResponse getDashboard() {
        return new DashboardResponse(
                noticeService.countNotices(),
                inquiryService.countUnanswered(),
                reportService.countPending(),
                userService.countUsers(),
                qualificationService.countQualifications());
    }
}
