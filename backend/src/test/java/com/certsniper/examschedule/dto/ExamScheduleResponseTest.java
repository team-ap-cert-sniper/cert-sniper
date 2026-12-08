package com.certsniper.examschedule.dto;

import static org.assertj.core.api.Assertions.assertThat;

import com.certsniper.examschedule.entity.QualificationExamSchedule;
import com.certsniper.recommendation.service.EtlData;
import com.fasterxml.jackson.databind.JsonNode;
import java.time.LocalDate;
import java.util.List;
import java.util.stream.Stream;
import java.util.stream.StreamSupport;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;

/** etl service.schedule_status와 같은 날짜에 같은 시험·접수 상태, D-Day 표시가 나오는지 확인 */
class ExamScheduleResponseTest {

    private static final EtlData DATA = EtlData.get();

    static Stream<JsonNode> goldenCases() {
        return StreamSupport.stream(EtlData.golden("golden_schedule_status").get("cases").spliterator(), false);
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("goldenCases")
    void 기준_사례와_일정_상태가_같다(JsonNode c) {
        List<QualificationExamSchedule> matched = DATA.schedules.get(c.get("jmcd").asText()).stream()
                .filter(s -> s.getExamRound().equals(c.get("exam_round").asText())
                        && s.getExamStage().equals(c.get("exam_stage").asText()))
                .toList();
        assertThat(matched).hasSize(1);

        ExamScheduleResponse response = ExamScheduleResponse.of(matched.get(0), LocalDate.parse(c.get("today").asText()));

        assertThat(List.of(response.examStatus(), response.registrationStatus(), response.ddayLabel())).containsExactly(
                c.get("exam_status").asText(), c.get("registration_status").asText(), c.get("dday_label").asText());
    }
}
