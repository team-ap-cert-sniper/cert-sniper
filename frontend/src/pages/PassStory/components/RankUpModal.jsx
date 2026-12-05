import PopupModal from '@/components/common/PopupModal';
import { RANK_LABELS } from '@/components/passstory/labels';

// rankUp = 등록 응답 {ranked_up, previous_rank, new_rank}
export default function RankUpModal({ rankUp, onClose }) {
  return (
    <PopupModal
      icon={null}
      title="저격 등급이 올랐어요!"
      message={`${RANK_LABELS[rankUp.previous_rank]} → ${RANK_LABELS[rankUp.new_rank]}`}
      onClose={onClose}
      buttons={[{ text: '확인', variant: 'primary', onClick: onClose }]}
    />
  );
}
