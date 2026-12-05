package com.certsniper.recommendation.service;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.certsniper.examschedule.entity.QualificationExamSchedule;
import com.certsniper.examschedule.repository.QualificationExamScheduleRepository;
import com.certsniper.examschedule.service.ExamScheduleCatalog;
import com.certsniper.job.entity.InterestField;
import com.certsniper.job.entity.JobCategory;
import com.certsniper.job.repository.InterestFieldRepository;
import com.certsniper.job.repository.JobCategoryRepository;
import com.certsniper.qualification.entity.Qualification;
import com.certsniper.qualification.entity.QualificationStatisticsYearly;
import com.certsniper.qualification.repository.QualificationRepository;
import com.certsniper.qualification.repository.QualificationStatisticsYearlyRepository;
import com.certsniper.qualification.service.QualificationCatalog;
import com.certsniper.qualification.service.QualificationStatisticsCatalog;
import com.certsniper.recommendation.entity.MajorQualificationLink;
import com.certsniper.recommendation.repository.MajorQualificationLinkRepository;
import com.certsniper.university.entity.College;
import com.certsniper.university.entity.Major;
import com.certsniper.university.entity.University;
import com.certsniper.university.repository.CollegeRepository;
import com.certsniper.university.repository.MajorRepository;
import com.certsniper.university.repository.UniversityRepository;
import com.certsniper.university.service.UniversityCatalog;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import org.springframework.beans.BeanUtils;
import org.springframework.data.domain.Sort;
import org.springframework.test.util.ReflectionTestUtils;

/** etl CSV를 DB 적재와 같은 규칙으로 읽은 테스트 데이터 (ID는 CSV 순서대로 1부터) */
public final class EtlData {

    private static final Path ETL = Stream.of("../etl", "etl").map(Path::of).filter(Files::isDirectory).findFirst()
            .orElseThrow(() -> new IllegalStateException("etl 폴더를 찾을 수 없습니다."));

    final Map<String, Long> universityIds = new HashMap<>();
    final Map<String, Long> collegeIds = new HashMap<>();
    final Map<String, Long> majorIds = new HashMap<>();
    /** 학부 ID → 소속 학과 ID */
    final Map<Long, List<Long>> collegeMajors = new HashMap<>();
    private final List<University> universities = new ArrayList<>();
    private final List<College> colleges = new ArrayList<>();
    /** 학과 ID → 대학교 ID */
    private final Map<Long, Long> majorUniversities = new HashMap<>();
    /** 학과 ID → 학과 이름 */
    private final Map<Long, String> majorNames = new HashMap<>();
    /** 학과 ID → 소속 학부 ID */
    private final Map<Long, Long> majorColleges = new HashMap<>();
    /** 종목코드 → 자격증 (종목코드 순) */
    public final Map<String, Qualification> qualifications;
    /** 관심 분야(직무분야 대분류)·희망 직무(중분류) 코드 → 이름 */
    private final Map<String, String> interestFields = new TreeMap<>();
    private final Map<String, String> jobCategories = new TreeMap<>();
    /** 학과-자격증 연결 (CSV 순) */
    private final List<MajorQualificationLink> links;
    /** 종목코드 → 시험일정 (시험일 순) */
    public final Map<String, List<QualificationExamSchedule>> schedules;
    /** 연도별 시험 통계 (CSV 순) */
    public final List<QualificationStatisticsYearly> statistics;

    private EtlData() {
        for (Map<String, String> row : csv("schools")) {
            long id = universityIds.size() + 1L;
            universityIds.put(row.get("school_id"), id);
            universities.add(entity(University.class, Map.of("id", id, "name", row.get("school_name"),
                    "campusName", row.get("campus"), "schoolType", row.get("school_type"))));
        }
        for (Map<String, String> row : csv("faculties")) {
            long id = collegeIds.size() + 1L;
            collegeIds.put(row.get("faculty_scope_id"), id);
            colleges.add(entity(College.class, Map.of("id", id, "universityId", universityIds.get(row.get("school_id")),
                    "name", row.get("faculty_name"))));
        }
        for (Map<String, String> row : csv("majors")) {
            long id = majorIds.size() + 1L;
            majorIds.put(row.get("major_id"), id);
            majorUniversities.put(id, universityIds.get(row.get("school_id")));
            majorNames.put(id, row.get("major_name"));
        }
        csv("faculty_majors").forEach(row -> {
            Long college = collegeIds.get(row.get("faculty_scope_id"));
            Long major = majorIds.get(row.get("major_id"));
            collegeMajors.computeIfAbsent(college, id -> new ArrayList<>()).add(major);
            majorColleges.put(major, college);
        });
        List<Map<String, String>> qualificationRows = csv("qualifications");
        qualifications = qualificationRows.stream()
                .sorted(Comparator.comparing(row -> row.get("jmcd")))
                .map(EtlData::qualification)
                .collect(Collectors.toMap(Qualification::getJmcd, q -> q, (a, b) -> a, LinkedHashMap::new));
        qualificationRows.forEach(row -> {
            if (!row.get("obligfldcd").isEmpty()) {
                interestFields.put(row.get("obligfldcd"), row.get("obligfldnm"));
            }
            if (!row.get("mdobligfldcd").isEmpty()) {
                jobCategories.put(row.get("mdobligfldcd"), row.get("mdobligfldnm"));
            }
        });
        List<Map<String, String>> linkRows = csv("major_qualifications");
        links = IntStream.range(0, linkRows.size())
                .mapToObj(i -> entity(MajorQualificationLink.class, Map.of(
                        "id", i + 1L,
                        "majorId", majorIds.get(linkRows.get(i).get("major_id")),
                        "jmcd", linkRows.get(i).get("jmcd"),
                        "linkRank", Short.valueOf(linkRows.get(i).get("link_rank")),
                        "basis", linkRows.get(i).get("basis"))))
                .toList();
        List<Map<String, String>> scheduleRows = csv("exam_schedules");
        schedules = IntStream.range(0, scheduleRows.size())
                .mapToObj(i -> schedule(i + 1L, scheduleRows.get(i)))
                .sorted(Comparator.comparing(QualificationExamSchedule::getExamStartDate))
                .collect(Collectors.groupingBy(QualificationExamSchedule::getJmcd));
        List<Map<String, String>> statisticRows = csv("pass_rates");
        statistics = IntStream.range(0, statisticRows.size())
                .mapToObj(i -> statistic(i + 1L, statisticRows.get(i)))
                .toList();
    }

