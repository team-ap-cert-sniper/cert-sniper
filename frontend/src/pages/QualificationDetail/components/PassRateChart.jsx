import { BarElement, CategoryScale, Chart as ChartJS, Legend, LinearScale, Tooltip } from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { stageOrder } from '@/constants/qualification';
import useInView from '@/hooks/useInView';
import Select from '@/components/common/Select';
import { tokenColor } from '@/utils/color';
import { formatNumber, formatPercent } from '@/utils/format';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

// 막대 색은 variables.css 토큰 값을 그대로 쓴다
const SERIES = [
  { key: 'applicants', label: '접수자', token: '--color-brand-navy' },
  { key: 'examinees', label: '응시자', token: '--color-brand-pink' },
  { key: 'passers', label: '합격자', token: '--color-brand-pink-dark' },
];

// 연도별 단계 통계: 연도를 골라 접수자·응시자·합격자 막대그래프와 표 (연도는 합격률 추이와 함께 씀)
// 접수자 수는 2021년 이후 국가기술자격만 있어서, 없는 연도는 막대에서 빼고 안내함
export default function PassRateChart({ passRates, years, year, onYearChange }) {
  const [chartRef, chartShown] = useInView();
  const rows = passRates
    .filter((r) => r.year === year)
    .sort((a, b) => stageOrder(a.exam_stage) - stageOrder(b.exam_stage));
  const hasApplicants = rows.some((r) => r.applicants != null);

  const data = {
    labels: rows.map((r) => r.exam_stage),
    datasets: SERIES.filter((s) => s.key !== 'applicants' || hasApplicants).map((s) => ({
      label: s.label,
      data: rows.map((r) => r[s.key]),
      backgroundColor: tokenColor(s.token),
    })),
  };
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    animation: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? false : { duration: 900 },
    plugins: {
      legend: { position: 'bottom' },
      tooltip: { callbacks: { label: (ctx) => `${ctx.dataset.label} ${formatNumber(ctx.raw)}명` } },
    },
    scales: { y: { beginAtZero: true } },
  };

  return (
    <section className="qualification-card">
      <div className="qualification-card__head">
        <h2 className="qualification-card__title">연도별 검정 현황</h2>
        <div className="qualification-year">
          <span>년도</span>
          <Select
            label="년도"
            options={years.map((y) => ({ value: y, label: String(y) }))}
            value={year}
            onChange={onYearChange}
          />
        </div>
      </div>
      <div className="qualification-chart" ref={chartRef}>
        {chartShown && <Bar data={data} options={options} />}
      </div>
      <div className="qualification-table-wrap">
        <table className="qualification-table">
          <thead>
            <tr>
              <th>분류</th>
              <th>접수자</th>
              <th>응시자</th>
              <th>응시율(%)</th>
              <th>합격자</th>
              <th>합격률(%)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.exam_stage}>
                <th scope="row">{r.exam_stage}</th>
                <td>{formatNumber(r.applicants)}</td>
                <td>{formatNumber(r.examinees)}</td>
                <td>{formatPercent(r.attendance_rate_percent)}</td>
                <td>{formatNumber(r.passers)}</td>
                <td>{formatPercent(r.pass_rate_pct)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!hasApplicants && (
        <p className="qualification-card__note">
          접수자 수는 2021년 이후 국가기술자격만 공개되어 {year}년은 응시자·합격자만 표시합니다.
        </p>
      )}
    </section>
  );
}
