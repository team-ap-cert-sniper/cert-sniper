package com.certsniper.aiplanner.service;

import com.certsniper.aiplanner.dto.AiDraft;
import com.certsniper.aiplanner.dto.AiPlanResponse;
import com.certsniper.aiplanner.dto.SurveyRequest;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Component;

/**
 * 하이브리드 방식의 서버 담당 부분.
 * AI 초안(일정바 제목·대략 일수·주제)을 받아서
 * ① 시작일 ~ 시험 전날 중 '공부하는 날'(가능 요일)만 세서 일수 비율대로 나누고 (일정바마다 공부하는 날 최소 1일)
 *    쉬는 날은 앞 일정바에 붙여서, 일정바가 시작일부터 시험 전날까지 빈틈없이 이어지게 한다
 * ② 날마다 가능 요일이면 주제를 순서대로, 아니면 "휴식"을 넣는다.
 */
@Component
public class DailyPointPlanner {

    static final String REST = "휴식";
    static final String REVIEW = " 복습";

    public AiPlanResponse expand(String jmcd, SurveyRequest survey, AiDraft draft) {
        LocalDate start = survey.startDate();
        LocalDate lastDay = survey.examDate().minusDays(1);
        int totalDays = (int) ChronoUnit.DAYS.between(start, lastDay) + 1;
        Set<DayOfWeek> studyDays = Set.copyOf(survey.studyDays());

        // 공부하는 날만 모은다 (설문 검사에서 최소 하루는 있다고 확인)
        List<LocalDate> studyDates = start.datesUntil(lastDay.plusDays(1))
                .filter(day -> studyDays.contains(day.getDayOfWeek()))
                .toList();
        int studyTotal = Math.max(1, studyDates.size());

        // 일정바가 공부하는 날보다 많으면 앞에서부터 그 수만큼만 쓴다 (일정바마다 공부하는 날 1일 이상)
        List<AiDraft.Bar> bars = draft.bars().subList(0, Math.min(draft.bars().size(), studyTotal));
        int[] lengths = splitDays(bars, studyTotal);

        // 일정바마다 첫 공부일 위치 → 일정바 시작 = 그 날(첫 일정바는 시작일), 끝 = 다음 일정바 첫 공부일 전날(마지막은 시험 전날)
        int[] firstStudy = new int[bars.size()];
        for (int i = 1; i < bars.size(); i++) {
            firstStudy[i] = firstStudy[i - 1] + lengths[i - 1];
        }

        List<AiPlanResponse.TimelineBar> timelineBars = new ArrayList<>();
        List<AiPlanResponse.DailyPoint> dailyPoints = new ArrayList<>();
        LocalDate barStart = start;
        for (int i = 0; i < bars.size(); i++) {
            AiDraft.Bar bar = bars.get(i);
            LocalDate barEnd = i == bars.size() - 1 || studyDates.isEmpty()
                    ? lastDay
                    : studyDates.get(firstStudy[i + 1]).minusDays(1);
            timelineBars.add(new AiPlanResponse.TimelineBar(bar.title(), barStart, barEnd));

            List<String> topics = bar.topics() == null || bar.topics().isEmpty() ? List.of(bar.title()) : bar.topics();
            int studyCount = 0;
            for (LocalDate day = barStart; !day.isAfter(barEnd); day = day.plusDays(1)) {
                if (!studyDays.contains(day.getDayOfWeek())) {
                    dailyPoints.add(new AiPlanResponse.DailyPoint(day, REST, true));
                    continue;
                }
                String topic = topics.get(studyCount % topics.size());
                // 주제를 한 바퀴 다 돌았으면 두 번째부터는 복습
                String content = studyCount < topics.size() ? topic : topic + REVIEW;
                dailyPoints.add(new AiPlanResponse.DailyPoint(day, content, false));
                studyCount++;
            }
            barStart = barEnd.plusDays(1);
        }
        return new AiPlanResponse(new AiPlanResponse.Meta(jmcd, start, survey.examDate(), totalDays),
                timelineBars, dailyPoints);
    }

    /**
     * 공부하는 날 수를 일정바마다 AI가 준 일수 비율대로 나눈다. 일정바마다 최소 1일, 합계는 정확히 totalDays.
     * (최소 1일씩 먼저 주고, 남은 일수를 비율대로 나눈 뒤 소수점 때문에 남는 날은 소수점이 큰 순서로 하루씩 더 준다)
     */
    static int[] splitDays(List<AiDraft.Bar> bars, int totalDays) {
        int n = bars.size();
        int[] lengths = new int[n];
        long weightSum = 0;
        for (AiDraft.Bar bar : bars) {
            weightSum += Math.max(1, bar.days());
        }
        int remaining = totalDays - n;
        double[] fractions = new double[n];
        int given = 0;
        for (int i = 0; i < n; i++) {
            double share = (double) remaining * Math.max(1, bars.get(i).days()) / weightSum;
            int floor = (int) Math.floor(share);
            lengths[i] = 1 + floor;
            fractions[i] = share - floor;
            given += floor;
        }
        for (int left = remaining - given; left > 0; left--) {
            int best = 0;
            for (int i = 1; i < n; i++) {
                if (fractions[i] > fractions[best]) {
                    best = i;
                }
            }
            lengths[best]++;
            fractions[best] = -1;
        }
        return lengths;
    }
}
