import { useEffect, useRef, useState } from 'react';
import { deleteMemo, getMemo, saveMemo } from '@/api/memoApi';
import PopupModal from '@/components/common/PopupModal';
import { Skeleton, SkeletonGroup } from '@/components/common/Skeleton';
import { TOOLS, readActiveTools, shortcutAria, shortcutText, shortcutTool } from '@/components/common/richTextTools';
import useLeaveGuard from '@/pages/Planner/leaveGuardContext';

/** 메모 최대 글자 수 (서식을 뺀 글자 기준, 서버와 같음) */
const MAX_LENGTH = 500;
/** 엔터로 나뉜 줄 수 한도 (빈 줄 · 목록 항목도 1줄, 칸 폭 때문에 넘어간 줄은 세지 않음. 서버 MemoService와 같은 방식) */
const MAX_LINES = 30;
const LINE_MESSAGE = `메모는 ${MAX_LINES}줄까지 쓸 수 있어요.`;
const EMPTY_MEMO = { id: null, content_text: '', content_html: '', version: 0 };
/** 저장·삭제 알림이 떠 있는 시간 (ms) */
const TOAST_MS = 2000;
/** 서버와 같은 방식으로 센 글자: 서식·줄바꿈을 빼고 공백은 하나로 */
const plainText = (element) => (element?.innerText ?? '').replace(/\s+/g, ' ').trim();

/** 공백뿐인 글 조각을 뺀 자식 수 */
const visibleChildren = (element) =>
  [...element.childNodes].filter((node) => node.nodeType !== Node.TEXT_NODE || node.textContent.trim() !== '').length;

/**
 * 줄 수: 안에 다른 문단이 없는 문단(p · div) · 목록 항목(li)마다 1줄, 문단 안의 줄바꿈(br)마다 1줄 더
 * (빈 문단을 채우는 br 하나는 빼고), 문단 밖에 바로 쓴 글이 있으면 1줄
 */
function countLines(root) {
  if (!root) return 0;
  let lines = 0;
  root.querySelectorAll('p, div, li').forEach((block) => {
    if (!block.querySelector('p, div, li')) lines += 1;
  });
  root.querySelectorAll('br').forEach((br) => {
    const parent = br.parentElement;
    if (!(parent && parent !== root && visibleChildren(parent) === 1)) lines += 1;
  });
  const looseText = [...root.childNodes].some((node) =>
    node.nodeType === Node.TEXT_NODE
      ? node.textContent.trim() !== ''
      : !['P', 'DIV', 'UL', 'OL', 'BR'].includes(node.nodeName),
  );
  return lines + (looseText ? 1 : 0);
}

/** 줄 맨 앞에 쓰고 스페이스를 누르면 목록으로 바뀌는 표시 (구글 문서·노션과 같은 방식) */
const LIST_MARKERS = { '-': 'insertUnorderedList', '*': 'insertUnorderedList', '1.': 'insertOrderedList' };
const BLOCK_TAGS = ['P', 'DIV', 'UL', 'OL', 'BR'];

/**
 * 커서가 있는 줄의 처음부터 커서까지 범위. 이미 목록 안이거나 글자를 고른 상태면 null
 * (문단 안이면 그 문단 처음부터, 문단 밖에 바로 쓴 글이면 앞의 줄바꿈·문단 다음부터)
 */
function lineBeforeCaret(editor) {
  const selection = window.getSelection();
  if (!selection?.rangeCount || !selection.isCollapsed) return null;
  const caret = selection.getRangeAt(0);
  const container = caret.startContainer;
  if (container === editor || !editor.contains(container)) return null;
  const element = container.nodeType === Node.ELEMENT_NODE ? container : container.parentElement;
  if (element.closest('li')) return null;
  const range = document.createRange();
  const paragraph = element.closest('p');
  if (paragraph && editor.contains(paragraph)) {
    range.setStart(paragraph, 0);
  } else {
    let first = container;
    while (first.parentNode !== editor) first = first.parentNode;
    while (first.previousSibling && !BLOCK_TAGS.includes(first.previousSibling.nodeName)) {
      first = first.previousSibling;
    }
    range.setStartBefore(first);
  }
  range.setEnd(container, caret.startOffset);
  return range;
}

/** 커서가 목록 항목(li) 맨 앞에 있으면 그 li, 아니면 null */
function listItemAtStart(editor) {
  const selection = window.getSelection();
  if (!selection?.rangeCount || !selection.isCollapsed) return null;
  const caret = selection.getRangeAt(0);
  const container = caret.startContainer;
  const element = container.nodeType === Node.ELEMENT_NODE ? container : container.parentElement;
  const item = element?.closest('li');
  if (!item || !editor.contains(item)) return null;
  const before = document.createRange();
  before.setStart(item, 0);
  before.setEnd(container, caret.startOffset);
  return before.toString() === '' ? item : null;
}

