import { Skeleton, SkeletonGroup } from '@/components/common/Skeleton';
import { PAGE_SIZE } from '@/pages/Support/supportShared';

// 고객센터 불러오는 동안 보여 줄 자리. 실제 화면과 같은 클래스를 써서 다 불러온 뒤에도 배치가 흔들리지 않게 함
const ROWS = Array.from({ length: PAGE_SIZE }, (_, i) => i);

// 표: 머리줄은 실제 글자 그대로, 본문 줄만 회색 블록 (한 페이지 개수만큼)
function TableSkeleton({ className, columns }) {
  return (
    <SkeletonGroup>
      <table className={`support-table ${className ?? ''}`}>
        <thead>
          <tr>
            {columns.map((col) => (
              <th key={col.label} className={col.center ? 'support-table__center' : undefined}>
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ROWS.map((row) => (
            <tr key={row}>
              {columns.map((col) => (
                <td key={col.label} className={col.cell}>
                  {/* min: 실제 칸 내용 폭. 제목 칸이 폭을 가져가도 이 칸이 실제보다 좁아지지 않게 함 */}
                  <span className="support-skeleton__cell" style={{ minWidth: col.min }}>
                    <Skeleton width={col.width} height={col.height ?? 14} radius={col.radius} />
                  </span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </SkeletonGroup>
  );
}

const NOTICE_COLUMNS = [
  { label: '번호', center: true, cell: 'support-table__num', width: 24, min: 48 },
  { label: '제목', cell: 'support-skeleton__grow', width: '60%', height: 18 },
  { label: '작성일', center: true, cell: 'support-table__date', width: 80, min: 108 },
];

const INQUIRY_COLUMNS = [
  { label: '번호', center: true, cell: 'support-table__num', width: 20 },
  { label: '문의 유형', width: 76, height: 22, radius: 11 },
  { label: '문의 제목', width: 120, height: 18 },
  { label: '작성일', center: true, cell: 'support-table__date', width: 80 },
  { label: '답변 상태', center: true, cell: 'support-table__center', width: 76, height: 26, radius: 12 },
];

// CS-02 공지사항 목록
export function NoticeListSkeleton() {
  return <TableSkeleton columns={NOTICE_COLUMNS} />;
}

// CS-04 나의 문의 목록
export function InquiryListSkeleton() {
  return <TableSkeleton className="support-table--inquiry" columns={INQUIRY_COLUMNS} />;
}

// 공지사항 상세: 유형 배지 · 제목 · 작성일 · 본문 (목록으로 버튼은 화면 쪽에서 그대로 보여 줌)
export function NoticeDetailSkeleton() {
  return (
    <SkeletonGroup>
      <div className="support-article__head">
        <Skeleton width={56} height={24} radius={12} />
        <Skeleton width="55%" height={32} />
        <Skeleton width={160} height={14} />
      </div>
      <div className="support-article__body support-skeleton__lines">
        <Skeleton width="92%" />
        <Skeleton width="85%" />
        <Skeleton width="88%" />
        <Skeleton width="60%" />
      </div>
    </SkeletonGroup>
  );
}

// 나의 문의 상세: 요약 카드 · 문의 내용 · 관리자 답변
export function InquiryDetailSkeleton() {
  return (
    <SkeletonGroup className="support-skeleton__stack">
      <div className="support-card support-hero">
        <div className="support-hero__row">
          <Skeleton width={96} height={26} radius={12} />
          <Skeleton width={88} height={30} radius={12} />
        </div>
        <Skeleton width="50%" height={32} />
        <Skeleton width={180} height={44} />
      </div>
      {[0, 1].map((i) => (
        <div key={i} className="support-card support-block">
          <Skeleton width={120} height={24} />
          <Skeleton height={74} />
        </div>
      ))}
    </SkeletonGroup>
  );
}
