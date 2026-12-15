import { AxiosError, isAxiosError } from 'axios';
import { callAPI } from './api_call';
import config from './config.json';

describe('callAPI', () => {
  jest.setTimeout(60 * 1000);

  it('API 호출', async () => {
    const started = new Date();

    const { apiList } = config;

    if (!apiList.some((v) => !/^_/.test(v))) {
      console.log(
        '[CALL-API] No API list. check config.json. delete "_" at apiList element',
      );
      return;
    }

    try {
      const results = await callAPI();
      if (apiList.includes('training-data-collector')) {
        const { front, back } = results['training-data-collector'];
        const keyPattern =
          /^training-data\/[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}\.jpg$/i;
        expect(front).toMatch(keyPattern);
        expect(back).toMatch(keyPattern);
        expect(front).not.toBe(back);
      }

      const executeSeconds = new Date().getTime() - started.getTime();

      console.log(
        `[CALL-API] execute ${Math.floor(executeSeconds / 1000)} seconds. result: ${JSON.stringify(results, null, 2)}`,
      );
    } catch (e) {
      if (isAxiosError(e)) {
        console.log((e as AxiosError<string>).response?.data);
        throw new Error(`API 요청 실패 (${e.response?.status ?? e.code})`);
      }

      console.log(`[CALL-API] error. ${(e as Error).stack || e}`);
      throw e;
    }
  });
});
