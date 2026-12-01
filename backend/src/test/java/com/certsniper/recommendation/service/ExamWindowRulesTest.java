package com.certsniper.recommendation.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.certsniper.qualification.entity.Qualification;
import com.certsniper.recommendation.dto.RecommendationItem.ExamWindow;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/** etl test_service.py의 응시 시점 기준과 같은 결과인지 확인 */
class ExamWindowRulesTest {

    private static final Map<String, Qualification> CATALOG = EtlData.get().qualifications;

    @ParameterizedTest
    @CsvSource({
            "9630, 공인중개사, 1, NO_RESTRICTION",
            "9738, 사회복지사_1급, 4, CHECK_QUALIFICATION",
            "9510, 직업상담사_1급, 4, AFTER_GRADUATION_EXPERIENCE",
            "2290, 정보처리산업기사_2학년, 2, FROM_GRADE",
            "2290, 정보처리산업기사_3학년, 3, NOW",
            "1320, 정보처리기사_3학년, 3, FROM_GRADE",
            "1320, 정보처리기사_4학년, 4, NOW"
    })
    void 대학교_학년별_응시_시점(String jmcd, String name, String grade, String status) {
        assertThat(ExamWindowRules.examWindow(CATALOG.get(jmcd), "대학교", grade, List.of()).status())
                .as(name).isEqualTo(status);
    }

    @ParameterizedTest
    @CsvSource({
            "1998, 1320",
            "2910, 1150",
            "1630, 1150"
    })
    void 같거나_유사한_직무분야의_기사가_있으면_1학년도_바로_응시(String jmcd, String owned) {
        ExamWindow window = ExamWindowRules.examWindow(CATALOG.get(jmcd), "대학교", "1", List.of(CATALOG.get(owned)));

        assertThat(window.status()).isEqualTo(ExamWindowRules.NOW);
        assertThat(window.viaOwnedQualification()).isEqualTo(owned);
    }

    @Test
    void 유사하지_않은_직무분야의_자격으로는_바로_응시할_수_없다() {
        Qualification owned = CATALOG.values().stream()
                .filter(q -> q.getJmfldnm().equals("한식조리산업기사")).findFirst().orElseThrow();

        ExamWindow window = ExamWindowRules.examWindow(CATALOG.get("1150"), "대학교", "1", List.of(owned));

        assertThat(window.status()).isEqualTo(ExamWindowRules.FROM_GRADE);
        assertThat(window.viaOwnedQualification()).isNull();
    }
}
