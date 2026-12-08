import { Skeleton, SkeletonGroup } from '@/components/common/Skeleton';

// 마이페이지 불러오는 동안 보여 줄 자리. 실제 화면과 같은 카드 클래스를 씀

// 사이드바 내 정보 (아바타 + 닉네임/이메일)
export function MeSkeleton() {
  return (
    <SkeletonGroup className="mypage__me">
      <Skeleton width={40} height={40} radius="50%" />
      <div style={{ gap: 6 }}>
        <Skeleton width={80} height={16} />
        <Skeleton width={140} height={13} />
      </div>
    </SkeletonGroup>
  );
}

// 회원정보 · 비밀번호 · 탈퇴 탭: 제목 + 항목 줄이 있는 카드 한 장
export function CardSkeleton({ lines = 5 }) {
  return (
    <SkeletonGroup className="mypage-card">
      <Skeleton width={140} height={26} />
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} width={i % 2 ? '55%' : '70%'} height={18} />
      ))}
    </SkeletonGroup>
  );
}

// 관심 자격증 · 신고내역: 카드 여러 장
export function CardListSkeleton({ count = 3 }) {
  return (
    <SkeletonGroup className="mypage-list">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="mypage-card">
          <Skeleton width="35%" height={20} />
          <Skeleton width="75%" height={14} />
        </div>
      ))}
    </SkeletonGroup>
  );
}
