package com.certsniper.recommendation.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.tuple;
import static org.mockito.Mockito.CALLS_REAL_METHODS;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.mockStatic;
import static org.mockito.Mockito.when;

import com.certsniper.favorite.repository.FavoriteRepository;
import com.certsniper.global.exception.BusinessException;
import com.certsniper.global.exception.ErrorCode;
import com.certsniper.global.util.DateUtils;
import com.certsniper.option.service.OptionService;
import com.certsniper.qualification.service.QualificationCatalog;
import com.certsniper.qualification.service.QualificationStatisticsCatalog;
import com.certsniper.qualification.service.TrendService;
import com.certsniper.recommendation.dto.RecommendationItem;
import com.certsniper.recommendation.dto.RecommendationRequest;
import com.certsniper.recommendation.dto.RecommendationResponse;
import com.certsniper.university.service.UniversityCatalog;
import com.fasterxml.jackson.databind.JsonNode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Stream;
import java.util.stream.StreamSupport;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.mockito.MockedStatic;

/** etl service.recommend와 같은 입력에 같은 결과가 나오는지 확인 (DB 대신 etl CSV 사용) */
class RecommendationServiceTest {

    private static final EtlData DATA = EtlData.get();
    private static final JsonNode GOLDEN = EtlData.goldenRecommendations();
    private static final LocalDate TODAY = LocalDate.parse(GOLDEN.get("today").asText());

    /** 백석대학교 첨단IT학부 빅데이터전공 */
    private static final Long UNIVERSITY = DATA.universityIds.get("084d0e1ab9bcfde8");
    private static final Long MAJOR = DATA.majorIds.get("298669b03b67514f");

    /** 학부 합산 학과 ID → 학부 ID */
    private final Map<Long, Long> aggregateColleges = new HashMap<>();
    private RecommendationService recommendationService;

    @BeforeEach
    void setUp() {
        QualificationCatalog catalog = DATA.qualificationCatalog();
        QualificationStatisticsCatalog statisticsCatalog = DATA.statisticsCatalog();
        UniversityCatalog universityCatalog = DATA.universityCatalog(aggregateColleges);
        MajorLinkCatalog linkCatalog = DATA.linkCatalog();
        recommendationService = new RecommendationService(mock(OptionService.class), catalog, universityCatalog,
                linkCatalog, new RelatedMajorCatalog(universityCatalog, linkCatalog),
                new TrendService(statisticsCatalog, catalog),
                new RecommendationCards(DATA.scheduleCatalog(), statisticsCatalog, catalog,
                        mock(FavoriteRepository.class)));
    }

    static Stream<Arguments> goldenCases() {
        return StreamSupport.stream(GOLDEN.get("cases").spliterator(), false).map(c -> {
            JsonNode profile = c.get("profile");
            List<List<Object>> expected = new ArrayList<>();
            c.get("items").forEach(r -> expected.add(
                    List.of(r.get(0).asText(), r.get(1).asText(), r.get(2).asText(), r.get(3).asInt())));
            return Arguments.of(profile.get("university_id").asText(), profile.get("major_id").asText(),
                    profile.get("grade").asText(), expected);
        });
    }

    @Test
    void 기준_사례는_30개() {
        assertThat(goldenCases()).hasSize(30);
    }

    @ParameterizedTest(name = "{1} {2}")
    @MethodSource("goldenCases")
    void 기준_사례와_종목_근거_응시시점_점수_순서가_같다(String university, String major, String grade,
            List<List<Object>> expected) {
        RecommendationResponse response = recommend(new RecommendationRequest(
                DATA.universityIds.get(university), DATA.majorIds.get(major), grade, List.of()));

        assertThat(response.recommendationScope()).isEqualTo("MAJOR");
        assertThat(rows(response)).isEqualTo(expected);
    }

    @Test
    void 보유_자격과_하위_등급은_빼고_계열에_맞지_않는_전공_연결은_뒤로_보낸다() {
        RecommendationResponse response =
                recommend(new RecommendationRequest(UNIVERSITY, MAJOR, "4", List.of("1320")));

        assertThat(rows(response)).containsExactly(
                List.of("6921", "same_job_category", "NO_RESTRICTION", 33),
                List.of("6892", "same_job_category", "NO_RESTRICTION", 33),
                List.of("1998", "same_job_category", "NOW", 28),
                List.of("2193", "same_job_category", "NOW", 23),
                List.of("9545", "same_job_category", "NO_RESTRICTION", 23));
        assertThat(response.ownedExcludedCount()).isEqualTo(2);
    }

