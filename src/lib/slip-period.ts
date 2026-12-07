import { parseDateInput } from "./date-input";

export const MAX_PERIOD_DAYS = 366;

export type Period = { from: string; to: string };

const DAY_MS = 86_400_000;

/**
 * 쿼리 파라미터의 조회 기간(YYYY-MM-DD)을 검증한다. 둘 다 올바른 날짜가 아니면 null.
 * 앞뒤가 바뀌면 바로잡고, 너무 긴 기간은 끝 날짜 기준 최대 일수로 줄인다.
 */
export function parsePeriod(from?: string, to?: string): Period | null {
  const isIso = (v?: string): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v) && parseDateInput(v) === v;
  if (!isIso(from) || !isIso(to)) return null;

  const [first, end] = from <= to ? [from, to] : [to, from];
  const earliest = new Date(Date.parse(end) - (MAX_PERIOD_DAYS - 1) * DAY_MS).toISOString().slice(0, 10);
  const start = first < earliest ? earliest : first;
  return { from: start, to: end };
}

/** 화면에 보여주는 기간 이름. 같은 해면 "11/1 ~ 11/13", 해가 다르면 연도까지 붙인다. */
export function periodLabel({ from, to }: Period): string {
  const short = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8))}`;
  if (from.slice(0, 4) === to.slice(0, 4)) return `${short(from)} ~ ${short(to)}`;
  return `${from.slice(0, 4)}.${short(from)} ~ ${to.slice(0, 4)}.${short(to)}`;
}
