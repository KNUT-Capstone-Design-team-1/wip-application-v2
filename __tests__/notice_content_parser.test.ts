import {
  isSafeHttpUrl,
  parseNoticeLineSegments,
} from '../src/features/notice/utils/notice_content_parser';

describe('notice content URL parser', () => {
  it('returns plain text segment when no URL is present', () => {
    expect(parseNoticeLineSegments('일반 공지 안내 문구입니다.')).toEqual([
      { type: 'text', value: '일반 공지 안내 문구입니다.' },
    ]);
  });

  it('parses standalone http and https URLs', () => {
    expect(parseNoticeLineSegments('https://whatispill.com/notice/1')).toEqual([
      { type: 'url', value: 'https://whatispill.com/notice/1' },
    ]);
    expect(parseNoticeLineSegments('http://example.com:8080/health')).toEqual([
      { type: 'url', value: 'http://example.com:8080/health' },
    ]);
  });

  it('parses inline URLs mixed with Korean text and multiple URLs on one line', () => {
    expect(
      parseNoticeLineSegments(
        '자세한 내용은 https://example.com/a?id=1 또는 https://example.org/b 를 참고하세요.',
      ),
    ).toEqual([
      { type: 'text', value: '자세한 내용은 ' },
      { type: 'url', value: 'https://example.com/a?id=1' },
      { type: 'text', value: ' 또는 ' },
      { type: 'url', value: 'https://example.org/b' },
      { type: 'text', value: ' 를 참고하세요.' },
    ]);
  });

  it('strips trailing punctuation and unmatched closing parentheses while preserving balanced ones', () => {
    expect(
      parseNoticeLineSegments('안내(https://example.com/guide?tab=1).'),
    ).toEqual([
      { type: 'text', value: '안내(' },
      { type: 'url', value: 'https://example.com/guide?tab=1' },
      { type: 'text', value: ').' },
    ]);

    expect(
      parseNoticeLineSegments(
        '참고: https://en.wikipedia.org/wiki/Aspirin_(medication).',
      ),
    ).toEqual([
      { type: 'text', value: '참고: ' },
      {
        type: 'url',
        value: 'https://en.wikipedia.org/wiki/Aspirin_(medication)',
      },
      { type: 'text', value: '.' },
    ]);
  });

  it('excludes Korean postposition attached directly to domain while preserving Korean paths', () => {
    expect(
      parseNoticeLineSegments('https://example.com에서 확인하세요.'),
    ).toEqual([
      { type: 'url', value: 'https://example.com' },
      { type: 'text', value: '에서 확인하세요.' },
    ]);

    expect(
      parseNoticeLineSegments('https://ko.wikipedia.org/wiki/타이레놀'),
    ).toEqual([
      { type: 'url', value: 'https://ko.wikipedia.org/wiki/타이레놀' },
    ]);
  });

  it('rejects non-http schemes and malformed URLs', () => {
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpUrl('file:///etc/passwd')).toBe(false);
    expect(isSafeHttpUrl('tel:01012345678')).toBe(false);
    expect(isSafeHttpUrl('https://')).toBe(false);
    expect(isSafeHttpUrl('https://.')).toBe(false);

    expect(
      parseNoticeLineSegments('javascript:alert(1) 및 https://. 확인'),
    ).toEqual([
      { type: 'text', value: 'javascript:alert(1) 및 https://. 확인' },
    ]);
  });
});
