import { runDatabaseTransaction } from '@services/database/transaction';
import { buildSavedItemMetadata } from '@services/database/queries/saved_item_metadata';
import {
  queryRowsInBatches,
  splitQueryValues,
} from '@services/database/query_batch';
import { getReminderPillMetadata } from './pill_reminder_item_queries';
import { getDatabase } from '@services/database/sqlite';
import {
  IDbReminderRow,
  IDbReminderItemRow,
  IPillReminderPillData,
  IPillReminderSavedPill,
  IPillReminderFolderInfo,
  IPillReminderItemPayload,
  IPillReminderInsertPayload,
} from '@features/pill_reminder/types/pill_reminder_data_type';
import logger from '@utils/logger';

// 복용 알림 데이터소스 에러 로깅 헬퍼 함수
const logSqliteError = (operation: string, error: unknown) => {
  logger.error(
    `[PILL-REMINDER-SQLITE-DATASOURCE] Failed to ${operation}: ${error}`,
  );
};

const savedMetadata = buildSavedItemMetadata('s', 'p');
const reminderMetadata = buildSavedItemMetadata('pri', 'pd');

// SQLite 기반 복용 알림 데이터 소스 구현체
export const pillReminderSqliteDataSource = {
  // 모든 복용 알림 행 조회
  async getAllReminders(): Promise<IDbReminderRow[]> {
    try {
      const db = await getDatabase();

      const selectAllRemindersQuery = `
        SELECT * 
        FROM pill_reminders 
        ORDER BY times ASC, id ASC
      `;

      return await db.getAllAsync<IDbReminderRow>(selectAllRemindersQuery);
    } catch (e) {
      logSqliteError('getAllReminders', e);
      return [];
    }
  },

  // 특정 알약이 포함된 복용 알림 행 목록 조회
  async getRemindersByItemSeq(itemSeq: string): Promise<IDbReminderRow[]> {
    try {
      const db = await getDatabase();

      const selectByItemSeqQuery = `
        SELECT pr.*
        FROM pill_reminders pr
        WHERE pr.id IN (
          SELECT reminder_id FROM pill_reminder_items WHERE item_seq = ?
        )
        ORDER BY pr.times ASC, pr.id ASC
      `;

      return await db.getAllAsync<IDbReminderRow>(selectByItemSeqQuery, [
        itemSeq,
      ]);
    } catch (e) {
      logSqliteError('getRemindersByItemSeq', e);
      return [];
    }
  },

  // 여러 알약들(item_seq 배열)이 포함된 복용 알림 행 목록 조회
  async getRemindersByItemSeqs(itemSeqs: string[]): Promise<IDbReminderRow[]> {
    try {
      if (itemSeqs.length === 0) {
        return [];
      }

      const db = await getDatabase();

      const selectByItemSeqsQuery = (placeholders: string) => `
        SELECT pr.*
        FROM pill_reminders pr
        WHERE pr.id IN (
          SELECT reminder_id FROM pill_reminder_items
          WHERE item_seq IN (${placeholders})
        )
        ORDER BY pr.times ASC, pr.id ASC
      `;

      const rows = await queryRowsInBatches<IDbReminderRow>(
        db,
        itemSeqs,
        selectByItemSeqsQuery,
      );
      return [...new Map(rows.map((row) => [row.id, row])).values()].sort(
        (a, b) =>
          a.times < b.times ? -1 : a.times > b.times ? 1 : a.id - b.id,
      );
    } catch (e) {
      logSqliteError('getRemindersByItemSeqs', e);
      return [];
    }
  },

  // ID 기준 단일 복용 알림 행 조회
  async getReminderById(id: number): Promise<IDbReminderRow | null> {
    try {
      const db = await getDatabase();

      const selectByIdQuery = `
        SELECT * 
        FROM pill_reminders 
        WHERE id = ?
      `;

      return await db.getFirstAsync<IDbReminderRow>(selectByIdQuery, [id]);
    } catch (e) {
      logSqliteError('getReminderById', e);
      return null;
    }
  },

  // 여러 알림 ID들에 포함된 하위 알약 항목 조회
  async getReminderItemsByReminderIds(
    reminderIds: number[],
  ): Promise<IDbReminderItemRow[]> {
    try {
      if (reminderIds.length === 0) {
        return [];
      }

      const db = await getDatabase();

      const selectItemsByReminderIdsQuery = (placeholders: string) => `
        SELECT 
          pri.id,
          pri.reminder_id,
          pri.item_seq,
          pri.item_name,
          pri.dosage,
          COALESCE(pd.ITEM_IMAGE, '') as ITEM_IMAGE,
          ${reminderMetadata.className} as CLASS_NAME,
          ${reminderMetadata.manufacturer} as ENTP_NAME
        FROM pill_reminder_items pri
        ${reminderMetadata.joins}
        WHERE pri.reminder_id IN (${placeholders})
        ORDER BY pri.id ASC
      `;

      const rows = await queryRowsInBatches<IDbReminderItemRow>(
        db,
        reminderIds,
        selectItemsByReminderIdsQuery,
      );
      return rows.sort((a, b) => a.id - b.id);
    } catch (e) {
      logSqliteError('getReminderItemsByReminderIds', e);
      return [];
    }
  },

  // 특정 알림 ID의 하위 알약 항목 조회
  async getReminderItemsByReminderId(
    reminderId: number,
  ): Promise<IDbReminderItemRow[]> {
    try {
      const db = await getDatabase();

      const selectItemsByReminderIdQuery = `
        SELECT 
          pri.id,
          pri.reminder_id,
          pri.item_seq,
          pri.item_name,
          pri.dosage,
          COALESCE(pd.ITEM_IMAGE, '') as ITEM_IMAGE,
          ${reminderMetadata.className} as CLASS_NAME,
          ${reminderMetadata.manufacturer} as ENTP_NAME
        FROM pill_reminder_items pri
        ${reminderMetadata.joins}
        WHERE pri.reminder_id = ?
        ORDER BY pri.id ASC
      `;

      return await db.getAllAsync<IDbReminderItemRow>(
        selectItemsByReminderIdQuery,
        [reminderId],
      );
    } catch (e) {
      logSqliteError('getReminderItemsByReminderId', e);
      return [];
    }
  },

  // pill_data 테이블에서 특정 item_seq 목록 조회
  async getPillDataBySeqs(
    itemSeqs: string[],
  ): Promise<IPillReminderPillData[]> {
    try {
      if (itemSeqs.length === 0) {
        return [];
      }

      const db = await getDatabase();
      return await getReminderPillMetadata(db, itemSeqs);
    } catch (e) {
      logSqliteError('getPillDataBySeqs', e);
      return [];
    }
  },

  // saved_pills 테이블에서 누락된 item_seq 목록 조회
  async getSavedPillsBySeqs(
    itemSeqs: string[],
  ): Promise<IPillReminderSavedPill[]> {
    try {
      if (itemSeqs.length === 0) {
        return [];
      }

      const db = await getDatabase();

      const selectSavedPillsQuery = (placeholders: string) => `
        SELECT DISTINCT item_seq, item_name 
        FROM saved_pills 
        WHERE item_seq IN (${placeholders})
      `;

      const rows = await queryRowsInBatches<IPillReminderSavedPill>(
        db,
        itemSeqs,
        selectSavedPillsQuery,
      );
      return rows;
    } catch (e) {
      logSqliteError('getSavedPillsBySeqs', e);
      return [];
    }
  },

  // 특정 알약이 속한 보관함 폴더 정보 조회
  async getFolderInfoByItemSeq(
    itemSeq: string,
  ): Promise<IPillReminderFolderInfo | null> {
    try {
      const db = await getDatabase();

      const selectFolderInfoQuery = `
        SELECT f.id, f.name
        FROM saved_pills s
        INNER JOIN saved_pill_folders f ON s.folder_id = f.id
        WHERE s.item_seq = ?
        LIMIT 1
      `;

      return await db.getFirstAsync<IPillReminderFolderInfo>(
        selectFolderInfoQuery,
        [itemSeq],
      );
    } catch (e) {
      logSqliteError('getFolderInfoByItemSeq', e);
      return null;
    }
  },

  // 특정 알약의 folder_id 조회
  async getSavedPillFolderIdByItemSeq(itemSeq: string): Promise<number | null> {
    try {
      const db = await getDatabase();

      const selectSavedPillFolderIdQuery = `
        SELECT folder_id 
        FROM saved_pills 
        WHERE item_seq = ? 
        LIMIT 1
      `;

      const savedPill = await db.getFirstAsync<{ folder_id: number }>(
        selectSavedPillFolderIdQuery,
        [itemSeq],
      );

      return savedPill?.folder_id ?? null;
    } catch (e) {
      logSqliteError('getSavedPillFolderIdByItemSeq', e);
      return null;
    }
  },

  // 기존 등록된 알림 개수 조회
  async getExistingReminderCount(): Promise<number> {
    try {
      const db = await getDatabase();

      const selectReminderCountQuery = `
        SELECT COUNT(*) as count 
        FROM pill_reminders
      `;

      const existingCountRow = await db.getFirstAsync<{ count: number }>(
        selectReminderCountQuery,
      );

      return existingCountRow?.count || 0;
    } catch (e) {
      logSqliteError('getExistingReminderCount', e);
      return 0;
    }
  },

  // 전체 보관함 폴더 목록 조회
  async getFolders(): Promise<IPillReminderFolderInfo[]> {
    try {
      const db = await getDatabase();

      const selectFoldersQuery = `
        SELECT id, name, is_default 
        FROM saved_pill_folders 
        ORDER BY id ASC
      `;

      return await db.getAllAsync<IPillReminderFolderInfo>(selectFoldersQuery);
    } catch (e) {
      logSqliteError('getFolders', e);
      return [];
    }
  },

  // 특정 폴더에 속한 알약 목록 조회
  async getPillsByFolder(
    folderId: number,
  ): Promise<(IPillReminderSavedPill & Partial<IPillReminderPillData>)[]> {
    try {
      const db = await getDatabase();

      const selectPillsByFolderQuery = `
        SELECT 
          s.item_seq,
          ${savedMetadata.itemName} as item_name,
          COALESCE(p.ITEM_IMAGE, '') as ITEM_IMAGE,
          ${savedMetadata.className} as CLASS_NAME,
          ${savedMetadata.manufacturer} as ENTP_NAME
        FROM saved_pills s
        ${savedMetadata.joins}
        WHERE s.folder_id = ?
        ORDER BY s.idx DESC
      `;

      return await db.getAllAsync<
        IPillReminderSavedPill & Partial<IPillReminderPillData>
      >(selectPillsByFolderQuery, [folderId]);
    } catch (e) {
      logSqliteError('getPillsByFolder', e);
      return [];
    }
  },

  // 복용 알림에 등록된 item_seq 목록 조회
  async getRemindedItemSeqs(folderId?: number): Promise<string[]> {
    try {
      const db = await getDatabase();

      if (folderId) {
        const selectRemindedByFolderQuery = `
          SELECT DISTINCT pri.item_seq 
          FROM pill_reminder_items pri
          INNER JOIN pill_reminders pr ON pri.reminder_id = pr.id
          WHERE pr.folder_id = ?
        `;

        const rows = await db.getAllAsync<{ item_seq: string }>(
          selectRemindedByFolderQuery,
          [folderId],
        );

        return rows.map((r) => r.item_seq);
      }

      const selectAllRemindedSeqsQuery = `
        SELECT DISTINCT item_seq 
        FROM pill_reminder_items
      `;

      const rows = await db.getAllAsync<{ item_seq: string }>(
        selectAllRemindedSeqsQuery,
      );

      return rows.map((r) => r.item_seq);
    } catch (e) {
      logSqliteError('getRemindedItemSeqs', e);
      return [];
    }
  },

  // 복용 알림 및 하위 알약 항목 트랜잭션 일괄 삽입
  async insertReminderWithItems(
    reminders: IPillReminderInsertPayload[],
  ): Promise<number[]> {
    const db = await getDatabase();
    const createdIds: number[] = [];

    const insertReminderQuery = `
      INSERT INTO pill_reminders (folder_id, title, memo, times, days, is_enabled) 
      VALUES (?, ?, ?, ?, ?, 1)
    `;

    const insertItemQuery = `
      INSERT OR REPLACE INTO pill_reminder_items (reminder_id, item_seq, item_name, dosage) 
      VALUES (?, ?, ?, ?)
    `;

    await runDatabaseTransaction(db, async () => {
      for (const r of reminders) {
        const result = await db.runAsync(insertReminderQuery, [
          r.folderId,
          r.title,
          r.memo,
          r.timesStr,
          r.daysStr,
        ]);

        const reminderId = result.lastInsertRowId;
        createdIds.push(reminderId);

        for (const item of r.items) {
          await db.runAsync(insertItemQuery, [
            reminderId,
            item.item_seq,
            item.item_name,
            item.dosage || 1,
          ]);
        }
      }
    });

    return createdIds;
  },

  // 복용 알림 및 하위 항목 트랜잭션 갱신
  async updateReminderWithItems(
    id: number,
    targetFolderId: number | undefined,
    title: string,
    memo: string,
    timesStr: string,
    daysStr: string,
    items: IPillReminderItemPayload[],
  ): Promise<void> {
    const db = await getDatabase();

    const updateWithFolderQuery = `
      UPDATE pill_reminders 
      SET folder_id = ?, title = ?, memo = ?, times = ?, days = ?, updated_at = datetime('now', 'localtime') 
      WHERE id = ?
    `;

    const updateWithoutFolderQuery = `
      UPDATE pill_reminders 
      SET title = ?, memo = ?, times = ?, days = ?, updated_at = datetime('now', 'localtime') 
      WHERE id = ?
    `;

    const deleteItemsQuery = `
      DELETE FROM pill_reminder_items 
      WHERE reminder_id = ?
    `;

    const insertItemQuery = `
      INSERT INTO pill_reminder_items (reminder_id, item_seq, item_name, dosage) 
      VALUES (?, ?, ?, ?)
    `;

    await runDatabaseTransaction(db, async () => {
      if (targetFolderId) {
        await db.runAsync(updateWithFolderQuery, [
          targetFolderId,
          title,
          memo,
          timesStr,
          daysStr,
          id,
        ]);
      } else {
        await db.runAsync(updateWithoutFolderQuery, [
          title,
          memo,
          timesStr,
          daysStr,
          id,
        ]);
      }

      await db.runAsync(deleteItemsQuery, [id]);

      for (const item of items) {
        await db.runAsync(insertItemQuery, [
          id,
          item.item_seq,
          item.item_name,
          item.dosage || 1,
        ]);
      }
    });
  },

  // 복용 알림 활성 상태 토글
  async toggleReminder(id: number, isEnabled: boolean): Promise<boolean> {
    try {
      const db = await getDatabase();

      const toggleQuery = `
        UPDATE pill_reminders 
        SET is_enabled = ?, updated_at = datetime('now', 'localtime') 
        WHERE id = ?
      `;

      await db.runAsync(toggleQuery, [isEnabled ? 1 : 0, id]);

      return true;
    } catch (e) {
      logSqliteError('toggleReminder', e);
      return false;
    }
  },

  // 특정 복용 알림 삭제
  async deleteReminder(id: number): Promise<boolean> {
    try {
      const db = await getDatabase();

      const deleteQuery = `
        DELETE FROM pill_reminders 
        WHERE id = ?
      `;

      await db.runAsync(deleteQuery, [id]);

      return true;
    } catch (e) {
      logSqliteError('deleteReminder', e);
      return false;
    }
  },

  // 복용 알림 다중 일괄 삭제 (단일 트랜잭션 처리)
  async deleteReminders(ids: number[]): Promise<boolean> {
    try {
      const uniqueIds = [...new Set(ids)];
      if (uniqueIds.length === 0) {
        return true;
      }

      const db = await getDatabase();

      await runDatabaseTransaction(db, async () => {
        for (const chunk of splitQueryValues(uniqueIds)) {
          const placeholders = chunk.map(() => '?').join(',');
          await db.runAsync(
            `DELETE FROM pill_reminders WHERE id IN (${placeholders})`,
            chunk,
          );
        }
      });

      return true;
    } catch (e) {
      logSqliteError('deleteReminders', e);
      return false;
    }
  },

  // 모든 복용 알림 전체 삭제
  async deleteAllReminders(): Promise<boolean> {
    try {
      const db = await getDatabase();

      const deleteAllQuery = `DELETE FROM pill_reminders`;

      await db.runAsync(deleteAllQuery);

      return true;
    } catch (e) {
      logSqliteError('deleteAllReminders', e);
      return false;
    }
  },
};
