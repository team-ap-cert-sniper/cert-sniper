package com.certsniper.qualification.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyShort;
import static org.mockito.Mockito.CALLS_REAL_METHODS;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.mockStatic;
import static org.mockito.Mockito.when;

import com.certsniper.examschedule.dto.ExamScheduleResponse;
import com.certsniper.examschedule.repository.QualificationExamScheduleRepository;
import com.certsniper.examschedule.service.DdayCalculator;
import com.certsniper.examschedule.service.ExamScheduleService;
import com.certsniper.global.util.DateUtils;
import com.certsniper.job.repository.InterestFieldRepository;
import com.certsniper.job.repository.JobCategoryRepository;
import com.certsniper.qualification.dto.QualificationDetailResponse;
import com.certsniper.qualification.entity.QualificationStatisticsYearly;
import com.certsniper.qualification.repository.QualificationEligibilityRuleRepository;
import com.certsniper.qualification.repository.QualificationRepository;
import com.certsniper.qualification.repository.QualificationStatisticsYearlyRepository;
import com.certsniper.recommendation.service.EtlData;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.stream.Stream;
import java.util.stream.StreamSupport;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import org.mockito.MockedStatic;
import org.springframework.data.domain.Sort;

/** etl service.qualification_detail과 같은 종목·기준일에 일정·합격률·트렌드가 같은지 확인 (DB 대신 etl CSV 사용) */
class QualificationServiceTest {

    private static final EtlData DATA = EtlData.get();
    private static final ObjectMapper MAPPER = new ObjectMapper();

    private QualificationService qualificationService;

    @BeforeEach
    void setUp() {
        QualificationRepository qualificationRepository = mock(QualificationRepository.class);
        when(qualificationRepository.findAll(any(Sort.class))).thenReturn(List.copyOf(DATA.qualifications.values()));
        QualificationCatalog catalog = new QualificationCatalog(qualificationRepository,
                mock(InterestFieldRepository.class), mock(JobCategoryRepository.class));

        QualificationStatisticsYearlyRepository statisticsRepository = mock(QualificationStatisticsYearlyRepository.class);
        when(statisticsRepository.findByJmcdInOrderByIdAsc(anyCollection())).thenAnswer(call -> {
            Collection<String> jmcds = call.getArgument(0);
            return DATA.statistics.stream().filter(r -> jmcds.contains(r.getJmcd())).toList();
        });
        when(statisticsRepository.findFirstByYearLessThanOrderByYearDesc(anyShort())).thenAnswer(call ->
                DATA.statistics.stream()
                        .filter(r -> r.getYear() < call.<Short>getArgument(0))
                        .max(Comparator.comparing(QualificationStatisticsYearly::getYear)));
        when(statisticsRepository.findByYearBetweenAndExamStageInOrderByIdAsc(anyShort(), anyShort(), anyCollection()))
                .thenAnswer(call -> {
                    Short from = call.getArgument(0);
                    Short to = call.getArgument(1);
                    Collection<String> stages = call.getArgument(2);
                    return DATA.statistics.stream()
                            .filter(r -> r.getYear() >= from && r.getYear() <= to && stages.contains(r.getExamStage()))
                            .toList();
                });

        QualificationExamScheduleRepository scheduleRepository = mock(QualificationExamScheduleRepository.class);
        when(scheduleRepository.findByJmcdInOrderByExamStartDateAscIdAsc(anyCollection())).thenAnswer(call ->
                call.<Collection<String>>getArgument(0).stream()
                        .flatMap(jmcd -> DATA.schedules.getOrDefault(jmcd, List.of()).stream())
                        .toList());

        qualificationService = new QualificationService(catalog, statisticsRepository,
                mock(QualificationEligibilityRuleRepository.class),
                new ExamScheduleService(scheduleRepository, new DdayCalculator()),
                new TrendService(statisticsRepository, catalog));
    }

    static Stream<JsonNode> goldenCases() {
        return StreamSupport.stream(EtlData.golden("golden_qualification_details").get("cases").spliterator(), false);
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("goldenCases")
    void 기준_사례와_일정_합격률_트렌드가_같다(JsonNode c) {
        QualificationDetailResponse response;
        try (MockedStatic<DateUtils> dates = mockStatic(DateUtils.class, CALLS_REAL_METHODS)) {
            dates.when(DateUtils::today).thenReturn(LocalDate.parse(c.get("today").asText()));
            response = qualificationService.getQualificationDetail(c.get("jmcd").asText());
        }

        ExamScheduleResponse next = response.schedules().stream()
                .filter(s -> Objects.equals(s.scheduleId(), response.nextScheduleId()))
                .findFirst()
                .orElse(null);
        var trend = response.trend();
        List<Object> actual = Arrays.asList(
                response.schedules().stream()
                        .map(s -> List.of(s.examRound(), s.examStage(), s.examStatus(), s.registrationStatus()))
                        .toList(),
                next == null ? null : List.of(next.examRound(), next.examStage()),
                response.scheduleStatus(),
                response.passRateYears().stream().map(Short::intValue).toList(),
                response.passRates().stream()
                        .map(r -> Arrays.asList(r.year().intValue(), r.examStage(), r.examinees(), r.passers(),
                                number(r.attendanceRatePercent()), number(r.passRatePct())))
                        .toList(),
                response.passRateStatus(),
                trend == null ? null : Arrays.asList(trend.rank(), response.trendTypeTotal(), trend.year().intValue(),
                        trend.examinees(), number(trend.fiveYearChangePercent()), trend.trend()));

        JsonNode expected = MAPPER.valueToTree(Stream.of("schedules", "next_schedule", "schedule_status",
                "pass_rate_years", "pass_rates", "pass_rate_status", "trend").map(c::get).toList());
        assertThat((Object) MAPPER.valueToTree(actual)).isEqualTo(expected);
    }

    private static Double number(BigDecimal value) {
        return value == null ? null : value.doubleValue();
    }
}
