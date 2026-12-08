package com.certsniper.planner;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.certsniper.global.exception.BusinessException;
import com.certsniper.global.exception.ErrorCode;
import com.certsniper.global.util.DateUtils;
import com.certsniper.planner.dto.DailyIdiomResponse;
import com.certsniper.planner.entity.DailyIdiom;
import com.certsniper.planner.repository.DailyIdiomRepository;
import com.certsniper.planner.service.DailyIdiomService;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.BeanUtils;
import org.springframework.data.domain.Sort;
import org.springframework.test.util.ReflectionTestUtils;

class DailyIdiomServiceTest {

    private final DailyIdiomRepository repo = mock(DailyIdiomRepository.class);
    private final DailyIdiomService service = new DailyIdiomService(repo);

    /** 테스트용 사자성어 (기본 생성자가 막혀 있어 BeanUtils로 만든다) */
    private static DailyIdiom idiom(int order) {
        DailyIdiom idiom = BeanUtils.instantiateClass(DailyIdiom.class);
        ReflectionTestUtils.setField(idiom, "displayOrder", order);
        ReflectionTestUtils.setField(idiom, "idiom", "사자" + order);
        ReflectionTestUtils.setField(idiom, "meaning", "뜻" + order);
        return idiom;
    }

    @Test
    void 처음_한_번만_DB에서_읽고_다음부터는_메모리에서_꺼낸다() {
        ReflectionTestUtils.setField(service, "baseDate", DateUtils.today());
        when(repo.findAll(any(Sort.class))).thenReturn(List.of(idiom(1), idiom(2), idiom(3)));

        DailyIdiomResponse first = service.getDailyIdiom();
        DailyIdiomResponse second = service.getDailyIdiom();

        assertEquals(first.displayOrder(), second.displayOrder());
        verify(repo, times(1)).findAll(any(Sort.class));
    }

    @Test
    void 기준일부터_하루에_하나씩_순환() {
        // 기준일이 4일 전이면 3개 중 (4 % 3) = 1 → 두 번째 사자성어
        ReflectionTestUtils.setField(service, "baseDate", DateUtils.today().minusDays(4));
        when(repo.findAll(any(Sort.class))).thenReturn(List.of(idiom(1), idiom(2), idiom(3)));

        assertEquals(2, service.getDailyIdiom().displayOrder());
    }

    @Test
    void 데이터가_없으면_NOT_FOUND이고_기억하지_않아_나중에_넣으면_보인다() {
        ReflectionTestUtils.setField(service, "baseDate", DateUtils.today());
        when(repo.findAll(any(Sort.class))).thenReturn(List.of()).thenReturn(List.of(idiom(1)));

        BusinessException e = assertThrows(BusinessException.class, service::getDailyIdiom);
        assertEquals(ErrorCode.NOT_FOUND, e.getErrorCode());
        assertEquals(1, service.getDailyIdiom().displayOrder());
    }
}
