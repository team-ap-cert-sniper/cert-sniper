package com.certsniper.qualification.service;

import com.certsniper.global.util.LoadOnce;
import com.certsniper.qualification.entity.QualificationStatisticsYearly;
import com.certsniper.qualification.repository.QualificationStatisticsYearlyRepository;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Component;

/** 연도별 시험 통계(합격률·트렌드 원천). 서비스 중 바뀌지 않아 처음 조회할 때 한 번만 읽어 둔다 */
@Component
public class QualificationStatisticsCatalog {

    private final LoadOnce<Data> data;

    private record Data(List<QualificationStatisticsYearly> all, Map<String, List<QualificationStatisticsYearly>> byJmcd) {}

    public QualificationStatisticsCatalog(QualificationStatisticsYearlyRepository statisticsRepository) {
        this.data = new LoadOnce<>(() -> {
            List<QualificationStatisticsYearly> all = List.copyOf(statisticsRepository.findAll(Sort.by("id")));
            return new Data(all, all.stream().collect(Collectors.groupingBy(QualificationStatisticsYearly::getJmcd)));
        });
    }

    /** 전체 통계 (ID 순) */
    public List<QualificationStatisticsYearly> all() {
        return data.get().all();
    }

    /** 종목 통계 (ID 순) */
    public List<QualificationStatisticsYearly> byJmcd(String jmcd) {
        return data.get().byJmcd().getOrDefault(jmcd, List.of());
    }
}
