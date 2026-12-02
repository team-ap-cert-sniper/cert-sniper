import { CategoryScale, Chart as ChartJS, Legend, LinearScale, LineElement, PointElement, Tooltip } from 'chart.js';
import { Line } from 'react-chartjs-2';
import { stageOrder } from '@/constants/qualification';
import useInView from '@/hooks/useInView';
import { tokenColor } from '@/utils/color';
import { formatNumber, formatPercent } from '@/utils/format';

ChartJS.register(CategoryScale, LinearScale, LineElement, PointElement, Tooltip, Legend);

// 단계 순서대로 선 색과 점 모양을 다르게 쓴다
const LINES = [
  { token: '--color-brand-navy', pointStyle: 'circle' },
  { token: '--color-primary', pointStyle: 'rect' },
  { token: '--color-text-sub', pointStyle: 'triangle' },
];

const DRAW_MS = 1500;

// 선이 왼쪽 연도부터 차례로 그려지는 애니메이션 (점마다 시작 시간을 늦춤)
function drawAlongLine(pointCount) {
  const step = DRAW_MS / pointCount;
  const delay = (key) => (ctx) => {
    if (ctx.type !== 'data' || ctx[key]) return 0;
    ctx[key] = true;
    return ctx.index * step;
  };
  const previousY = (ctx) =>
    ctx.index === 0
      ? ctx.chart.scales.y.getPixelForValue(0)
      : ctx.chart.getDatasetMeta(ctx.datasetIndex).data[ctx.index - 1].getProps(['y'], true).y;
  return {
    x: { type: 'number', easing: 'linear', duration: step, from: NaN, delay: delay('xStarted') },
    y: { type: 'number', easing: 'linear', duration: step, from: previousY, delay: delay('yStarted') },
  };
}

// 고른 연도 자리에 세로 띠를 깔아 표시
const selectedYearBand = {
  id: 'selectedYearBand',
  beforeDatasetsDraw(chart, _args, { index, color }) {
    if (index < 0) return;
    const x = chart.scales.x.getPixelForValue(index);
    const { top, bottom } = chart.chartArea;
    chart.ctx.save();
    chart.ctx.fillStyle = color;
    chart.ctx.fillRect(x - 12, top, 24, bottom - top);
    chart.ctx.restore();
  },
};

// 합격률 추이: 시험 단계별 연도 꺾은선 (자료가 없는 해는 선을 끊음). 연도별 검정 현황에서 고른 연도를 강조
export default function PassRateTrendChart({ passRates, years, year }) {
  const [chartRef, chartShown] = useInView();
  const labels = [...years].sort((a, b) => a - b);
  const selectedIndex = labels.indexOf(year);
  const pointSize = (size) => (ctx) => (ctx.dataIndex === selectedIndex ? size + 3 : size);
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
        pointRadius: pointSize(3),
        pointHoverRadius: pointSize(4),
        clip: false,
      };
    }),
  };
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    animation: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? false : drawAlongLine(labels.length),
    plugins: {
      selectedYearBand: { index: selectedIndex, color: `${tokenColor('--color-brand-pink')}66` },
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
      <div className="qualification-card__head">
        <h2 className="qualification-card__title">합격률 추이</h2>
        {selectedIndex >= 0 && <p className="qualification-card__year">{year}년 강조</p>}
      </div>
      <div className="qualification-chart" ref={chartRef}>
        {chartShown && <Line data={data} options={options} plugins={[selectedYearBand]} />}
      </div>
    </section>
  );
}
