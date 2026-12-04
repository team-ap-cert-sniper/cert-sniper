package com.certsniper.examschedule.service;

import com.certsniper.examschedule.entity.QualificationExamSchedule;
import com.certsniper.examschedule.repository.QualificationExamScheduleRepository;
import com.certsniper.global.util.LoadOnce;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Component;

/** 시험일정. 서비스 기간 중 바뀌지 않아 처음 조회할 때 한 번만 읽어 둔다 */
@Component
public class ExamScheduleCatalog {

    private final LoadOnce<Data> data;

    private record Data(Map<Long, QualificationExamSchedule> byId, Map<String, List<QualificationExamSchedule>> byJmcd) {}

    public ExamScheduleCatalog(QualificationExamScheduleRepository scheduleRepository) {
        this.data = new LoadOnce<>(() -> {
            List<QualificationExamSchedule> all = scheduleRepository.findAll(Sort.by("examStartDate", "id"));
            return new Data(all.stream().collect(Collectors.toUnmodifiableMap(QualificationExamSchedule::getId, Function.identity())),
                    all.stream().collect(Collectors.groupingBy(QualificationExamSchedule::getJmcd)));
        });
    }

    /** 시험 일정 하나 (없으면 null) */
    public QualificationExamSchedule get(Long id) {
        return id == null ? null : data.get().byId().get(id);
    }

    /** 종목 시험일정 (시험일 순) */
    public List<QualificationExamSchedule> byJmcd(String jmcd) {
        return data.get().byJmcd().getOrDefault(jmcd, List.of());
    }

    /** 종목코드 → 시험일정 (시험일 순, 일정 없는 종목은 빠짐) */
    public Map<String, List<QualificationExamSchedule>> byJmcds(Collection<String> jmcds) {
        Map<String, List<QualificationExamSchedule>> byJmcd = data.get().byJmcd();
        return jmcds.stream().distinct().filter(byJmcd::containsKey)
                .collect(Collectors.toMap(Function.identity(), byJmcd::get));
    }
}
