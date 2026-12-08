// variables.css 토큰 값을 읽는다 (차트는 CSS 변수를 바로 쓸 수 없음)
export function tokenColor(token) {
  return getComputedStyle(document.documentElement).getPropertyValue(token).trim();
}
