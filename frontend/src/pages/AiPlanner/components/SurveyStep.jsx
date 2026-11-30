/** 설문 한 단계 (번호 · 제목 · 설명 · 입력) */
export default function SurveyStep({ number, title, description, children }) {
  return (
    <section className="survey-step">
      <h2 className="survey-step__title">
        <span className="survey-step__number">{String(number).padStart(2, '0')}</span>
        {title}
      </h2>
      {description && <p className="survey-step__description">{description}</p>}
      {children}
    </section>
  );
}
