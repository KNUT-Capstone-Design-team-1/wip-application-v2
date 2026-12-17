import * as SQLite from 'expo-sqlite';

// expo-sqlite는 성능 PRAGMA를 자동 설정하지 않으므로 연결 직후 트랜잭션 바깥에서 직렬 적용한다.
export const SQLITE_INIT_PRAGMAS = `
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;
  PRAGMA temp_store = MEMORY;
  PRAGMA cache_size = -16000;
  PRAGMA busy_timeout = 5000;
  PRAGMA foreign_keys = ON;
`;

let database: Promise<SQLite.SQLiteDatabase> | null = null;

// 병렬 조회도 PRAGMA 적용이 완료된 동일 연결을 기다린다(SE-04 SQLITE_BUSY 방지).
// 열기 또는 PRAGMA 적용에 실패하면 연결을 정리하고 다음 호출에서 재시도한다.
export const getDatabase = (): Promise<SQLite.SQLiteDatabase> => {
  database ??= (async () => {
    let db: SQLite.SQLiteDatabase | null = null;
    try {
      db = await SQLite.openDatabaseAsync('app.db');
      await db.execAsync(SQLITE_INIT_PRAGMAS);
      return db;
    } catch (error) {
      database = null;
      if (db) {
        await db.closeAsync().catch(() => {});
      }
      throw error;
    }
  })();
  return database;
};
