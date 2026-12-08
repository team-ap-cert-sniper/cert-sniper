import { RANK_ICONS, RANK_LABELS } from '@/components/passstory/labels';
import '@/styles/passstory.css';

// iconOnly: 저격후기 글쓴이 앞처럼 아이콘만 (등급명은 툴팁·대체 텍스트로)
export default function RankBadge({ rank, iconOnly = false }) {
  if (!rank) return null;
  const label = RANK_LABELS[rank] ?? rank;
  if (iconOnly && RANK_ICONS[rank]) {
    return <img className="rank-badge__icon rank-badge__icon--only" src={RANK_ICONS[rank]} alt={label} title={label} />;
  }
  return (
    <span className="rank-badge">
      {RANK_ICONS[rank] && <img className="rank-badge__icon" src={RANK_ICONS[rank]} alt="" aria-hidden="true" />}
      {label}
    </span>
  );
}