    public static EtlData get() {
        return Holder.DATA;
    }

    static JsonNode goldenRecommendations() {
        return golden("golden_recommendations");
    }

    /** etl/tests의 기준 사례 JSON */
    public static JsonNode golden(String name) {
        try {
            return new ObjectMapper().readTree(Files.readString(ETL.resolve("tests/" + name + ".json")));
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /* ---------- DB 대신 CSV를 읽는 기준 데이터 캐시 ---------- */

    public QualificationCatalog qualificationCatalog() {
        QualificationRepository qualificationRepository = mock(QualificationRepository.class);
        when(qualificationRepository.findAll(any(Sort.class))).thenReturn(List.copyOf(qualifications.values()));
        InterestFieldRepository interestFieldRepository = mock(InterestFieldRepository.class);
        when(interestFieldRepository.findAll()).thenReturn(interestFields.entrySet().stream()
                .map(e -> entity(InterestField.class, Map.of("code", e.getKey(), "name", e.getValue()))).toList());
        JobCategoryRepository jobCategoryRepository = mock(JobCategoryRepository.class);
        when(jobCategoryRepository.findAll()).thenReturn(jobCategories.entrySet().stream()
                .map(e -> entity(JobCategory.class, Map.of("code", e.getKey(), "name", e.getValue()))).toList());
        return new QualificationCatalog(qualificationRepository, interestFieldRepository, jobCategoryRepository);
    }

    public QualificationStatisticsCatalog statisticsCatalog() {
        QualificationStatisticsYearlyRepository repository = mock(QualificationStatisticsYearlyRepository.class);
        when(repository.findAll(any(Sort.class))).thenReturn(statistics);
        return new QualificationStatisticsCatalog(repository);
    }

    public ExamScheduleCatalog scheduleCatalog() {
        QualificationExamScheduleRepository repository = mock(QualificationExamScheduleRepository.class);
        when(repository.findAll(any(Sort.class))).thenReturn(schedules.values().stream()
                .flatMap(List::stream)
                .sorted(Comparator.comparing(QualificationExamSchedule::getExamStartDate)
                        .thenComparing(QualificationExamSchedule::getId))
                .toList());
        return new ExamScheduleCatalog(repository);
    }

    MajorLinkCatalog linkCatalog() {
        MajorQualificationLinkRepository repository = mock(MajorQualificationLinkRepository.class);
        when(repository.findAll(any(Sort.class))).thenReturn(links);
        return new MajorLinkCatalog(repository);
    }

    /** aggregateColleges: 학부 합산 학과 ID → 학부 ID (처음 조회할 때 읽으므로 그 전에 채우면 반영됨) */
    UniversityCatalog universityCatalog(Map<Long, Long> aggregateColleges) {
        UniversityRepository universityRepository = mock(UniversityRepository.class);
        when(universityRepository.findAll(any(Sort.class))).thenReturn(universities);
        CollegeRepository collegeRepository = mock(CollegeRepository.class);
        when(collegeRepository.findAll(any(Sort.class))).thenReturn(colleges);
        MajorRepository majorRepository = mock(MajorRepository.class);
        when(majorRepository.findAll(any(Sort.class))).thenAnswer(call -> majorIds.values().stream().sorted()
                .map(id -> {
                    Map<String, Object> values = new HashMap<>();
                    values.put("id", id);
                    values.put("universityId", majorUniversities.get(id));
                    values.put("name", majorNames.get(id));
                    values.put("collegeId", majorColleges.get(id));
                    values.put("aggregateCollegeId", aggregateColleges.get(id));
                    return entity(Major.class, values);
                })
                .toList());
        return new UniversityCatalog(universityRepository, collegeRepository, majorRepository);
    }

    public static <T> T entity(Class<T> type, Map<String, ?> values) {
        T entity = BeanUtils.instantiateClass(type);
        values.forEach((name, value) -> ReflectionTestUtils.setField(entity, name, value));
        return entity;
    }

    private static Qualification qualification(Map<String, String> row) {
        Map<String, Object> values = new HashMap<>();
        values.put("jmcd", row.get("jmcd"));
        values.put("jmfldnm", row.get("name"));
        values.put("qualgbcd", row.get("qualgbcd"));
        values.put("gradeLevel", gradeLevel(row));
        values.put("obligfldcd", blankToNull(row.get("obligfldcd")));
        values.put("mdobligfldcd", blankToNull(row.get("mdobligfldcd")));
        values.put("relatedMajors", blankToNull(row.get("related_majors")));
        values.put("eligibility", blankToNull(row.get("eligibility")));
        values.put("eligibilityRequired", blankToNull(row.get("eligibility_required")));
        values.put("summary", row.get("summary"));
        return entity(Qualification.class, values);
    }

    /** etl eligibility.level과 같은 등급 판정 (국가기술만) */
    private static String gradeLevel(Map<String, String> row) {
        if (!"T".equals(row.get("qualgbcd"))) {
            return null;
        }
        String base = row.get("name").replaceFirst("\\(.*\\)$", "");
        if (base.endsWith("산업기사")) {
            return "산업기사";
        }
        boolean service = row.get("jmcd").startsWith("9")
                && Stream.of("기능사", "기사", "기능장", "기술사").noneMatch(base::endsWith);
        return service ? "서비스" : row.get("seriesnm");
    }

    private static QualificationExamSchedule schedule(long id, Map<String, String> row) {
        Map<String, Object> values = new HashMap<>();
        values.put("id", id);
        values.put("jmcd", row.get("jmcd"));
        values.put("examRound", row.get("exam_round"));
        values.put("examStage", row.get("exam_stage"));
        values.put("examStartDate", date(row.get("exam_start_date")));
        values.put("examEndDate", date(row.get("exam_end_date")));
        values.put("registrationStartDate", date(row.get("registration_start_date")));
        values.put("registrationEndDate", date(row.get("registration_end_date")));
        values.put("vacancyRegistrationStartDate", date(row.get("vacancy_registration_start_date")));
        values.put("vacancyRegistrationEndDate", date(row.get("vacancy_registration_end_date")));
        values.put("passAnnouncementDate", date(row.get("pass_announcement_date")));
        return entity(QualificationExamSchedule.class, values);
    }

    private static QualificationStatisticsYearly statistic(long id, Map<String, String> row) {
        Map<String, Object> values = new HashMap<>();
        values.put("id", id);
        values.put("jmcd", row.get("jmcd"));
        values.put("year", Short.valueOf(row.get("exam_year")));
        values.put("examStage", row.get("exam_stage"));
        values.put("applicants", number(row.get("applicants")));
        values.put("examinees", number(row.get("examinees")));
        values.put("passers", number(row.get("passed")));
        return entity(QualificationStatisticsYearly.class, values);
    }

    private static Integer number(String value) {
        return value.isEmpty() ? null : Integer.valueOf(value);
    }

    private static LocalDate date(String value) {
        return value.isEmpty() ? null : LocalDate.parse(value);
    }

    private static String blankToNull(String value) {
        return value.isEmpty() ? null : value;
    }

    private static List<Map<String, String>> csv(String name) {
        String text;
        try {
            text = Files.readString(ETL.resolve("data/" + name + ".csv"));
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        List<List<String>> records = parse(text.startsWith("﻿") ? text.substring(1) : text);
        List<String> header = records.get(0);
        return records.stream().skip(1)
                .map(values -> {
                    if (values.size() != header.size()) {
                        throw new IllegalStateException(name + ".csv의 열 수가 다릅니다: " + values);
                    }
                    Map<String, String> row = new HashMap<>();
                    for (int i = 0; i < header.size(); i++) {
                        row.put(header.get(i), values.get(i));
                    }
                    return row;
                })
                .toList();
    }

    /** 따옴표로 묶은 값 안의 쉼표·줄바꿈·따옴표("")까지 읽는다 */
    private static List<List<String>> parse(String text) {
        List<List<String>> records = new ArrayList<>();
        List<String> record = new ArrayList<>();
        StringBuilder value = new StringBuilder();
        boolean quoted = false;
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if (quoted) {
                if (c != '"') {
                    value.append(c);
                } else if (i + 1 < text.length() && text.charAt(i + 1) == '"') {
                    value.append(c);
                    i++;
                } else {
                    quoted = false;
                }
            } else if (c == '"') {
                quoted = true;
            } else if (c == ',' || c == '\n') {
                record.add(value.toString());
                value.setLength(0);
                if (c == '\n') {
                    records.add(record);
                    record = new ArrayList<>();
                }
            } else if (c != '\r') {
                value.append(c);
            }
        }
        if (!record.isEmpty() || !value.isEmpty()) {
            record.add(value.toString());
            records.add(record);
        }
        return records;
    }

    private static final class Holder {
        private static final EtlData DATA = new EtlData();
    }
}
