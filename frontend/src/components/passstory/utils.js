// 수정 화면용: 저장된 HTML → 서식을 뺀 글자 (빈 글 확인용)
export function htmlToText(html) {
  const withBreaks = (html ?? '').replace(/<br\s*\/?>\n?/gi, '\n');
  return new DOMParser().parseFromString(withBreaks, 'text/html').body.textContent;
}

export function errorMessage(error, byCode = {}) {
  const data = error?.response?.data;
  return byCode[data?.code] ?? data?.message ?? '요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.';
}
