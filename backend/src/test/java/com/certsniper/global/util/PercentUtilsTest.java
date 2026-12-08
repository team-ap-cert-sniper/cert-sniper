package com.certsniper.global.util;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class PercentUtilsTest {

    @ParameterizedTest
    @CsvSource({
            "333, 581, 2, 57.31",
            "1, 8, 1, 12.5",
            "1, 8, 0, 13",
            "1, 3, 2, 33.33",
            "2, 3, 2, 66.67",
            "0, 10, 2, 0.00",
            "10, 10, 2, 100.00"
    })
    void 비율은_한_번만_사사오입한다(int part, int whole, int places, BigDecimal expected) {
        assertThat(PercentUtils.percent(part, whole, places)).isEqualTo(expected);
    }

    @Test
    void 값이_없거나_전체가_0이면_null() {
        assertThat(PercentUtils.percent(null, 10, 2)).isNull();
        assertThat(PercentUtils.percent(10, null, 2)).isNull();
        assertThat(PercentUtils.percent(0, 0, 2)).isNull();
    }
}
