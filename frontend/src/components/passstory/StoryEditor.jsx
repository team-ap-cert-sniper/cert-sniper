import { useEffect, useRef, useState } from 'react';
import { TOOLS, readActiveTools, shortcutAria, shortcutText, shortcutTool } from '@/components/common/richTextTools';
import '@/styles/planner.css'; // 서식 버튼·말풍선은 플래너 메모와 같은 모양 (planner-memo__tool)

/**
 * 합격수기 본문 서식 입력 칸 (굵게 · 기울임 · 밑줄 · 목록, 플래너 메모와 같은 도구·단축키).
 * initialHtml은 처음 한 번만 채우고, 이후 입력은 onChange(html, text)로 알림.
 * 붙여넣기는 글자만 받아 다른 곳의 서식·태그가 섞이지 않게 함
 */
export default function StoryEditor({ initialHtml, onChange, labelledBy, counter }) {
  const editorRef = useRef(null);
  const [activeTools, setActiveTools] = useState([]);

  useEffect(() => {
    const editor = editorRef.current;
    editor.innerHTML = initialHtml ?? '';
    // 줄바꿈을 <div> 대신 <p>로: 서버가 div 태그를 지우면 줄이 한 줄로 붙어 버림
    document.execCommand('defaultParagraphSeparator', false, 'p');
    const syncActive = () => {
      const next = readActiveTools(editor);
      if (next) setActiveTools((prev) => (prev.join() === next.join() ? prev : next));
    };
    document.addEventListener('selectionchange', syncActive);
    return () => document.removeEventListener('selectionchange', syncActive);
  }, [initialHtml]);

  const emit = () => onChange(editorRef.current.innerHTML, editorRef.current.innerText);

  const applyTool = (command) => {
    document.execCommand(command);
    emit();
    // 서식만 바뀌고 커서는 그대로면 selectionchange가 안 와서 직접 맞춘다
    const next = readActiveTools(editorRef.current);
    if (next) setActiveTools(next);
  };

  const handleShortcut = (event) => {
    const tool = shortcutTool(event);
    if (!tool) return;
    // 브라우저 기본 동작(굵게 등)과 겹쳐서 두 번 바뀌지 않게 막고 직접 적용
    event.preventDefault();
    applyTool(tool.command);
  };

  const pastePlainText = (event) => {
    event.preventDefault();
    const text = event.clipboardData.getData('text/plain');
    if (text) document.execCommand('insertText', false, text);
  };

  return (
    <div className="ps-editor">
      <div className="planner-memo__toolbar" role="toolbar" aria-label="본문 서식">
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
            <span className="planner-memo__tip" aria-hidden="true">
              {tool.title}
              <span className="planner-memo__tip-key">{shortcutText(tool)}</span>
            </span>
          </button>
        ))}
      </div>
      <div className="ps-editor__box">
        <div
          ref={editorRef}
          className="ps-editor__area pass-story-body"
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-labelledby={labelledBy}
          onInput={emit}
          onKeyDown={handleShortcut}
          onPaste={pastePlainText}
        />
        {/* 글자 수: 입력 칸 안 오른쪽 아래 */}
        {counter && <small className="ps-editor__count">{counter}</small>}
      </div>
    </div>
  );
}
