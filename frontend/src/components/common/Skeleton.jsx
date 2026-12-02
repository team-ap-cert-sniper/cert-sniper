import '@/styles/skeleton.css';

// 불러오는 동안 자리를 잡아 두는 회색 블록 (글자 줄은 width, 상자는 height로 크기 지정)
export function Skeleton({ width = '100%', height = 16, radius }) {
  return <span className="skeleton" style={{ width, height, borderRadius: radius }} aria-hidden="true" />;
}

// 스켈레톤 묶음. 화면 읽기 프로그램에는 '불러오는 중'으로 알림
export function SkeletonGroup({ className, children }) {
  return (
    <div className={className} role="status" aria-label="불러오는 중">
      {children}
    </div>
  );
}
