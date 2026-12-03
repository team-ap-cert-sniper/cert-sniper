import { Skeleton, SkeletonGroup } from '@/components/common/Skeleton';

function CardSkeleton({ titleWidth, children }) {
  return (
    <div className="detail-skeleton__card">
      <Skeleton width={titleWidth} height={22} />
      {children}
    </div>
  );
}

// 표 자리: 머리줄 + 줄 rows개
function TableSkeleton({ rows }) {
  return (
    <div className="detail-skeleton__table">
      <Skeleton height={36} radius={0} />
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} height={28} radius={0} />
      ))}
    </div>
  );
}

// 자격증 상세를 불러오는 동안 상세 전체 뼈대: 머리글 · 소개 · 취득방법 · 시험일정 · 검정 현황 · 합격률 추이 · 검정현황 표 · 시험정보
export default function DetailSkeleton() {
  return (
    <SkeletonGroup className="detail-skeleton">
      <div className="detail-skeleton__card detail-skeleton__head">
        <div className="detail-skeleton__lines">
          <Skeleton width={260} height={28} />
          <Skeleton width={200} height={14} />
        </div>
        <div className="detail-skeleton__lines">
          <Skeleton width={220} height={14} />
          <Skeleton width={220} height={14} />
        </div>
      </div>
      <CardSkeleton titleWidth={120}>
        <Skeleton height={44} />
        <Skeleton width={60} height={16} />
        <Skeleton height={14} />
        <Skeleton width="80%" height={14} />
        <Skeleton width={60} height={16} />
        <Skeleton height={14} />
        <Skeleton width="65%" height={14} />
      </CardSkeleton>
      <CardSkeleton titleWidth={100}>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="detail-skeleton__lines">
            <Skeleton width={110} height={16} />
            <Skeleton width="70%" height={14} />
          </div>
        ))}
      </CardSkeleton>
      <CardSkeleton titleWidth={100}>
        <Skeleton width="45%" height={14} />
        <TableSkeleton rows={4} />
      </CardSkeleton>
      <CardSkeleton titleWidth={160}>
        <Skeleton height={280} radius={0} />
      </CardSkeleton>
      <CardSkeleton titleWidth={120}>
        <Skeleton height={280} radius={0} />
      </CardSkeleton>
      <CardSkeleton titleWidth={150}>
        <TableSkeleton rows={4} />
      </CardSkeleton>
      <CardSkeleton titleWidth={100}>
        <Skeleton width={60} height={16} />
        <TableSkeleton rows={2} />
        <Skeleton width={70} height={16} />
        <Skeleton height={14} />
        <Skeleton width="75%" height={14} />
      </CardSkeleton>
    </SkeletonGroup>
  );
}
