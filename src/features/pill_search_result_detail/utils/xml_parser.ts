import type {
  RawDocument,
  RawSection,
  RawArticle,
  RawParagraph,
  PillArticle,
  PillDocument,
  PillParagraph,
  PillSection,
} from '../types/pill_document_type';
import { XMLParser } from 'fast-xml-parser';

// stateless 파서 인스턴스를 재사용해 상세 XML 파싱마다 반복 생성 비용 제거
const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
});

// 단일·반복 XML 노드를 동일한 배열로 변환.
const asArray = <T>(value?: T | T[]): T[] => {
  const hasNoValue = !value;

  if (hasNoValue) {
    return [];
  }

  return Array.isArray(value) ? value : [value];
};

// 유효한 유니코드 값은 문자로 복원하고 범위를 벗어나면 원문을 유지한다.
const decodeCodePoint = (entity: string, value: number): string => {
  const isValidCodePoint = value >= 0 && value <= 0x10ffff;

  if (!isValidCodePoint) {
    return entity;
  }

  return String.fromCodePoint(value);
};

// 본문 HTML 엔티티 복원.
export const decodeHTMLEntities = (text: string): string =>
  text
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (entity, dec: string) =>
      decodeCodePoint(entity, Number(dec)),
    )
    .replace(/&#x([0-9a-fA-F]+);/gi, (entity, hex: string) =>
      decodeCodePoint(entity, parseInt(hex, 16)),
    );

// 표·일반 문단의 표시 데이터 변환.
const mapParagraph = (raw: RawParagraph): PillParagraph => {
  const paragraph: PillParagraph = { tagName: raw['@_tagName'] || '' };
  const text = String(raw['#text'] ?? raw.content ?? '').trim();

  const hasTextIndent =
    raw['@_textIndent'] !== undefined && raw['@_textIndent'] !== '';

  if (hasTextIndent) {
    paragraph.textIndent = String(raw['@_textIndent']);
  }

  const isTable = paragraph.tagName === 'table';

  if (isTable) {
    paragraph.table = text;

    return paragraph;
  }

  paragraph.content = decodeHTMLEntities(text);

  return paragraph;
};

// 조항과 하위 문단 변환.
const mapArticle = (raw: RawArticle): PillArticle => ({
  title: raw['@_title'] || '',
  paragraphs: asArray(raw.PARAGRAPH).map(mapParagraph),
});

// 절과 하위 조항 변환.
const mapSection = (raw: RawSection): PillSection => ({
  title: raw['@_title'] || '',
  articles: asArray(raw.ARTICLE).map(mapArticle),
});

// 상세 XML을 렌더링 전용 문서로 변환.
export const xmlToJson = (xml: string): { doc: PillDocument | null } => {
  const hasNoXml = !xml;

  if (hasNoXml) {
    return { doc: null };
  }

  try {
    const raw: { DOC?: RawDocument } = xmlParser.parse(xml);

    const document = raw?.DOC;
    const hasNoDocument = !document;

    if (hasNoDocument) {
      return { doc: null };
    }

    return {
      doc: {
        sections: asArray(document.SECTION).map(mapSection),
      },
    };
  } catch (error) {
    console.error('XML Parsing error:', error);

    return { doc: null };
  }
};
