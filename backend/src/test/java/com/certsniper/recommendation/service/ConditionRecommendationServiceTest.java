package com.certsniper.recommendation.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.CALLS_REAL_METHODS;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.mockStatic;
import static org.mockito.Mockito.when;

import com.certsniper.favorite.repository.FavoriteRepository;
import com.certsniper.global.util.DateUtils;
import com.certsniper.qualification.service.QualificationCatalog;
import com.certsniper.qualification.service.QualificationStatisticsCatalog;
import com.certsniper.qualification.service.TrendService;
import com.certsniper.recommendation.dto.ConditionRecommendationRequest;
import com.certsniper.recommendation.dto.RecommendationResponse;
import com.fasterxml.jackson.databind.JsonNode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Stream;
import java.util.stream.StreamSupport;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.mockito.MockedStatic;
import org.springframework.test.util.ReflectionTestUtils;

/** etl service.recommend_by_condition과 같은 입력에 같은 결과가 나오는지 확인 (DB 대신 etl CSV 사용) */
class ConditionRecommendationServiceTest {

    private static final EtlData DATA = EtlData.get();
    private static final JsonNode GOLDEN = EtlData.golden("golden_condition_recommendations");
    private static final LocalDate TODAY = LocalDate.parse(GOLDEN.get("today").asText());

    private ConditionRecommendationService conditionRecommendationService;

    @BeforeEach
    void setUp() {
        QualificationCatalog catalog = DATA.qualificationCatalog();
        QualificationStatisticsCatalog statisticsCatalog = DATA.statisticsCatalog();
        conditionRecommendationService = new ConditionRecommendationService(catalog,
                new TrendService(statisticsCatalog, catalog),
                new RecommendationCards(DATA.scheduleCatalog(), statisticsCatalog, catalog, mock(FavoriteRepository.class)));
        ReflectionTestUtils.setField(conditionRecommendationService, "schemaVersion", "3");
    }

    static Stream<Arguments> goldenCases() {
        return StreamSupport.stream(GOLDEN.get("cases").spliterator(), false).map(c -> {
            JsonNode conditions = c.get("conditions");
            List<List<Object>> expected = new ArrayList<>();
            c.get("items").forEach(r -> expected.add(List.of(r.get(0).asText(), r.get(1).asInt(), r.get(2).asInt())));
            String qualgbcd = conditions.get("qualgbcd").isNull() ? null : conditions.get("qualgbcd").asText();
            return Arguments.of(new ConditionRecommendationRequest(qualgbcd, texts(conditions.get("interest_field_codes")),
                    texts(conditions.get("job_category_codes")), texts(conditions.get("owned_jmcds"))),
                    c.get("total_candidates").asInt(), expected);
        });
    }

    @Test
    void 기준_사례는_77개() {
        assertThat(goldenCases()).hasSize(77);
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("goldenCases")
    void 기준_사례와_후보_수_종목_점수_최근_응시자_순서가_같다(ConditionRecommendationRequest request, int totalCandidates,
            List<List<Object>> expected) {
        RecommendationResponse response;
        try (MockedStatic<DateUtils> dates = mockStatic(DateUtils.class, CALLS_REAL_METHODS)) {
            dates.when(DateUtils::today).thenReturn(TODAY);
            response = conditionRecommendationService.recommendByCondition(null, request);
        }

        assertThat(response.totalCandidates()).isEqualTo(totalCandidates);
        assertThat(response.items().stream()
                .map(i -> List.<Object>of(i.jmcd(), i.score(), i.recentExaminees().count()))
                .toList()).isEqualTo(expected);
    }

    private static List<String> texts(JsonNode array) {
        return StreamSupport.stream(array.spliterator(), false).map(JsonNode::asText).toList();
    }
}
