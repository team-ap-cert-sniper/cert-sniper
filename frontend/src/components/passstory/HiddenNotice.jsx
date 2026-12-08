import { REPORT_LABELS } from '@/components/passstory/labels';
import '@/styles/passstory.css';

// hiddenConfirmed: 상세 응답에만 있음. 목록 카드에서는 undefined라 안내 한 줄만 표시
export default function HiddenNotice({ status, hiddenReason, hiddenConfirmed }) {
  if (status === 'HIDDEN') {
    const reason = REPORT_LABELS[hiddenReason];
    return (
      <p className="hidden-notice" role="note">
        신고로 숨김 처리된 글입니다.{reason && ` (사유: ${reason})`}
        {hiddenConfirmed === false && ' 관리자 검토 중이며, 결과가 나올 때까지 수정할 수 없습니다.'}
        {hiddenConfirmed === true &&
          " 관리자가 숨김을 확정했습니다. 글을 고친 뒤 '수정완료'를 누르면 재검토를 요청합니다."}
      </p>
    );
  }
  if (status === 'REVIEW_PENDING') {
    return (
      <p className="hidden-notice" role="note">
        수정 후 관리자 재검토를 기다리는 글입니다. 결과가 나올 때까지 다른 회원에게 보이지 않고 수정할 수 없습니다.
      </p>
    );
  }
  return null;
}
