export type NoticeTextSegment =
  { type: 'text'; value: string } | { type: 'url'; value: string };

// http/https 스킴만 허용하고 호스트 직후 붙은 한글 조사(예: .com에서)는 링크에서 제외한다.
const HTTP_URL_REGEX =
  /https?:\/\/[a-zA-Z0-9.-]+(?::\d+)?(?:\/[^\s<>"'`{}|\\^]*|\?[^\s<>"'`{}|\\^]*|#[^\s<>"'`{}|\\^]*)?/gi;
const TRAILING_PUNCTUATION_REGEX = /[.,;:!?~'"”’}>]+$/;

const countChar = (input: string, char: string): number => {
  let count = 0;
  for (let i = 0; i < input.length; i += 1) {
    if (input[i] === char) {
      count += 1;
    }
  }
  return count;
};

// 문장 부호나 짝이 맞지 않는 닫는 괄호가 URL 끝에 붙었을 때 일반 텍스트로 분리한다.
const splitTrailingCharacters = (
  rawUrl: string,
): { url: string; trailing: string } => {
  let url = rawUrl;
  let trailing = '';

  while (url.length > 0) {
    const punctuationMatch = url.match(TRAILING_PUNCTUATION_REGEX);
    if (punctuationMatch) {
      trailing = punctuationMatch[0] + trailing;
      url = url.slice(0, -punctuationMatch[0].length);
      continue;
    }

    const lastChar = url[url.length - 1];
    if (
      (lastChar === ')' && countChar(url, ')') > countChar(url, '(')) ||
      (lastChar === ']' && countChar(url, ']') > countChar(url, '['))
    ) {
      trailing = lastChar + trailing;
      url = url.slice(0, -1);
      continue;
    }

    break;
  }

  return { url, trailing };
};

// 실제로 브라우저에서 열 수 있는 유효한 http/https URL인지 검증한다.
export const isSafeHttpUrl = (candidate: string): boolean => {
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    return (
      parsed.hostname.length > 0 &&
      (parsed.hostname === 'localhost' || parsed.hostname.includes('.')) &&
      !/^\.+$/.test(parsed.hostname)
    );
  } catch {
    return false;
  }
};

// 한 줄의 공지 텍스트를 일반 텍스트와 클릭 가능한 URL 세그먼트로 분리한다.
export const parseNoticeLineSegments = (line: string): NoticeTextSegment[] => {
  if (!line) {
    return [];
  }

  const segments: NoticeTextSegment[] = [];
  let lastIndex = 0;

  HTTP_URL_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = HTTP_URL_REGEX.exec(line)) !== null) {
    const matchStart = match.index;
    const rawMatch = match[0];
    const { url, trailing } = splitTrailingCharacters(rawMatch);

    if (!isSafeHttpUrl(url)) {
      continue;
    }

    if (matchStart > lastIndex) {
      segments.push({
        type: 'text',
        value: line.slice(lastIndex, matchStart),
      });
    }

    segments.push({
      type: 'url',
      value: url,
    });

    lastIndex = matchStart + rawMatch.length - trailing.length;
  }

  if (lastIndex < line.length) {
    segments.push({
      type: 'text',
      value: line.slice(lastIndex),
    });
  }

  return segments;
};
