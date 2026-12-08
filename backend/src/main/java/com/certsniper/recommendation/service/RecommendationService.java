package com.certsniper.recommendation.service;

import static com.certsniper.recommendation.service.ExamWindowRules.AFTER_GRADUATION_EXPERIENCE;
import static com.certsniper.recommendation.service.ExamWindowRules.CHECK_QUALIFICATION;
import static com.certsniper.recommendation.service.ExamWindowRules.FROM_GRADE;
import static com.certsniper.recommendation.service.ExamWindowRules.NOW;
import static com.certsniper.recommendation.service.ExamWindowRules.NO_RESTRICTION;
import static com.certsniper.recommendation.service.ExamWindowRules.isDigit;
import static com.certsniper.recommendation.service.ExamWindowRules.isTechnical;

import com.certsniper.examschedule.entity.QualificationExamSchedule;
import com.certsniper.global.exception.BusinessException;
import com.certsniper.global.exception.ErrorCode;
import com.certsniper.global.util.DateUtils;
import com.certsniper.option.service.OptionService;
import com.certsniper.qualification.entity.Qualification;
import com.certsniper.qualification.service.QualificationCatalog;
import com.certsniper.qualification.service.TrendService;
import com.certsniper.recommendation.dto.CardInfo;
import com.certsniper.recommendation.dto.RecommendationItem;
import com.certsniper.recommendation.dto.RecommendationItem.ExamWindow;
import com.certsniper.recommendation.dto.RecommendationItem.FacultyShare;
import com.certsniper.recommendation.dto.RecommendationRequest;
import com.certsniper.recommendation.dto.RecommendationResponse;
import com.certsniper.recommendation.dto.ScoreBreakdown;
import com.certsniper.recommendation.entity.MajorQualificationLink;
import com.certsniper.recommendation.service.RelatedMajorCatalog.Shared;
import com.certsniper.university.entity.College;
import com.certsniper.university.entity.Major;
import com.certsniper.university.service.UniversityCatalog;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * 전공 맞춤 추천 (etl service.recommend와 같은 규칙).
 * 후보 = 전공(학과 자체 연결) → 학부(같은 학부 다른 학과 공통) → 계열(동계열 공통·이름 단어가 같은 학과 공통) → 같은 직무 분류.
 * 점수 = 연결 근거 + 응시 시점 + 올해 남은 시험 + 시작 등급 / 재학 중 응시 불가 등급 감점.
 * 학과 계열(이름으로 정한 대계열)에 맞지 않는 직무분야 자격은 전공·학부 연결이어도 맨 뒤 단계.
 * 단계순(같은 단계는 점수순)으로 같은 직무 분류 2개까지 최대 5개를 골라 그 순서대로 보여준다.
 */
@Service
@RequiredArgsConstructor
public class RecommendationService {

