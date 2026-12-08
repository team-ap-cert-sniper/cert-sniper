import { toDateString } from '@/utils/date';

/** 플래너 타임라인에 한 번에 보여 주는 날 수 (1주, 일요일 시작) */
export const VIEW_DAYS = 7;

/** 'YYYY-MM-DD'를 그 날 0시 Date로 (시간대 때문에 하루 밀리지 않게) */
const toLocalDate = (dateString) => {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(year, month - 1, day);
};

export const addDays = (dateString, days) => {
  const date = toLocalDate(dateString);
  date.setDate(date.getDate() + days);
  return toDateString(date);
};

/** b - a (일) */
export const diffDays = (a, b) => Math.round((toLocalDate(b) - toLocalDate(a)) / 86400000);

/** 그 주의 일요일 (작은 캘린더와 같이 일요일 시작) */
export const weekStart = (dateString) => addDays(dateString, -toLocalDate(dateString).getDay());

export const todayString = () => toDateString(new Date());

/** 'MM/DD' */
export const monthDay = (dateString) => `${dateString.slice(5, 7)}/${dateString.slice(8, 10)}`;

export const weekdayOf = (dateString) => toLocalDate(dateString).getDay();
