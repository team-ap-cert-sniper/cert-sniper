import { Skeleton, SkeletonGroup } from '@/components/common/Skeleton';
import { PAGE_SIZE } from '@/components/passstory/fetchStories';
import '@/styles/passstory.css';

// 저격왕 불러오는 동안 보여 줄 자리. 실제 화면과 같은 클래스를 써서 다 불러온 뒤에도 배치가 흔들리지 않게 함

// PassStoryCard 모양 (목록 · 상세 좌측 · 내 작성글)
export function StoryCardsSkeleton({ count = PAGE_SIZE }) {
  return (
    <SkeletonGroup className="ps-cards">
      {Array.from({ length: count }, (_, i) => (
        <article key={i} className="pass-story-card">
          <div className="pass-story-card__body">
            <Skeleton width={110} height={14} />
            <Skeleton width="45%" height={22} />
            <Skeleton width="85%" height={14} />
            <div className="pass-story-card__bottom">
              <Skeleton width={140} height={22} radius={12} />
              <Skeleton width={72} height={12} />
            </div>
          </div>
        </article>
      ))}
    </SkeletonGroup>
  );
}

// RankDashboard 모양: 제목은 실제 글자, 현재 등급 칸 + 등급 4칸
export function RankDashboardSkeleton() {
  return (
    <section className="rank-dashboard ps-box">
      <h2 className="rank-dashboard__title">나의 저격 등급 대시보드</h2>
      <SkeletonGroup className="rank-dashboard__grid">
        <div className="rank-dashboard__current">
          <Skeleton width={64} height={64} radius="50%" />
          <div className="rank-dashboard__info">
            <Skeleton width={140} height={26} />
            <p>
              <Skeleton width="80%" height={14} />
            </p>
            <Skeleton height={6} />
          </div>
        </div>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="rank-dashboard__level">
            <Skeleton width={48} height={48} radius="50%" />
            <Skeleton width={36} height={13} />
            <Skeleton width={56} height={16} />
            <Skeleton width={80} height={13} />
          </div>
        ))}
      </SkeletonGroup>
    </section>
  );
}

// 상세 본문 카드 모양
export function StoryDetailSkeleton() {
  return (
    <SkeletonGroup className="ps-detail__card ps-box">
      <Skeleton width="40%" height={32} />
      <Skeleton width={180} height={14} />
      <div className="ps-detail__panel ps-skeleton-stack">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} width="60%" height={16} />
        ))}
        <Skeleton width={140} height={22} />
        <Skeleton width="95%" />
        <Skeleton width="90%" />
        <Skeleton width="70%" />
      </div>
    </SkeletonGroup>
  );
}