    static final int RESULT_LIMIT = 5;
    /** 결과에서 같은 직무 분류(중분류) 최대 개수 */
    static final int CATEGORY_LIMIT = 2;
    private static final String FACULTY_AGGREGATE = "faculty_aggregate";
    private static final String FACULTY_MAJORS = "faculty_majors";
    private static final String SAME_SUBFIELD = "same_subfield";
    private static final String RELATED_MAJORS = "related_majors";
    private static final String SAME_JOB_CATEGORY = "same_job_category";
    private static final Map<String, Integer> LINK_SCORE = Map.of(
            "existing_direct_links", 40, "recommended", 35, FACULTY_AGGREGATE, 40,
            FACULTY_MAJORS, 25, SAME_SUBFIELD, 10, RELATED_MAJORS, 15, SAME_JOB_CATEGORY, 3);
    private static final Map<String, String> LINK_LABEL = Map.of(
            "existing_direct_links", "학과 직접 연결", "recommended", "전공 연관", SAME_SUBFIELD, "동계열 공통",
            FACULTY_AGGREGATE, "학부 소속 학과 합산", FACULTY_MAJORS, "같은 학부 학과",
            RELATED_MAJORS, "같은 계열 학과", SAME_JOB_CATEGORY, "같은 직무 분류");
    /** 연결된 학과 비율만큼 점수 */
    private static final Set<String> SHARE_BASES = Set.of(FACULTY_AGGREGATE, FACULTY_MAJORS, RELATED_MAJORS);
    /** 추천 단계: 전공 → 학부 → 계열 → 같은 직무 분류 */
    private static final Map<String, Integer> STAGE = Map.of(
            "existing_direct_links", 0, "recommended", 0, FACULTY_AGGREGATE, 0, FACULTY_MAJORS, 1,
            SAME_SUBFIELD, 2, RELATED_MAJORS, 2, SAME_JOB_CATEGORY, 3);
    /** 학과 계열에 맞지 않는 전공·학부 연결은 맨 뒤 */
    private static final int OFF_GROUP_STAGE = 4;
    private static final Map<String, Integer> WINDOW_SCORE = Map.of(
            NOW, 20, NO_RESTRICTION, 20, CHECK_QUALIFICATION, 5, AFTER_GRADUATION_EXPERIENCE, 0);
    private static final Map<String, String> WINDOW_REASON = Map.of(
            NOW, "지금 학년 응시 가능", NO_RESTRICTION, "응시자격 제한 없음",
            CHECK_QUALIFICATION, "응시자격 개별 확인", AFTER_GRADUATION_EXPERIENCE, "졸업·경력 후 응시");
    private static final Set<String> UNFIT_LEVELS = Set.of("기술사", "기능장");

    private final OptionService optionService;
    private final QualificationCatalog qualificationCatalog;
    private final UniversityCatalog universityCatalog;
    private final MajorLinkCatalog majorLinkCatalog;
    private final RelatedMajorCatalog relatedMajorCatalog;
    private final TrendService trendService;
    private final RecommendationCards recommendationCards;

    @Value("${app.schema-version}")
    private String schemaVersion;

    /** 추천 후보: 연결 근거, 연결된 학과 수 / 모은 학과 수(비율 점수용), 후보에 들어온 순서(동점 정렬용) */
    private record Candidate(String jmcd, String basis, int majors, int of, int order) {
        double ratio() {
            return of == 0 ? 1.0 : (double) majors / of;
        }
    }

    /** 점수 계산에 쓰는 회원 조건 */
    private record Profile(String grade, String startLevel, LocalDate today) {}

    /** stage: 추천 단계 (학과 계열에 맞지 않으면 근거와 상관없이 OFF_GROUP_STAGE) */
    private record Scored(Candidate candidate, Qualification qualification, ExamWindow window,
            int score, List<ScoreBreakdown> breakdown, int stage) {}

