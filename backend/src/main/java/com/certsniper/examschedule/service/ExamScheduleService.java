package com.certsniper.examschedule.service;

import com.certsniper.examschedule.dto.ExamScheduleResponse;
import com.certsniper.global.util.DateUtils;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class ExamScheduleService {

    private final ExamScheduleCatalog examScheduleCatalog;

    /** qualification·targetexam·aiplanner: 종목의 시험 회차 목록 (진행·예정 회차는 가까운 순, 끝난 회차는 최근 순으로 뒤에) */
    public List<ExamScheduleResponse> getSchedules(String jmcd) {
        LocalDate today = DateUtils.today();
        List<ExamScheduleResponse> all = examScheduleCatalog.byJmcd(jmcd).stream()
                .map(s -> ExamScheduleResponse.of(s, today))
                .toList();
        Stream<ExamScheduleResponse> active = all.stream().filter(s -> !ExamScheduleResponse.ENDED.equals(s.examStatus()));
        Stream<ExamScheduleResponse> ended = all.stream()
                .filter(s -> ExamScheduleResponse.ENDED.equals(s.examStatus()))
                .sorted(Comparator.comparing(ExamScheduleResponse::examStartDate).reversed());
        return Stream.concat(active, ended).toList();
    }
}
