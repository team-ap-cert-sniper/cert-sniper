import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { getQualificationDetail } from '@/api/qualificationApi';
import EmptyState from '@/components/common/EmptyState';
import { errorMessage } from '@/components/passstory/utils';
import useReveal from '@/hooks/useReveal';
import DetailSkeleton from '@/pages/QualificationDetail/components/DetailSkeleton';
import EligibilityInfo from '@/pages/QualificationDetail/components/EligibilityInfo';
import ExamScheduleTable from '@/pages/QualificationDetail/components/ExamScheduleTable';
import PassRateChart from '@/pages/QualificationDetail/components/PassRateChart';
import PassRateTrendChart from '@/pages/QualificationDetail/components/PassRateTrendChart';
import PassRateTable from '@/pages/QualificationDetail/components/PassRateTable';
import QualificationBrowser from '@/pages/QualificationDetail/components/QualificationBrowser';
import QualificationInfo from '@/pages/QualificationDetail/components/QualificationInfo';
import QualificationSearchModal from '@/pages/QualificationDetail/components/QualificationSearchModal';
import '@/styles/qualification-detail.css';

function Detail({ detail }) {
  const [year, setYear] = useState(detail.pass_rate_years[0]);
  const passRateProps = { passRates: detail.pass_rates, years: detail.pass_rate_years, year };

  return (
    <>
      <QualificationInfo qualification={detail.qualification} />
      <ExamScheduleTable
        name={detail.qualification.jmfldnm}
        scheduleType={detail.qualification.schedule_type}
        schedules={detail.schedules}
        nextScheduleId={detail.next_schedule_id}
      />
      {detail.pass_rates.length === 0 ? (
        <section className="qualification-card">
          <p className="qualification-empty">합격률 통계 정보가 없습니다.</p>
        </section>
      ) : (
        <>
          <PassRateChart {...passRateProps} onYearChange={setYear} />
          <PassRateTrendChart {...passRateProps} />
          <PassRateTable {...passRateProps} />
        </>
      )}
      <EligibilityInfo qualification={detail.qualification} eligibility={detail.eligibility} />
    </>
  );
}

// 자격증 상세: 첫 화면은 검색창 + 탐색, 종목을 고르면 그 자격증 상세
export default function QualificationDetailPage() {
  const { jmcd } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [loaded, setLoaded] = useState({ jmcd: null, detail: null, error: '' });
  const [searchOpen, setSearchOpen] = useState(false);
  const pageRef = useReveal(loaded.detail && loaded.jmcd, '.qualification-card');
  // 종목 없이 들어올 때마다(헤더 메뉴 등) 탐색 선택을 처음 상태로 되돌림
  const [browserKey, setBrowserKey] = useState(location.key);
  if (!jmcd && location.key !== browserKey) setBrowserKey(location.key);

  useEffect(() => {
    if (!jmcd) return undefined;
    let ignore = false;
    getQualificationDetail(jmcd)
      .then((detail) => {
        if (!ignore) setLoaded({ jmcd, detail, error: '' });
      })
      .catch((e) => {
        if (!ignore) setLoaded({ jmcd, detail: null, error: errorMessage(e) });
      });
    return () => {
      ignore = true;
    };
  }, [jmcd]);

  const open = (code) => {
    setSearchOpen(false);
    navigate(`/qualifications/${code}`, { state: { keepScroll: true } });
  };

  const renderDetail = () => {
    if (loaded.jmcd !== jmcd) return <DetailSkeleton />;
    if (loaded.error) return <EmptyState message={loaded.error} />;
    return <Detail key={jmcd} detail={loaded.detail} />;
  };

  return (
    <section className="qualification-page" ref={pageRef}>
      {/* 검색 + 종목 탐색: 추천 페이지처럼 연보라 바탕 위 흰 영역 */}
      <div className="qualification-finder">
        <div className="qualification-search">
          {/* 칸을 누르면 종목 검색 팝업이 열리고, 검색어는 팝업에서 입력 */}
          <input
            readOnly
            aria-label="종목 검색 열기"
            placeholder="종목명을 검색하세요."
            onClick={() => setSearchOpen(true)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setSearchOpen(true);
              }
            }}
          />
        </div>
        <QualificationBrowser key={browserKey} current={jmcd ? loaded.detail?.qualification : null} onSelect={open} />
      </div>
      {searchOpen && <QualificationSearchModal onSelect={open} onClose={() => setSearchOpen(false)} />}

      {jmcd && renderDetail()}
    </section>
  );
}
