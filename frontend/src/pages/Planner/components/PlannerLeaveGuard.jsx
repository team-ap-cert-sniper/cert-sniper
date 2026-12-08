import { useCallback, useEffect, useMemo, useState } from 'react';
import { useBlocker } from 'react-router-dom';
import PopupModal from '@/components/common/PopupModal';
import { LeaveGuardContext } from '@/pages/Planner/leaveGuardContext';

/**
 * 플래너 화면 전체의 나가기 안내. 안쪽 화면이 useLeaveGuard로 '수정 중'을 알리면
 * 다른 메뉴 이동·뒤로가기·자격증 바꾸기는 나가기 팝업(고객센터·관리자와 같은 공통 PopupModal)으로,
 * 새로고침·탭 닫기는 브라우저 확인창으로 막는다
 */
export default function PlannerLeaveGuard({ children }) {
  const [guards, setGuards] = useState([]);
  // 화면 안에서 바꾸려다 막힌 동작 (자격증 바꾸기 등). 나가기를 누르면 실행
  const [pendingAction, setPendingAction] = useState(null);

  const register = useCallback((id, texts) => {
    setGuards((list) => [...list.filter((guard) => guard.id !== id), { id, ...texts }]);
    return () => setGuards((list) => list.filter((guard) => guard.id !== id));
  }, []);

  const active = guards.length > 0;
  const confirmLeave = useCallback((action) => (active ? setPendingAction(() => action) : action()), [active]);
  const value = useMemo(() => ({ register, confirmLeave }), [register, confirmLeave]);

  // 같은 플래너 주소 안에서 바뀌는 것(넘겨받은 값 지우기 등)은 막지 않는다
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => active && currentLocation.pathname !== nextLocation.pathname,
  );

  useEffect(() => {
    if (!active) return undefined;
    const warn = (event) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [active]);

  // 막힌 사이에 수정 중인 곳이 없어졌으면(저장 등) 그대로 이동
  useEffect(() => {
    if (blocker.state === 'blocked' && !active) blocker.proceed();
  }, [blocker, active]);

  // 가장 나중에 수정을 시작한 곳의 문구를 보여 준다
  const shown = guards[guards.length - 1];
  const blocked = blocker.state === 'blocked';

  const leave = () => {
    if (blocked) blocker.proceed();
    if (pendingAction) {
      setPendingAction(null);
      pendingAction();
    }
  };
  const stay = () => {
    if (blocked) blocker.reset();
    setPendingAction(null);
  };

  return (
    <LeaveGuardContext.Provider value={value}>
      {children}
      {(blocked || pendingAction) && shown && (
        <PopupModal
          icon={null}
          title={shown.title}
          message={shown.message}
          onClose={stay}
          buttons={[
            { text: '나가기', variant: 'secondary', onClick: leave },
            { text: '계속 수정하기', variant: 'primary', onClick: stay },
          ]}
        />
      )}
    </LeaveGuardContext.Provider>
  );
}
