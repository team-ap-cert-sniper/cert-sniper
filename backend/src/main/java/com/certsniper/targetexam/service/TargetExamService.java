package com.certsniper.targetexam.service;

import com.certsniper.examschedule.dto.ExamScheduleResponse;
import com.certsniper.examschedule.service.DdayCalculator;
import com.certsniper.examschedule.service.ExamScheduleService;
import com.certsniper.global.exception.BusinessException;
import com.certsniper.global.exception.ErrorCode;
import com.certsniper.global.util.DateUtils;
import com.certsniper.planner.entity.PersonalSchedule;
import com.certsniper.planner.repository.PersonalScheduleRepository;
import com.certsniper.planner.service.ScheduleLimitValidator;
import com.certsniper.qualification.service.QualificationService;
import com.certsniper.targetexam.dto.TargetExamRequest;
import com.certsniper.targetexam.dto.TargetExamResponse;
import com.certsniper.targetexam.entity.TargetExam;
import com.certsniper.targetexam.repository.TargetExamRepository;
import java.time.LocalDate;
import java.util.Objects;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class TargetExamService {

    /** AI 플랜으로 추가할 때 자동으로 고르는 색 (목표 자격증 최대 5개라 6색이면 충분) */
    static final List<String> PALETTE = List.of("#D97B8F", "#B46A7B", "#DED5A7", "#A7BFA7", "#8FB3C9", "#7B8FB8");

    private final TargetExamRepository targetExamRepository;
    private final QualificationService qualificationService;
    private final ExamScheduleService examScheduleService;
    private final DdayCalculator ddayCalculator;
    private final ScheduleLimitValidator scheduleLimitValidator;
    private final PersonalScheduleRepository personalScheduleRepository;

    public List<TargetExamResponse> getTargetExams(Long userId) {
        return targetExamRepository.findAllByUserIdOrderByIdAsc(userId).stream()
                .map(this::toResponse)
                .toList();
    }

    /**
     * 플래너 검색 팝업에서 직접 추가 (없는 종목 404, 회차·시험일 오류 400, 같은 자격증·같은 색 409, 목표 자격증 5개 초과 409).
     * 중복·색·개수 검사는 목표 자격증·개인 일정을 한 번씩만 읽어서 메모리에서 한다 (검사마다 원격 DB에 묻지 않게)
     */
    @Transactional
    public TargetExamResponse addTargetExam(Long userId, TargetExamRequest request) {
        String jmcd = qualificationService.getInfo(request.jmcd()).jmcd();
        validateExam(jmcd, request.examScheduleId(), request.examDate());
        List<TargetExam> exams = targetExamRepository.findAllByUserIdOrderByIdAsc(userId);
        if (exams.stream().anyMatch(t -> jmcd.equals(t.getJmcd()))) {
            throw new BusinessException(ErrorCode.DUPLICATE, "이미 목표로 추가한 자격증입니다.");
        }
        validateColorUnused(exams, personalScheduleRepository.findAllByUserIdOrderByIdAsc(userId),
                request.displayColor(), null);
        scheduleLimitValidator.validateTargetExamCount(exams.size());
        TargetExam saved = targetExamRepository.save(TargetExam.create(
                userId, jmcd, request.examScheduleId(), request.examDate(), request.displayColor()));
        return toResponse(saved);
    }

    /**
     * 플래너에서 수정: 시험 회차·시험일·색상만 바꾼다. 자격증 자체는 바꿀 수 없다 (없음 404, 남의 것 403, 색 중복 409).
     * 내 목표 자격증 목록을 한 번 읽어서 수정할 대상 찾기와 색 검사에 같이 쓴다
     */
    @Transactional
    public TargetExamResponse updateTargetExam(Long userId, Long targetExamId, TargetExamRequest request) {
        List<TargetExam> exams = targetExamRepository.findAllByUserIdOrderByIdAsc(userId);
        // 내 목록에 없을 때만 따로 찾아서 404(없음)·403(남의 것)을 구분한다
        TargetExam targetExam = exams.stream()
                .filter(t -> targetExamId.equals(t.getId()))
                .findFirst()
                .orElseGet(() -> findOwned(userId, targetExamId));
        String jmcd = qualificationService.getInfo(request.jmcd()).jmcd();
        if (!jmcd.equals(targetExam.getJmcd())) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "목표 자격증의 자격증은 바꿀 수 없습니다. 삭제 후 새로 추가해 주세요.");
        }
        // 회차·시험일이 실제로 바뀔 때만 검사한다 (지난 시험이어도 색만 바꾸는 건 허용)
        boolean examChanged = !Objects.equals(request.examScheduleId(), targetExam.getExamScheduleId())
                || !Objects.equals(request.examDate(), targetExam.getExamDate());
        if (examChanged) {
            validateExam(jmcd, request.examScheduleId(), request.examDate());
        }
        validateColorUnused(exams, personalScheduleRepository.findAllByUserIdOrderByIdAsc(userId),
                request.displayColor(), targetExamId);
        targetExam.changeExam(request.examScheduleId(), request.examDate());
        targetExam.changeColor(request.displayColor());
        return toResponse(targetExam);
    }

    /** 플래너에서 삭제: 이 자격증의 일정바·세부 일정·메모는 DB의 ON DELETE CASCADE로 같이 삭제된다 (없음 404, 남의 것 403) */
    @Transactional
    public void deleteTargetExam(Long userId, Long targetExamId) {
        targetExamRepository.delete(findOwned(userId, targetExamId));
    }

    /** AI 플랜 생성 전에 미리 검사: 회차·시험일, 새 목표라면 목표 자격증 5개 제한 (잘못된 요청에 AI 시간을 쓰지 않게) */
    public void validateBeforeAiPlan(Long userId, String rawJmcd, Long examScheduleId, LocalDate examDate) {
        String jmcd = qualificationService.getInfo(rawJmcd).jmcd();
        validateExam(jmcd, examScheduleId, examDate);
        List<TargetExam> exams = targetExamRepository.findAllByUserIdOrderByIdAsc(userId);
        if (exams.stream().noneMatch(t -> jmcd.equals(t.getJmcd()))) {
            scheduleLimitValidator.validateTargetExamCount(exams.size());
        }
    }

    /** aiplanner 플랜 저장: 이미 목표면 시험일만 바꾸고, 없으면 안 쓰는 색으로 만들어 ID 반환 */
    @Transactional
    public Long getOrCreateTargetExam(Long userId, String rawJmcd, Long examScheduleId, LocalDate examDate) {
        String jmcd = qualificationService.getInfo(rawJmcd).jmcd();
        validateExam(jmcd, examScheduleId, examDate);
        // 목록을 한 번 읽어 이미 목표인지·개수·쓰는 색을 함께 본다 (개인 일정은 새로 만들 때만 읽는다)
        List<TargetExam> exams = targetExamRepository.findAllByUserIdOrderByIdAsc(userId);
        return exams.stream()
                .filter(t -> jmcd.equals(t.getJmcd()))
                .findFirst()
                .map(existing -> {
                    existing.changeExam(examScheduleId, examDate);
                    return existing.getId();
                })
                .orElseGet(() -> {
                    scheduleLimitValidator.validateTargetExamCount(exams.size());
                    String color = pickUnusedColor(exams,
                            personalScheduleRepository.findAllByUserIdOrderByIdAsc(userId));
                    return targetExamRepository
                            .save(TargetExam.create(userId, jmcd, examScheduleId, examDate, color))
                            .getId();
                });
    }

    /** planner·memo: 내 목표 자격증인지 확인 (없으면 NOT_FOUND, 남의 것이면 FORBIDDEN) */
    public void validateOwner(Long userId, Long targetExamId) {
        findOwned(userId, targetExamId);
    }

    /** 목표 자격증 수 */
    public long countByUser(Long userId) {
        return targetExamRepository.countByUserId(userId);
    }

    /** user 탈퇴 확정: 목표 자격증 전체 삭제 (일정바·메모는 DB에서 같이 삭제) */
    @Transactional
    public void deleteAllByUser(Long userId) {
        targetExamRepository.deleteAllByUserId(userId);
    }

    /** 내 목표 자격증 찾기 (없으면 NOT_FOUND, 남의 것이면 FORBIDDEN) */
    private TargetExam findOwned(Long userId, Long targetExamId) {
        TargetExam targetExam = targetExamRepository.findById(targetExamId)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND, "목표 자격증을 찾을 수 없습니다."));
        if (!targetExam.getUserId().equals(userId)) {
            throw new BusinessException(ErrorCode.FORBIDDEN);
        }
        return targetExam;
    }

    /** 회차와 시험일은 둘 다 비우거나 둘 다 넣는다. 넣으면 이 자격증의 회차이고, 회차 기간 안이고, 지나지 않은 날이어야 한다 */
    private void validateExam(String jmcd, Long examScheduleId, LocalDate examDate) {
        if (examScheduleId == null && examDate == null) {
            return;
        }
        if (examScheduleId == null || examDate == null) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "시험 회차와 시험일을 함께 선택해 주세요.");
        }
        ExamScheduleResponse schedule = examScheduleService.getSchedules(jmcd).stream()
                .filter(s -> s.scheduleId().equals(examScheduleId))
                .findFirst()
                .orElseThrow(() -> new BusinessException(ErrorCode.VALIDATION_ERROR, "이 자격증의 시험 회차가 아닙니다."));
        if (examDate.isBefore(schedule.examStartDate()) || examDate.isAfter(schedule.examEndDate())) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "시험일이 선택한 회차 기간이 아닙니다.");
        }
        if (examDate.isBefore(DateUtils.today())) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "이미 지난 시험입니다.");
        }
    }

    /**
     * 색 중복 검사: 다른 목표 자격증·개인 일정에서 쓰는 색은 못 쓴다 (수정할 때는 자기 자신 제외).
     * 이미 읽어 둔 목록으로 검사하고, 대소문자는 구분하지 않는다 (DB 비교와 같게)
     */
    private void validateColorUnused(List<TargetExam> exams, List<PersonalSchedule> personals, String color,
            Long exceptTargetExamId) {
        boolean usedByTargetExam = exams.stream()
                .filter(t -> exceptTargetExamId == null || !exceptTargetExamId.equals(t.getId()))
                .anyMatch(t -> color.equalsIgnoreCase(t.getDisplayColor()));
        boolean usedByPersonal = personals.stream().anyMatch(p -> color.equalsIgnoreCase(p.getDisplayColor()));
        if (usedByTargetExam || usedByPersonal) {
            throw new BusinessException(ErrorCode.DUPLICATE, "다른 일정에서 사용 중인 색입니다.");
        }
    }

    /** AI가 새 목표를 만들 때: 목표 자격증·개인 일정 어디에서도 안 쓰는 색을 고른다 */
    private String pickUnusedColor(List<TargetExam> exams, List<PersonalSchedule> personals) {
        Set<String> used = Stream.concat(
                        exams.stream().map(TargetExam::getDisplayColor),
                        personals.stream().map(PersonalSchedule::getDisplayColor))
                .map(String::toUpperCase)
                .collect(Collectors.toSet());
        return PALETTE.stream()
                .filter(color -> !used.contains(color))
                .findFirst()
                .orElseThrow(() -> new BusinessException(ErrorCode.LIMIT_EXCEEDED));
    }

    private TargetExamResponse toResponse(TargetExam t) {
        String name = qualificationService.getInfo(t.getJmcd()).jmfldnm();
        String dday = t.getExamDate() == null ? null : ddayCalculator.label(t.getExamDate(), DateUtils.today());
        return new TargetExamResponse(
                t.getId(), t.getJmcd(), name, t.getExamScheduleId(), t.getExamDate(), dday, t.getDisplayColor());
    }
}
