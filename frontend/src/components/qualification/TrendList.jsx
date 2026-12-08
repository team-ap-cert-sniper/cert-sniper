import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getTrends } from '@/api/qualificationApi';
import EmptyState from '@/components/common/EmptyState';
import { Skeleton, SkeletonGroup } from '@/components/common/Skeleton';
import { errorMessage } from '@/components/passstory/utils';
import { QUALIFICATION_TYPES } from '@/constants/qualification';
import { formatNumber } from '@/utils/format';
import '@/styles/trend.css';

const subtitle = (item) => [item.interest_field_name, item.grade_level].filter(Boolean).join(' | ');
const typeName = (qualgbcd) => QUALIFICATION_TYPES.find((t) => t.value === qualgbcd)?.label;
const cardSubtitle = (item) =>
  [item.interest_field_name && `${item.interest_field_name} 분야`, typeName(item.qualgbcd)].filter(Boolean).join(' | ');

/**
 * 지금 주목받는 자격증 (최근 완결 연도 1차 실제 응시자 순위).
 * layout: cards(추천 페이지 가로 카드, 자격 구분 버튼) · rows(메인 인기 자격증)
 */
export default function TrendList({ limit = 3, title = '지금 주목받는 자격증', layout = 'cards' }) {
  const [qualgbcd, setQualgbcd] = useState('T');
  // 불러온 결과와 그 결과의 자격 구분. 탭을 바꿔 구분이 다르면 불러오는 중
  const [loaded, setLoaded] = useState({ qualgbcd: null, data: null, error: '' });
  const data = loaded.qualgbcd === qualgbcd ? loaded.data : null;
  const error = loaded.qualgbcd === qualgbcd ? loaded.error : '';

  useEffect(() => {
    let ignore = false;
    getTrends({ qualgbcd, limit })
      .then((result) => {
        if (!ignore) setLoaded({ qualgbcd, data: result, error: '' });
      })
      .catch((e) => {
        if (!ignore) setLoaded({ qualgbcd, data: null, error: errorMessage(e) });
      });
    return () => {
      ignore = true;
    };
  }, [qualgbcd, limit]);

  const renderItem = (item) => {
    const to = `/qualifications/${item.jmcd}`;
    if (layout === 'cards') {
      return (
        <Link className="trend-card" to={to}>
          <strong>{item.jmfldnm}</strong>
          <small>{cardSubtitle(item)}</small>
          <span className="trend-card__go" aria-hidden="true">
            <span className="chevron" />
          </span>
        </Link>
      );
    }
    return (
      <div className="trend-row">
        <span className="trend-list__rank">{item.rank}</span>
        <span className="trend-list__name">
          <Link className="trend-row__link" to={to}>
            <strong>{item.jmfldnm}</strong>
          </Link>
          <small>
            {subtitle(item)} · 응시자 {formatNumber(item.examinees)}명
          </small>
        </span>
        <Link className="trend-row__button" to={`/ai-planner?jmcd=${item.jmcd}`}>
          AI 플래너 작성하러 가기
        </Link>
      </div>
    );
  };

  const renderBody = () => {
    if (error) return <EmptyState message={error} />;
    if (!data) {
      return (
        <SkeletonGroup className={`trend-list__items trend-list__items--${layout}`}>
          {Array.from({ length: limit }, (_, i) => (
            <Skeleton key={i} height={layout === 'cards' ? 96 : 56} radius={layout === 'cards' ? 15 : 20} />
          ))}
        </SkeletonGroup>
      );
    }
    if (data.items.length === 0) return <EmptyState message="표시할 자격증이 없습니다." />;
    return (
      <ol className={`trend-list__items trend-list__items--${layout}`}>
        {data.items.map((item) => (
          <li key={item.jmcd}>{renderItem(item)}</li>
        ))}
      </ol>
    );
  };

  return (
    <section className="trend-list">
      <div className="trend-list__head">
        <h2>{title}</h2>
        {layout === 'cards' && (
          <div className="trend-list__tabs" role="group" aria-label="자격 구분">
            {QUALIFICATION_TYPES.map((type) => (
              <button
                key={type.value}
                type="button"
                className={qualgbcd === type.value ? 'chip chip--selected' : 'chip'}
                aria-pressed={qualgbcd === type.value}
                onClick={() => setQualgbcd(type.value)}
              >
                {type.label}
              </button>
            ))}
          </div>
        )}
        <Link className="trend-list__more" to="/qualifications">
          전체 자격증 보기
        </Link>
      </div>
      {data?.year && layout === 'rows' && <p className="trend-list__basis">{data.basis} 기준</p>}
      {renderBody()}
    </section>
  );
}
