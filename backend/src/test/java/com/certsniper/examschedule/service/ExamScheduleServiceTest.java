package com.certsniper.examschedule.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.CALLS_REAL_METHODS;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.mockStatic;
import static org.mockito.Mockito.when;

import com.certsniper.examschedule.dto.DdayResponse;
import com.certsniper.examschedule.entity.QualificationExamSchedule;
import com.certsniper.examschedule.repository.QualificationExamScheduleRepository;
import com.certsniper.global.exception.BusinessException;
import com.certsniper.global.exception.ErrorCode;
import com.certsniper.global.util.DateUtils;
import com.certsniper.recommendation.service.EtlData;
import com.fasterxml.jackson.databind.JsonNode;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.stream.Stream;
import java.util.stream.StreamSupport;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import org.mockito.MockedStatic;

/** etl service.dday와 같은 시험·기준일·응시일에 같은 D-Day가 나오는지 확인 */
class ExamScheduleServiceTest {

    private static final EtlData DATA = EtlData.get();

    static Stream<JsonNode> goldenCases() {
        return StreamSupport.stream(EtlData.golden("golden_dday").get("cases").spliterator(), false);
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("goldenCases")
    void 기준_사례와_D_Day가_같다(JsonNode c) {
        List<QualificationExamSchedule> matched = DATA.schedules.get(c.get("jmcd").asText()).stream()
                .filter(s -> s.getExamRound().equals(c.get("exam_round").asText())
                        && s.getExamStage().equals(c.get("exam_stage").asText()))
                .toList();
        assertThat(matched).hasSize(1);
        QualificationExamSchedule schedule = matched.get(0);

        QualificationExamScheduleRepository repository = mock(QualificationExamScheduleRepository.class);
        when(repository.findById(schedule.getId())).thenReturn(Optional.of(schedule));
        ExamScheduleService service = new ExamScheduleService(repository, new DdayCalculator());
        LocalDate examDate = c.get("exam_date").isNull() ? null : LocalDate.parse(c.get("exam_date").asText());

        try (MockedStatic<DateUtils> dates = mockStatic(DateUtils.class, CALLS_REAL_METHODS)) {
            dates.when(DateUtils::today).thenReturn(LocalDate.parse(c.get("today").asText()));
            if (c.has("error")) {
                assertThatThrownBy(() -> service.getDday(schedule.getId(), examDate))
                        .isInstanceOf(BusinessException.class)
                        .extracting("errorCode")
                        .isEqualTo(ErrorCode.valueOf(c.get("error").asText()));
                return;
            }
            DdayResponse response = service.getDday(schedule.getId(), examDate);
            assertThat(List.of(response.daysRemaining(), response.label(), response.state())).containsExactly(
                    c.get("days_remaining").asLong(), c.get("label").asText(), c.get("state").asText());
        }
    }
}