    @Test
    void 하위_등급을_보유해도_상위_등급은_추천한다() {
        RecommendationResponse response =
                recommend(new RecommendationRequest(UNIVERSITY, MAJOR, "1", List.of("2290")));

        assertThat(rows(response)).containsExactly(
                List.of("1320", "recommended", "FROM_GRADE", 40),
                List.of("6921", "same_job_category", "NO_RESTRICTION", 38),
                List.of("6892", "same_job_category", "NO_RESTRICTION", 38),
                List.of("2193", "same_job_category", "NOW", 23),
                List.of("9545", "same_job_category", "NO_RESTRICTION", 23));
        assertThat(response.ownedExcludedCount()).isEqualTo(1);
    }

    @Test
    void 학부를_고르면_소속_학과_연결을_합산한다() {
        RecommendationResponse response = recommend(new RecommendationRequest(
                DATA.universityIds.get("5a7bf6c8b58af23a"), DATA.collegeIds.get("FS:4bd5e7ff92bf56bed160"), null,
                "GRADUATED", List.of()));

        assertThat(response.recommendationScope()).isEqualTo("FACULTY");
        assertThat(rows(response)).containsExactly(
                List.of("1350", "faculty_aggregate", "NOW", 52),
                List.of("1630", "faculty_aggregate", "NOW", 52),
                List.of("1632", "faculty_aggregate", "NOW", 52),
                List.of("2530", "faculty_aggregate", "NOW", 47),
                List.of("1751", "faculty_aggregate", "NOW", 38));
        assertThat(linkReasons(response)).containsExactly("학부 소속 학과 합산 67%", "학부 소속 학과 합산 67%",
                "학부 소속 학과 합산 67%", "학부 소속 학과 합산 67%", "학부 소속 학과 합산 33%");
    }

    @Test
    void 재학생에게_기술사와_기능장은_감점한다() {
        RecommendationResponse response = recommend(new RecommendationRequest(
                DATA.universityIds.get("53e73bf2670b5b7f"), DATA.majorIds.get("0022bd8b01d3149d"), "4", List.of()));

        assertThat(rows(response)).containsExactly(
                List.of("1301", "existing_direct_links", "NOW", 65),
                List.of("2301", "recommended", "NOW", 55),
                List.of("2085", "recommended", "NOW", 55),
                List.of("0561", "existing_direct_links", "AFTER_GRADUATION_EXPERIENCE", 20),
                List.of("7932", "same_job_category", "NO_RESTRICTION", 33));
    }

    @Test
    void 학부_합산_점수가_같으면_겹친_학과가_많은_종목이_먼저고_보충은_같은_직무_분류() {
        RecommendationResponse response = recommend(new RecommendationRequest(
                DATA.universityIds.get("e1166648c9c24f3e"), DATA.collegeIds.get("FS:c9b012695f4c968f3428"), null,
                "2", List.of()));

        assertThat(rows(response)).containsExactly(
                List.of("2290", "faculty_aggregate", "FROM_GRADE", 30),
                List.of("9521", "faculty_aggregate", "NO_RESTRICTION", 30),
                List.of("1320", "faculty_aggregate", "FROM_GRADE", 25),
                List.of("6921", "same_job_category", "NO_RESTRICTION", 38),
                List.of("6892", "same_job_category", "NO_RESTRICTION", 38));
        assertThat(response.items()).extracting(i -> i.facultyShare() == null ? null : i.facultyShare().majors())
                .containsExactly(2, 1, 2, null, null);
    }

