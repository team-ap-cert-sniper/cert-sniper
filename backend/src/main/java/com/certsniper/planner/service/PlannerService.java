package com.certsniper.planner.service;

import com.certsniper.aiplanner.dto.AiPlanResponse;
import com.certsniper.global.exception.BusinessException;
import com.certsniper.global.exception.ErrorCode;
import com.certsniper.planner.dto.BarRequest;
import com.certsniper.planner.dto.MilestoneRequest;
import com.certsniper.planner.dto.PersonalScheduleRequest;
import com.certsniper.planner.dto.PlannerResponse;
import com.certsniper.planner.dto.TodayScheduleResponse;
import com.certsniper.planner.entity.PersonalSchedule;
import com.certsniper.planner.entity.Planner;
import com.certsniper.planner.entity.PlannerBar;
import com.certsniper.planner.entity.PlannerMilestone;
import com.certsniper.planner.repository.PersonalScheduleRepository;
import com.certsniper.planner.repository.PlannerBarRepository;
import com.certsniper.planner.repository.PlannerMilestoneRepository;
import com.certsniper.planner.repository.PlannerRepository;
import com.certsniper.targetexam.dto.TargetExamResponse;
import com.certsniper.targetexam.repository.TargetExamRepository;
import com.certsniper.targetexam.service.TargetExamService;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class PlannerService {

    private final PlannerRepository plannerRepository;
    private final PlannerBarRepository plannerBarRepository;
    private final PlannerMilestoneRepository plannerMilestoneRepository;
    private final PersonalScheduleRepository personalScheduleRepository;
    private final TargetExamService targetExamService;
    private final TargetExamRepository targetExamRepository;
    private final ScheduleLimitValidator scheduleLimitValidator;

    /** 한 번에 조회할 수 있는 최대 기간 (일) */
    static final long MAX_RANGE_DAYS = 366;
    /** 일정명 최대 길이 (화면·BarRequest와 같음, DB는 varchar(100)으로 여유) */
    public static final int MAX_TITLE = 30;
    /** 개인 일정이 같은 날 겹칠 수 있는 최대 개수 (타임라인 5층, 화면 personalLanes.js와 같음) */
    public static final int MAX_PERSONAL_LANES = 5;
    /** 세부 일정 내용 최대 길이 (화면·MilestoneRequest와 같음, DB는 varchar(100)으로 여유) */
    public static final int MAX_MILESTONE = 50;
    static final String SOURCE_AI = "AI";

    /** 플래너 조회: 기간과 겹치는 일정바 + 그 기간 안의 세부 일정 + 개인 일정 목록. 플래너가 아직 없으면 MANUAL */
    public PlannerResponse getPlanner(Long userId, LocalDate from, LocalDate to) {
        if (from.isAfter(to)) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "조회 시작일이 종료일보다 늦습니다.");
        }
        if (ChronoUnit.DAYS.between(from, to) > MAX_RANGE_DAYS) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "한 번에 1년까지만 조회할 수 있습니다.");
        }
        String mode = plannerRepository.findById(userId).map(Planner::getMode).orElse(Planner.MANUAL);

        List<PlannerBar> bars = plannerBarRepository.findOverlapping(userId, from, to);
        Set<Long> barIds = bars.stream().map(PlannerBar::getId).collect(Collectors.toSet());
        Map<Long, List<PlannerResponse.Milestone>> milestonesByBar = barIds.isEmpty() ? Map.of()
                : plannerMilestoneRepository
                        .findAllByBarIdInAndPointDateBetweenOrderByPointDateAscIdAsc(barIds, from, to).stream()
                        .collect(Collectors.groupingBy(PlannerMilestone::getBarId,
                                Collectors.mapping(this::toMilestone, Collectors.toList())));

        List<PlannerResponse.Bar> barResponses = bars.stream()
                .map(b -> new PlannerResponse.Bar(b.getId(), b.getTargetExamId(), b.getPersonalScheduleId(),
                        b.getTitle(), b.getStartDate(), b.getEndDate(), b.getIsSingleDay(), b.getSource(),
                        milestonesByBar.getOrDefault(b.getId(), List.of())))
                .toList();
        List<PlannerResponse.PersonalSchedule> personal = personalScheduleRepository
                .findAllByUserIdOrderByIdAsc(userId).stream()
                .map(p -> new PlannerResponse.PersonalSchedule(p.getId(), p.getName(), p.getDisplayColor()))
                .toList();
        return new PlannerResponse(mode, barResponses, personal);
    }

    /** 모드 전환 (AI_RENDER · MANUAL). 플래너가 없으면 만든다 */
    @Transactional
    public void changeMode(Long userId, String mode) {
        if (!Planner.AI_RENDER.equals(mode) && !Planner.MANUAL.equals(mode)) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "모드는 AI_RENDER 또는 MANUAL만 가능합니다.");
        }
        plannerRepository.findById(userId).ifPresentOrElse(
                planner -> planner.changeMode(mode),
                () -> plannerRepository.save(Planner.create(userId, mode)));
    }

    /** 일정바 추가: 목표 자격증 또는 개인 일정 중 하나에만 속한다 (내 것만, 날짜 검사) */
    @Transactional
    public Long createBar(Long userId, BarRequest request) {
        boolean forTargetExam = request.targetExamId() != null;
        if (forTargetExam == (request.personalScheduleId() != null)) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "목표 자격증 또는 개인 일정 중 하나를 선택해 주세요.");
        }
        if (forTargetExam) {
            targetExamService.validateOwner(userId, request.targetExamId());
        } else {
            findOwnedPersonalSchedule(userId, request.personalScheduleId());
        }
        validateBarDates(request);
        validateNoOverlap(request.targetExamId(), request.personalScheduleId(), request.startDate(),
                request.endDate(), null);
        PlannerBar bar = PlannerBar.create(userId, request.targetExamId(), request.personalScheduleId(),
                request.title().strip(), request.startDate(), request.endDate(), request.isSingleDay(), "MANUAL");
        plannerBarRepository.save(bar);
        return bar.getId();
    }

    /** 일정바 수정: 소속은 못 바꾼다. 기간을 줄이면 기간 밖 세부 일정은 같이 삭제 */
    @Transactional
    public void updateBar(Long userId, Long barId, BarRequest request) {
        PlannerBar bar = findOwnedBar(userId, barId);
        boolean otherTargetExam = request.targetExamId() != null && !request.targetExamId().equals(bar.getTargetExamId());
        boolean otherPersonal = request.personalScheduleId() != null
                && !request.personalScheduleId().equals(bar.getPersonalScheduleId());
        if (otherTargetExam || otherPersonal) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "일정바가 속한 자격증·개인 일정은 바꿀 수 없습니다.");
        }
        validateBarDates(request);
        validateNoOverlap(bar.getTargetExamId(), bar.getPersonalScheduleId(), request.startDate(), request.endDate(),
                barId);
        // 일정바를 먼저 바꾸고 삭제한다 (삭제 쿼리가 바뀐 내용을 먼저 저장한 뒤 실행된다)
        bar.change(request.title().strip(), request.startDate(), request.endDate(), request.isSingleDay());
        plannerMilestoneRepository.deleteOutside(barId, request.startDate(), request.endDate());
    }

    /** 일정바 삭제: 세부 일정은 DB의 ON DELETE CASCADE로 같이 삭제 */
    @Transactional
    public void deleteBar(Long userId, Long barId) {
        plannerBarRepository.delete(findOwnedBar(userId, barId));
    }

    /** 세부 일정 추가: 날짜는 일정바 기간 안이어야 한다 */
    @Transactional
    public void createMilestone(Long userId, Long barId, MilestoneRequest request) {
        PlannerBar bar = findOwnedBar(userId, barId);
        validateInBar(bar, request.pointDate());
        plannerMilestoneRepository.save(PlannerMilestone.create(barId, userId, request.pointDate(),
                request.content().strip(), request.isRest(), "MANUAL"));
    }

    /** 세부 일정 수정: 날짜는 그 일정바 기간 안에서만 */
    @Transactional
    public void updateMilestone(Long userId, Long milestoneId, MilestoneRequest request) {
        PlannerMilestone milestone = findOwnedMilestone(userId, milestoneId);
        PlannerBar bar = findOwnedBar(userId, milestone.getBarId());
        validateInBar(bar, request.pointDate());
        milestone.change(request.pointDate(), request.content().strip(), request.isRest());
    }

    @Transactional
    public void deleteMilestone(Long userId, Long milestoneId) {
        plannerMilestoneRepository.delete(findOwnedMilestone(userId, milestoneId));
    }

    /** 내 일정바 찾기 (없으면 NOT_FOUND, 남의 것이면 FORBIDDEN) */
    private PlannerBar findOwnedBar(Long userId, Long barId) {
        PlannerBar bar = plannerBarRepository.findById(barId)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND, "일정을 찾을 수 없습니다."));
        if (!bar.getUserId().equals(userId)) {
            throw new BusinessException(ErrorCode.FORBIDDEN);
        }
        return bar;
    }

    /** 내 세부 일정 찾기 (없으면 NOT_FOUND, 남의 것이면 FORBIDDEN) */
    private PlannerMilestone findOwnedMilestone(Long userId, Long milestoneId) {
        PlannerMilestone milestone = plannerMilestoneRepository.findById(milestoneId)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND, "세부 일정을 찾을 수 없습니다."));
        if (!milestone.getUserId().equals(userId)) {
            throw new BusinessException(ErrorCode.FORBIDDEN);
        }
        return milestone;
    }

    private static void validateBarDates(BarRequest request) {
        if (request.endDate().isBefore(request.startDate())) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "종료일이 시작일보다 빠릅니다.");
        }
        if (request.isSingleDay() && !request.startDate().equals(request.endDate())) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "당일 일정은 시작일과 종료일이 같아야 합니다.");
        }
    }

    /**
     * 기간 겹침 검사 (화면 ScheduleModal과 같은 규칙, API를 바로 불러도 지켜지게):
     * 목표 자격증은 같은 자격증 안에서 겹칠 수 없고, 개인 일정은 같은 날 MAX_PERSONAL_LANES개까지 겹칠 수 있다.
     * exceptBarId: 수정할 때 자기 자신은 빼고 센다
     */
    private void validateNoOverlap(Long targetExamId, Long personalScheduleId, LocalDate start, LocalDate end,
                                   Long exceptBarId) {
        if (targetExamId != null) {
            plannerBarRepository.findTargetExamOverlapping(targetExamId, start, end).stream()
                    .filter(other -> !other.getId().equals(exceptBarId))
                    .findFirst()
                    .ifPresent(other -> {
                        throw new BusinessException(ErrorCode.VALIDATION_ERROR, "같은 자격증 안에서 기간이 겹치는 일정이 있습니다 ("
                                + other.getTitle() + ", " + other.getStartDate() + " ~ " + other.getEndDate() + ").");
                    });
            return;
        }
        List<PlannerBar> others = plannerBarRepository.findPersonalOverlapping(personalScheduleId, start, end).stream()
                .filter(other -> !other.getId().equals(exceptBarId))
                .toList();
        for (LocalDate day = start; !day.isAfter(end); day = day.plusDays(1)) {
            LocalDate current = day;
            long sameDay = others.stream().filter(other -> other.contains(current)).count() + 1;
            if (sameDay > MAX_PERSONAL_LANES) {
                throw new BusinessException(ErrorCode.VALIDATION_ERROR,
                        current + "에 개인 일정이 " + MAX_PERSONAL_LANES + "개를 넘게 겹칩니다. 같은 날 "
                                + MAX_PERSONAL_LANES + "개까지 겹칠 수 있습니다.");
            }
        }
    }

    private static void validateInBar(PlannerBar bar, LocalDate date) {
        if (!bar.contains(date)) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "세부 일정 날짜가 일정 기간 밖입니다.");
        }
    }

    /** 개인 일정 추가: 다른 일정과 같은 색 불가(409), 개인 일정은 하나만(409) */
    @Transactional
    public Long createPersonalSchedule(Long userId, PersonalScheduleRequest request) {
        validateColorUnused(userId, request.displayColor(), null);
        scheduleLimitValidator.validateCanAddPersonalSchedule(userId);
        PersonalSchedule schedule = PersonalSchedule.create(userId, request.name().strip(), request.displayColor());
        personalScheduleRepository.save(schedule);
        return schedule.getId();
    }

    /** 개인 일정 이름·색 수정 (없음 404, 남의 것 403, 색 중복 409) */
    @Transactional
    public void updatePersonalSchedule(Long userId, Long scheduleId, PersonalScheduleRequest request) {
        PersonalSchedule schedule = findOwnedPersonalSchedule(userId, scheduleId);
        validateColorUnused(userId, request.displayColor(), scheduleId);
        schedule.change(request.name().strip(), request.displayColor());
    }

    /** 개인 일정 삭제: 그 일정의 일정바·세부 일정은 DB의 ON DELETE CASCADE로 같이 삭제 */
    @Transactional
    public void deletePersonalSchedule(Long userId, Long scheduleId) {
        personalScheduleRepository.delete(findOwnedPersonalSchedule(userId, scheduleId));
    }

    /** 내 개인 일정 찾기 (없으면 NOT_FOUND, 남의 것이면 FORBIDDEN) */
    private PersonalSchedule findOwnedPersonalSchedule(Long userId, Long scheduleId) {
        PersonalSchedule schedule = personalScheduleRepository.findById(scheduleId)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND, "개인 일정을 찾을 수 없습니다."));
        if (!schedule.getUserId().equals(userId)) {
            throw new BusinessException(ErrorCode.FORBIDDEN);
        }
        return schedule;
    }

    /** 색 중복 검사: 목표 자격증·다른 개인 일정에서 쓰는 색은 못 쓴다 (수정할 때는 자기 자신 제외) */
    private void validateColorUnused(Long userId, String color, Long exceptScheduleId) {
        boolean usedByTargetExam = targetExamRepository.existsByUserIdAndDisplayColor(userId, color);
        boolean usedByPersonal = exceptScheduleId == null
                ? personalScheduleRepository.existsByUserIdAndDisplayColor(userId, color)
                : personalScheduleRepository.existsByUserIdAndDisplayColorAndIdNot(userId, color, exceptScheduleId);
        if (usedByTargetExam || usedByPersonal) {
            throw new BusinessException(ErrorCode.DUPLICATE, "다른 일정에서 사용 중인 색입니다.");
        }
    }

    /**
     * 그날의 일정: 목표 자격증·개인 일정별로 묶는다 (순서: 시험일인 자격증 → 개인 일정 → 나머지 자격증).
     * 묶음마다 그날에 걸친 일정바 제목을 항상 넣고, 그 아래에 그날 세부 일정 내용을 단다 (AI 휴식일은 빼서 제목만 남는다).
     * 그날이 목표 자격증의 시험일이면 일정바가 없어도 그 자격증 묶음을 넣고 시험일 표시를 켠다
     */
    public TodayScheduleResponse getTodaySchedule(Long userId, LocalDate date) {
        List<PlannerBar> bars = plannerBarRepository.findOverlapping(userId, date, date);
        List<TargetExamResponse> exams = targetExamService.getTargetExams(userId);
        boolean anyExamDay = exams.stream().anyMatch(exam -> date.equals(exam.examDate()));
        if (bars.isEmpty() && !anyExamDay) {
            return new TodayScheduleResponse(date, List.of());
        }

        Map<Long, List<String>> milestonesByBar = bars.isEmpty() ? Map.of() : plannerMilestoneRepository
                .findAllByBarIdInAndPointDateBetweenOrderByPointDateAscIdAsc(
                        bars.stream().map(PlannerBar::getId).collect(Collectors.toSet()), date, date).stream()
                // AI 일정의 공부하지 않는 날(휴식)은 할 일이 아니므로 뺀다
                .filter(m -> !Boolean.TRUE.equals(m.getIsRest()))
                .collect(Collectors.groupingBy(PlannerMilestone::getBarId,
                        Collectors.mapping(PlannerMilestone::getContent, Collectors.toList())));

        Map<Long, List<TodayScheduleResponse.Bar>> barsByTargetExam = new LinkedHashMap<>();
        Map<Long, List<TodayScheduleResponse.Bar>> barsByPersonal = new LinkedHashMap<>();
        for (PlannerBar bar : bars) {
            TodayScheduleResponse.Bar item = new TodayScheduleResponse.Bar(bar.getTitle(),
                    milestonesByBar.getOrDefault(bar.getId(), List.of()));
            if (bar.getTargetExamId() != null) {
                barsByTargetExam.computeIfAbsent(bar.getTargetExamId(), id -> new ArrayList<>()).add(item);
            } else {
                barsByPersonal.computeIfAbsent(bar.getPersonalScheduleId(), id -> new ArrayList<>()).add(item);
            }
        }

        // 순서: 그날이 시험일인 자격증 → 개인 일정 → 나머지 목표 자격증
        List<TodayScheduleResponse.Group> examDayGroups = new ArrayList<>();
        List<TodayScheduleResponse.Group> examGroups = new ArrayList<>();
        for (TargetExamResponse exam : exams) {
            List<TodayScheduleResponse.Bar> examBars = barsByTargetExam.getOrDefault(exam.id(), List.of());
            boolean examDay = date.equals(exam.examDate());
            if (!examBars.isEmpty() || examDay) {
                (examDay ? examDayGroups : examGroups).add(new TodayScheduleResponse.Group(exam.id(), null,
                        exam.jmfldnm(), exam.displayColor(), examDay, examBars));
            }
        }
        List<TodayScheduleResponse.Group> groups = new ArrayList<>(examDayGroups);
        if (!barsByPersonal.isEmpty()) {
            for (PersonalSchedule schedule : personalScheduleRepository.findAllByUserIdOrderByIdAsc(userId)) {
                List<TodayScheduleResponse.Bar> personalBars = barsByPersonal.get(schedule.getId());
                if (personalBars != null) {
                    groups.add(new TodayScheduleResponse.Group(null, schedule.getId(), schedule.getName(),
                            schedule.getDisplayColor(), false, personalBars));
                }
            }
        }
        groups.addAll(examGroups);
        return new TodayScheduleResponse(date, groups);
    }

    /**
     * aiplanner 플랜 저장: 이 자격증의 기존 일정바(직접 만든 것·세부 일정 포함)를 모두 지우고 새 플랜으로 채운 뒤 AI_RENDER 모드로 전환.
     * 같은 자격증 안에서는 일정 기간이 겹칠 수 없어서 통째로 바꾼다. 일일 항목은 날짜가 들어가는 일정바에 붙이고, 어느 일정바에도 안 들어가면 400
     */
    @Transactional
    public void replaceAiSchedule(Long userId, Long targetExamId, AiPlanResponse plan) {
        targetExamService.validateOwner(userId, targetExamId);
        if (plan.timelineBars() == null || plan.timelineBars().isEmpty()) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "AI 플랜에 일정바가 없습니다.");
        }
        plannerBarRepository.deleteAllByTargetExamId(targetExamId);

        List<PlannerBar> bars = new ArrayList<>();
        for (AiPlanResponse.TimelineBar t : plan.timelineBars()) {
            if (t.startDate() == null || t.endDate() == null || t.endDate().isBefore(t.startDate())) {
                throw new BusinessException(ErrorCode.VALIDATION_ERROR, "AI 플랜의 일정바 날짜가 올바르지 않습니다.");
            }
            bars.add(PlannerBar.create(userId, targetExamId, null, cut(t.title(), MAX_TITLE),
                    t.startDate(), t.endDate(), false, SOURCE_AI));
        }
        bars = plannerBarRepository.saveAll(bars);

        List<PlannerMilestone> milestones = new ArrayList<>();
        List<AiPlanResponse.DailyPoint> points = plan.dailyPoints() == null ? List.of() : plan.dailyPoints();
        for (AiPlanResponse.DailyPoint point : points) {
            PlannerBar bar = bars.stream()
                    .filter(b -> point.pointDate() != null && b.contains(point.pointDate()))
                    .findFirst()
                    .orElseThrow(() -> new BusinessException(ErrorCode.VALIDATION_ERROR,
                            "AI 플랜의 일일 항목 날짜가 일정바 기간 밖입니다."));
            milestones.add(PlannerMilestone.create(bar.getId(), userId, point.pointDate(),
                    point.isRest() ? "휴식" : cut(point.content(), MAX_MILESTONE), point.isRest(), SOURCE_AI));
        }
        plannerMilestoneRepository.saveAll(milestones);
        changeMode(userId, Planner.AI_RENDER);
    }

    /** user 탈퇴 확정: 일정바(세부 일정 포함) → 개인 일정 → 플래너 순서로 전체 삭제 */
    @Transactional
    public void deleteAllByUser(Long userId) {
        plannerBarRepository.deleteAllByUserId(userId);
        personalScheduleRepository.deleteAllByUserId(userId);
        plannerRepository.deleteAllByUserId(userId);
    }

    private PlannerResponse.Milestone toMilestone(PlannerMilestone m) {
        return new PlannerResponse.Milestone(m.getId(), m.getPointDate(), m.getContent(), m.getIsRest(), m.getSource());
    }

    /** AI가 만든 글: 비어 있으면 "학습", max자가 넘으면 자른다 (사용자가 고칠 때 글자 수 검사에 걸리지 않게 같은 길이로) */
    private static String cut(String text, int max) {
        if (text == null || text.isBlank()) {
            return "학습";
        }
        String trimmed = text.strip();
        return trimmed.length() > max ? trimmed.substring(0, max) : trimmed;
    }
}
