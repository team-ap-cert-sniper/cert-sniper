package com.certsniper.report.entity;

import com.certsniper.global.common.BaseTimeEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** 합격수기 신고 (pass_story_reports) */
@Entity
@Table(name = "pass_story_reports")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class PassStoryReport extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", nullable = false)
    private Long id;

    @Column(name = "story_id", nullable = false)
    private Long storyId;

    @Column(name = "reporter_id", nullable = false)
    private Long reporterId;

    @Column(name = "report_type", nullable = false, length = 20)
    private String reportType;

    @Column(name = "status", nullable = false, length = 20)
    private String status = "PENDING";

    public static PassStoryReport of(Long storyId, Long reporterId, String reportType) {
        PassStoryReport r = new PassStoryReport();
        r.storyId = storyId;
        r.reporterId = reporterId;
        r.reportType = reportType;
        return r;
    }

    /** 기각된 신고를 같은 신고자가 다시 신고: (글, 신고자) 유니크라 새 행 대신 검토 대기로 되돌림 */
    public void reopen(String reportType) {
        this.reportType = reportType;
        this.status = "PENDING";
    }

    public void resolve(String status) {
        this.status = status;
    }
}
