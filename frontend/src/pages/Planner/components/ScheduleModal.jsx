import { useRef, useState } from 'react';
import {
  createBar,
  createMilestone,
  createPersonalSchedule,
  deleteBar,
  deleteMilestone,
  updateBar,
  updateMilestone,
  updatePersonalSchedule,
} from '@/api/plannerApi';
import { addTargetExam, updateTargetExam } from '@/api/targetExamApi';
import PopupModal from '@/components/common/PopupModal';
import useDebounce from '@/hooks/useDebounce';
import useOptions from '@/hooks/useOptions';
import ExamRoundPicker from '@/pages/Planner/components/ExamRoundPicker';
import { CheckIcon, DeleteIcon, EditIcon } from '@/pages/Planner/components/PlannerIcons';
import useLeaveGuard from '@/pages/Planner/leaveGuardContext';
import { MAX_PERSONAL_LANES, maxOverlap } from '@/pages/Planner/personalLanes';
import { PLANNER_COLORS } from '@/pages/Planner/plannerColors';
import { addDays, monthDay } from '@/pages/Planner/plannerDate';

const COLORS = PLANNER_COLORS;
/** 당일 일정은 일정바 이름을 받지 않고 이 이름으로 저장 (타임라인에서 한 줄로 모임) */
const SINGLE_DAY_TITLE = '당일 일정';
/** 일정명 · 세부 일정 최대 글자 수 (서버 BarRequest · MilestoneRequest와 같음) */
const MAX_TITLE = 30;
const MAX_MILESTONE = 50;
const MAX_SUBJECTS = 5;
/** 세부 일정은 하루에 이만큼까지 (기간 전체가 아니라 날짜마다 따로 센다) */
const MAX_MILESTONES_PER_DAY = 3;
/** 개인 일정 이름 최대 길이 (서버와 같음) */
const MAX_NAME = 20;

let keySeq = 0;
const newKey = () => `new-${(keySeq += 1)}`;

const toCard = (bar) => ({
  key: `bar-${bar.id}`,
  id: bar.id,
  title: bar.title,
  start: bar.start_date,
  end: bar.end_date,
  single: bar.is_single_day,
  // AI 일정의 공부하지 않는 날(휴식 표시)은 화면에 보이지 않게 두고 그대로 유지
  milestones: bar.milestones
    .filter((milestone) => !milestone.is_rest)
    .map((milestone) => ({
      key: `ms-${milestone.id}`,
      id: milestone.id,
      date: milestone.point_date,
      content: milestone.content,
    })),
  restCount: bar.milestones.filter((milestone) => milestone.is_rest).length,
  editing: false,
});

const emptyCard = () => ({
  key: newKey(),
  id: null,
  title: '',
  start: '',
  end: '',
  single: false,
  milestones: [],
  restCount: 0,
  editing: true,
});

/** 저장할 때 서버로 보낼 일정바 값 */
const barValues = (card) =>
  card.single
    ? { title: SINGLE_DAY_TITLE, start: card.start, end: card.start, single: true }
    : { title: card.title.trim(), start: card.start, end: card.end, single: false };

/** 바뀐 내용이 있는지 비교할 때 쓰는 일정바 목록 요약 (수정 중 표시·열고 닫기는 빼고) */
const cardsSnapshot = (cards) =>
  JSON.stringify(
    cards.map((card) => [
      card.id,
      card.title,
      card.start,
      card.end,
      card.single,
      card.milestones.map((ms) => [ms.id, ms.date, ms.content]),
    ]),
  );

/** 기간 밖으로 나간 세부 일정 (기간을 줄이거나 옮기면 저장할 때 지워진다). 당일 일정·날짜를 아직 안 고른 카드는 해당 없음 */
const outsideMilestones = (card) =>
  card.single || !card.start || !card.end
    ? []
    : card.milestones.filter((ms) => ms.date && (ms.date < card.start || ms.date > card.end));

/** 날짜별 세부 일정 개수 (당일 일정은 모두 그 날짜로 센다) */
const countByDate = (card) => {
  const counts = new Map();
  for (const ms of card.milestones) {
    const date = card.single ? card.start : ms.date;
    if (date) counts.set(date, (counts.get(date) ?? 0) + 1);
  }
  return counts;
};

