package com.certsniper.planner.service;

import com.certsniper.global.exception.BusinessException;
import com.certsniper.global.exception.ErrorCode;
import com.certsniper.planner.repository.PersonalScheduleRepository;
import com.certsniper.targetexam.repository.TargetExamRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/** 플래너 일정 개수 제한: 목표 자격증 최대 5개 + 개인 일정 1개 = 6줄 (targetexam·aiplanner 도 사용) */
@Component
@RequiredArgsConstructor
public class ScheduleLimitValidator {

    public static final int MAX_TARGET_EXAMS = 5;
    public static final int MAX_PERSONAL_SCHEDULES = 1;

    private final TargetExamRepository targetExamRepository;
    private final PersonalScheduleRepository personalScheduleRepository;

    /** 목표 자격증이 이미 5개면 LIMIT_EXCEEDED */
    public void validateCanAddTargetExam(Long userId) {
        validateTargetExamCount(targetExamRepository.countByUserId(userId));
    }

    /** 이미 읽어 둔 목표 자격증 수로 검사 (같은 요청에서 목록을 읽었으면 개수를 다시 묻지 않게) */
    public void validateTargetExamCount(long currentCount) {
        if (currentCount >= MAX_TARGET_EXAMS) {
            throw new BusinessException(ErrorCode.LIMIT_EXCEEDED,
                    "목표 자격증은 최대 " + MAX_TARGET_EXAMS + "개까지 추가할 수 있습니다.");
        }
    }

    /** 개인 일정이 이미 있으면 LIMIT_EXCEEDED (개인 일정은 하나, 그 안에 일정바를 여러 개 둔다) */
    public void validateCanAddPersonalSchedule(Long userId) {
        if (personalScheduleRepository.countByUserId(userId) >= MAX_PERSONAL_SCHEDULES) {
            throw new BusinessException(ErrorCode.LIMIT_EXCEEDED, "개인 일정은 하나만 만들 수 있습니다.");
        }
    }
}