/**
 * 저장 전에 줄 나눔을 문단(p)으로 맞춘다: 브라우저가 줄을 div로 나누거나 첫 줄을 문단 밖에 두면
 * 서버가 div를 지울 때 줄이 붙어 버리기 때문
 */
function normalizeHtml(html) {
  const box = document.createElement('div');
  box.innerHTML = html;
  box.querySelectorAll('div').forEach((div) => {
    const p = document.createElement('p');
    p.append(...div.childNodes);
    div.replaceWith(p);
  });
  // 둘째 줄부터 목록으로 바꾸면 브라우저가 문단(p) 안에 목록을 넣는데, 다시 읽으면 빈 문단이 앞뒤로 생긴다 → 지운다
  // (사용자가 만든 빈 줄은 <p><br></p>라 남는다)
  box.querySelectorAll('p').forEach((paragraph) => {
    if (!paragraph.hasChildNodes()) paragraph.remove();
  });
  // 문단 밖에 바로 쓴 글(첫 줄 등)은 이어진 것끼리 문단 하나로 묶는다
  let loose = null;
  [...box.childNodes].forEach((node) => {
    const isBlock = node.nodeType === Node.ELEMENT_NODE && ['P', 'UL', 'OL'].includes(node.nodeName);
    if (isBlock) {
      loose = null;
      return;
    }
    if (!loose) {
      loose = document.createElement('p');
      node.before(loose);
    }
    loose.append(node);
  });
  return box.innerHTML;
}

/** 메모를 서버에 반영 (비어 있으면 삭제). 저장된 메모를 돌려준다 */
async function persist(targetExamId, memo, text, html) {
  if (!text) {
    if (memo.id) await deleteMemo(targetExamId);
    return EMPTY_MEMO;
  }
  return saveMemo(targetExamId, {
    content_text: text,
    content_html: normalizeHtml(html),
    version: memo.id ? memo.version : null,
  });
}

/**
 * 목표 자격증별 메모 (CF-04-12). 항상 펼쳐 두고, 높이는 고정 (내용이 길면 칸 안에서 스크롤).
 * 보기 중: 분홍 제목 줄 오른쪽 끝에 수정 버튼, 그 아래 바로 메모 내용.
 * 수정 중: 제목 줄의 수정 버튼은 숨기고, 제목 줄과 입력 칸 사이에 줄이 생긴다 (왼쪽 서식 도구, 오른쪽 끝 글자 수 · 취소 · 완료).
 * 수정 줄이 생긴 만큼 입력 칸이 줄어서 메모 전체 높이는 그대로다.
 * 500자 · 30줄을 넘게는 쓸 수 없고(넘치는 줄은 칸 안에서 스크롤), 비우고 저장하면 메모를 삭제한다.
 * 완료를 눌러야 저장된다 (저장되면 '메모가 저장되었습니다' 알림이 잠깐 떴다 사라짐). 자동 저장은 하지 않는다.
 * 취소: 바뀐 내용이 있으면 '사라집니다' 확인 후 되돌린다. 수정하다가 자격증을 바꾸거나 다른 메뉴로 가면 나가기 안내.
 * 보기 중에는 수정 옆에 삭제 버튼 (확인 후 메모 삭제).
 * 서식 단축키: 맥 ⌘B · ⌘I · ⌘U · ⌘⇧8(글머리 기호) · ⌘⇧7(번호), 윈도우는 ⌘ 대신 Ctrl.
 * 줄 맨 앞에 "- "·"* "를 쓰면 글머리 목록, "1. "을 쓰면 번호 목록으로 바뀐다 (바로 백스페이스를 누르면 되돌림).
 * 서식 버튼에 마우스를 올리면(키보드로 옮겨도) 이름과 단축키가 말풍선으로 뜬다.
 * 커서가 있는 글자에 적용된 서식(굵게 · 목록 등)은 그 버튼이 진하게 표시된다.
 */
