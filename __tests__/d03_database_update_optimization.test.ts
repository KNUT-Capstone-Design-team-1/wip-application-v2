import * as FileSystem from 'expo-file-system/legacy';
import { GoogleCloud } from '@services/apis';
import {
  ALL_DATA_TABLES,
  TABLE_CONFIG_KEYS_MAP,
  TDataTable,
} from '@services/database/types';
import { DOWNLOAD_CONFIG } from '../src/features/database_update/constants';
import { databaseUpdateRepository } from '../src/features/database_update/data/repositories/database_update_repository';
import { databaseUpdateService } from '../src/features/database_update/services/database_update_service';
import { databaseDownloadService } from '../src/features/database_update/services/database_download_service';
import { databaseFileCache } from '../src/features/database_update/services/download/database_file_cache';
import { executeStreamingPhase } from '../src/features/database_update/services/pipeline/streaming_phase';
import { getRequiredDatabaseUpdates } from '../src/features/database_update/utils/updateCheck';

jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: jest.fn(),
}));

jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///mock/',
  cacheDirectory: 'file:///cache/',
  getInfoAsync: jest.fn().mockResolvedValue({ exists: true, size: 0 }),
  makeDirectoryAsync: jest.fn().mockResolvedValue(undefined),
  readAsStringAsync: jest.fn().mockRejectedValue(new Error('not found')),
  writeAsStringAsync: jest.fn().mockResolvedValue(undefined),
  deleteAsync: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual(
    '@react-native-async-storage/async-storage/jest/async-storage-mock',
  ),
);

