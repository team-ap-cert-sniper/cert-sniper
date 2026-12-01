package com.certsniper.qualification.dto;

import static org.assertj.core.api.Assertions.assertThat;

import com.certsniper.qualification.entity.QualificationStatisticsYearly;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;
import org.springframework.beans.BeanUtils;
import org.springframework.test.util.ReflectionTestUtils;

class PassRateResponseTest {

    @Test
    void 합격률은_DB_계산값이_아니라_인원수로_계산한다() {
        PassRateResponse response = PassRateResponse.of(statistics(600, 581, 333, "57.32"));

        assertThat(response.passRatePct()).isEqualByComparingTo("57.31");
        assertThat(response.attendanceRatePercent()).isEqualByComparingTo("96.8");
    }

    @Test
    void 접수자_수가_없으면_응시율만_비운다() {
        PassRateResponse response = PassRateResponse.of(statistics(null, 23, 12, "52.17"));

        assertThat(response.attendanceRatePercent()).isNull();
        assertThat(response.passRatePct()).isEqualByComparingTo("52.17");
    }

    @Test
    void 응시자가_없으면_합격률을_비운다() {
        assertThat(PassRateResponse.of(statistics(5, 0, 0, null)).passRatePct()).isNull();
    }

    private static QualificationStatisticsYearly statistics(Integer applicants, Integer examinees, Integer passers,
            String passRatePct) {
        QualificationStatisticsYearly row = BeanUtils.instantiateClass(QualificationStatisticsYearly.class);
        ReflectionTestUtils.setField(row, "applicants", applicants);
        ReflectionTestUtils.setField(row, "examinees", examinees);
        ReflectionTestUtils.setField(row, "passers", passers);
        ReflectionTestUtils.setField(row, "passRatePct", passRatePct == null ? null : new BigDecimal(passRatePct));
        return row;
    }
}
