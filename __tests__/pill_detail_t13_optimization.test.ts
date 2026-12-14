import {
  buildTableHighlightCommand,
  buildTableKeywordScript,
  buildTableSearchCommand,
} from '../src/features/pill_search_result_detail/utils/table_keyword_script';
import { buildTableWebViewHtml } from '../src/features/pill_search_result_detail/utils/table_webview_html';
import { parseTableWebViewMessage } from '../src/features/pill_search_result_detail/utils/table_webview_message';
import {
  findProhibitedReferences,
  prepareProhibitedDocument,
} from '../src/services/database/matching/prohibited_substances';

describe('T-13 TableWebView in-place highlight protocol', () => {
  it('generates keyword-independent HTML with normalize-based in-place script', () => {
    const html = buildTableWebViewHtml(
      '<table><tr><td>식후 복용하세요</td></tr></table>',
      'android',
      'pill-table-1',
    );
    const script = buildTableKeywordScript('pill-table-1');

    expect(html).toContain('id="table-content"');
    expect(script).toContain('function clearHighlights()');
    expect(script).toContain('root.normalize()');
    expect(script).toContain('window.runKeywordSearch');
    expect(script).toContain('window.applyKeywordMatches');
    expect(script).toContain("type: 'ready'");
  });

  it('serializes searchVersion and escapes angle brackets in injected commands', () => {
    const searchCmd = buildTableSearchCommand('pill-table-1', 3, ['<script>']);
    expect(searchCmd).toContain('window.runKeywordSearch');
    expect(searchCmd).toContain(', 3, ');
    expect(searchCmd).toContain('\\u003cscript>');

    const highlightCmd = buildTableHighlightCommand(
      [{ index: 0, text: '식후 복용하세요' }],
      ['복용'],
      'pill-table-1',
      3,
    );
    expect(highlightCmd).toContain('window.applyKeywordMatches');
    expect(highlightCmd).toContain(', 3, ');
    expect(highlightCmd).toContain('"start":3');
    expect(highlightCmd).toContain('"end":5');
  });

  it('parses ready and versioned messages while rejecting stale or malformed ones', () => {
    expect(
      parseTableWebViewMessage(
        JSON.stringify({ type: 'ready', documentId: 'pill-table-1' }),
        'pill-table-1',
      ),
    ).toEqual({ type: 'ready', documentId: 'pill-table-1' });

    expect(
      parseTableWebViewMessage(
        JSON.stringify({
          type: 'textNodes',
          documentId: 'pill-table-1',
          searchVersion: 2,
          nodes: [{ index: 0, text: '복용' }],
        }),
        'pill-table-1',
      ),
    ).toEqual({
      type: 'textNodes',
      documentId: 'pill-table-1',
      searchVersion: 2,
      nodes: [{ index: 0, text: '복용' }],
    });

    expect(
      parseTableWebViewMessage(
        JSON.stringify({
          type: 'height',
          documentId: 'pill-table-1',
          searchVersion: 2,
          height: 120.2,
        }),
        'pill-table-1',
      ),
    ).toEqual({
      type: 'height',
      documentId: 'pill-table-1',
      searchVersion: 2,
      height: 131,
    });

    // searchVersion 누락 시 invalid
    expect(
      parseTableWebViewMessage(
        JSON.stringify({
          type: 'matches',
          documentId: 'pill-table-1',
          matches: [],
        }),
        'pill-table-1',
      ),
    ).toEqual({ type: 'invalid' });

    // 다른 documentId 메시지는 invalid
    expect(
      parseTableWebViewMessage(
        JSON.stringify({ type: 'ready', documentId: 'pill-table-999' }),
        'pill-table-1',
      ),
    ).toEqual({ type: 'invalid' });
  });
});

describe('T-13 prohibited_substances cached RegExp matching', () => {
  it('matches hyphen/space chemical variants accurately across repeated calls without substring false positives', () => {
    const doc1 = prepareProhibitedDocument({
      contents: 'Contains alphapinene and caffeine',
    });
    const doc2 = prepareProhibitedDocument({
      contents: 'Contains supercaffeineonly compound',
    });
    const docs = [doc1, doc2].filter((d): d is NonNullable<typeof d> => !!d);

    const first = findProhibitedReferences(docs, 'alpha-pinene, caffeine');
    const second = findProhibitedReferences(docs, 'alpha-pinene, caffeine');

    expect(first).toHaveLength(2);
    expect(first.map((r) => r.ingredient)).toEqual([
      'alpha-pinene',
      'caffeine',
    ]);
    expect(second).toEqual(first);
  });
});