    public RecommendationResponse recommend(Long userId, RecommendationRequest request) {
        LocalDate today = DateUtils.today();
        Map<String, Qualification> catalog = qualificationCatalog.all();
        List<Qualification> owned = validate(request);
        if (request.universityId() == null) {
            return response("NONE", true, List.of(), 0, today);
        }

        Long facultyId = request.collegeId() != null ? request.collegeId()
                : universityCatalog.major(request.majorId()).getAggregateCollegeId();
        String fieldName = facultyId != null ? universityCatalog.college(facultyId).getName()
                : universityCatalog.major(request.majorId()).getName();
        Set<String> groups = facultyId != null ? RelatedMajorCatalog.groups(fieldName)
                : majorGroups(universityCatalog.major(request.majorId()));
        Map<String, Candidate> candidates = facultyId != null
                ? facultyCandidates(universityCatalog.college(facultyId), groups, catalog)
                : majorCandidates(universityCatalog.major(request.majorId()), groups, catalog);
        jobCategoryCandidates(candidates, groups, catalog);

        Set<String> excluded = ExamWindowRules.excluded(owned, catalog.values());
        List<Candidate> kept = candidates.values().stream().filter(c -> !excluded.contains(c.jmcd())).toList();

        String schoolType = Objects.requireNonNullElse(
                universityCatalog.university(request.universityId()).getSchoolType(), "");
        Profile profile = new Profile(request.grade(), ExamWindowRules.startLevel(schoolType, request.grade()), today);
        Map<String, List<QualificationExamSchedule>> schedules =
                recommendationCards.schedules(kept.stream().map(Candidate::jmcd).toList());

        List<Scored> ranked = kept.stream()
                .map(c -> {
                    Qualification q = catalog.get(c.jmcd());
                    ExamWindow window = ExamWindowRules.examWindow(q, schoolType, request.grade(), owned);
                    int stage = RelatedMajorCatalog.fits(q, groups) ? STAGE.get(c.basis()) : OFF_GROUP_STAGE;
                    return score(c, q, window, schedules.getOrDefault(c.jmcd(), List.of()), profile, catalog, stage);
                })
                .sorted(Comparator.comparingInt(Scored::stage)
                        .thenComparingInt(s -> -s.score())
                        .thenComparingInt(s -> s.candidate().order()))
                .toList();
        List<Scored> top = diverse(ranked);

        Map<String, CardInfo> cards = recommendationCards.cards(
                top.stream().map(Scored::qualification).toList(), schedules, today);
        Set<String> favorites = recommendationCards.favorites(userId);
        List<RecommendationItem> items = top.stream()
                .map(s -> {
                    Candidate c = s.candidate();
                    return new RecommendationItem(c.jmcd(), s.qualification().getJmfldnm(), c.basis(),
                            FACULTY_AGGREGATE.equals(c.basis()) ? new FacultyShare(c.majors(), c.of()) : null,
                            s.window(), null, s.score(), s.breakdown(), null, null, cards.get(c.jmcd()),
                            favorites.contains(c.jmcd()));
                })
                .toList();
        return response(facultyId == null ? "MAJOR" : "FACULTY", false, items, candidates.size() - kept.size(), today);
    }

