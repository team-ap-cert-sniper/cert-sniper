import { Skeleton, SkeletonGroup } from '@/components/common/Skeleton';
import { ADMIN_PAGE_SIZE } from '@/pages/Admin/adminShared';

// 관리자 화면 불러오는 동안 보여 줄 자리. 실제 화면과 같은 클래스를 써서 다 불러온 뒤에도 배치가 크게 흔들리지 않게 함
const ROWS = Array.from({ length: ADMIN_PAGE_SIZE }, (_, i) => i);

// 목록 표: 머리줄은 실제 글자, 본문은 한 페이지 개수(10)만큼 회색 줄
// head: 위쪽 "총 N건" 줄 표시, bare: 바깥 카드 없이 (카드가 이미 있는 화면)
export function AdminTableSkeleton({ columns, head = true, bare = false }) {
  const body = (
    <>
      {head && (
        <div className="admin-list-head">
          <Skeleton width={64} height={14} />
        </div>
      )}
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              {columns.map((col) => (
                <th key={col.label}>{col.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row) => (
              <tr key={row}>
                {columns.map((col) => (
                  <td key={col.label} className={col.cell}>
                    <Skeleton width={col.width} height={col.height ?? 14} radius={col.radius} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
  return bare ? (
    <SkeletonGroup>{body}</SkeletonGroup>
  ) : (
    <SkeletonGroup className="admin-card admin-card--clip">{body}</SkeletonGroup>
  );
}

// 상세 카드: 제목 · (작성자 등 한 줄) · 정보 목록 rows줄 · 내용 칸(blocks: 칸마다 높이)
export function AdminDetailSkeleton({ rows = 0, meta = true, blocks = [] }) {
  return (
    <SkeletonGroup className="admin-card admin-detail">
      <Skeleton width="40%" height={30} />
      {meta && <Skeleton width="30%" height={14} />}
      {rows > 0 && (
        <div className="admin-dl">
          {Array.from({ length: rows }, (_, i) => (
            <div key={i} className="admin-skeleton__dl-row">
              <Skeleton width={64} height={14} />
              <Skeleton width={i % 2 ? '35%' : '55%'} height={14} />
            </div>
          ))}
        </div>
      )}
      {blocks.map((height, i) => (
        <div key={i} className="admin-skeleton__block">
          <Skeleton width={80} height={20} />
          <Skeleton height={height} />
        </div>
      ))}
    </SkeletonGroup>
  );
}

// 공지 등록·수정 폼: 유형 · 제목 입력칸 · 본문 편집기
export function AdminFormSkeleton() {
  return (
    <SkeletonGroup className="admin-card admin-card--pad admin-form">
      <div className="admin-form__grid">
        {[0, 1].map((i) => (
          <div key={i} className="admin-skeleton__block">
            <Skeleton width={48} height={14} />
            <Skeleton height={40} radius={10} />
          </div>
        ))}
      </div>
      <div className="admin-skeleton__block">
        <Skeleton width={48} height={14} />
        <Skeleton height={320} radius={10} />
      </div>
    </SkeletonGroup>
  );
}

// 대시보드: 처리할 일 2 · 서비스 현황 3 · 최근 신고/문의 2 (제목 글자는 실제 그대로)
export function DashboardSkeleton() {
  return (
    <SkeletonGroup className="admin-page">
      <div className="admin-section">
        <h2 className="admin-section-title">처리할 일</h2>
        <div className="admin-dash__todos">
          {[0, 1].map((i) => (
            <div key={i} className="admin-card admin-dash__todo">
              <div className="admin-dash__todo-head">
                <Skeleton width={72} height={16} />
                <Skeleton width={72} height={26} radius={13} />
              </div>
              <Skeleton width={64} height={40} />
              <div className="admin-dash__todo-foot">
                <Skeleton width={96} height={18} />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="admin-section">
        <h2 className="admin-section-title">서비스 현황</h2>
        <div className="admin-dash__services">
          {[0, 1, 2].map((i) => (
            <div key={i} className="admin-card admin-dash__service">
              <Skeleton width={44} height={44} />
              <span className="admin-dash__service-text">
                <Skeleton width={64} height={14} />
                <Skeleton width={56} height={26} />
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="admin-dash__recents">
        {[0, 1].map((i) => (
          <div key={i} className="admin-card admin-dash__recent">
            <div className="admin-dash__recent-head">
              <Skeleton width={96} height={20} />
              <Skeleton width={48} height={14} />
            </div>
            <div className="admin-dash__recent-list">
              {[0, 1, 2].map((j) => (
                <div key={j} className="admin-dash__recent-item">
                  <div className="admin-dash__recent-text">
                    <Skeleton width={180} height={16} />
                    <Skeleton width={120} height={12} />
                  </div>
                  <Skeleton width={64} height={26} radius={13} />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </SkeletonGroup>
  );
}
