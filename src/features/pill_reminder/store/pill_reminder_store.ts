import { create } from 'zustand';
import { IPillReminder } from '@features/pill_reminder/types/pill_reminder_type';
import { pillReminderService } from '@features/pill_reminder/services/pill_reminder_service';

interface IPillReminderStore {
  reminders: IPillReminder[];
  reminderCount: number;
  remindedItemSeqs: string[];
  isLoading: boolean;
  fetchReminders: () => Promise<void>;
  fetchReminderCount: () => Promise<void>;
  fetchRemindedItemSeqs: (folderId?: number) => Promise<void>;
  deleteReminder: (id: number) => Promise<boolean>;
  deleteReminders: (ids: number[]) => Promise<boolean>;
  deleteAllReminders: () => Promise<boolean>;
  toggleReminder: (id: number, isEnabled: boolean) => Promise<boolean>;
}

// 복용 알림 전역 상태 스토어
export const usePillReminderStore = create<IPillReminderStore>((set, get) => ({
  reminders: [],
  reminderCount: 0,
  remindedItemSeqs: [],
  isLoading: false,

  // 전체 복용 알림 데이터 및 알림 설정된 알약 ID 목록 조회
  fetchReminders: async () => {
    set({ isLoading: true });
    try {
      const data = await pillReminderService.getReminders();
      const seqs = await pillReminderService.getRemindedItemSeqs();
      set({
        reminders: data,
        reminderCount: data.length,
        remindedItemSeqs: seqs,
        isLoading: false,
      });
    } catch {
      set({ isLoading: false });
    }
  },

  // 설정 화면 등에서 개수만 필요할 때 COUNT(*) 경량 쿼리로 동기화
  fetchReminderCount: async () => {
    try {
      const count = await pillReminderService.getReminderCount();
      if (get().reminderCount !== count) {
        set({ reminderCount: count });
      }
    } catch {
      // ignore
    }
  },

  // 알림 설정된 알약 ID 목록만 조회 (폴더 ID 지정 시 해당 폴더의 알림만 조회)
  fetchRemindedItemSeqs: async (folderId?: number) => {
    try {
      const seqs = await pillReminderService.getRemindedItemSeqs(folderId);
      set({ remindedItemSeqs: seqs });
    } catch {
      // ignore
    }
  },

  // 특정 복용 알림 삭제
  deleteReminder: async (id: number) => {
    try {
      const success = await pillReminderService.deleteReminder(id);
      if (success) {
        await get().fetchReminders();
      }
      return success;
    } catch {
      return false;
    }
  },

  // 복용 알림 다중 일괄 삭제 (DB 일괄 삭제·OS 재스케줄 1회 후 목록 1회 동기화)
  deleteReminders: async (ids: number[]) => {
    try {
      const success = await pillReminderService.deleteReminders(ids);
      if (success) {
        await get().fetchReminders();
      }
      return success;
    } catch {
      return false;
    }
  },

  // 모든 복용 알림 전체 삭제 (해제)
  deleteAllReminders: async () => {
    try {
      const success = await pillReminderService.deleteAllReminders();
      if (success) {
        set({ reminders: [], reminderCount: 0, remindedItemSeqs: [] });
      }
      return success;
    } catch {
      return false;
    }
  },

  // 특정 복용 알림 활성/비활성 토글 (낙관적 업데이트로 스위치 튕김 방지)
  toggleReminder: async (id: number, isEnabled: boolean) => {
    // 1. UI 상태 즉시 변경
    set((state) => ({
      reminders: state.reminders.map((r) => {
        if (r.id === id) {
          return { ...r, is_enabled: isEnabled };
        }
        return r;
      }),
    }));

    // 2. 백그라운드에서 DB 저장 및 알림 재스케줄링
    try {
      const success = await pillReminderService.toggleReminder(id, isEnabled);
      if (!success) {
        // 실패 시 이전 상태로 롤백
        set((state) => ({
          reminders: state.reminders.map((r) => {
            if (r.id === id) {
              return { ...r, is_enabled: !isEnabled };
            }
            return r;
          }),
        }));
      }
      return success;
    } catch {
      // 에러 발생 시 롤백
      set((state) => ({
        reminders: state.reminders.map((r) => {
          if (r.id === id) {
            return { ...r, is_enabled: !isEnabled };
          }
          return r;
        }),
      }));
      return false;
    }
  },
}));