/** 세부 일정을 더 넣을 수 있는 첫 날짜 (기간 안에서 하루 한도가 남은 날), 없으면 null */
const firstOpenDate = (card) => {
  const end = card.single ? card.start : card.end;
  if (!card.start || !end) return null;
  const counts = countByDate(card);
  for (let date = card.start; date <= end; date = addDays(date, 1)) {
    if ((counts.get(date) ?? 0) < MAX_MILESTONES_PER_DAY) return date;
  }
  return null;
};

/**
 * 같은 자격증 안에서 기간이 겹치는 일정바 찾기 (당일 일정 포함). 다른 자격증끼리는 겹쳐도 된다
 * 겹치면 안내 문구, 없으면 null (개인 일정은 겹쳐도 되고 tooManyOverlaps로 층 수만 본다)
 */
function findOverlap(cards) {
  const ranges = cards
    .map((card) => ({ ...barValues(card), card }))
    .filter((range) => range.start && range.end)
    .sort((a, b) => a.start.localeCompare(b.start));
  for (let i = 1; i < ranges.length; i += 1) {
    const prev = ranges[i - 1];
    const next = ranges[i];
    if (next.start <= prev.end) {
      const label = (range) =>
        `'${range.single ? '당일 일정' : range.title || '이름 없는 일정'}'(${monthDay(range.start)}${range.single ? '' : ` ~ ${monthDay(range.end)}`})`;
      return `${label(prev)}과 ${label(next)}의 날짜가 겹칩니다. 같은 일정 안에서는 기간이 겹칠 수 없어요.`;
    }
  }
  return null;
}

/** 개인 일정: 같은 날 겹친 일정바가 5개(타임라인 5층)를 넘으면 안내 문구, 아니면 null */
function tooManyOverlaps(cards) {
  const ranges = cards.map(barValues).filter((range) => range.start && range.end);
  const { count, date } = maxOverlap(ranges);
  if (count <= MAX_PERSONAL_LANES) return null;
  return `${monthDay(date)}에 일정이 ${count}개 겹칩니다. 개인 일정은 같은 날 ${MAX_PERSONAL_LANES}개까지 겹칠 수 있어요.`;
}

/** 입력 검사: 문제가 있으면 안내 문구, 없으면 null */
function validate(cards, personal, originalSubjectCount, originalDayCounts) {
  const subjects = new Set(cards.map((card) => barValues(card).title));
  // 과목이 늘어날 때만 막는다 (예전 데이터로 이미 5개를 넘었어도 고치기·지우기는 되게)
  if (!personal && subjects.size > MAX_SUBJECTS && subjects.size > originalSubjectCount) {
    return `학습 과목은 최대 ${MAX_SUBJECTS}개까지 만들 수 있습니다.`;
  }

  for (const card of cards) {
    const { title, start, end, single } = barValues(card);
    const name = single ? '당일 일정' : `'${title || '이름 없는 일정'}'`;
    if (!single && !title) return '일정명을 입력해 주세요.';
    if (title.length > MAX_TITLE) return `${name}의 일정명은 ${MAX_TITLE}자까지 쓸 수 있습니다.`;
    if (!start || !end) return `${name}의 ${single ? '날짜' : '시작일과 종료일'}을 선택해 주세요.`;
    if (end < start) return `${name}의 종료일이 시작일보다 빠릅니다.`;
    if (single && card.milestones.length === 0) return '당일 일정에 할 일을 하나 이상 적어 주세요.';
    for (const milestone of card.milestones) {
      const date = single ? start : milestone.date;
      if (!milestone.content.trim()) return `${name}의 비어 있는 세부 일정을 채우거나 지워 주세요.`;
      if (milestone.content.trim().length > MAX_MILESTONE) {
        return `${name}의 세부 일정은 ${MAX_MILESTONE}자까지 쓸 수 있습니다.`;
      }
      if (!date) return `${name}의 세부 일정 날짜를 선택해 주세요.`;
      if (date < start || date > end) return `${name}의 세부 일정 날짜가 기간 밖입니다.`;
    }
    // 하루 한도는 그날 개수가 늘어날 때만 막는다 (예전 규칙으로 이미 넘었어도 고치기·지우기는 되게)
    for (const [date, count] of countByDate(card)) {
      const before = originalDayCounts.get(`${card.id}|${date}`) ?? 0;
      if (count > MAX_MILESTONES_PER_DAY && count > before) {
        return `${name}의 ${monthDay(date)} 세부 일정은 하루 ${MAX_MILESTONES_PER_DAY}개까지 만들 수 있습니다.`;
      }
    }
  }
  return personal ? tooManyOverlaps(cards) : findOverlap(cards);
}

