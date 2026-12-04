package com.certsniper.recommendation.service;

import com.certsniper.global.util.LoadOnce;
import com.certsniper.recommendation.entity.MajorQualificationLink;
import com.certsniper.recommendation.repository.MajorQualificationLinkRepository;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Component;

/** 학과-자격증 연결. 서비스 중 바뀌지 않는 기준 데이터라 처음 조회할 때 한 번만 읽어 둔다 */
@Component
class MajorLinkCatalog {

    private final LoadOnce<Map<Long, List<MajorQualificationLink>>> byMajor;

    MajorLinkCatalog(MajorQualificationLinkRepository linkRepository) {
        this.byMajor = new LoadOnce<>(() -> linkRepository.findAll(Sort.by("id")).stream()
                .collect(Collectors.groupingBy(MajorQualificationLink::getMajorId)));
    }

    /** 학과들의 자격증 연결 (연결 순위 → ID 순) */
    List<MajorQualificationLink> links(Collection<Long> majorIds) {
        Map<Long, List<MajorQualificationLink>> links = byMajor.get();
        return majorIds.stream()
                .distinct()
                .flatMap(id -> links.getOrDefault(id, List.of()).stream())
                .sorted(Comparator.comparing(MajorQualificationLink::getLinkRank)
                        .thenComparing(MajorQualificationLink::getId))
                .toList();
    }
}
