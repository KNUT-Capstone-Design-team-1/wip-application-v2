// 데이터베이스 업데이트 관련 상수 정의

// 스토리지 키 상수
export const STORAGE_KEYS = {
  UPDATE_STATE: '@db_update_persisted_state',
} as const;

// 네트워크 및 다운로드 정책 상수
export const DOWNLOAD_CONFIG = {
  MAX_RETRY_COUNT: 3,
  RETRY_DELAY_MS: 300,
  DOWNLOAD_TIMEOUT_MS: 30000,
  // 동시 버퍼를 2페이지로 제한해 Hermes 힙 상주 행 수와 GC 스파이크를 절반으로 축소한다.
  MAX_CONCURRENT_DOWNLOADS: 2,
  PAGE_LIMIT: 5000,
} as const;

// 파이프라인 재시도 정책 상수
export const PIPELINE_RETRY_CONFIG = {
  RETRY_DELAY_MS: 3000,
  RETRY_INTERVAL_MS: 100,
} as const;

// 동기화 단계별 통합 UI 상태 메시지
export const SYNC_PHASE_STATUS = {
  PREPARING: '데이터 동기화 준비 중',
  DOWNLOADING: '최신 데이터 다운로드 중...',
  VALIDATING: '데이터 검증 중...',
  APPLYING: '최신 정보를 기기에 적용하는 중...',
  COMPLETED: '업데이트 완료',
  FAILED: '데이터 동기화 실패',
} as const;
