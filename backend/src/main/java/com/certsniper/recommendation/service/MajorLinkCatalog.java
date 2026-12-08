package com.certsniper.recommendation.service;

import com.certsniper.global.util.LoadOnce;
import com.certsniper.recommendation.entity.MajorQualificationLink;
import com.certsniper.recommendation.repository.MajorQualificationLinkRepository;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Component;

/** 학과-자격증 연결. 서비스 중 바뀌지 않는 기준 데이터라 처음 조회할 때 한 번만 읽어 둔다 */
@Component
class MajorLinkCatalog {

    /** 학과 자체 연결 근거 (same_subfield는 계열 단계) */
    static final Set<String> MAJOR_BASES = Set.of("existing_direct_links", "recommended");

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

    /** 학과 자체 연결 (연결 순위 → ID 순) */
    List<MajorQualificationLink> majorLinks(Long majorId) {
        return byMajor.get().getOrDefault(majorId, List.of()).stream()
                .filter(link -> MAJOR_BASES.contains(link.getBasis()))
                .sorted(Comparator.comparing(MajorQualificationLink::getLinkRank)
                        .thenComparing(MajorQualificationLink::getId))
                .toList();
    }
}
