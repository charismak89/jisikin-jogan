// 미국 정규장(NYSE) 시작과 마감 시각을 규칙으로 계산한다(2026-12-23 KK "야간선물 시간에 미국장 시작과 마감시점을 시계열 축에 표시").
// 09:30~16:00 동부시간이라 한국 시간은 겨울 23:30~06:00, 서머타임 22:30~05:00 이다. 휴장일과 13:00 조기 마감일은 NYSE 규칙대로 만든다.
// NYSE 발표표(2025-12-23 보도자료, 2026~2028년)의 휴장 29일, 조기 마감 5일과 모두 같다. 특별 휴장(국장 등)은 모른다.
export interface UsSess { open: number; close: number; early: boolean }

const D = 864e5
const utc = (y: number, m: number, d: number) => Date.UTC(y, m - 1, d)
const dow = (t: number) => new Date(t).getUTCDay()
/** y년 m월 n번째 w요일(0=일). n 이 -1 이면 마지막 */
const nth = (y: number, m: number, w: number, n: number) => {
  if (n < 0) { const last = utc(y, m + 1, 1) - D; return last - ((dow(last) - w + 7) % 7) * D }
  const first = utc(y, m, 1); return first + (((w - dow(first) + 7) % 7) + 7 * (n - 1)) * D
}
/** 토요일이면 금요일, 일요일이면 월요일에 쉰다 */
const observed = (t: number) => (dow(t) === 6 ? t - D : dow(t) === 0 ? t + D : t)
/** 부활절(그레고리력, 익명 알고리즘) */
function easter(y: number) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451)
  const n = h + l - 7 * m + 114
  return utc(y, Math.floor(n / 31), (n % 31) + 1)
}
function holidays(y: number) {
  const ny = utc(y, 1, 1)
  return [...(dow(ny) === 6 ? [] : [observed(ny)]), nth(y, 1, 1, 3), nth(y, 2, 1, 3), easter(y) - 2 * D, nth(y, 5, 1, -1), observed(utc(y, 6, 19)),
    observed(utc(y, 7, 4)), nth(y, 9, 1, 1), nth(y, 11, 4, 4), observed(utc(y, 12, 25))]
}
const early = (y: number) => [utc(y, 7, 3), nth(y, 11, 4, 4) + D, utc(y, 12, 24)]

/** 미국 날짜(YYYY-MM-DD)의 정규장. 쉬는 날이면 null */
export function usSession(iso: string): UsSess | null {
  const [y, m, d] = iso.split('-').map(Number), t = utc(y, m, d), w = dow(t)
  if (w === 0 || w === 6 || holidays(y).includes(t)) return null
  const dst = t >= nth(y, 3, 0, 2) && t < nth(y, 11, 0, 1), off = dst ? 4 : 5, half = early(y).includes(t)
  return { open: t + (9.5 + off) * 36e5, close: t + ((half ? 13 : 16) + off) * 36e5, early: half }
}

/** x0~x1(ms)에 걸치는 정규장. 한국 저녁에 열리므로 미국 날짜는 여는 날의 한국 날짜와 같다 */
export function usSessions(x0: number, x1: number): UsSess[] {
  const out: UsSess[] = [], kst = 9 * 36e5
  for (let t = Math.floor((x0 + kst) / D) * D - D; t <= x1 + kst; t += D) {
    const s = usSession(new Date(t).toISOString().slice(0, 10))
    if (s && s.close > x0 && s.open < x1) out.push(s)
  }
  return out
}
