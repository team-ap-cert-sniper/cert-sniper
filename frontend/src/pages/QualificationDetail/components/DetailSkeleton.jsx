import { Skeleton, SkeletonGroup } from '@/components/common/Skeleton';

// 자격증 상세를 불러오는 동안: 머리글 · 소개 · 취득방법 자리
export default function DetailSkeleton() {
  return (
    <SkeletonGroup className="detail-skeleton">
      <div className="detail-skeleton__card">
        <Skeleton width="35%" height={26} />
        <Skeleton width="25%" height={14} />
      </div>
      <div className="detail-skeleton__card">
        <Skeleton width={140} height={22} />
        <Skeleton height={44} />
        <Skeleton height={14} />
        <Skeleton width="80%" height={14} />
      </div>
      <div className="detail-skeleton__card">
        <Skeleton width={120} height={22} />
        <Skeleton height={180} />
      </div>
    </SkeletonGroup>
  );
}
