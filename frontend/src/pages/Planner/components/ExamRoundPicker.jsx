import { useEffect, useState } from 'react';
import { getQualificationDetail } from '@/api/qualificationApi';
import Select from '@/components/common/Select';
import { addDays, todayString } from '@/pages/Planner/plannerDate';

/**
 * 시험 회차·시험일 고르기 (목표 자격증 추가 창). 앞으로 남은 회차만 보여 주고, 선택은 안 해도 된다
 * value: { scheduleId: '' | string, examDate: '' | 'YYYY-MM-DD' }, onChange(value)
 * missingDate: 회차는 골랐는데 시험일을 안 골라서 저장을 막았을 때 (날짜 칸을 빨갛게 + 바로 옆에 안내)
 */
export default function ExamRoundPicker({ jmcd, value, onChange, missingDate = false }) {
  const today = todayString();
  const [result, setResult] = useState({ jmcd: null, schedules: [], error: false });

  useEffect(() => {
    let ignore = false;
    getQualificationDetail(jmcd)
      .then((data) => {
        if (ignore) return;
        const upcoming = (data.schedules ?? []).filter((s) => s.exam_status !== 'ENDED' && s.exam_end_date > today);
        setResult({ jmcd, schedules: upcoming, error: false });
      })
      .catch(() => {
        if (!ignore) setResult({ jmcd, schedules: [], error: true });
      });
    return () => {
      ignore = true;
    };
  }, [jmcd, today]);

  const loading = result.jmcd !== jmcd;
  const schedules = loading ? [] : result.schedules;
  const schedule = schedules.find((s) => String(s.schedule_id) === value.scheduleId);

  // 공통 드롭박스 항목: 맨 위는 '선택 안 함' (회차가 없거나 불러오는 중이면 목록 없이 안내 문구만)
  const options =
    schedules.length === 0
      ? []
      : [
          { value: '', label: '시험 회차 (선택 안 함)' },
          ...schedules.map((s) => ({
            value: String(s.schedule_id),
            label: `${[s.exam_round, s.exam_stage].filter(Boolean).join(' ')} · ${
              s.exam_start_date === s.exam_end_date ? s.exam_start_date : `${s.exam_start_date} ~ ${s.exam_end_date}`
            }`,
          })),
        ];

  const choose = (scheduleId) => {
    const picked = schedules.find((s) => String(s.schedule_id) === scheduleId);
    // 시험이 하루뿐이면 시험일을 바로 정한다
    onChange({
      scheduleId,
      examDate: picked && picked.exam_start_date === picked.exam_end_date ? picked.exam_start_date : '',
    });
  };

  return (
    <div className="exam-round-picker">
      <Select
        className="exam-round-picker__select"
        label="시험 회차"
        value={value.scheduleId}
        options={options}
        placeholder={loading ? '회차를 불러오는 중' : '남은 시험 회차 없음 (미정)'}
        disabled={loading || schedules.length === 0}
        onChange={choose}
      />
      {schedule && schedule.exam_start_date !== schedule.exam_end_date && (
        <input
          type="date"
          className={`schedule-modal__date-input${missingDate ? ' is-invalid' : ''}`}
          aria-invalid={missingDate}
          aria-label="시험일"
          value={value.examDate}
          min={[schedule.exam_start_date, addDays(today, 1)].sort()[1]}
          max={schedule.exam_end_date}
          onChange={(event) => onChange({ ...value, examDate: event.target.value })}
        />
      )}
      {missingDate && <span className="schedule-modal__inline-error">시험일을 선택해 주세요</span>}
      {result.error && <span className="schedule-modal__inline-error">회차를 불러오지 못했습니다</span>}
    </div>
  );
}
