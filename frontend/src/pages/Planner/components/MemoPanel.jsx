import { useEffect, useRef, useState } from 'react';
import { deleteMemo, getMemo, saveMemo } from '@/api/memoApi';

/** 메모 최대 글자 수 (서식을 뺀 글자 기준, 서버와 같음) */
const MAX_LENGTH = 500;
const EMPTY_MEMO = { id: null, content_text: '', content_html: '', version: 0 };
const TOOLS = [
  { command: 'bold', label: 'B', title: '굵게' },
  { command: 'italic', label: 'I', title: '기울임' },
  { command: 'underline', label: 'U', title: '밑줄' },
  { command: 'insertUnorderedList', label: '•', title: '글머리 기호' },
  { command: 'insertOrderedList', label: '1.', title: '번호 매기기' },
];

/** 서버와 같은 방식으로 센 글자: 서식·줄바꿈을 빼고 공백은 하나로 */
const plainText = (element) => (element?.innerText ?? '').replace(/\s+/g, ' ').trim();

/**
 * 목표 자격증별 메모 (CF-04-12). 토글로 펼치고, 수정을 누르면 서식 도구가 나온다.
 * 완료나 접기(토글)를 누르면 저장한다. 내용을 모두 지우고 저장하면 메모를 삭제한다.
 */
export default function MemoPanel({ targetExamId, name }) {
  const [open, setOpen] = useState(false);
  const [memo, setMemo] = useState(null);
  const [editing, setEditing] = useState(false);
  const [length, setLength] = useState(0);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const editorRef = useRef(null);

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
    if (editing && editorRef.current) {
      editorRef.current.innerHTML = memo?.content_html ?? '';
      editorRef.current.focus();
    }
  }, [editing, memo]);

  const startEdit = () => {
    setMessage('');
    setLength(memo?.content_text.length ?? 0);
    setEditing(true);
  };

  const cancelEdit = () => {
    setMessage('');
    setEditing(false);
  };

  /** 저장 (성공하면 true). 비어 있으면 삭제, 500자를 넘으면 저장하지 않는다 */
  const save = async () => {
    const text = plainText(editorRef.current);
    if (text.length > MAX_LENGTH) {
      setMessage(`메모는 ${MAX_LENGTH}자까지 쓸 수 있습니다.`);
      return false;
    }
    setSaving(true);
    try {
      if (!text) {
        if (memo.id) await deleteMemo(targetExamId);
        setMemo(EMPTY_MEMO);
      } else {
        const saved = await saveMemo(targetExamId, {
          content_text: text,
          content_html: editorRef.current.innerHTML,
          version: memo.id ? memo.version : null,
        });
        setMemo(saved);
      }
      setMessage('');
      setEditing(false);
      return true;
    } catch (e) {
      setMessage(e.response?.data?.message ?? '메모를 저장하지 못했습니다. 다시 시도해 주세요.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  /** 토글: 수정 중에 접으면 바뀐 내용이 있을 때만 저장하고 접는다 */
  const toggle = async () => {
    if (!open) {
      setOpen(true);
      return;
    }
    if (editing) {
      const changed = editorRef.current?.innerHTML !== (memo?.content_html ?? '');
      if (changed && !(await save())) return;
      setEditing(false);
    }
    setOpen(false);
  };

  const applyTool = (command) => {
    document.execCommand(command);
    setLength(plainText(editorRef.current).length);
  };

  // 붙여넣기는 글자만 (다른 곳의 서식·태그가 섞이지 않게)
  const pastePlainText = (event) => {
    event.preventDefault();
    document.execCommand('insertText', false, event.clipboardData.getData('text/plain'));
  };

  return (
    <section className="planner-card planner-memo">
      <div className="planner-memo__header">
        <h2 className="planner-memo__title">{name} 메모</h2>
        <button
          type="button"
          className={`planner-memo__toggle${open ? ' is-open' : ''}`}
          onClick={toggle}
          disabled={saving}
          aria-expanded={open}
          aria-label={open ? '메모 접기' : '메모 펼치기'}
        >
          ⌄
        </button>
      </div>

      {open && (
        <div className="planner-memo__body">
          {memo === null && <p className="planner-memo__empty">메모를 불러오는 중입니다.</p>}

          {memo !== null && editing && (
            <>
              <div className="planner-memo__toolbar" role="toolbar" aria-label="메모 서식">
                {TOOLS.map((tool) => (
                  <button
                    key={tool.command}
                    type="button"
                    className={`planner-memo__tool planner-memo__tool--${tool.command}`}
                    title={tool.title}
                    aria-label={tool.title}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => applyTool(tool.command)}
                  >
                    {tool.label}
                  </button>
                ))}
              </div>
              <div
                ref={editorRef}
                className="planner-memo__editor"
                contentEditable
                suppressContentEditableWarning
                role="textbox"
                aria-multiline="true"
                aria-label={`${name} 메모 내용`}
                onInput={() => setLength(plainText(editorRef.current).length)}
                onPaste={pastePlainText}
              />
            </>
          )}

          {memo !== null && !editing && (
            <div className="planner-memo__view">
              {memo.content_html ? (
                // 서버가 허용한 서식만 남겨서 저장한 HTML (HtmlSanitizer)
                <div className="planner-memo__content" dangerouslySetInnerHTML={{ __html: memo.content_html }} />
              ) : (
                <p className="planner-memo__empty">아직 메모가 없어요. 수정을 눌러 공부 계획이나 다짐을 적어 보세요.</p>
              )}
            </div>
          )}

          {message && <p className="planner-memo__message">{message}</p>}

          {memo !== null && (
            <div className="planner-memo__footer">
              {editing ? (
                <>
                  <span className={`planner-memo__count${length > MAX_LENGTH ? ' is-over' : ''}`}>
                    {length} / {MAX_LENGTH} 자
                  </span>
                  <div className="planner-memo__actions">
                    <button type="button" className="planner-memo__button" onClick={cancelEdit} disabled={saving}>
                      취소
                    </button>
                    <button
                      type="button"
                      className="planner-memo__button planner-memo__button--primary"
                      onClick={save}
                      disabled={saving || length > MAX_LENGTH}
                    >
                      {saving ? '저장 중' : '완료'}
                    </button>
                  </div>
                </>
              ) : (
                <button
                  type="button"
                  className="planner-memo__button planner-memo__button--primary planner-memo__edit"
                  onClick={startEdit}
                >
                  수정
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
