package com.certsniper.qualification.service;

import com.certsniper.examschedule.dto.ExamScheduleResponse;
import com.certsniper.examschedule.service.ExamScheduleService;
import com.certsniper.global.util.LoadOnce;
import com.certsniper.qualification.dto.EligibilityResponse;
import com.certsniper.qualification.dto.PassRateResponse;
import com.certsniper.qualification.dto.QualificationDetailResponse;
import com.certsniper.qualification.dto.QualificationDetailResponse.QualificationInfo;
import com.certsniper.qualification.entity.Qualification;
import com.certsniper.qualification.entity.QualificationEligibilityRule;
import com.certsniper.qualification.repository.QualificationEligibilityRuleRepository;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

/** 자격증 상세 (etl service.qualification_detail과 같은 규칙) */
@Service
public class QualificationService {

    private static final String ELIGIBILITY_SOURCE_URL = "https://www.q-net.or.kr/crf006.do?id=crf00603";
    private static final String AVAILABLE = "AVAILABLE";
    private static final String NOT_ACQUIRED = "NOT_ACQUIRED";

    private final QualificationCatalog qualificationCatalog;
    private final QualificationStatisticsCatalog statisticsCatalog;
    private final ExamScheduleService examScheduleService;
    private final TrendService trendService;
    /** 응시 조건 규칙 키 → 조건 (표시 순서) */
    private final LoadOnce<Map<String, List<QualificationEligibilityRule>>> eligibilityRules;

    public QualificationService(QualificationCatalog qualificationCatalog, QualificationStatisticsCatalog statisticsCatalog,
            QualificationEligibilityRuleRepository eligibilityRuleRepository, ExamScheduleService examScheduleService,
            TrendService trendService) {
        this.qualificationCatalog = qualificationCatalog;
        this.statisticsCatalog = statisticsCatalog;
        this.examScheduleService = examScheduleService;
        this.trendService = trendService;
        this.eligibilityRules = new LoadOnce<>(() -> eligibilityRuleRepository.findAll(Sort.by("ruleKey", "seq")).stream()
                .collect(Collectors.groupingBy(QualificationEligibilityRule::getRuleKey)));
    }

    public QualificationDetailResponse getQualificationDetail(String jmcd) {
        Qualification q = qualificationCatalog.get(normalize(jmcd));
        List<ExamScheduleResponse> schedules = examScheduleService.getSchedules(q.getJmcd());
        Long nextScheduleId = schedules.stream()
                .filter(s -> ExamScheduleResponse.UPCOMING.equals(s.examStatus())
                        && !ExamScheduleResponse.CLOSED.equals(s.registrationStatus()))
                .map(ExamScheduleResponse::scheduleId)
                .findFirst()
                .orElse(null);
        List<PassRateResponse> passRates = statisticsCatalog.byJmcd(q.getJmcd()).stream()
                .map(PassRateResponse::of)
                .sorted(Comparator.comparing(PassRateResponse::year)
                        .thenComparingInt(r -> PassRateResponse.stageOrder(r.examStage()))
                        .thenComparing(PassRateResponse::examStage))
                .toList();
        List<Short> years = passRates.stream().map(PassRateResponse::year).distinct()
                .sorted(Comparator.reverseOrder()).toList();
        TrendService.DetailTrend trend = trendService.detailTrend(q);
        return new QualificationDetailResponse(q.getJmcd(), toInfo(q), q.getGradeLevel(), eligibility(q),
                schedules, schedules.isEmpty() ? NOT_ACQUIRED : AVAILABLE, nextScheduleId,
                years, passRates, passRates.isEmpty() ? NOT_ACQUIRED : AVAILABLE,
                trend == null ? null : trend.item(), trend == null ? null : trend.typeTotal());
    }

    /** favorite·passstory·aiplanner: 자격증 기본정보 (없으면 NOT_FOUND) */
    public QualificationInfo getInfo(String jmcd) {
        return toInfo(qualificationCatalog.get(normalize(jmcd)));
    }

    /** passstory 검색: 이름에 검색어가 들어간 종목코드 (영문 대소문자 무시, 옵션 API와 같은 규칙) */
    public List<String> findJmcdsByName(String keyword) {
        String q = keyword.trim().toLowerCase(Locale.ROOT);
        return qualificationCatalog.all().values().stream()
                .filter(x -> x.getJmfldnm().toLowerCase(Locale.ROOT).contains(q))
                .map(Qualification::getJmcd)
                .toList();
    }

    /** admin 대시보드: 등록 자격증 수 */
    public long countQualifications() {
        return qualificationCatalog.all().size();
    }

    private QualificationInfo toInfo(Qualification q) {
        return new QualificationInfo(q.getJmcd(), q.getJmfldnm(), q.getEngName(), q.getQualgbcd(),
                QualificationCatalog.qualgbnm(q.getQualgbcd()), q.getGradeLevel(),
                q.getObligfldcd(), qualificationCatalog.interestFieldName(q.getObligfldcd()),
                q.getMdobligfldcd(), qualificationCatalog.jobCategoryName(q.getMdobligfldcd()),
                q.getRelatedMinistry(), q.getSummary(), q.getOverview(), q.getJobDescription(), q.getCareerOutlook(),
                q.getConductingAgency(), q.getRelatedMajors(), q.getExamMethod(), q.getExamSubjects(),
                q.getExamStandard(), q.getFeeWritten(), q.getFeePractical(), q.getFeeNote(), q.getScheduleType());
    }

    private EligibilityResponse eligibility(Qualification q) {
        List<EligibilityResponse.Condition> conditions = q.getEligibilityRuleKey() == null ? List.of()
                : eligibilityRules.get().getOrDefault(q.getEligibilityRuleKey(), List.of()).stream()
                        .map(r -> new EligibilityResponse.Condition(r.getConditionType(), r.getConditionText()))
                        .toList();
        Boolean required = "Y".equals(q.getEligibilityRequired()) ? Boolean.TRUE
                : "N".equals(q.getEligibilityRequired()) ? Boolean.FALSE : null;
        return new EligibilityResponse(required, q.getEligibilitySummary(), conditions, ELIGIBILITY_SOURCE_URL);
    }

    /** 종목코드 표기 통일: 앞뒤 공백·'QNET:' 제거, 4자리 0 채움 */
    private static String normalize(String jmcd) {
        String code = jmcd == null ? "" : jmcd.trim().toUpperCase(Locale.ROOT);
        if (code.startsWith("QNET:")) {
            code = code.substring("QNET:".length());
        }
        return code.length() < 4 ? "0".repeat(4 - code.length()) + code : code;
    }
}
