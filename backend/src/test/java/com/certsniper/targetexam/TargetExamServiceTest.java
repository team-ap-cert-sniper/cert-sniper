package com.certsniper.targetexam;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.certsniper.examschedule.dto.ExamScheduleResponse;
import com.certsniper.examschedule.service.DdayCalculator;
import com.certsniper.examschedule.service.ExamScheduleService;
import com.certsniper.global.exception.BusinessException;
import com.certsniper.global.exception.ErrorCode;
import com.certsniper.global.util.DateUtils;
import com.certsniper.planner.entity.PersonalSchedule;
import com.certsniper.planner.repository.PersonalScheduleRepository;
import com.certsniper.planner.service.ScheduleLimitValidator;
import com.certsniper.qualification.dto.QualificationDetailResponse;
import com.certsniper.qualification.service.QualificationService;
import com.certsniper.targetexam.dto.TargetExamRequest;
import com.certsniper.targetexam.dto.TargetExamResponse;
import com.certsniper.targetexam.entity.TargetExam;
import com.certsniper.targetexam.repository.TargetExamRepository;
import com.certsniper.targetexam.service.TargetExamService;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.test.util.ReflectionTestUtils;

class TargetExamServiceTest {

    private final TargetExamRepository repo = mock(TargetExamRepository.class);
    private final QualificationService qualificationService = mock(QualificationService.class);
    private final ExamScheduleService examScheduleService = mock(ExamScheduleService.class);
    private final DdayCalculator ddayCalculator = mock(DdayCalculator.class);
    private final ScheduleLimitValidator limitValidator = mock(ScheduleLimitValidator.class);
    private final PersonalScheduleRepository personalRepo = mock(PersonalScheduleRepository.class);
    private final TargetExamService service = new TargetExamService(
            repo, qualificationService, examScheduleService, ddayCalculator, limitValidator, personalRepo);

    /** 오늘 기준 30일 뒤 시험 (날짜가 지나도 테스트가 깨지지 않게) */
    private static final LocalDate EXAM_DATE = DateUtils.today().plusDays(30);

    /** 테스트용 시험 회차: 필요한 값(ID, 시험 시작일, 종료일)만 채운다 */
    private static ExamScheduleResponse schedule(Long id, LocalDate start, LocalDate end) {
        return new ExamScheduleResponse(id, "1회", "필기", null, null, null, null,
                start, end, null, "UPCOMING", "OPEN", "D-30");
    }

