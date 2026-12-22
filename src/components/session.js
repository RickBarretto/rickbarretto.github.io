// Only remember this site's routes. Embedded CRT previews never update the session.
const key = "rb-01:desktop:v1";
export function remember(state) {
  if (window.self !== window.top) return;
  try {
    localStorage.setItem(key, JSON.stringify(state));
  } catch {
    // Storage may be disabled in private browsing.
  }
}

export function lastSession() {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? {};
  } catch {
    return {};
  }
}
