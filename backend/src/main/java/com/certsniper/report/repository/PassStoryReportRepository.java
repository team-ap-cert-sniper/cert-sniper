package com.certsniper.report.repository;

import com.certsniper.report.entity.PassStoryReport;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PassStoryReportRepository extends JpaRepository<PassStoryReport, Long> {

    Optional<PassStoryReport> findByStoryIdAndReporterId(Long storyId, Long reporterId);

    long countByStatus(String status);

    Optional<PassStoryReport> findFirstByStoryIdAndStatusOrderByCreatedAtDescIdDesc(Long storyId, String status);

    Page<PassStoryReport> findByStatus(String status, Pageable pageable);

    /**
     * 마이페이지: 내 글에 들어온 신고 (신고자 정보는 반환하지 않음, status가 null이면 전부).
     * 삭제한 글의 신고는 빼되, 숨김 확정된 신고는 제재 기록이라 삭제해도 남김
     */
    @Query("""
            select r from PassStoryReport r
            where r.storyId in (select p.id from PassStory p where p.userId = :userId
                                and (p.status <> 'DELETED' or r.status = 'CONFIRMED'))
              and (:status is null or r.status = :status)
            """)
    Page<PassStoryReport> findReportsOnUserStories(
            @Param("userId") Long userId, @Param("status") String status, Pageable pageable);
}