    @BeforeEach
    void setUp() {
        QualificationDetailResponse.QualificationInfo info = mock(QualificationDetailResponse.QualificationInfo.class);
        when(info.jmcd()).thenReturn("2290");
        when(info.jmfldnm()).thenReturn("SQL개발자");
        when(qualificationService.getInfo(any())).thenReturn(info);
        when(examScheduleService.getSchedules("2290")).thenReturn(List.of(schedule(7L, EXAM_DATE, EXAM_DATE)));
        when(ddayCalculator.label(any(), any())).thenReturn("D-30");
        when(repo.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
    }

    /** 이미 저장된 내 목표 자격증 (ID가 있는 실제 객체) */
    private static TargetExam exam(Long id, String jmcd, String color) {
        TargetExam t = TargetExam.create(1L, jmcd, null, null, color);
        ReflectionTestUtils.setField(t, "id", id);
        return t;
    }

    private void stored(Long targetExamId, Long ownerId) {
        TargetExam t = mock(TargetExam.class);
        when(t.getUserId()).thenReturn(ownerId);
        when(repo.findById(targetExamId)).thenReturn(Optional.of(t));
    }

    private BusinessException addFails(TargetExamRequest request) {
        BusinessException e = assertThrows(BusinessException.class, () -> service.addTargetExam(1L, request));
        verify(repo, never()).save(any());
        return e;
    }

    // ===== 소유자 확인, 개수, 전체 삭제 =====

    @Test
    void 내_목표_자격증이면_통과() {
        stored(10L, 1L);
        assertDoesNotThrow(() -> service.validateOwner(1L, 10L));
    }

    @Test
    void 다른_회원_목표_자격증이면_FORBIDDEN() {
        stored(10L, 2L);
        BusinessException e = assertThrows(BusinessException.class, () -> service.validateOwner(1L, 10L));
        assertEquals(ErrorCode.FORBIDDEN, e.getErrorCode());
    }

    @Test
    void 없는_목표_자격증이면_NOT_FOUND() {
        when(repo.findById(99L)).thenReturn(Optional.empty());
        BusinessException e = assertThrows(BusinessException.class, () -> service.validateOwner(1L, 99L));
        assertEquals(ErrorCode.NOT_FOUND, e.getErrorCode());
    }

    @Test
    void 개수와_전체_삭제는_리포지토리에_맡김() {
        when(repo.countByUserId(1L)).thenReturn(3L);
        assertEquals(3L, service.countByUser(1L));
        service.deleteAllByUser(1L);
        verify(repo).deleteAllByUserId(1L);
    }

    // ===== 직접 추가 =====

    @Test
    void 목표_자격증_추가하면_이름과_DDAY가_들어간_응답() {
        TargetExamResponse res = service.addTargetExam(1L, new TargetExamRequest("2290", 7L, EXAM_DATE, "#E5484D"));
        assertEquals("SQL개발자", res.jmfldnm());
        assertEquals("D-30", res.ddayLabel());
        assertEquals("#E5484D", res.displayColor());
        verify(limitValidator).validateTargetExamCount(0L);
    }

    @Test
    void 추가할_때_목표_자격증_개인_일정을_한_번씩만_읽어서_검사() {
        when(repo.findAllByUserIdOrderByIdAsc(1L)).thenReturn(List.of(exam(3L, "1320", "#30A46C")));

        service.addTargetExam(1L, new TargetExamRequest("2290", 7L, EXAM_DATE, "#E5484D"));

        verify(repo, times(1)).findAllByUserIdOrderByIdAsc(1L);
        verify(personalRepo, times(1)).findAllByUserIdOrderByIdAsc(1L);
        verify(repo, never()).existsByUserIdAndJmcd(any(), any());
        verify(repo, never()).existsByUserIdAndDisplayColor(any(), any());
        verify(repo, never()).countByUserId(any());
        verify(limitValidator).validateTargetExamCount(1L);
    }

    @Test
    void 종목코드는_정리된_4자리로_저장() {
        service.addTargetExam(1L, new TargetExamRequest("QNET:2290", 7L, EXAM_DATE, "#E5484D"));
        ArgumentCaptor<TargetExam> saved = ArgumentCaptor.forClass(TargetExam.class);
        verify(repo).save(saved.capture());
        assertEquals("2290", saved.getValue().getJmcd());
    }

    @Test
    void 회차와_시험일_둘_다_비우면_통과() {
        service.addTargetExam(1L, new TargetExamRequest("2290", null, null, "#E5484D"));
        verify(repo).save(any());
    }

    @Test
    void 회차나_시험일_하나만_있으면_400() {
        assertEquals(ErrorCode.VALIDATION_ERROR,
                addFails(new TargetExamRequest("2290", 7L, null, "#E5484D")).getErrorCode());
        assertEquals(ErrorCode.VALIDATION_ERROR,
                addFails(new TargetExamRequest("2290", null, EXAM_DATE, "#E5484D")).getErrorCode());
    }

    @Test
    void 다른_자격증의_회차면_400() {
        assertEquals(ErrorCode.VALIDATION_ERROR,
                addFails(new TargetExamRequest("2290", 999L, EXAM_DATE, "#E5484D")).getErrorCode());
    }

    @Test
    void 시험일이_회차_기간_밖이면_400() {
        assertEquals(ErrorCode.VALIDATION_ERROR,
                addFails(new TargetExamRequest("2290", 7L, EXAM_DATE.plusDays(1), "#E5484D")).getErrorCode());
    }

    @Test
    void 이미_지난_시험이면_400() {
        LocalDate past = DateUtils.today().minusDays(10);
        when(examScheduleService.getSchedules("2290")).thenReturn(List.of(schedule(3L, past, past)));
        assertEquals(ErrorCode.VALIDATION_ERROR,
                addFails(new TargetExamRequest("2290", 3L, past, "#E5484D")).getErrorCode());
    }

    @Test
    void 이미_추가한_자격증이면_DUPLICATE() {
        when(repo.findAllByUserIdOrderByIdAsc(1L)).thenReturn(List.of(exam(3L, "2290", "#30A46C")));
        assertEquals(ErrorCode.DUPLICATE,
                addFails(new TargetExamRequest("2290", 7L, EXAM_DATE, "#E5484D")).getErrorCode());
    }

    @Test
    void 다른_목표와_같은_색이면_DUPLICATE() {
        when(repo.findAllByUserIdOrderByIdAsc(1L)).thenReturn(List.of(exam(3L, "1320", "#E5484D")));
        assertEquals(ErrorCode.DUPLICATE,
                addFails(new TargetExamRequest("2290", 7L, EXAM_DATE, "#E5484D")).getErrorCode());
    }

    @Test
    void 색은_대소문자를_구분하지_않고_중복_검사() {
        when(repo.findAllByUserIdOrderByIdAsc(1L)).thenReturn(List.of(exam(3L, "1320", "#e5484d")));
        assertEquals(ErrorCode.DUPLICATE,
                addFails(new TargetExamRequest("2290", 7L, EXAM_DATE, "#E5484D")).getErrorCode());
    }

    @Test
    void 개인_일정과_같은_색이면_DUPLICATE() {
        when(personalRepo.findAllByUserIdOrderByIdAsc(1L))
                .thenReturn(List.of(PersonalSchedule.create(1L, "알바", "#E5484D")));
        assertEquals(ErrorCode.DUPLICATE,
                addFails(new TargetExamRequest("2290", 7L, EXAM_DATE, "#E5484D")).getErrorCode());
        verify(repo, never()).save(any());
    }

    // ===== AI 플랜 저장 =====

    @Test
    void AI_저장_새_목표면_개인_일정_색도_피한다() {
        when(repo.findAllByUserIdOrderByIdAsc(1L)).thenReturn(List.of(exam(3L, "1320", "#D97B8F")));
        when(personalRepo.findAllByUserIdOrderByIdAsc(1L))
                .thenReturn(List.of(PersonalSchedule.create(1L, "알바", "#b46a7b")));

        service.getOrCreateTargetExam(1L, "2290", 7L, EXAM_DATE);

        ArgumentCaptor<TargetExam> saved = ArgumentCaptor.forClass(TargetExam.class);
        verify(repo).save(saved.capture());
        assertEquals("#DED5A7", saved.getValue().getDisplayColor());
    }

    @Test
    void AI_저장_이미_목표면_시험일만_바꾸고_기존_ID() {
        TargetExam existing = exam(5L, "2290", "#D97B8F");
        when(repo.findAllByUserIdOrderByIdAsc(1L)).thenReturn(List.of(existing));

        assertEquals(5L, service.getOrCreateTargetExam(1L, "QNET:2290", 7L, EXAM_DATE));
        assertEquals(7L, existing.getExamScheduleId());
        assertEquals(EXAM_DATE, existing.getExamDate());
        verify(repo, never()).save(any());
        // 이미 목표면 개인 일정(색 고르기용)은 읽지 않는다
        verify(personalRepo, never()).findAllByUserIdOrderByIdAsc(any());
    }

    @Test
    void AI_저장_새_목표면_안_쓰는_색으로_추가() {
        when(repo.findAllByUserIdOrderByIdAsc(1L)).thenReturn(List.of(exam(3L, "1320", "#D97B8F")));

        service.getOrCreateTargetExam(1L, "2290", 7L, EXAM_DATE);

        ArgumentCaptor<TargetExam> saved = ArgumentCaptor.forClass(TargetExam.class);
        verify(repo).save(saved.capture());
        assertEquals("#B46A7B", saved.getValue().getDisplayColor());
        verify(limitValidator).validateTargetExamCount(1L);
    }

    @Test
    void AI_저장_회차_기간_밖이면_400() {
        BusinessException e = assertThrows(BusinessException.class,
                () -> service.getOrCreateTargetExam(1L, "2290", 7L, EXAM_DATE.plusDays(1)));
        assertEquals(ErrorCode.VALIDATION_ERROR, e.getErrorCode());
        verify(repo, never()).save(any());
    }

    // ===== 수정·삭제 =====

    /** 저장된 내 목표 자격증 (실제 객체라 값이 바뀌는지 확인할 수 있다) */
    private TargetExam storedReal(Long targetExamId, Long ownerId) {
        TargetExam t = TargetExam.create(ownerId, "2290", null, null, "#E5484D");
        when(repo.findById(targetExamId)).thenReturn(Optional.of(t));
        return t;
    }

    @Test
    void 수정하면_시험일과_색이_바뀐다() {
        TargetExam t = storedReal(10L, 1L);

        TargetExamResponse res = service.updateTargetExam(1L, 10L,
                new TargetExamRequest("2290", 7L, EXAM_DATE, "#30A46C"));

        assertEquals(7L, t.getExamScheduleId());
        assertEquals(EXAM_DATE, t.getExamDate());
        assertEquals("#30A46C", t.getDisplayColor());
        assertEquals("#30A46C", res.displayColor());
    }

    @Test
    void 수정할_때_자격증을_바꾸면_400() {
        storedReal(10L, 1L);
        QualificationDetailResponse.QualificationInfo other = mock(QualificationDetailResponse.QualificationInfo.class);
        when(other.jmcd()).thenReturn("1320");
        when(qualificationService.getInfo("1320")).thenReturn(other);

        BusinessException e = assertThrows(BusinessException.class, () -> service.updateTargetExam(1L, 10L,
                new TargetExamRequest("1320", null, null, "#E5484D")));
        assertEquals(ErrorCode.VALIDATION_ERROR, e.getErrorCode());
    }

    @Test
    void 수정할_때_다른_목표와_같은_색이면_DUPLICATE() {
        TargetExam t = exam(10L, "2290", "#E5484D");
        when(repo.findAllByUserIdOrderByIdAsc(1L)).thenReturn(List.of(t, exam(11L, "1320", "#30A46C")));

        BusinessException e = assertThrows(BusinessException.class, () -> service.updateTargetExam(1L, 10L,
                new TargetExamRequest("2290", null, null, "#30A46C")));
        assertEquals(ErrorCode.DUPLICATE, e.getErrorCode());
        assertEquals("#E5484D", t.getDisplayColor());
    }

    @Test
    void 수정할_때_개인_일정과_같은_색이면_DUPLICATE() {
        TargetExam t = storedReal(10L, 1L);
        when(personalRepo.findAllByUserIdOrderByIdAsc(1L))
                .thenReturn(List.of(PersonalSchedule.create(1L, "알바", "#30A46C")));

        BusinessException e = assertThrows(BusinessException.class, () -> service.updateTargetExam(1L, 10L,
                new TargetExamRequest("2290", null, null, "#30A46C")));
        assertEquals(ErrorCode.DUPLICATE, e.getErrorCode());
        assertEquals("#E5484D", t.getDisplayColor());
    }

    @Test
    void 수정할_때_내_목록에서_찾으면_따로_조회하지_않고_자기_색은_그대로_둬도_된다() {
        TargetExam t = exam(10L, "2290", "#E5484D");
        when(repo.findAllByUserIdOrderByIdAsc(1L)).thenReturn(List.of(t));

        service.updateTargetExam(1L, 10L, new TargetExamRequest("2290", 7L, EXAM_DATE, "#E5484D"));

        assertEquals(EXAM_DATE, t.getExamDate());
        verify(repo, never()).findById(any());
    }

    @Test
    void 수정할_때_회차_기간_밖이면_400() {
        storedReal(10L, 1L);
        BusinessException e = assertThrows(BusinessException.class, () -> service.updateTargetExam(1L, 10L,
                new TargetExamRequest("2290", 7L, EXAM_DATE.plusDays(1), "#E5484D")));
        assertEquals(ErrorCode.VALIDATION_ERROR, e.getErrorCode());
    }

    @Test
    void 남의_목표_자격증은_수정_삭제_FORBIDDEN() {
        storedReal(10L, 2L);
        BusinessException update = assertThrows(BusinessException.class, () -> service.updateTargetExam(1L, 10L,
                new TargetExamRequest("2290", null, null, "#E5484D")));
        BusinessException delete = assertThrows(BusinessException.class, () -> service.deleteTargetExam(1L, 10L));
        assertEquals(ErrorCode.FORBIDDEN, update.getErrorCode());
        assertEquals(ErrorCode.FORBIDDEN, delete.getErrorCode());
        verify(repo, never()).delete(any());
    }

    @Test
    void 삭제하면_리포지토리에서_지운다() {
        TargetExam t = storedReal(10L, 1L);
        service.deleteTargetExam(1L, 10L);
        verify(repo).delete(t);
    }

    @Test
    void 없는_목표_자격증_삭제는_NOT_FOUND() {
        when(repo.findById(99L)).thenReturn(Optional.empty());
        BusinessException e = assertThrows(BusinessException.class, () -> service.deleteTargetExam(1L, 99L));
        assertEquals(ErrorCode.NOT_FOUND, e.getErrorCode());
    }

    @Test
    void 지난_시험이어도_색만_바꾸면_수정된다() {
        LocalDate past = DateUtils.today().minusDays(10);
        TargetExam t = TargetExam.create(1L, "2290", 3L, past, "#E5484D");
        when(repo.findById(10L)).thenReturn(Optional.of(t));

        service.updateTargetExam(1L, 10L, new TargetExamRequest("2290", 3L, past, "#30A46C"));

        assertEquals("#30A46C", t.getDisplayColor());
    }

    @Test
    void AI_생성_전_새_목표면_5개_제한도_검사() {
        service.validateBeforeAiPlan(1L, "QNET:2290", 7L, EXAM_DATE);
        verify(limitValidator).validateTargetExamCount(0L);
    }

    @Test
    void AI_생성_전_이미_목표면_개수_제한은_검사_안_함() {
        when(repo.findAllByUserIdOrderByIdAsc(1L)).thenReturn(List.of(exam(5L, "2290", "#D97B8F")));
        service.validateBeforeAiPlan(1L, "2290", 7L, EXAM_DATE);
        verify(limitValidator, never()).validateTargetExamCount(anyLong());
    }
}
