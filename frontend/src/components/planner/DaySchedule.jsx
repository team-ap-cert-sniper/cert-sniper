import { useEffect, useState } from 'react';
import { getTodaySchedule } from '@/api/plannerApi';
import useAuth from '@/hooks/useAuth';
import '@/styles/day-schedule.css';

/**
 * 그날의 일정 목록 (CF-04-03·CF-00-04, 메인·플래너 사이드바 공통)
 * 목표 자격증별 → 개인 일정 순으로, 그날 할 일(세부 일정, 없으면 일정바 이름)을 보여 준다.
 * date: 'YYYY-MM-DD', refreshKey: 바뀌면 다시 불러온다 (플래너에서 일정을 고친 뒤)
 * 로그인 전에는 서버를 부르지 않는다 (메인 화면에서 로그인 팝업이 뜨지 않게)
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
    return <p className="day-schedule day-schedule__empty">일정을 불러오는 중입니다.</p>;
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
          style={{ '--group-color': group.display_color }}
        >
          <p className="day-schedule__name">{group.name}</p>
          <ul className="day-schedule__items">
            {group.items.map((item, index) => (
              <li key={`${index}-${item}`} className={item === '휴식' ? 'is-rest' : undefined}>
                {item}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}
