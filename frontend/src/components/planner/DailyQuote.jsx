import { useEffect, useState } from 'react';
import { getDailyIdiom } from '@/api/plannerApi';
import { Skeleton, SkeletonGroup } from '@/components/common/Skeleton';

/** 오늘의 사자성어 (CF-04-19). 불러오는 동안은 스켈레톤, 못 불러오면 칸을 숨긴다 */
export default function DailyQuote() {
  // undefined: 불러오는 중, null: 못 불러옴
  const [idiom, setIdiom] = useState(undefined);

  useEffect(() => {
    getDailyIdiom()
      .then((data) => setIdiom(data ?? null))
      .catch(() => setIdiom(null));
  }, []);

  if (idiom === undefined) {
    return (
      <SkeletonGroup className="daily-quote daily-quote--skeleton">
        <Skeleton width="55%" height={17} />
        <Skeleton width="35%" height={15} />
        <Skeleton width="90%" height={14} />
      </SkeletonGroup>
    );
  }
  if (!idiom) return null;

  return (
    <div className="daily-quote">
      <p className="daily-quote__label">오늘의 사자성어</p>
      <p className="daily-quote__idiom">
        {idiom.idiom} <span>({idiom.hanja})</span>
      </p>
      <p className="daily-quote__meaning">{idiom.meaning}</p>
    </div>
  );
}