/**
 * 일정바 관리 창 (CF-04-06~11). 일정바 전체를 카드로 보여 주고 한 번에 저장한다.
 * - 목표 자격증: targetExam을 넘긴다 (맨 위에 자격증·시험 날짜·색)
 * - 개인 일정: targetExam 없이 personalSchedule(없으면 저장할 때 새로 만든다)을 넘긴다 (맨 위에 일정 이름·색)
 * bars: 그 일정의 일정바, usedColors: 이미 쓰는 색 (대문자)
 */
export default function ScheduleModal({
  targetExam,
  adding = false,
  existingJmcds = [],
  personalSchedule,
  bars,
  usedColors,
  onClose,
  onSaved,
}) {
  // 세 가지 모드: 목표 자격증 수정(targetExam) · 목표 자격증 추가(adding) · 개인 일정(둘 다 없음)
  const personal = !targetExam && !adding;
  const originalColor = adding ? null : personal ? personalSchedule?.display_color : targetExam.display_color;
  const [picked, setPicked] = useState(null); // 추가할 자격증 { jmcd, jmfldnm }
  const [keyword, setKeyword] = useState('');
  const debouncedKeyword = useDebounce(keyword.trim(), 300);
  const searchResults = useOptions(
    'qualifications',
    adding && !picked && debouncedKeyword ? { query: debouncedKeyword, limit: 8 } : null,
  );
  const [round, setRound] = useState({ scheduleId: '', examDate: '' });
  // 목표 자격증 수정: '변경'을 눌러야 회차 고르는 칸이 나온다 (안 고르면 지금 시험일 그대로)
  const [changingDate, setChangingDate] = useState(false);
  // 회차만 고르고 시험일을 안 골랐을 때: 아래 안내 대신 시험 날짜 칸 바로 옆에 띄운다 (스크롤 안 해도 보이게)
  const [roundError, setRoundError] = useState(false);
  const changeRound = (value) => {
    setRound(value);
    setRoundError(false);
  };
  const [cards, setCards] = useState(() =>
    [...bars].sort((a, b) => a.start_date.localeCompare(b.start_date) || a.id - b.id).map(toCard),
  );
  const [removedIds, setRemovedIds] = useState([]);
  // 색은 정해 둔 8색 중에서만. 예전 색(8색에 없는 색)으로 저장돼 있으면 안 쓰는 첫 색을 골라 두고, 저장하면 그 색으로 바뀐다
  const [color, setColor] = useState(() =>
    originalColor && COLORS.includes(originalColor.toUpperCase())
      ? originalColor
      : (COLORS.find((choice) => !usedColors.has(choice)) ?? COLORS[0]),
  );
  const [name, setName] = useState(personalSchedule?.name ?? '개인 일정');
  const [removing, setRemoving] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);
  const cardRefs = useRef(new Map());
  const bodyRef = useRef(null);
  // 기간을 줄여 지워질 세부 일정 수 (저장 전에 확인 팝업) · 저장 안 하고 닫을 때 나가기 팝업
  const [trimming, setTrimming] = useState(null);
  const [leaving, setLeaving] = useState(false);

  // 처음 열었을 때와 비교해서 바뀐 내용이 있으면 닫기·다른 메뉴 이동 전에 나가기 안내
  const [initialCards] = useState(() => cardsSnapshot(cards));
  const [initialColor] = useState(color);
  const dirty = adding
    ? Boolean(picked || keyword.trim() || round.scheduleId || cards.length > 0)
    : removedIds.length > 0 ||
      (changingDate && round.scheduleId !== '') ||
      color !== initialColor ||
      (personal && name !== (personalSchedule?.name ?? '개인 일정')) ||
      cardsSnapshot(cards) !== initialCards;
  const leaveTitle = adding ? '추가 중인 일정이 있어요' : '수정 중인 일정이 있어요';
  const leaveMessage = `지금 나가면 ${adding ? '입력한' : '수정한'} 내용이 저장되지 않습니다. 정말 나가시겠습니까?`;
  useLeaveGuard(dirty && !saving && !failed, leaveTitle, leaveMessage);
  const requestClose = () => (dirty ? setLeaving(true) : onClose());

  const changeCard = (key, patch) =>
    setCards((list) => list.map((card) => (card.key === key ? { ...card, ...patch } : card)));
  const changeMilestone = (cardKey, msKey, patch) =>
    setCards((list) =>
      list.map((card) =>
        card.key === cardKey
          ? { ...card, milestones: card.milestones.map((ms) => (ms.key === msKey ? { ...ms, ...patch } : ms)) }
          : card,
      ),
    );
  // 자격증 일정: 앞 일정바가 끝난 다음 날부터 시작할 수 있다 (개인 일정은 겹쳐도 되어서 제한 없음)
  const minStart = (index) => {
    if (personal || index === 0) return '';
    const prevEnd = barValues(cards[index - 1]).end;
    return prevEnd ? addDays(prevEnd, 1) : '';
  };
  // 시작일을 고르면 종료일이 비었거나 시작일보다 빠를 때 시작일로 맞춘다
  const changeStart = (card, index, value) => {
    const min = minStart(index);
    const start = value && min && value < min ? min : value;
    changeCard(card.key, { start, end: !card.end || (start && card.end < start) ? start : card.end });
  };
  // 종료일은 시작일보다 빠를 수 없다 (직접 입력해도 시작일로 맞춤)
  const changeEnd = (card, value) =>
    changeCard(card.key, { end: value && card.start && value < card.start ? card.start : value });
  // 당일 일정을 체크하면 할 일 입력칸이 바로 보이게 빈 칸 하나를 넣어 둔다
  const changeSingle = (card, single) =>
    changeCard(card.key, {
      single,
      milestones:
        single && card.milestones.length === 0
          ? [{ key: newKey(), id: null, date: card.start, content: '' }]
          : card.milestones,
    });
  // 새 일정바는 마지막 일정바가 끝난 다음 날로 시작일·종료일을 채워 둔다
  const addCard = () =>
    setCards((list) => {
      const lastEnd = list.length > 0 ? barValues(list[list.length - 1]).end : '';
      const start = lastEnd ? addDays(lastEnd, 1) : '';
      return [...list, { ...emptyCard(), start, end: start }];
    });
  // 새 세부 일정은 하루 한도가 남은 첫 날짜로 넣는다
  const addMilestone = (card) =>
    changeCard(card.key, {
      milestones: [
        ...card.milestones,
        { key: newKey(), id: null, date: firstOpenDate(card) ?? card.start, content: '' },
      ],
    });
  const removeMilestone = (card, msKey) =>
    changeCard(card.key, { milestones: card.milestones.filter((ms) => ms.key !== msKey) });

  const confirmRemoveCard = () => {
    const card = removing;
    setRemoving(null);
    if (card.id) setRemovedIds((ids) => [...ids, card.id]);
    setCards((list) => list.filter((item) => item.key !== card.key));
  };

  /** 바뀐 것만 서버에 반영: 지운 일정바 → 수정·추가 → 세부 일정 → 색 */
  const save = async (list = cards) => {
    const nameError = personal && (!name.trim() ? '일정 이름을 입력해 주세요.' : null);
    const addError =
      adding &&
      (!picked
        ? '추가할 자격증을 검색해서 골라 주세요.'
        : existingJmcds.includes(picked.jmcd)
          ? '이미 목표로 추가한 자격증입니다.'
          : null);
    const roundMissingDate = (adding || (targetExam && changingDate)) && round.scheduleId && !round.examDate;
    const originalSubjectCount = new Set(bars.map((bar) => (bar.is_single_day ? SINGLE_DAY_TITLE : bar.title))).size;
    // 기간 밖으로 나간 세부 일정은 지우고 검사 → 지울 게 있으면 먼저 확인 팝업
    const trimmed = list.map((card) => {
      const outside = outsideMilestones(card);
      return outside.length ? { ...card, milestones: card.milestones.filter((ms) => !outside.includes(ms)) } : card;
    });
    const trimCount = list.reduce((sum, card) => sum + outsideMilestones(card).length, 0);
    const originalDayCounts = new Map();
    for (const bar of bars) {
      for (const ms of bar.milestones) {
        if (ms.is_rest) continue;
        const key = `${bar.id}|${ms.point_date}`;
        originalDayCounts.set(key, (originalDayCounts.get(key) ?? 0) + 1);
      }
    }
    const error = nameError || addError || validate(trimmed, personal, originalSubjectCount, originalDayCounts);
    if (error) {
      setMessage(error);
      return;
    }
    if (roundMissingDate) {
      setMessage('');
      setRoundError(true);
      return;
    }
    if (trimCount > 0) {
      setMessage('');
      setTrimming({ count: trimCount, cards: trimmed });
      return;
    }
    setSaving(true);
    setMessage('');
    const original = new Map(bars.map((bar) => [bar.id, toCard(bar)]));
    // 서버에 하나라도 저장됐는지. 첫 요청부터 실패했으면(예: 다른 일정과 같은 색) 아무것도 안 바뀌었으니 고쳐서 바로 다시 저장할 수 있다
    let savedAny = false;
    const step = async (request) => {
      const result = await request;
      savedAny = true;
      return result;
    };
    try {
      // 목표 자격증 추가: 일정바를 붙이려면 목표 자격증이 먼저 있어야 한다
      let examId = targetExam?.id ?? null;
      if (adding) {
        const created = await step(
          addTargetExam({
            jmcd: picked.jmcd,
            exam_schedule_id: round.scheduleId ? Number(round.scheduleId) : null,
            exam_date: round.examDate || null,
            display_color: color,
          }),
        );
        examId = created.id;
      }

      // 목표 자격증 수정: 시험일·색이 바뀌었으면 맨 먼저 저장 (지난 시험·색 중복이면 일정바를 건드리기 전에 멈춘다)
      if (targetExam) {
        const examChanged =
          changingDate &&
          round.scheduleId !== '' &&
          (Number(round.scheduleId) !== targetExam.exam_schedule_id || round.examDate !== targetExam.exam_date);
        const colorChanged = color.toUpperCase() !== targetExam.display_color.toUpperCase();
        if (examChanged || colorChanged) {
          await step(
            updateTargetExam(targetExam.id, {
              jmcd: targetExam.jmcd,
              exam_schedule_id: examChanged ? Number(round.scheduleId) : targetExam.exam_schedule_id,
              exam_date: examChanged ? round.examDate : targetExam.exam_date,
              display_color: color,
            }),
          );
        }
      }

      // 개인 일정: 일정바를 붙이려면 개인 일정이 먼저 있어야 한다
      let personalId = personalSchedule?.id ?? null;
      if (personal) {
        const scheduleRequest = { name: name.trim(), display_color: color };
        if (!personalId) {
          personalId = (await step(createPersonalSchedule(scheduleRequest))).id;
        } else if (
          scheduleRequest.name !== personalSchedule.name ||
          color.toUpperCase() !== personalSchedule.display_color.toUpperCase()
        ) {
          await step(updatePersonalSchedule(personalId, scheduleRequest));
        }
      }

      for (const id of removedIds) await step(deleteBar(id));

      for (const card of list) {
        const { title, start, end, single } = barValues(card);
        const request = {
          target_exam_id: personal ? null : examId,
          personal_schedule_id: personal ? personalId : null,
          title,
          start_date: start,
          end_date: end,
          is_single_day: single,
        };
        let barId = card.id;
        const before = original.get(card.id);
        if (!barId) {
          barId = (await step(createBar(request))).id;
        } else {
          const prev = barValues(before);
          if (prev.title !== title || prev.start !== start || prev.end !== end || prev.single !== single) {
            await step(updateBar(barId, request));
          }
        }

        const beforeMilestones = new Map((before?.milestones ?? []).map((ms) => [ms.id, ms]));
        const keptIds = new Set(card.milestones.map((ms) => ms.id).filter(Boolean));
        for (const ms of before?.milestones ?? []) {
          // 기간을 줄이면 서버가 기간 밖 세부 일정을 이미 지웠을 수 있어 실패해도 넘어간다
          if (!keptIds.has(ms.id)) await deleteMilestone(ms.id).catch(() => {});
        }
        for (const ms of card.milestones) {
          const milestoneRequest = { point_date: single ? start : ms.date, content: ms.content.trim(), is_rest: false };
          const prev = beforeMilestones.get(ms.id);
          if (!ms.id) await step(createMilestone(barId, milestoneRequest));
          else if (prev.date !== milestoneRequest.point_date || prev.content !== milestoneRequest.content) {
            await step(updateMilestone(ms.id, milestoneRequest));
          }
        }
      }

      onSaved(examId);
    } catch (e) {
      // 첫 요청부터 실패: 바뀐 게 없으니 안내만 하고 고쳐서 다시 저장할 수 있게 둔다 (예: 색 중복 → 다른 색 골라 저장)
      if (!savedAny) {
        setMessage(e.response?.data?.message ?? '저장하지 못했습니다. 다시 시도해 주세요.');
        setSaving(false);
        return;
      }
      // 중간에 실패하면 앞부분은 이미 저장됐을 수 있다 → 다시 저장하지 않게 막고, 닫을 때 새로 불러온다
      setMessage(
        `${e.response?.data?.message ?? '저장하지 못했습니다.'} 일부만 저장되었을 수 있으니 창을 닫고 다시 확인해 주세요.`,
      );
      setFailed(true);
      setSaving(false);
    }
  };

  return (
    <div
      className="modal-backdrop schedule-modal__backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={adding ? '목표 자격증 추가' : personal ? '개인 일정 관리' : '일정바 관리'}
    >
      {/* 추가·회차 변경 중에는 검색 결과·회차 목록이 창 아래로 잘리지 않게 창을 조금 높게 */}
      <div className={`schedule-modal${adding || changingDate ? ' is-tall' : ''}`}>
        <div className="schedule-modal__top">
          {adding ? (
            <>
              {picked ? (
                <div className="schedule-modal__exam schedule-modal__picked">
                  {picked.jmfldnm}
                  <button
                    type="button"
                    className="schedule-modal__change"
                    onClick={() => {
                      setPicked(null);
                      changeRound({ scheduleId: '', examDate: '' });
                    }}
                  >
                    변경
                  </button>
                </div>
              ) : (
                <div className="schedule-modal__search">
                  <input
                    className="schedule-modal__exam schedule-modal__name"
                    value={keyword}
                    placeholder="추가할 자격증 검색"
                    aria-label="추가할 자격증 검색"
                    onChange={(event) => setKeyword(event.target.value)}
                  />
                  {debouncedKeyword && (
                    <ul className="schedule-modal__results">
                      {searchResults === null && <li className="schedule-modal__result-hint">찾는 중입니다.</li>}
                      {searchResults?.length === 0 && (
                        <li className="schedule-modal__result-hint">검색 결과가 없습니다.</li>
                      )}
                      {searchResults?.map((item) => (
                        <li key={item.jmcd}>
                          <button
                            type="button"
                            disabled={existingJmcds.includes(item.jmcd)}
                            onClick={() => {
                              setPicked({ jmcd: item.jmcd, jmfldnm: item.jmfldnm });
                              setKeyword('');
                            }}
                          >
                            {item.jmfldnm}
                            <small>
                              {existingJmcds.includes(item.jmcd)
                                ? '이미 목표'
                                : [item.qualgbnm, item.grade_level].filter(Boolean).join(' · ')}
                            </small>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
              <div className="schedule-modal__field">
                <span className="schedule-modal__label">시험 날짜 선택</span>
                {picked ? (
                  <ExamRoundPicker jmcd={picked.jmcd} value={round} onChange={changeRound} missingDate={roundError} />
                ) : (
                  <span className="schedule-modal__date">자격증을 먼저 골라 주세요</span>
                )}
              </div>
            </>
          ) : personal ? (
            <label className="schedule-modal__field">
              <span className="schedule-modal__label">일정 이름</span>
              <input
                className="schedule-modal__exam schedule-modal__name"
                value={name}
                maxLength={MAX_NAME}
                placeholder="일정 이름을 입력하세요"
                onChange={(event) => setName(event.target.value)}
              />
            </label>
          ) : (
            <>
              <div className="schedule-modal__exam">{targetExam.jmfldnm}</div>
              <div className="schedule-modal__field">
                <span className="schedule-modal__label">시험 날짜</span>
                {changingDate ? (
                  <>
                    <ExamRoundPicker
                      jmcd={targetExam.jmcd}
                      value={round}
                      onChange={changeRound}
                      missingDate={roundError}
                    />
                    <button
                      type="button"
                      className="schedule-modal__date-toggle"
                      onClick={() => {
                        setChangingDate(false);
                        changeRound({ scheduleId: '', examDate: '' });
                      }}
                    >
                      변경 취소
                    </button>
                  </>
                ) : (
                  <>
                    <span className="schedule-modal__date">{targetExam.exam_date?.replaceAll('-', '/') ?? '미정'}</span>
                    <button type="button" className="schedule-modal__date-toggle" onClick={() => setChangingDate(true)}>
                      변경
                    </button>
                  </>
                )}
              </div>
            </>
          )}
          <div className="schedule-modal__field">
            <span className="schedule-modal__chip">색상 선택</span>
            <div className="schedule-modal__colors" role="radiogroup" aria-label="일정 색상">
              {COLORS.map((choice) => {
                const taken = usedColors.has(choice.toUpperCase()) && choice.toUpperCase() !== color.toUpperCase();
                return (
                  <button
                    key={choice}
                    type="button"
                    role="radio"
                    aria-checked={choice.toUpperCase() === color.toUpperCase()}
                    aria-label={taken ? `${choice} (다른 일정에서 사용 중)` : choice}
                    className={`schedule-modal__color${choice.toUpperCase() === color.toUpperCase() ? ' is-selected' : ''}`}
                    style={{ background: choice }}
                    disabled={taken}
                    onClick={() => setColor(choice)}
                  />
                );
              })}
            </div>
          </div>
        </div>

        <div className="schedule-modal__body" ref={bodyRef}>
          <h2 className="schedule-modal__title">일정바 관리</h2>

          <div className="schedule-modal__cards">
            {cards.map((card, index) => (
              <div
                key={card.key}
                ref={(node) => (node ? cardRefs.current.set(card.key, node) : cardRefs.current.delete(card.key))}
                className={`schedule-card${card.editing ? ' is-editing' : ''}`}
              >
                {card.single ? (
                  <p className="schedule-card__name">일정</p>
                ) : (
                  <label className="schedule-card__name-row">
                    <span className="schedule-card__name">일정명 :</span>
                    <input
                      className="schedule-card__input"
                      value={card.title}
                      maxLength={MAX_TITLE}
                      placeholder="일정을 입력하세요."
                      disabled={!card.editing}
                      onChange={(event) => changeCard(card.key, { title: event.target.value })}
                    />
                    {card.editing && (
                      <span className={`schedule-card__count${card.title.length > MAX_TITLE ? ' is-over' : ''}`}>
                        {card.title.length}/{MAX_TITLE}
                      </span>
                    )}
                  </label>
                )}

                <ul className="schedule-card__milestones">
                  {card.milestones.map((ms) => (
                    <li key={ms.key} className="schedule-card__milestone">
                      <span aria-hidden="true">·</span>
                      <input
                        className="schedule-card__milestone-text"
                        value={ms.content}
                        maxLength={MAX_MILESTONE}
                        placeholder="일정을 입력하세요."
                        disabled={!card.editing}
                        onChange={(event) => changeMilestone(card.key, ms.key, { content: event.target.value })}
                      />
                      {card.editing && (
                        <span className={`schedule-card__count${ms.content.length > MAX_MILESTONE ? ' is-over' : ''}`}>
                          {ms.content.length}/{MAX_MILESTONE}
                        </span>
                      )}
                      {!card.single && (
                        <input
                          type="date"
                          className="schedule-card__date"
                          value={ms.date}
                          min={card.start || undefined}
                          max={card.end || undefined}
                          disabled={!card.editing}
                          onChange={(event) => changeMilestone(card.key, ms.key, { date: event.target.value })}
                        />
                      )}
                      {card.editing && (
                        <button
                          type="button"
                          className="schedule-card__remove"
                          onClick={() => removeMilestone(card, ms.key)}
                          aria-label="세부 일정 삭제"
                        >
                          ✕
                        </button>
                      )}
                    </li>
                  ))}
                  {card.milestones.length === 0 && !card.editing && (
                    <li className="schedule-card__hint">세부 일정이 없어요.</li>
                  )}
                </ul>
                {card.editing && (
                  // 세부 일정 날짜는 기간 안에서만 고르므로, 날짜를 먼저 골라야 추가할 수 있다
                  <button
                    type="button"
                    className="schedule-card__add-milestone"
                    disabled={!card.start || (!card.single && !card.end) || !firstOpenDate(card)}
                    title={
                      !card.start || (!card.single && !card.end)
                        ? '날짜를 먼저 선택해 주세요'
                        : !firstOpenDate(card)
                          ? `모든 날짜에 세부 일정이 ${MAX_MILESTONES_PER_DAY}개씩 있어요`
                          : undefined
                    }
                    onClick={() => addMilestone(card)}
                  >
                    + 세부 일정 추가
                  </button>
                )}
                {card.restCount > 0 && (
                  <p className="schedule-card__hint">공부하지 않는 날 {card.restCount}일은 그대로 유지됩니다.</p>
                )}

                <div className="schedule-card__footer">
                  <label className="schedule-card__field">
                    <span>{card.single ? '날짜' : '시작일'}</span>
                    <input
                      type="date"
                      className="schedule-card__date"
                      value={card.start}
                      min={minStart(index) || undefined}
                      disabled={!card.editing}
                      onChange={(event) => changeStart(card, index, event.target.value)}
                    />
                  </label>
                  {!card.single && (
                    <label className="schedule-card__field">
                      <span>종료일</span>
                      <input
                        type="date"
                        className="schedule-card__date"
                        value={card.end}
                        min={card.start || undefined}
                        disabled={!card.editing}
                        onChange={(event) => changeEnd(card, event.target.value)}
                      />
                    </label>
                  )}
                  <label className="schedule-card__check">
                    <input
                      type="checkbox"
                      checked={card.single}
                      disabled={!card.editing}
                      onChange={(event) => changeSingle(card, event.target.checked)}
                    />
                    당일 일정
                  </label>
                  <button
                    type="button"
                    className="schedule-card__icon"
                    onClick={() => changeCard(card.key, { editing: !card.editing })}
                    aria-label={card.editing ? '수정 마치기' : '수정'}
                    title={card.editing ? '수정 마치기' : '수정'}
                  >
                    {card.editing ? <CheckIcon /> : <EditIcon />}
                  </button>
                  <button
                    type="button"
                    className="schedule-card__icon schedule-card__icon--delete"
                    onClick={() => setRemoving(card)}
                    aria-label="일정바 삭제"
                    title="삭제"
                  >
                    <DeleteIcon />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <button type="button" className="schedule-modal__add" onClick={addCard}>
            + 일정바 추가하기
          </button>

          {message && <p className="schedule-modal__message">{message}</p>}
        </div>

        <div className="schedule-modal__actions">
          <button
            type="button"
            className="schedule-modal__button is-primary"
            onClick={() => save()}
            disabled={saving || failed}
          >
            {saving ? '저장 중' : '저장'}
          </button>
          <button
            type="button"
            className="schedule-modal__button"
            onClick={failed ? onSaved : requestClose}
            disabled={saving}
          >
            취소
          </button>
        </div>
      </div>

      {removing && (
        <PopupModal
          icon={null}
          title="이 일정바를 삭제할까요?"
          message="저장을 누르면 세부 일정까지 함께 삭제됩니다."
          onClose={() => setRemoving(null)}
          buttons={[
            { text: '취소', variant: 'secondary', onClick: () => setRemoving(null) },
            { text: '삭제', variant: 'primary', onClick: confirmRemoveCard },
          ]}
        />
      )}

      {trimming && (
        <PopupModal
          icon={null}
          title={`세부 일정 ${trimming.count}개가 삭제됩니다`}
          message="기간이 바뀌어 기간 밖에 있는 세부 일정이 지워집니다. 그래도 저장할까요?"
          onClose={() => setTrimming(null)}
          buttons={[
            { text: '취소', variant: 'secondary', onClick: () => setTrimming(null) },
            {
              text: '저장',
              variant: 'primary',
              onClick: () => {
                const trimmed = trimming.cards;
                setTrimming(null);
                setCards(trimmed);
                save(trimmed);
              },
            },
          ]}
        />
      )}

      {leaving && (
        <PopupModal
          icon={null}
          title={leaveTitle}
          message={leaveMessage}
          onClose={() => setLeaving(false)}
          buttons={[
            { text: '나가기', variant: 'secondary', onClick: onClose },
            { text: '계속 수정하기', variant: 'primary', onClick: () => setLeaving(false) },
          ]}
        />
      )}
    </div>
  );
}
