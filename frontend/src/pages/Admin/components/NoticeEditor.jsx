import { useEffect, useRef, useState } from 'react';

// 버튼 → 브라우저 서식 명령. 만들어지는 태그(b, i, u, ul, ol, li, p, br)는 서버 HtmlSanitizer 허용 목록 안
const TOOLS = [
  { command: 'bold', label: 'B', title: '굵게' },
  { command: 'italic', label: 'I', title: '기울임', modifier: 'italic' },
  { command: 'underline', label: 'U', title: '밑줄', modifier: 'underline' },
  { command: 'insertUnorderedList', label: '•', title: '글머리 기호 목록' },
  { command: 'insertOrderedList', label: '1.', title: '번호 목록' },
];

const emptyState = () => Object.fromEntries(TOOLS.map((t) => [t.command, false]));

// Enter 로 나뉘는 줄을 <div>(서버에서 지워짐) 대신 <p>로. 문서 단위 설정이라 화면이 뜰 때·Enter 때 다시 맞춤
const setParagraphSeparator = () => document.execCommand('defaultParagraphSeparator', false, 'p');

// 공지 본문 서식 편집기. 처음 값(initialHtml)만 넣고, 이후 내용은 onChange(html, text)로 올려 보냄
export default function NoticeEditor({ labelId, initialHtml, onChange }) {
  const ref = useRef(null);
  const [active, setActive] = useState(emptyState);

  useEffect(() => {
    ref.current.innerHTML = initialHtml ?? '';
    setParagraphSeparator();
    // 처음 한 번만 채움. 이후에 다시 넣으면 커서 위치가 날아감
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 커서가 있는 곳의 서식을 버튼 눌림 상태로 표시
  useEffect(() => {
    const update = () => {
      const el = ref.current;
      const selection = document.getSelection();
      if (!el || !selection || !el.contains(selection.anchorNode)) return;
      setActive(Object.fromEntries(TOOLS.map((t) => [t.command, document.queryCommandState(t.command)])));
    };
    document.addEventListener('selectionchange', update);
    return () => document.removeEventListener('selectionchange', update);
  }, []);

  const emit = () => {
    const el = ref.current;
    onChange(el.innerHTML, el.innerText);
  };

  const apply = (command) => {
    ref.current.focus();
    document.execCommand(command);
    emit();
  };

  return (
    <div className="admin-editor">
      <div className="admin-editor__toolbar" role="toolbar" aria-label="본문 서식">
        {TOOLS.map((tool) => (
          <button
            key={tool.command}
            type="button"
            className={`admin-editor__tool${tool.modifier ? ` admin-editor__tool--${tool.modifier}` : ''}`}
            title={tool.title}
            aria-label={tool.title}
            aria-pressed={active[tool.command]}
            // 누르는 순간 선택 영역이 풀리지 않게
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => apply(tool.command)}
          >
            {tool.label}
          </button>
        ))}
      </div>
      <div
        ref={ref}
        className="admin-editor__area"
        role="textbox"
        aria-multiline="true"
        aria-labelledby={labelId}
        contentEditable
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter') setParagraphSeparator();
        }}
        onInput={emit}
        // 다른 곳 서식(표·이미지·링크 등)은 서버에서 지워지며 줄이 붙으므로 글자만 붙여 넣음
        onPaste={(e) => {
          e.preventDefault();
          document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
        }}
      />
    </div>
  );
}
