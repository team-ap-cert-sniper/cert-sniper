/** 잔여일자·시험일 표시 (CF-03-04). 시험일이 아직 없으면 "미정" */
export default function DdayBadge({ examDate, ddayLabel }) {
  const [, month, day] = examDate ? examDate.split('-') : [];

  return (
    <div className="dday-badge">
      <div className="dday-badge__item">
        <span className="planner-top__label">잔여일자</span>
        {/* 잔여일자(D-n)는 진한 분홍 글씨 */}
        <span className={`dday-badge__value${ddayLabel ? ' dday-badge__value--dday' : ''}`}>{ddayLabel || '미정'}</span>
      </div>
      <div className="dday-badge__item">
        <span className="planner-top__label">시험일</span>
        <span className="dday-badge__value">{examDate ? `${month} / ${day}` : '미정'}</span>
      </div>
    </div>
  );
}