export default function MemoPanel({ targetExamId, name }) {
  const [memo, setMemo] = useState(null);
  const [editing, setEditing] = useState(false);
  const [length, setLength] = useState(0);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  // 커서 위치 글자에 적용된 서식 (버튼 진하게 표시)
  const [activeTools, setActiveTools] = useState([]);
  const editorRef = useRef(null);
  // 500자 · 30줄 안쪽이었던 마지막 내용 (넘치면 이걸로 되돌린다)
  const lastValidHtml = useRef('');
  // 수정을 시작할 때 내용 (그대로면 저장하지 않고 닫는다)
  const startHtml = useRef('');
  // 수정을 시작한 뒤 내용이 바뀌었는지 (취소 확인 · 나가기 안내)
  const [changed, setChanged] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  // 잠깐 떴다 사라지는 알림 문구
  const [toast, setToast] = useState('');

  useLeaveGuard(editing && changed, '수정 중인 메모가 있어요', '수정 내용이 저장되지 않습니다. 그래도 나가시겠습니까?');

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(''), TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    let ignore = false;
    getMemo(targetExamId)
      .then((data) => {
        if (!ignore) setMemo(data);
      })
      .catch(() => {
        if (ignore) return;
        setMemo(EMPTY_MEMO);
        setMessage('메모를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.');
      });
    return () => {
      ignore = true;
    };
  }, [targetExamId]);

  // 수정을 시작하면 저장된 내용을 편집 칸에 채운다
  useEffect(() => {
    const editor = editorRef.current;
    if (!editing || !editor) return undefined;
    editor.innerHTML = memo?.content_html ?? '';
    lastValidHtml.current = editor.innerHTML;
    startHtml.current = editor.innerHTML;
    editor.focus();
    // 엔터로 새 줄을 만들 때 div 대신 문단(p)으로 (서버가 허용하는 태그)
    document.execCommand('defaultParagraphSeparator', false, 'p');

    // 방금 자동으로 만든 목록 (바로 백스페이스를 누르면 원래 글자로 되돌린다)
    let autoList = null;

    /** 줄 맨 앞의 "- "·"* "·"1. " → 목록으로 바꾸기. 바꿨으면 true */
    const autoFormatList = (event) => {
      if (event.inputType !== 'insertText' || event.data !== ' ') return false;
      const line = lineBeforeCaret(editor);
      const marker = line?.toString();
      const command = LIST_MARKERS[marker];
      if (!command) return false;
      event.preventDefault();
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(line);
      // 표시 글자를 지우고 그 줄을 목록으로 (execCommand라 입력 이벤트가 나서 글자 수·줄 수도 다시 센다)
      document.execCommand('delete');
      document.execCommand(command);
      autoList = { marker, command, item: listItemAtStart(editor) };
      return true;
    };

    const undoAutoList = (event) => {
      if (!autoList || ['Shift', 'Meta', 'Control', 'Alt'].includes(event.key)) return;
      // 백스페이스가 아닌 다른 키(방향키 등)를 누르면 되돌리기는 끝
      if (event.key !== 'Backspace') {
        autoList = null;
        return;
      }
      const { marker, command, item } = autoList;
      autoList = null;
      if (!item || listItemAtStart(editor) !== item) return;
      event.preventDefault();
      document.execCommand(command);
      document.execCommand('insertText', false, `${marker} `);
    };
    editor.addEventListener('keydown', undoAutoList);

    // 500자가 찼으면 더 입력되지 않게 막는다 (한글 조합 중에는 막지 않고, 조합이 끝난 뒤에 넘친 부분을 되돌린다)
    const blockOverflow = (event) => {
      if (event.isComposing) return;
      if (autoFormatList(event)) return;
      // 다른 글자를 치면 되돌리기는 끝
      autoList = null;
      if (!event.inputType.startsWith('insert')) return;
      const selection = window.getSelection();
      const selected = selection && !selection.isCollapsed ? selection.toString().length : 0;
      if (plainText(editor).length - selected >= MAX_LENGTH) event.preventDefault();
      // 30줄이 찼으면 엔터(새 줄)를 막는다
      const newLine = event.inputType === 'insertParagraph' || event.inputType === 'insertLineBreak';
      if (newLine && countLines(editor) >= MAX_LINES) {
        event.preventDefault();
        setMessage(LINE_MESSAGE);
      }
    };
    editor.addEventListener('beforeinput', blockOverflow);

    // 커서를 옮기거나 글자를 고를 때마다 적용된 서식을 다시 읽어 버튼 표시를 맞춘다
    const syncActive = () => {
      const next = readActiveTools(editor);
      if (next) setActiveTools((prev) => (prev.join() === next.join() ? prev : next));
    };
    document.addEventListener('selectionchange', syncActive);
    return () => {
      editor.removeEventListener('beforeinput', blockOverflow);
      editor.removeEventListener('keydown', undoAutoList);
      document.removeEventListener('selectionchange', syncActive);
    };
  }, [editing, memo]);

  /** 입력할 때마다: 500자나 30줄을 넘으면 직전 내용으로 되돌리고 커서를 끝으로 */
  const keepWithinLimit = (event) => {
    const editor = editorRef.current;
    if (!editor || event.nativeEvent?.isComposing) return;
    const tooManyLines = countLines(editor) > MAX_LINES;
    if (tooManyLines) setMessage(LINE_MESSAGE);
    else setMessage((prev) => (prev === LINE_MESSAGE ? '' : prev));
    if (plainText(editor).length > MAX_LENGTH || tooManyLines) {
      editor.innerHTML = lastValidHtml.current;
      const range = document.createRange();
      range.selectNodeContents(editor);
      range.collapse(false);
      window.getSelection()?.removeAllRanges();
      window.getSelection()?.addRange(range);
    } else {
      lastValidHtml.current = editor.innerHTML;
    }
    setChanged(editor.innerHTML !== startHtml.current);
    setLength(plainText(editor).length);
  };

  const startEdit = () => {
    setMessage('');
    setLength(memo?.content_text.length ?? 0);
    setChanged(false);
    setEditing(true);
  };

  const closeEditor = () => {
    setMessage('');
    setChanged(false);
    setEditing(false);
  };

  /** 취소: 바뀐 내용이 있으면 사라진다는 확인 후 저장된 내용으로 되돌린다 */
  const cancel = () => {
    if (editorRef.current.innerHTML === startHtml.current) closeEditor();
    else setConfirmCancel(true);
  };

  /** 보기 중 삭제: 확인 후 메모를 지운다 */
  const removeMemo = async () => {
    setConfirmDelete(false);
    try {
      await deleteMemo(targetExamId);
      setMemo(EMPTY_MEMO);
      setMessage('');
      setToast('메모가 삭제되었습니다');
    } catch (e) {
      setMessage(e.response?.data?.message ?? '메모를 삭제하지 못했습니다. 다시 시도해 주세요.');
    }
  };

  /** 완료: 바뀐 내용이 있으면 저장하고 닫는다 (저장되면 알림) */
  const save = async () => {
    if (editorRef.current.innerHTML === startHtml.current) {
      closeEditor();
      return;
    }
    setSaving(true);
    try {
      const saved = await persist(
        targetExamId,
        memo,
        plainText(editorRef.current).slice(0, MAX_LENGTH),
        editorRef.current.innerHTML,
      );
      setMemo(saved);
      closeEditor();
      setToast('메모가 저장되었습니다');
    } catch (e) {
      setMessage(e.response?.data?.message ?? '메모를 저장하지 못했습니다. 다시 시도해 주세요.');
    } finally {
      setSaving(false);
    }
  };

  const applyTool = (command) => {
    document.execCommand(command);
    keepWithinLimit({});
    // 서식만 바뀌고 커서는 그대로면 selectionchange가 안 와서 직접 맞춘다
    const next = readActiveTools(editorRef.current);
    if (next) setActiveTools(next);
  };

  /** 서식 단축키: 맥은 ⌘, 윈도우는 Ctrl (다른 쪽 키나 Alt가 같이 눌리면 무시) */
  const handleShortcut = (event) => {
    const tool = shortcutTool(event);
    if (!tool) return;
    // 브라우저 기본 동작(굵게 등)과 겹쳐서 두 번 바뀌지 않게 막고 직접 적용
    event.preventDefault();
    applyTool(tool.command);
  };

  // 붙여넣기는 글자만, 남은 글자 수만큼만 (다른 곳의 서식·태그가 섞이지 않게)
  const pastePlainText = (event) => {
    event.preventDefault();
    const selection = window.getSelection();
    const selected = selection && !selection.isCollapsed ? selection.toString().length : 0;
    const room = Math.max(0, MAX_LENGTH - plainText(editorRef.current).length + selected);
    // 남은 줄 수만큼만 (넘치는 줄은 버린다)
    const lineRoom = Math.max(1, MAX_LINES - countLines(editorRef.current) + 1);
    const text = event.clipboardData.getData('text/plain').slice(0, room).split(/\r?\n/).slice(0, lineRoom).join('\n');
    if (text) document.execCommand('insertText', false, text);
  };

  return (
    <section className={`planner-card planner-memo${editing ? ' is-editing' : ''}`}>
      <div className="planner-memo__header">
        <h2 className="planner-memo__title">{name} 메모</h2>
        {memo !== null && !editing && (
          <div className="planner-memo__header-actions">
            {memo.id && (
              <button type="button" className="planner-memo__edit" onClick={() => setConfirmDelete(true)}>
                삭제
              </button>
            )}
            <button type="button" className="planner-memo__edit" onClick={startEdit}>
              수정
            </button>
          </div>
        )}
      </div>

      {/* 수정 중에만: 제목 줄과 입력 칸 사이에 왼쪽 서식 도구, 오른쪽 끝 글자 수 · 취소 · 완료 */}
      {editing && (
        <div className="planner-memo__bar">
          <div className="planner-memo__toolbar" role="toolbar" aria-label="메모 서식">
            {TOOLS.map((tool) => (
              <button
                key={tool.command}
                type="button"
                className={`planner-memo__tool planner-memo__tool--${tool.command}${
                  activeTools.includes(tool.command) ? ' is-active' : ''
                }`}
                aria-label={`${tool.title} (${shortcutText(tool)})`}
                aria-pressed={activeTools.includes(tool.command)}
                aria-keyshortcuts={shortcutAria(tool)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => applyTool(tool.command)}
              >
                <span aria-hidden="true">{tool.label}</span>
                {/* 마우스를 올리면 뜨는 말풍선: 이름 + 단축키 */}
                <span className="planner-memo__tip" aria-hidden="true">
                  {tool.title}
                  <span className="planner-memo__tip-key">{shortcutText(tool)}</span>
                </span>
              </button>
            ))}
          </div>
          <div className="planner-memo__actions">
            {message && <span className="planner-memo__message">{message}</span>}
            <span className={`planner-memo__count${length >= MAX_LENGTH ? ' is-full' : ''}`}>
              {length} / {MAX_LENGTH}자
            </span>
            <button type="button" className="planner-memo__button" onClick={cancel} disabled={saving}>
              취소
            </button>
            <button
              type="button"
              className="planner-memo__button planner-memo__button--primary"
              onClick={save}
              disabled={saving}
            >
              {saving ? '저장 중' : '완료'}
            </button>
          </div>
        </div>
      )}

      <div className="planner-memo__area">
        {/* 불러오는 동안: 메모 내용 자리에 회색 줄 */}
        {memo === null && (
          <SkeletonGroup className="planner-memo__view planner-memo__skeleton">
            <Skeleton width="85%" height={15} />
            <Skeleton width="65%" height={15} />
            <Skeleton width="40%" height={15} />
          </SkeletonGroup>
        )}

        {memo !== null && editing && (
          <div
            ref={editorRef}
            className="planner-memo__editor"
            contentEditable
            suppressContentEditableWarning
            role="textbox"
            aria-multiline="true"
            aria-label={`${name} 메모 내용 (최대 ${MAX_LENGTH}자, ${MAX_LINES}줄)`}
            onInput={keepWithinLimit}
            onKeyDown={handleShortcut}
            onCompositionEnd={keepWithinLimit}
            onPaste={pastePlainText}
          />
        )}

        {memo !== null && !editing && (
          <div className="planner-memo__view">
            {/* 보기 중에는 수정 줄이 없어서 안내 문구(불러오기 실패 등)를 메모 칸 안에 띄운다 */}
            {message && <p className="planner-memo__message">{message}</p>}
            {memo.content_html ? (
              // 서버가 허용한 서식만 남겨서 저장한 HTML (HtmlSanitizer)
              <div className="planner-memo__content" dangerouslySetInnerHTML={{ __html: memo.content_html }} />
            ) : (
              <p className="planner-memo__empty">아직 메모가 없어요. 수정을 눌러 공부 계획이나 다짐을 적어 보세요.</p>
            )}
          </div>
        )}
      </div>

      {toast && (
        <div className="planner-toast" role="status">
          {toast}
        </div>
      )}

      {confirmCancel && (
        <PopupModal
          icon={null}
          title="수정한 내용이 저장되지 않고 사라집니다"
          message="그래도 취소하시겠습니까?"
          onClose={() => setConfirmCancel(false)}
          buttons={[
            { text: '아니요', variant: 'secondary', onClick: () => setConfirmCancel(false) },
            {
              text: '예',
              variant: 'primary',
              onClick: () => {
                setConfirmCancel(false);
                closeEditor();
              },
            },
          ]}
        />
      )}

      {confirmDelete && (
        <PopupModal
          icon={null}
          title="삭제하시겠습니까?"
          message="삭제한 메모는 다시 복구할 수 없습니다."
          onClose={() => setConfirmDelete(false)}
          buttons={[
            { text: '아니요', variant: 'secondary', onClick: () => setConfirmDelete(false) },
            { text: '예', variant: 'primary', onClick: removeMemo },
          ]}
        />
      )}
    </section>
  );
}
