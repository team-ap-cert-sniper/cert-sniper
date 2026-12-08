import { useEffect, useState } from 'react';
import { getMyRank } from '@/api/rankApi';
import { RANK_ICONS, RANK_LABELS } from '@/components/passstory/labels';
import { RankDashboardSkeleton } from '@/components/passstory/PassStorySkeleton';
import { errorMessage } from '@/components/passstory/utils';

// 등급 기준: 서로 다른 합격 자격증 수 (RankService와 같은 값)
const LEVELS = [
  { rank: 'TRAINEE', rule: '가입 시 자동 부여' },
  { rank: 'APPRENTICE', rule: '합격 자격증 1개' },
  { rank: 'MARKSMAN', rule: '합격 자격증 3개' },
  { rank: 'LEGEND', rule: '합격 자격증 5개' },
];

function RankIcon({ rank, size = 24 }) {
  return <img src={RANK_ICONS[rank]} width={size} height={size} alt="" aria-hidden="true" />;
}

export default function RankDashboard() {
  const [rank, setRank] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getMyRank()
      .then(setRank)
      .catch((e) => setError(errorMessage(e)));
  }, []);

  if (error) return <p className="field-error">{error}</p>;
  if (!rank) return <RankDashboardSkeleton />;

  const level = LEVELS.findIndex((l) => l.rank === rank.current_rank) + 1;
  const goal = rank.valid_cert_count + (rank.remaining_for_next ?? 0);
  const percent = rank.next_rank ? Math.round((rank.valid_cert_count / goal) * 100) : 100;

  return (
    <section className="rank-dashboard ps-box" aria-labelledby="rank-dashboard-title">
      <h2 id="rank-dashboard-title" className="rank-dashboard__title">
        나의 저격 등급 대시보드
      </h2>
      <div className="rank-dashboard__grid">
        <div className="rank-dashboard__current">
          <span className="rank-dashboard__icon">
            <RankIcon rank={rank.current_rank} size={45} />
          </span>
          <div className="rank-dashboard__info">
            <p className="rank-dashboard__name">
              <span className="rank-dashboard__lv">Lv.{level}</span>
              {RANK_LABELS[rank.current_rank]}
            </p>
            <p className="rank-dashboard__desc">
              합격 자격증 {rank.valid_cert_count}개
              <br />
              {rank.next_rank
                ? `다음 등급 ${RANK_LABELS[rank.next_rank]}까지 ${rank.remaining_for_next}개`
                : '최고 등급입니다'}
            </p>
            <div
              className="rank-dashboard__bar"
              role="progressbar"
              aria-label="다음 등급 진척도"
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <span style={{ width: `${percent}%` }} />
            </div>
          </div>
        </div>
        {LEVELS.map((l, i) => {
          const current = l.rank === rank.current_rank;
          return (
            <div
              key={l.rank}
              className={`rank-dashboard__level${current ? ' rank-dashboard__level--current' : ''}`}
              aria-current={current ? 'true' : undefined}
            >
              {current && <span className="rank-dashboard__now">현재</span>}
              <RankIcon rank={l.rank} size={48} />
              <span>Lv.{i + 1}</span>
              <strong>{RANK_LABELS[l.rank]}</strong>
              <span>{l.rule}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