    @Test
    void 학부_합산_학과를_고르면_학부로_계산하고_남은_동점은_연결_순위로_정렬한다() {
        Long major = DATA.majorIds.get("253aaad093b1f651");
        aggregateColleges.put(major, DATA.collegeIds.get("FS:9efc4549f10824bc08a0"));

        RecommendationResponse response = recommend(new RecommendationRequest(
                DATA.universityIds.get("92274ab58e449240"), major, "3", List.of()));

        assertThat(response.recommendationScope()).isEqualTo("FACULTY");
        assertThat(rows(response)).containsExactly(
                List.of("2290", "faculty_aggregate", "NOW", 35),
                List.of("6892", "faculty_aggregate", "NO_RESTRICTION", 35),
                List.of("1320", "faculty_aggregate", "FROM_GRADE", 30),
                List.of("2140", "faculty_aggregate", "NOW", 30),
                List.of("2170", "faculty_aggregate", "NOW", 30));
        assertThat(response.items()).extracting(i -> i.facultyShare().majors()).containsExactly(2, 1, 4, 1, 1);
        assertThat(response.items()).extracting(i -> i.facultyShare().of()).containsOnly(8);
        assertThat(linkReasons(response)).containsExactly("학부 소속 학과 합산 25%", "학부 소속 학과 합산 12%",
                "학부 소속 학과 합산 50%", "학부 소속 학과 합산 12%", "학부 소속 학과 합산 12%");
    }

    @Test
    void 학과_연결이_적으면_계열_단계에서_같은_계열_학과_연결로_채운다() {
        RecommendationResponse response = recommend(new RecommendationRequest(
                DATA.universityIds.get("aae7f26143f1a83f"), DATA.majorIds.get("58811c5643560296"), "3", List.of()));

        assertThat(response.items()).extracting(RecommendationItem::jmfldnm, RecommendationItem::basis)
                .containsExactly(tuple("정보처리산업기사", "related_majors"), tuple("정보처리기사", "related_majors"),
                        tuple("프로그래밍기능사", "same_job_category"), tuple("정보기기운용기능사", "same_job_category"),
                        tuple("사무자동화산업기사", "same_job_category"));
    }

    @Test
    void 사범_계열_학과는_인문사회계열이라_건설_자격을_계열_단계에_넣지_않는다() {
        assertThat(RelatedMajorCatalog.groups("지리교육과")).containsExactly("인문사회계열");
        assertThat(RelatedMajorCatalog.groups("빅데이터전공")).containsExactlyInAnyOrder("공학계열", "자연과학계열");
        assertThat(RelatedMajorCatalog.groups("관현악과")).containsExactly("예체능계열");
        assertThat(RelatedMajorCatalog.groups("자유전공학부")).isEmpty();
        assertThat(RelatedMajorCatalog.fits(DATA.qualifications.get("1380"), Set.of("인문사회계열"))).isFalse();
        assertThat(RelatedMajorCatalog.fits(DATA.qualifications.get("1380"), Set.of())).isTrue();
    }

    @Test
    void 학교_정보가_없으면_추천_없이_입력을_안내한다() {
        RecommendationResponse response = recommend(new RecommendationRequest(null, null, null, null));

        assertThat(response.needsSchoolInfo()).isTrue();
        assertThat(response.recommendationScope()).isEqualTo("NONE");
        assertThat(response.items()).isEmpty();
    }

    @Test
    void 학과와_학부를_함께_고르면_입력_오류() {
        assertValidationError(new RecommendationRequest(UNIVERSITY, 1L, MAJOR, "4", List.of()));
    }

    @Test
    void 보유_자격이_중복되거나_없는_종목이면_입력_오류() {
        assertValidationError(new RecommendationRequest(UNIVERSITY, MAJOR, "4", List.of("1320", "1320")));
        assertValidationError(new RecommendationRequest(UNIVERSITY, MAJOR, "4", List.of("9999")));
    }

    private void assertValidationError(RecommendationRequest request) {
        assertThatThrownBy(() -> recommend(request))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.VALIDATION_ERROR);
    }

    private RecommendationResponse recommend(RecommendationRequest request) {
        try (MockedStatic<DateUtils> dates = mockStatic(DateUtils.class, CALLS_REAL_METHODS)) {
            dates.when(DateUtils::today).thenReturn(TODAY);
            return recommendationService.recommend(null, request);
        }
    }

    private static List<List<Object>> rows(RecommendationResponse response) {
        return response.items().stream()
                .map(i -> List.<Object>of(i.jmcd(), i.basis(), i.examWindow().status(), i.score()))
                .toList();
    }

    private static List<String> linkReasons(RecommendationResponse response) {
        return response.items().stream()
                .map(RecommendationItem::scoreBreakdown)
                .map(parts -> parts.get(0).reason())
                .toList();
    }
}
