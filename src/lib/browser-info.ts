const IN_APP: [RegExp, string][] = [
  [/KAKAOTALK/i, "카카오톡 안의 브라우저"],
  [/NAVER\(inapp/i, "네이버 앱 안의 브라우저"],
  [/DaumApps/i, "다음 앱 안의 브라우저"],
  [/\bLine\//i, "라인 앱 안의 브라우저"],
  [/Instagram|FBAN|FBAV/i, "SNS 앱 안의 브라우저"],
  [/; wv\)/i, "앱 안의 브라우저"],
];

const BROWSERS: [RegExp, string][] = [
  [/SamsungBrowser\/(\d+)/, "삼성 인터넷"],
  [/EdgA?\/(\d+)/, "Edge"],
  [/Whale\/(\d+)/, "웨일"],
  [/(?:Chrome|CriOS)\/(\d+)/, "Chrome"],
  [/Version\/(\d+).*Safari/, "Safari"],
];

/** 메일 첨부(공유) 문제를 진단하기 위한 브라우저 이름. inApp이면 다른 앱에 내장된 브라우저다. */
export function describeBrowser(userAgent: string): { name: string; inApp: boolean } {
  const embedded = IN_APP.find(([pattern]) => pattern.test(userAgent));
  if (embedded) return { name: embedded[1], inApp: true };

  const platform = /Android/i.test(userAgent) ? "Android" : /iPhone|iPad/i.test(userAgent) ? "iOS" : "PC";
  for (const [pattern, label] of BROWSERS) {
    const match = userAgent.match(pattern);
    if (match) return { name: `${label} ${match[1]} (${platform})`, inApp: false };
  }
  return { name: `알 수 없는 브라우저 (${platform})`, inApp: false };
}
