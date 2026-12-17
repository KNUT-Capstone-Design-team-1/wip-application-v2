import { pillSaveService } from '../src/features/pill_save/services/pill_save_service';
import { usePillSaveFolderDetail } from '../src/features/pill_save/hooks/use_pill_save_folder_detail';

const mockHookState = {
  stateSlots: [] as unknown[],
  refSlots: [] as { current: unknown }[],
  stateCursor: 0,
  refCursor: 0,
  focusCallback: null as (() => void | (() => void)) | null,
};

jest.mock('react', () => ({
  ...jest.requireActual('react'),
  useState: (initial: unknown) => {
    const idx = mockHookState.stateCursor++;
    if (!(idx in mockHookState.stateSlots)) {
      mockHookState.stateSlots[idx] =
        typeof initial === 'function' ? initial() : initial;
    }
    const setState = (next: unknown) => {
      mockHookState.stateSlots[idx] =
        typeof next === 'function' ? next(mockHookState.stateSlots[idx]) : next;
    };
    return [mockHookState.stateSlots[idx], setState];
  },
  useRef: (initial: unknown) => {
    const idx = mockHookState.refCursor++;
    if (!mockHookState.refSlots[idx]) {
      mockHookState.refSlots[idx] = { current: initial };
    }
    return mockHookState.refSlots[idx];
  },
  useCallback: (cb: unknown) => cb,
  useMemo: (factory: () => unknown) => factory(),
}));

jest.mock('expo-router', () => ({
  useFocusEffect: (cb: () => void | (() => void)) => {
    mockHookState.focusCallback = cb;
  },
}));

jest.mock('@hooks/use_toast', () => ({
  useToast: () => ({ showToast: jest.fn() }),
}));

jest.mock('@store/common_modal_store', () => ({
  useCommonModalStore: { getState: () => ({ showModal: jest.fn() }) },
}));

jest.mock('@features/pill_save/services/pill_save_service', () => ({
  pillSaveService: {
    getPillsByFolder: jest.fn(),
    deleteMultiplePillsFromFolder: jest.fn(),
  },
}));

const resetCursors = () => {
  mockHookState.stateCursor = 0;
  mockHookState.refCursor = 0;
};

const flushMicrotasks = async () => {
  await Promise.resolve();
  await Promise.resolve();
};

describe('usePillSaveFolderDetail 포커스 복귀 동기화', () => {
  beforeEach(() => {
    mockHookState.stateSlots.length = 0;
    mockHookState.refSlots.length = 0;
    mockHookState.focusCallback = null;
    jest.clearAllMocks();
  });

  it('상세 화면에서 저장 폴더 수정 후 뒤로가기 복귀 시 포커스 재조회로 목록을 갱신하고 loading은 유지한다', async () => {
    const pillA = {
      ITEM_SEQ: '100',
      ITEM_NAME: '타이레놀',
      ENTP_NAME: '얀센',
      CHART: '',
      ITEM_IMAGE: '',
      CLASS_NAME: '',
      PRINT_FRONT: '',
      PRINT_BACK: '',
    };
    const pillB = { ...pillA, ITEM_SEQ: '200', ITEM_NAME: '게보린' };

    jest
      .mocked(pillSaveService.getPillsByFolder)
      .mockResolvedValueOnce([pillA, pillB])
      .mockResolvedValueOnce([pillB]);

    // 1. 초기 진입: loading=true, 포커스 이펙트 실행 후 데이터 로드 완료
    resetCursors();
    const initial = usePillSaveFolderDetail(1);
    expect(initial.loading).toBe(true);
    expect(mockHookState.focusCallback).not.toBeNull();

    const cleanup = mockHookState.focusCallback?.();
    await flushMicrotasks();

    resetCursors();
    const afterFirstLoad = usePillSaveFolderDetail(1);
    expect(afterFirstLoad.loading).toBe(false);
    expect(afterFirstLoad.pillSaveData.map((p) => p.ITEM_SEQ)).toEqual([
      '100',
      '200',
    ]);

    // 2. 상세 화면 이동(blur) -> 저장 폴더에서 '100' 해제 -> 뒤로가기(focus 복귀)
    if (typeof cleanup === 'function') {
      cleanup();
    }
    mockHookState.focusCallback?.();

    // 소프트 리프레시: 재조회 중에도 loading=false 유지 (FlashList 깜빡임 방지)
    resetCursors();
    expect(usePillSaveFolderDetail(1).loading).toBe(false);

    await flushMicrotasks();

    resetCursors();
    const afterBackFocus = usePillSaveFolderDetail(1);
    expect(afterBackFocus.loading).toBe(false);
    expect(afterBackFocus.pillSaveData.map((p) => p.ITEM_SEQ)).toEqual(['200']);
    expect(pillSaveService.getPillsByFolder).toHaveBeenCalledTimes(2);
  });
});