jest.mock('@utils/logger', () => ({
  __esModule: true,
  default: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

jest.mock('@utils/index', () => ({
  logger: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

jest.mock('@services/apis', () => ({
  GoogleCloud: {
    ResourceDataAPI: {
      requestResourceData: jest.fn(),
      requestResourceDataRaw: jest.fn(),
    },
  },
}));

describe('D-03: updateCheck getAllConfig() 1회 통합', () => {
  beforeEach(() => {
    databaseUpdateService.clearVersionCache();
    jest.clearAllMocks();
  });

  it('9개 테이블 검사 시 getAllConfigs() 1회만 호출하고 개별 getConfigs()는 호출하지 않는다', async () => {
    const serverVersions = Object.fromEntries(
      ALL_DATA_TABLES.map((table) => [
        table,
        { schemaVersion: 2, dataVersion: 10 },
      ]),
    ) as Awaited<
      ReturnType<typeof databaseUpdateRepository.getDatabaseVersion>
    >;

    const allLocalConfigs = ALL_DATA_TABLES.flatMap((table) => {
      const [schemaKey, dataKey] = TABLE_CONFIG_KEYS_MAP[table];
      const isOutdated = table === 'pill_data';
      return [
        { key: schemaKey, value: 2 },
        { key: dataKey, value: isOutdated ? 9 : 10 },
      ];
    });

    const getVersionSpy = jest
      .spyOn(databaseUpdateRepository, 'getDatabaseVersion')
      .mockResolvedValueOnce(serverVersions);
    const getAllConfigsSpy = jest
      .spyOn(databaseUpdateRepository, 'getAllConfigs')
      .mockResolvedValueOnce(allLocalConfigs);
    const getConfigsSpy = jest.spyOn(databaseUpdateRepository, 'getConfigs');

    const { updatesNeeded, isForceUpdate } = await getRequiredDatabaseUpdates();

    expect(getVersionSpy).toHaveBeenCalledTimes(1);
    expect(getAllConfigsSpy).toHaveBeenCalledTimes(1);
    expect(getConfigsSpy).not.toHaveBeenCalled();
    expect(updatesNeeded).toEqual([
      {
        table: 'pill_data',
        schemaVer: 2,
        dataVer: 10,
        oldSchemaVer: 2,
        oldDataVer: 9,
      },
    ]);
    expect(isForceUpdate).toBe(false);

    getVersionSpy.mockRestore();
    getAllConfigsSpy.mockRestore();
    getConfigsSpy.mockRestore();
  });
});

describe('D-03: 원문 JSON 직접 캐싱(이중 직렬화 제거) 및 타이머 정리', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('fetchAndCachePageData는 raw JSON 문자열을 그대로 파일에 저장하고 JSON.stringify를 호출하지 않는다', async () => {
    const rawJson =
      '{"resource":[{"ITEM_SEQ":"100"}],"total":1,"totalPage":1,"current":1}';

    const ensureDirSpy = jest
      .spyOn(databaseFileCache, 'ensureTempDirectory')
      .mockResolvedValueOnce('file:///mock/db_updates/');
    const readCacheSpy = jest
      .spyOn(databaseFileCache, 'readCachedPageData')
      .mockResolvedValueOnce(null);
    jest
      .mocked(GoogleCloud.ResourceDataAPI.requestResourceDataRaw)
      .mockResolvedValueOnce(rawJson);

    const stringifySpy = jest.spyOn(JSON, 'stringify');
    const clearTimeoutSpy = jest.spyOn(global, 'clearTimeout');

    const result = await databaseDownloadService.fetchAndCachePageData(
      'pill_data',
      1,
    );

    expect(result).toEqual({
      resource: [{ ITEM_SEQ: '100' }],
      total: 1,
      totalPage: 1,
      current: 1,
    });
    expect(FileSystem.writeAsStringAsync).toHaveBeenCalledWith(
      'file:///mock/db_updates/pill_data_p1.json',
      rawJson,
    );
    expect(stringifySpy).not.toHaveBeenCalled();
    expect(clearTimeoutSpy).toHaveBeenCalled();

    ensureDirSpy.mockRestore();
    readCacheSpy.mockRestore();
    stringifySpy.mockRestore();
    clearTimeoutSpy.mockRestore();
  });
});

describe('D-03: 스트리밍 동시 다운로드 버퍼 축소(MAX_CONCURRENT_DOWNLOADS=2) 및 total 보존', () => {
  it('동시 버퍼가 2페이지로 제한되고 1페이지 참조 해제 후에도 expectedTotal로 행 수를 검증한다', async () => {
    expect(DOWNLOAD_CONFIG.MAX_CONCURRENT_DOWNLOADS).toBe(2);

    const requested: number[] = [];
    let notifyFirstInsert!: () => void;
    let releaseFirstInsert!: () => void;
    const firstInsertEntered = new Promise<void>((resolve) => {
      notifyFirstInsert = resolve;
    });

    const fetchSpy = jest
      .spyOn(databaseDownloadService, 'fetchAndCachePageData')
      .mockImplementation(async (_table, page) => {
        requested.push(page);
        return {
          resource: [{ ITEM_SEQ: String(page) }] as never,
          total: 999,
          totalPage: 5,
          current: page,
        };
      });

    const saveStateSpy = jest
      .spyOn(databaseDownloadService, 'saveUpdateState')
      .mockResolvedValue(undefined);
    const initTableSpy = jest
      .spyOn(databaseUpdateService, 'initTable')
      .mockResolvedValue('OK');
    const insertSpy = jest
      .spyOn(databaseUpdateRepository, 'insertData')
      .mockImplementation(async (_table, rows) => {
        if ((rows[0] as { ITEM_SEQ?: string })?.ITEM_SEQ === '1') {
          notifyFirstInsert();
          await new Promise<void>((done) => {
            releaseFirstInsert = done;
          });
        }
      });
    const indexSpy = jest
      .spyOn(databaseUpdateRepository, 'initTableIndexes')
      .mockResolvedValue(undefined);
    const verifySpy = jest
      .spyOn(databaseUpdateService, 'verifyInsertedRowCount')
      .mockResolvedValue(undefined);
    const versionSpy = jest
      .spyOn(databaseUpdateService, 'updateDatabaseVersion')
      .mockResolvedValue('OK');

    const callbacks = {
      setUpdateCurrentTable: jest.fn(),
      setUpdateStatus: jest.fn(),
      setUpdateProgress: jest.fn(),
      setTotalPages: jest.fn(),
      setUpdateCurrentPage: jest.fn(),
      setOverallProgress: jest.fn(),
    };

    try {
      const runPromise = executeStreamingPhase(
        [
          {
            table: 'pill_data' as TDataTable,
            schemaVer: 1,
            dataVer: 1,
            oldSchemaVer: 0,
            oldDataVer: 0,
          },
        ],
        { current: 0 },
        () => false,
        callbacks,
      );

      await firstInsertEntered;
      // 1페이지 삽입 진행 중에는 1페이지 + 버퍼 2페이지(2, 3)까지만 요청되어야 한다.
      expect(requested).toEqual([1, 2, 3]);

      releaseFirstInsert();
      await runPromise;

      expect(requested).toEqual([1, 2, 3, 4, 5]);
      expect(verifySpy).toHaveBeenCalledWith('pill_data', 999);
    } finally {
      fetchSpy.mockRestore();
      saveStateSpy.mockRestore();
      initTableSpy.mockRestore();
      insertSpy.mockRestore();
      indexSpy.mockRestore();
      verifySpy.mockRestore();
      versionSpy.mockRestore();
    }
  });
});
