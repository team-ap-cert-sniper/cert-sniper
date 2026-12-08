package com.certsniper.university.service;

import com.certsniper.global.util.LoadOnce;
import com.certsniper.university.entity.College;
import com.certsniper.university.entity.Major;
import com.certsniper.university.entity.University;
import com.certsniper.university.repository.CollegeRepository;
import com.certsniper.university.repository.MajorRepository;
import com.certsniper.university.repository.UniversityRepository;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Component;

/** 대학교·학부·전공. 서비스 중 바뀌지 않는 기준 데이터라 처음 조회할 때 한 번만 읽어 둔다 */
@Component
public class UniversityCatalog {

    private final LoadOnce<Data> data;

    private record Data(Map<Long, University> universities, Map<Long, College> colleges, Map<Long, Major> majors,
            Map<Long, List<College>> listItemColleges, Map<Long, List<Major>> majorsByUniversity,
            Map<Long, List<Major>> majorsByCollege) {}

    public UniversityCatalog(UniversityRepository universityRepository, CollegeRepository collegeRepository,
            MajorRepository majorRepository) {
        this.data = new LoadOnce<>(() -> {
            List<College> colleges = collegeRepository.findAll(Sort.by("id"));
            List<Major> majors = majorRepository.findAll(Sort.by("id"));
            return new Data(byId(universityRepository.findAll(Sort.by("id")), University::getId),
                    byId(colleges, College::getId), byId(majors, Major::getId),
                    colleges.stream().filter(c -> Boolean.TRUE.equals(c.getIsListItem()))
                            .collect(Collectors.groupingBy(College::getUniversityId)),
                    majors.stream().collect(Collectors.groupingBy(Major::getUniversityId)),
                    majors.stream().filter(m -> m.getCollegeId() != null)
                            .collect(Collectors.groupingBy(Major::getCollegeId)));
        });
    }

    /** 전체 대학교 */
    public Collection<University> universities() {
        return data.get().universities().values();
    }

    /** 대학교 (없으면 null) */
    public University university(Long id) {
        return id == null ? null : data.get().universities().get(id);
    }

    /** 학부 (없으면 null) */
    public College college(Long id) {
        return id == null ? null : data.get().colleges().get(id);
    }

    /** 전공 (없으면 null) */
    public Major major(Long id) {
        return id == null ? null : data.get().majors().get(id);
    }

    /** 전체 전공 */
    public Collection<Major> majors() {
        return data.get().majors().values();
    }

    /** 그 대학의 전공 전체 */
    public List<Major> majorsOfUniversity(Long universityId) {
        return data.get().majorsByUniversity().getOrDefault(universityId, List.of());
    }

    /** 그 대학의 '(학부 전체)' 항목으로만 쓰는 학부 */
    public List<College> listItemColleges(Long universityId) {
        return data.get().listItemColleges().getOrDefault(universityId, List.of());
    }

    /** 학부 소속 전공 */
    public List<Major> majorsOfCollege(Long collegeId) {
        return data.get().majorsByCollege().getOrDefault(collegeId, List.of());
    }

    private static <T> Map<Long, T> byId(List<T> rows, Function<T, Long> id) {
        return rows.stream().collect(Collectors.toUnmodifiableMap(id, Function.identity()));
    }
}
