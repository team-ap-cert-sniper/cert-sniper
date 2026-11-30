import { CategoryScale, Chart as ChartJS, Legend, LinearScale, LineElement, PointElement, Tooltip } from 'chart.js';
import { Line } from 'react-chartjs-2';
import { stageOrder } from '@/constants/qualification';
import { tokenColor } from '@/utils/color';
import { formatNumber, formatPercent } from '@/utils/format';

ChartJS.register(CategoryScale, LinearScale, LineElement, PointElement, Tooltip, Legend);

// 단계 순서대로 선 색과 점 모양을 다르게 쓴다
const LINES = [
  { token: '--color-brand-navy', pointStyle: 'circle' },
  { token: '--color-primary', pointStyle: 'rect' },
  { token: '--color-text-sub', pointStyle: 'triangle' },
];

// 합격률 추이: 시험 단계별 연도 꺾은선 (자료가 없는 해는 선을 끊음)
export default function PassRateTrendChart({ passRates, years }) {
  const labels = [...years].sort((a, b) => a - b);
  const stages = [...new Set(passRates.map((r) => r.exam_stage))].sort((a, b) => stageOrder(a) - stageOrder(b));
  const rowOf = (stage, year) => passRates.find((r) => r.exam_stage === stage && r.year === year);

  const data = {
    labels,
    datasets: stages.map((stage, i) => {
      const { token, pointStyle } = LINES[i % LINES.length];
      const color = tokenColor(token);
      return {
        label: stage,
        data: labels.map((year) => rowOf(stage, year)?.pass_rate_pct ?? null),
        borderColor: color,
        backgroundColor: color,
        pointStyle,
        clip: false,
      };
    }),
  };
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'bottom', labels: { usePointStyle: true } },
      tooltip: {
        callbacks: {
          label: (ctx) => `${ctx.dataset.label} 합격률 ${formatPercent(ctx.raw)}`,
          afterLabel: (ctx) => {
            const row = rowOf(ctx.dataset.label, labels[ctx.dataIndex]);
            return `응시자 ${formatNumber(row?.examinees)}명 · 합격자 ${formatNumber(row?.passers)}명`;
          },
        },
      },
    },
    scales: { y: { min: 0, max: 100, ticks: { callback: (value) => `${value}%` } } },
  };

  return (
    <section className="qualification-card">
      <h2 className="qualification-card__title">합격률 추이</h2>
      <div className="qualification-chart">
        <Line data={data} options={options} />
      </div>
    </section>
  );
}
