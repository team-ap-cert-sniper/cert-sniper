import { useEffect, useState } from 'react';
import { getTodaySchedule } from '@/api/plannerApi';
import { Skeleton, SkeletonGroup } from '@/components/common/Skeleton';
import useAuth from '@/hooks/useAuth';
import { inkOn } from '@/pages/Planner/plannerColors';
import '@/styles/day-schedule.css';

/**
 * 그날의 일정 목록 (CF-04-03, 플래너 사이드바)
 * 목표 자격증별 → 개인 일정 순으로, 그날에 걸친 일정바 제목을 항상 보여 주고 그 아래에 그날 세부 일정(◆)을 단다.
 * AI 일정에서 공부하지 않는 날(설문에서 고르지 않은 요일)은 세부 일정 없이 일정바 제목만 나온다.
 * 그날이 목표 자격증 시험일이면 이름 옆에 '시험일' 표시 (일정바가 없어도 나온다)
 * date: 'YYYY-MM-DD', refreshKey: 바뀌면 다시 불러온다 (플래너에서 일정을 고친 뒤)
 * 로그인 전에는 서버를 부르지 않는다 (메인 화면에서 로그인 팝업이 뜨지 않게)
 * 처음 불러오는 동안에는 일정 묶음 모양 스켈레톤 (날짜를 바꿔 다시 불러올 때는 이전 일정을 그대로 보여 준다)
 */
export default function DaySchedule({ date, refreshKey = 0 }) {
  const { isLoggedIn } = useAuth();
  const requestKey = `${date}#${refreshKey}`;
  const [result, setResult] = useState({ key: null, groups: [], error: false });

  useEffect(() => {
    if (!isLoggedIn) return undefined;
    let ignore = false;
    getTodaySchedule(date)
      .then((data) => {
        if (!ignore) setResult({ key: requestKey, groups: data.groups, error: false });
      })
      .catch(() => {
        if (!ignore) setResult({ key: requestKey, groups: [], error: true });
      });
    return () => {
      ignore = true;
    };
  }, [date, requestKey, isLoggedIn]);

  if (!isLoggedIn) {
    return <p className="day-schedule day-schedule__empty">로그인하면 그날의 일정을 볼 수 있어요.</p>;
  }
  if (result.key === null) {
    return (
      <SkeletonGroup className="day-schedule">
        {[0, 1].map((key) => (
          <div key={key} className="day-schedule__group day-schedule__group--skeleton">
            <Skeleton width="45%" height={14} />
            <Skeleton width="80%" height={14} />
          </div>
        ))}
      </SkeletonGroup>
    );
  }
  if (result.error) {
    return <p className="day-schedule day-schedule__empty is-error">일정을 불러오지 못했습니다.</p>;
  }
  if (result.groups.length === 0) {
    return <p className="day-schedule day-schedule__empty">이 날은 일정이 없어요.</p>;
  }

  return (
    <ul className="day-schedule">
      {result.groups.map((group) => (
        <li
          key={group.target_exam_id ? `exam-${group.target_exam_id}` : `personal-${group.personal_schedule_id}`}
          className="day-schedule__group"
          style={{ '--group-color': group.display_color, '--group-ink': inkOn(group.display_color) }}
        >
          <p className="day-schedule__name">
            {group.name}
            {group.exam_day && <span className="day-schedule__exam">시험일</span>}
          </p>
          {group.bars?.length > 0 && (
            <ul className="day-schedule__items">
              {group.bars.map((bar, index) => (
                <li key={`${index}-${bar.title}`} className="day-schedule__bar">
                  <span className="day-schedule__bar-title">{bar.title}</span>
                  {bar.milestones?.length > 0 && (
                    <ul className="day-schedule__milestones">
                      {bar.milestones.map((content, i) => (
                        <li key={`${i}-${content}`}>{content}</li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}
