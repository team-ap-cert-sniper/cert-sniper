/** 잔여일자·시험일 표시 (CF-03-04). 시험일이 아직 없으면 "미정" */
export default function DdayBadge({ examDate, ddayLabel }) {
  const [, month, day] = examDate ? examDate.split('-') : [];

  return (
    <div className="dday-badge">
      <div className="dday-badge__item">
        <span className="planner-top__label">잔여일자</span>
        <span className="dday-badge__value">{ddayLabel || '미정'}</span>
      </div>
      <div className="dday-badge__item">
        <span className="planner-top__label">시험일</span>
        <span className="dday-badge__value">{examDate ? `${month} / ${day}` : '미정'}</span>
      </div>
    </div>
  );
}