    /** 학교 정보 묶음·보유 자격 검증. 보유 자격 행을 종목코드 순으로 돌려준다 */
    private List<Qualification> validate(RecommendationRequest request) {
        if (request.collegeId() != null && request.majorId() != null) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "학과와 학부 중 하나만 선택해 주세요.");
        }
        optionService.validateSchoolInfo(request.universityId(), request.collegeId(), request.majorId(), request.grade());
        return qualificationCatalog.owned(request.ownedJmcds());
    }

    /**
     * 학부 합산: 소속 학과 연결을 합쳐 겹친 학과 수 많은 순 → 소속 학과 중 가장 높은 연결 순위 → 종목코드 순.
     * 그 뒤 학부 이름으로 계열 단계
     */
    private Map<String, Candidate> facultyCandidates(College college, Set<String> groups,
            Map<String, Qualification> catalog) {
        List<Long> members = universityCatalog.majorsOfCollege(college.getId()).stream().map(Major::getId).toList();
        Map<String, Integer> share = new HashMap<>();
        Map<String, Integer> bestRank = new HashMap<>();
        for (MajorQualificationLink link : majorLinkCatalog.links(members)) {
            share.merge(link.getJmcd(), 1, Integer::sum);
            bestRank.merge(link.getJmcd(), link.getLinkRank().intValue(), Math::min);
        }
        Map<String, Candidate> result = new LinkedHashMap<>();
        share.keySet().stream()
                .sorted(Comparator.comparingInt((String k) -> -share.get(k))
                        .thenComparingInt(bestRank::get)
                        .thenComparing(Comparator.naturalOrder()))
                .forEach(k -> add(result, k, FACULTY_AGGREGATE, share.get(k), members.size()));
        fieldCandidates(result, college.getName(), members, groups, catalog);
        return result;
    }

    /**
     * 전공 기준: 학과 자체 연결(연결 순위 순) → 같은 학부 다른 학과
     * → 동계열 공통·이름 단어가 같은 학과(학과 계열에 맞는 직무분야만)
     */
    private Map<String, Candidate> majorCandidates(Major major, Set<String> groups,
            Map<String, Qualification> catalog) {
        Map<String, Candidate> result = new LinkedHashMap<>();
        majorLinkCatalog.majorLinks(major.getId()).forEach(link -> add(result, link.getJmcd(), link.getBasis(), 0, 0));
        relatedMajorCatalog.facultyLinks(major)
                .forEach(s -> add(result, s.jmcd(), FACULTY_MAJORS, s.majors(), s.of()));
        majorLinkCatalog.links(List.of(major.getId())).stream()
                .filter(link -> SAME_SUBFIELD.equals(link.getBasis())
                        && RelatedMajorCatalog.fits(catalog.get(link.getJmcd()), groups))
                .forEach(link -> add(result, link.getJmcd(), SAME_SUBFIELD, 0, 0));
        fieldCandidates(result, major.getName(), List.of(major.getId()), groups, catalog);
        return result;
    }

    /** 학과 계열: 학과 이름에 계열 단어가 없으면 소속 학부 이름으로 정한다(핀테크전공 → 첨단IT학부 → 공학계열) */
    private Set<String> majorGroups(Major major) {
        Set<String> groups = RelatedMajorCatalog.groups(major.getName());
        if (groups.isEmpty() && major.getCollegeId() != null) {
            return RelatedMajorCatalog.groups(universityCatalog.college(major.getCollegeId()).getName());
        }
        return groups;
    }

    /** 계열: 이름 단어가 같은 학과의 공통 연결 중 학과 계열에 맞는 직무분야만 */
    private void fieldCandidates(Map<String, Candidate> result, String name, Collection<Long> exclude,
            Set<String> groups, Map<String, Qualification> catalog) {
        for (Shared s : relatedMajorCatalog.fieldLinks(name, exclude)) {
            if (RelatedMajorCatalog.fits(catalog.get(s.jmcd()), groups)) {
                add(result, s.jmcd(), RELATED_MAJORS, s.majors(), s.of());
            }
        }
    }

    /**
     * 후보 자격과 같은 직무 분류의 다른 자격(학과 계열에 맞는 직무분야만): 후보 순서대로 분류를 열고,
     * 분류 안은 최근 연도 1차 응시자 많은 순 → 종목코드 순.
     * 분류는 전공 단계 자격의 분류에서만 연다(전공 단계가 없으면 모든 후보의 분류)
     */
    private void jobCategoryCandidates(Map<String, Candidate> result, Set<String> groups,
            Map<String, Qualification> catalog) {
        List<String> majorStage = result.values().stream()
                .filter(c -> STAGE.get(c.basis()) == 0)
                .map(Candidate::jmcd)
                .toList();
        List<String> categories = (majorStage.isEmpty() ? List.copyOf(result.keySet()) : majorStage).stream()
                .map(jmcd -> category(catalog.get(jmcd)))
                .flatMap(Optional::stream)
                .distinct()
                .toList();
        if (categories.isEmpty()) {
            return;
        }
        Map<String, Integer> examinees = trendService.firstStageExaminees(catalog.keySet(), trendService.latestYear());
        for (String category : categories) {
            catalog.values().stream()
                    .filter(q -> category.equals(category(q).orElse(null)) && RelatedMajorCatalog.fits(q, groups))
                    .map(Qualification::getJmcd)
                    .sorted(Comparator.comparingInt((String k) -> -examinees.getOrDefault(k, 0))
                            .thenComparing(Comparator.naturalOrder()))
                    .forEach(k -> add(result, k, SAME_JOB_CATEGORY, 0, 0));
        }
    }

    private static void add(Map<String, Candidate> result, String jmcd, String basis, int majors, int of) {
        result.putIfAbsent(jmcd, new Candidate(jmcd, basis, majors, of, result.size()));
    }

    private static Optional<String> category(Qualification q) {
        return Optional.ofNullable(q.getMdobligfldcd()).filter(c -> !c.isBlank());
    }

    /**
     * 단계순 목록에서 RESULT_LIMIT개: 전공 단계는 그대로 넣고, 그 뒤 단계는 전공 단계 자격과 다른 직무 분류만
     * CATEGORY_LIMIT개까지(전공과 같은 분류는 제한 없음).
     * 모자라면 남은 계열 맞는 자격, 그다음 계열에 맞지 않는 자격 순으로 채움. 결과도 단계순
     */
    private static List<Scored> diverse(List<Scored> ranked) {
        List<Scored> picked = new ArrayList<>();
        List<Scored> rest = new ArrayList<>();
        List<Scored> off = new ArrayList<>();
        Map<String, Integer> perCategory = new HashMap<>();
        Set<String> majorCategories = ranked.stream()
                .filter(s -> s.stage() == 0)
                .map(s -> Objects.requireNonNullElse(s.qualification().getMdobligfldcd(), ""))
                .collect(Collectors.toSet());
        for (Scored s : ranked) {
            Optional<String> category = category(s.qualification());
            if (s.stage() == OFF_GROUP_STAGE) {
                off.add(s);
            } else if (picked.size() < RESULT_LIMIT && (s.stage() == 0
                    || category.map(c -> majorCategories.contains(c)
                            || perCategory.getOrDefault(c, 0) < CATEGORY_LIMIT).orElse(true))) {
                picked.add(s);
                category.ifPresent(c -> perCategory.merge(c, 1, Integer::sum));
            } else {
                rest.add(s);
            }
        }
        rest.addAll(off);
        picked.addAll(rest.subList(0, Math.min(rest.size(), RESULT_LIMIT - picked.size())));
        return ranked.stream().filter(picked::contains).toList();
    }

    private static Scored score(Candidate c, Qualification q, ExamWindow window,
            List<QualificationExamSchedule> schedules, Profile p, Map<String, Qualification> catalog, int stage) {
        List<ScoreBreakdown> parts = new ArrayList<>();
        String label = LINK_LABEL.get(c.basis());
        if (SHARE_BASES.contains(c.basis())) {
            parts.add(new ScoreBreakdown("ACADEMIC_LINK", (int) Math.rint(LINK_SCORE.get(c.basis()) * c.ratio()),
                    label + " " + percent(c.ratio())));
        } else {
            parts.add(new ScoreBreakdown("ACADEMIC_LINK", LINK_SCORE.get(c.basis()), label));
        }
        parts.add(windowPart(window, p.grade(), catalog));
        ScoreBreakdown upcoming = RecommendationCards.upcoming(schedules, p.today());
        if (upcoming != null) {
            parts.add(upcoming);
        }
        if (isTechnical(q) && p.startLevel().equals(q.getGradeLevel())) {
            parts.add(new ScoreBreakdown("LEVEL_FIT", 5, "지금 학년에 딸 수 있는 시작 등급(" + p.startLevel() + ")"));
        }
        if (isDigit(p.grade()) && isTechnical(q) && UNFIT_LEVELS.contains(q.getGradeLevel())) {
            parts.add(new ScoreBreakdown("LEVEL_UNFIT", -20, "재학 중에는 응시 불가한 등급(졸업·경력 후)"));
        }
        int score = parts.stream().mapToInt(ScoreBreakdown::points).sum();
        return new Scored(c, q, window, score, parts.stream().filter(x -> x.points() != 0).toList(), stage);
    }

    private static ScoreBreakdown windowPart(ExamWindow w, String grade, Map<String, Qualification> catalog) {
        if (FROM_GRADE.equals(w.status())) {
            int points = w.fromGrade() - Integer.parseInt(grade) == 1 ? 10 : 5;
            return new ScoreBreakdown("EXAM_WINDOW", points, w.fromGrade() + "학년부터 응시 가능");
        }
        String reason = w.viaOwnedQualification() != null
                ? "보유 " + catalog.get(w.viaOwnedQualification()).getJmfldnm() + "로 응시 가능"
                : WINDOW_REASON.get(w.status());
        return new ScoreBreakdown("EXAM_WINDOW", WINDOW_SCORE.get(w.status()), reason);
    }

    /** 비율을 정수 %로 (etl의 '{:.0%}'와 같은 반올림) */
    private static String percent(double ratio) {
        return new BigDecimal(ratio * 100).setScale(0, RoundingMode.HALF_EVEN).toPlainString() + "%";
    }

    private RecommendationResponse response(String scope, boolean needsSchoolInfo, List<RecommendationItem> items,
            int ownedExcludedCount, LocalDate today) {
        return new RecommendationResponse(schemaVersion, null, scope, needsSchoolInfo, items, null, RESULT_LIMIT,
                ownedExcludedCount, today);
    }
}
