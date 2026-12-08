package com.certsniper.planner;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.certsniper.global.exception.BusinessException;
import com.certsniper.global.exception.ErrorCode;
import com.certsniper.planner.repository.PersonalScheduleRepository;
import com.certsniper.planner.service.ScheduleLimitValidator;
import com.certsniper.targetexam.repository.TargetExamRepository;
import org.junit.jupiter.api.Test;

class ScheduleLimitValidatorTest {

    private final TargetExamRepository targetExamRepo = mock(TargetExamRepository.class);
    private final PersonalScheduleRepository personalRepo = mock(PersonalScheduleRepository.class);
    private final ScheduleLimitValidator validator = new ScheduleLimitValidator(targetExamRepo, personalRepo);

    @Test
    void 목표_자격증이_4개면_추가_가능() {
        when(targetExamRepo.countByUserId(1L)).thenReturn(4L);
        assertDoesNotThrow(() -> validator.validateCanAddTargetExam(1L));
    }

    @Test
    void 목표_자격증이_5개면_LIMIT_EXCEEDED() {
        when(targetExamRepo.countByUserId(1L)).thenReturn(5L);
        BusinessException e = assertThrows(BusinessException.class, () -> validator.validateCanAddTargetExam(1L));
        assertEquals(ErrorCode.LIMIT_EXCEEDED, e.getErrorCode());
    }

    @Test
    void 이미_읽어_둔_개수로도_검사하고_DB에_다시_묻지_않는다() {
        assertDoesNotThrow(() -> validator.validateTargetExamCount(4));
        BusinessException e = assertThrows(BusinessException.class, () -> validator.validateTargetExamCount(5));
        assertEquals(ErrorCode.LIMIT_EXCEEDED, e.getErrorCode());
        verifyNoInteractions(targetExamRepo);
    }

    @Test
    void 개인_일정이_없으면_추가_가능() {
        when(personalRepo.countByUserId(1L)).thenReturn(0L);
        assertDoesNotThrow(() -> validator.validateCanAddPersonalSchedule(1L));
    }

    @Test
    void 개인_일정이_이미_있으면_LIMIT_EXCEEDED() {
        when(personalRepo.countByUserId(1L)).thenReturn(1L);
        BusinessException e = assertThrows(BusinessException.class,
                () -> validator.validateCanAddPersonalSchedule(1L));
        assertEquals(ErrorCode.LIMIT_EXCEEDED, e.getErrorCode());
    }
}
