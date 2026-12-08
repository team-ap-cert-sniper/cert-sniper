import { Skeleton, SkeletonGroup } from '@/components/common/Skeleton';

/**
 * AI 플래너 설문 화면 스켈레톤: 처음 들어갈 때 검사(목표 자격증 수, 넘어온 자격증 정보)가 끝날 때까지
 * 설문 카드 전체(제목 · 1~7번 · 생성 버튼)를 실제 배치 그대로 회색 모양으로 보여 준다
 * kind: 그 단계의 입력 모양 (input 한 줄 · radios 세로 목록 · row 가로 목록 · days 요일 7칸)
 */
const STEPS = [
  { kind: 'input', description: true },
  { kind: 'input', description: true },
  { kind: 'input', description: false },
  { kind: 'radios', count: 3 },
  { kind: 'row', count: 4 },
  { kind: 'days' },
  { kind: 'radios', count: 3 },
];

function StepInput({ step }) {
  if (step.kind === 'input') return <Skeleton height={54} radius={12} />;
  if (step.kind === 'days') {
    return (
      <div className="ai-planner__days">
        {Array.from({ length: 7 }, (_, i) => (
          <Skeleton key={i} height={48} radius={999} />
        ))}
      </div>
    );
  }
  return (
    <div className={`ai-planner__radios${step.kind === 'row' ? ' ai-planner__radios--row' : ''}`}>
      {Array.from({ length: step.count }, (_, i) => (
        <Skeleton key={i} width={step.kind === 'row' ? 90 : `${46 - i * 6}%`} height={22} />
      ))}
    </div>
  );
}

export default function AiPlannerSkeleton() {
  return (
    <SkeletonGroup className="ai-planner__card">
      <div className="ai-planner__head">
        <div className="ai-planner__skeleton-title">
          <Skeleton width={240} height={30} />
          <Skeleton width={320} height={16} />
        </div>
        <Skeleton width={80} height={30} radius={999} />
      </div>

      {STEPS.map((step, index) => (
        <div key={index} className="survey-step">
          <Skeleton width={180} height={24} />
          {step.description && <Skeleton width={280} height={15} />}
          <StepInput step={step} />
        </div>
      ))}

      <Skeleton height={62} radius={16} />
    </SkeletonGroup>
  );
}
