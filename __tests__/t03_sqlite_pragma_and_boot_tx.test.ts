import { DatabaseSync } from 'node:sqlite';
import * as SQLite from 'expo-sqlite';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as sqliteMod from '../src/services/database/sqlite';
import { initDatabase } from '../src/services/database';

const mockOpenDatabaseAsync = jest.fn();

jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: (...args: unknown[]) => mockOpenDatabaseAsync(...args),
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

describe('T-03 D-01 & SE-04: SQLite PRAGMA 직렬 초기화 및 부팅 단일 트랜잭션', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
  });

  it('PRAGMA 적용 실패 시 열린 연결을 닫고 다음 getDatabase() 호출에서 정상 복구한다', async () => {
    const failedDb = {
      execAsync: jest.fn().mockRejectedValueOnce(new Error('SQLITE_BUSY')),
      closeAsync: jest.fn().mockResolvedValue(undefined),
    };
    const healthyDb = {
      execAsync: jest.fn().mockResolvedValue(undefined),
      closeAsync: jest.fn().mockResolvedValue(undefined),
    };

    mockOpenDatabaseAsync
      .mockResolvedValueOnce(failedDb)
      .mockResolvedValueOnce(healthyDb);

    // 1) 첫 호출: PRAGMA 실패 -> closeAsync 호출 및 싱글톤 캐시 초기화
    await expect(sqliteMod.getDatabase()).rejects.toThrow('SQLITE_BUSY');
    expect(failedDb.closeAsync).toHaveBeenCalledTimes(1);

    // 2) 병렬 재시도: openDatabaseAsync 및 PRAGMA 직렬 실행이 각 1회만 수행되고 같은 연결 반환
    const [conn1, conn2] = await Promise.all([
      sqliteMod.getDatabase(),
      sqliteMod.getDatabase(),
    ]);
    expect(conn1).toBe(healthyDb);
    expect(conn2).toBe(healthyDb);
    expect(mockOpenDatabaseAsync).toHaveBeenCalledTimes(2);
    expect(healthyDb.execAsync).toHaveBeenCalledTimes(1);
    expect(healthyDb.execAsync).toHaveBeenCalledWith(
      sqliteMod.SQLITE_INIT_PRAGMAS,
    );

    // 필수 PRAGMA 6종 포함 여부 확인
    expect(sqliteMod.SQLITE_INIT_PRAGMAS).toContain(
      'PRAGMA journal_mode = WAL;',
    );
    expect(sqliteMod.SQLITE_INIT_PRAGMAS).toContain(
      'PRAGMA synchronous = NORMAL;',
    );
    expect(sqliteMod.SQLITE_INIT_PRAGMAS).toContain(
      'PRAGMA temp_store = MEMORY;',
    );
    expect(sqliteMod.SQLITE_INIT_PRAGMAS).toContain(
      'PRAGMA cache_size = -16000;',
    );
    expect(sqliteMod.SQLITE_INIT_PRAGMAS).toContain(
      'PRAGMA busy_timeout = 5000;',
    );
    expect(sqliteMod.SQLITE_INIT_PRAGMAS).toContain(
      'PRAGMA foreign_keys = ON;',
    );
  });

  it('실제 SQLite에서 initDatabase()가 단일 트랜잭션으로 완료되고 FK 활성 상태에서도 마스터 테이블 DROP이 충돌하지 않는다', async () => {
    const nativeSqlite = new DatabaseSync(':memory:');
    const events: string[] = [];
    let inTransaction = false;
    let pragmaInsideTransaction = false;
    let transactionCount = 0;

    const realDbAdapter = {
      execAsync: async (sql: string) => {
        if (inTransaction && /PRAGMA\s+foreign_keys/i.test(sql)) {
          pragmaInsideTransaction = true;
        }
        nativeSqlite.exec(sql);
      },
      runAsync: async (sql: string, params: unknown[] = []) =>
        nativeSqlite.prepare(sql).run(...(params as never[])),
      getFirstAsync: async (sql: string, params: unknown[] = []) =>
        nativeSqlite.prepare(sql).get(...(params as never[])) ?? null,
      getAllAsync: async (sql: string, params: unknown[] = []) =>
        nativeSqlite.prepare(sql).all(...(params as never[])),
      withTransactionAsync: async (task: () => Promise<void>) => {
        transactionCount += 1;
        events.push('tx:begin');
        inTransaction = true;
        nativeSqlite.exec('BEGIN');
        try {
          await task();
          nativeSqlite.exec('COMMIT');
          events.push('tx:commit');
        } catch (e) {
          nativeSqlite.exec('ROLLBACK');
          throw e;
        } finally {
          inTransaction = false;
        }
      },
      closeAsync: async () => {
        nativeSqlite.close();
      },
    } as unknown as SQLite.SQLiteDatabase;

    const getItemSpy = jest
      .spyOn(AsyncStorage, 'getItem')
      .mockImplementation(async () => {
        events.push(
          inTransaction ? 'asyncStorage:insideTx' : 'asyncStorage:outsideTx',
        );
        return null;
      });

    const getDbSpy = jest
      .spyOn(sqliteMod, 'getDatabase')
      .mockImplementation(async () => {
        await realDbAdapter.execAsync(sqliteMod.SQLITE_INIT_PRAGMAS);
        return realDbAdapter;
      });

    try {
      await initDatabase();

      // 1. 부팅 DDL 전체가 정확히 1회 트랜잭션으로 실행되었고, 트랜잭션 내부 PRAGMA 실행이 없다.
      expect(transactionCount).toBe(1);
      expect(pragmaInsideTransaction).toBe(false);

      // 2. AsyncStorage 마이그레이션은 트랜잭션 커밋 이후(락 바깥)에 실행된다.
      expect(events).toEqual([
        'tx:begin',
        'tx:commit',
        'asyncStorage:outsideTx',
      ]);

      // 3. foreign_keys=ON 활성화 및 기본 폴더/config 초기화 확인
      const fkRow = nativeSqlite.prepare('PRAGMA foreign_keys').get() as {
        foreign_keys: number;
      };
      expect(fkRow.foreign_keys).toBe(1);

      const defaultFolder = nativeSqlite
        .prepare('SELECT name FROM saved_pill_folders WHERE is_default = 1')
        .get() as { name: string } | undefined;
      expect(defaultFolder?.name).toBe('기본');

      // 4. SE-04 검증: foreign_keys=ON 상태에서 서버 마스터 테이블 DROP TABLE 충돌 없음
      nativeSqlite.exec(
        'CREATE TABLE IF NOT EXISTS pill_data (ITEM_SEQ TEXT PRIMARY KEY)',
      );
      expect(() =>
        nativeSqlite.exec('DROP TABLE IF EXISTS pill_data'),
      ).not.toThrow();
    } finally {
      getDbSpy.mockRestore();
      getItemSpy.mockRestore();
      nativeSqlite.close();
    }
  });
});
