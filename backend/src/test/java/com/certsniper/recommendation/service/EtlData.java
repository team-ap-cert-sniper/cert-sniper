package com.certsniper.recommendation.service;

import com.certsniper.examschedule.entity.QualificationExamSchedule;
import com.certsniper.qualification.entity.Qualification;
import com.certsniper.recommendation.entity.MajorQualificationLink;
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
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.beans.BeanUtils;
import org.springframework.test.util.ReflectionTestUtils;

/** etl CSV를 DB 적재와 같은 규칙으로 읽은 추천 테스트 데이터 (ID는 CSV 순서대로 1부터) */
final class EtlData {

    private static final Path ETL = Stream.of("../etl", "etl").map(Path::of).filter(Files::isDirectory).findFirst()
            .orElseThrow(() -> new IllegalStateException("etl 폴더를 찾을 수 없습니다."));

    final Map<String, Long> universityIds = new HashMap<>();
    final Map<Long, String> schoolTypes = new HashMap<>();
    final Map<String, Long> collegeIds = new HashMap<>();
    final Map<String, Long> majorIds = new HashMap<>();
    /** 학부 ID → 소속 학과 ID */
    final Map<Long, List<Long>> collegeMajors = new HashMap<>();
    /** 종목코드 → 자격증 (종목코드 순) */
    final Map<String, Qualification> qualifications;
    /** 학과 ID → 자격증 연결 */
    final Map<Long, List<MajorQualificationLink>> links;
    /** 종목코드 → 시험일정 (시험일 순) */
    final Map<String, List<QualificationExamSchedule>> schedules;

    private EtlData() {
        for (Map<String, String> row : csv("schools")) {
            long id = universityIds.size() + 1L;
            universityIds.put(row.get("school_id"), id);
            schoolTypes.put(id, row.get("school_type"));
        }
        csv("faculties").forEach(row -> collegeIds.put(row.get("faculty_scope_id"), collegeIds.size() + 1L));
        csv("majors").forEach(row -> majorIds.put(row.get("major_id"), majorIds.size() + 1L));
        csv("faculty_majors").forEach(row -> collegeMajors
                .computeIfAbsent(collegeIds.get(row.get("faculty_scope_id")), id -> new ArrayList<>())
                .add(majorIds.get(row.get("major_id"))));
        qualifications = csv("qualifications").stream()
                .sorted(Comparator.comparing(row -> row.get("jmcd")))
                .map(EtlData::qualification)
                .collect(Collectors.toMap(Qualification::getJmcd, q -> q, (a, b) -> a, LinkedHashMap::new));
        links = csv("major_qualifications").stream()
                .map(row -> entity(MajorQualificationLink.class, Map.of(
                        "majorId", majorIds.get(row.get("major_id")),
                        "jmcd", row.get("jmcd"),
                        "linkRank", Short.valueOf(row.get("link_rank")),
                        "basis", row.get("basis"))))
                .collect(Collectors.groupingBy(MajorQualificationLink::getMajorId));
        schedules = csv("exam_schedules").stream()
                .map(EtlData::schedule)
                .sorted(Comparator.comparing(QualificationExamSchedule::getExamStartDate))
                .collect(Collectors.groupingBy(QualificationExamSchedule::getJmcd));
    }

    static EtlData get() {
        return Holder.DATA;
    }

    static JsonNode goldenRecommendations() {
        try {
            return new ObjectMapper().readTree(Files.readString(ETL.resolve("tests/golden_recommendations.json")));
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    static <T> T entity(Class<T> type, Map<String, ?> values) {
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

    private static QualificationExamSchedule schedule(Map<String, String> row) {
        Map<String, Object> values = new HashMap<>();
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
