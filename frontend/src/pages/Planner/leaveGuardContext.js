import { createContext, useContext, useEffect, useId } from 'react';

/**
 * 플래너 안에서 수정 중인 곳(일정바 관리 창·메모)을 모아 두는 곳. PlannerLeaveGuard가 값을 넣어 준다
 * { register(id, { title, message }) → 해제 함수, confirmLeave(action) }
 */
export const LeaveGuardContext = createContext(null);

/**
 * 수정 중(dirty)이면 다른 메뉴로 이동·뒤로가기 때 나가기 안내 팝업을, 새로고침·탭 닫기 때 브라우저 확인창을 띄운다
 * (라우터는 막는 곳을 한 번에 하나만 둘 수 있어서, 각 화면이 직접 막지 않고 PlannerLeaveGuard 한 곳에 알린다)
 */
export default function useLeaveGuard(dirty, title, message) {
  const register = useContext(LeaveGuardContext)?.register;
  const id = useId();
  useEffect(() => {
    if (!dirty || !register) return undefined;
    return register(id, { title, message });
  }, [dirty, register, id, title, message]);
}

/** 화면 안에서 다른 것으로 바꿀 때(예: 자격증 바꾸기) 쓰는 확인: 수정 중인 곳이 있으면 나가기 안내 후 action, 없으면 바로 action */
export function useConfirmLeave() {
  return useContext(LeaveGuardContext)?.confirmLeave ?? ((action) => action());
}
