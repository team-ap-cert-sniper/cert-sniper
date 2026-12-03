// 서식 입력 칸 공용 도구 (플래너 메모 · 합격수기 본문). 서버 HtmlSanitizer가 b·i·u·ul·ol·li·p·br를 허용함

/** 맥이면 ⌘, 윈도우·그 밖이면 Ctrl 로 단축키를 받는다 */
const IS_MAC =
  typeof navigator !== 'undefined' &&
  /mac|iphone|ipad/i.test(navigator.userAgentData?.platform ?? navigator.platform ?? '');

/**
 * 서식 도구. code·shift: 단축키 (맥 ⌘ / 윈도우 Ctrl + 키, 목록은 Shift도 같이 — 구글 문서와 같은 키).
 * 한글 입력 중에도 되도록 글자가 아니라 키 자리(event.code)로 받는다
 */
export const TOOLS = [
  { command: 'bold', label: 'B', title: '굵게', code: 'KeyB', key: 'B', shift: false },
  { command: 'italic', label: 'I', title: '기울임', code: 'KeyI', key: 'I', shift: false },
  { command: 'underline', label: 'U', title: '밑줄', code: 'KeyU', key: 'U', shift: false },
  { command: 'insertUnorderedList', label: '•', title: '글머리 기호', code: 'Digit8', key: '8', shift: true },
  { command: 'insertOrderedList', label: '1.', title: '번호 매기기', code: 'Digit7', key: '7', shift: true },
];

/** 말풍선에 보여 줄 단축키 글자 (맥 '⌘⇧8', 윈도우 'Ctrl+Shift+8') */
export const shortcutText = (tool) =>
  IS_MAC ? `⌘${tool.shift ? '⇧' : ''}${tool.key}` : `Ctrl+${tool.shift ? 'Shift+' : ''}${tool.key}`;

/** 스크린 리더용 단축키 표기 (aria-keyshortcuts) */
export const shortcutAria = (tool) => `${IS_MAC ? 'Meta' : 'Control'}+${tool.shift ? 'Shift+' : ''}${tool.key}`;

/** 눌린 키에 맞는 서식 도구. 맥은 ⌘, 윈도우는 Ctrl (다른 쪽 키나 Alt가 같이 눌리면 없음) */
export function shortcutTool(event) {
  const mod = IS_MAC ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
  if (!mod || event.altKey) return undefined;
  return TOOLS.find((t) => t.code === event.code && t.shift === event.shiftKey);
}

/** 커서(선택한 글자)에 지금 적용된 서식 목록. 커서가 입력 칸 밖이면 null (표시를 그대로 둔다) */
export function readActiveTools(editor) {
  const selection = window.getSelection();
  if (!editor || !selection?.rangeCount || !editor.contains(selection.anchorNode)) return null;
  return TOOLS.filter((tool) => document.queryCommandState(tool.command)).map((tool) => tool.command);
}
