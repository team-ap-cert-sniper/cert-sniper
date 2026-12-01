package com.certsniper.recommendation.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.when;

import com.certsniper.examschedule.repository.QualificationExamScheduleRepository;
import com.certsniper.favorite.repository.FavoriteRepository;
import com.certsniper.qualification.dto.PassRateResponse;
import com.certsniper.qualification.entity.Qualification;
import com.certsniper.qualification.entity.QualificationStatisticsYearly;
import com.certsniper.qualification.repository.QualificationStatisticsYearlyRepository;
import com.certsniper.qualification.service.QualificationCatalog;
import com.certsniper.recommendation.dto.CardInfo.PassRateLatest;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class RecommendationCardsTest {

    private static final String JMCD = "7650";

    @Mock
    private QualificationExamScheduleRepository scheduleRepository;
    @Mock
    private QualificationStatisticsYearlyRepository statisticsRepository;
    @Mock
    private QualificationCatalog qualificationCatalog;
    @Mock
    private FavoriteRepository favoriteRepository;

    @InjectMocks
    private RecommendationCards recommendationCards;

    @Test
    void 카드_합격률은_가장_최근_연도를_단계_순서대로_인원수로_계산한다() {
        when(statisticsRepository.findByJmcdInOrderByIdAsc(anyCollection())).thenReturn(List.of(
                statistics(2012, "필기", 100, 10, "10.00"),
                statistics(2013, "실기", 581, 333, "57.32"),
                statistics(2013, "필기", 724, 420, "58.01")));
        Qualification qualification = EtlData.entity(Qualification.class, Map.of("jmcd", JMCD));

        PassRateLatest latest = recommendationCards.cards(List.of(qualification), Map.of(), LocalDate.of(2026, 11, 11))
                .get(JMCD).passRateLatest();

        assertThat(latest.year()).isEqualTo((short) 2013);
        assertThat(latest.items()).extracting(PassRateResponse::examStage).containsExactly("필기", "실기");
        assertThat(latest.items()).extracting(PassRateResponse::passRatePct)
                .containsExactly(new BigDecimal("58.01"), new BigDecimal("57.31"));
    }

    private static QualificationStatisticsYearly statistics(int year, String stage, int examinees, int passers,
            String passRatePct) {
        return EtlData.entity(QualificationStatisticsYearly.class, Map.of(
                "jmcd", JMCD, "year", (short) year, "examStage", stage, "examinees", examinees, "passers", passers,
                "passRatePct", new BigDecimal(passRatePct)));
    }
}
