import { requestWriteLog } from '../services/apis/google_cloud/wip_log';
import { TLogLevel } from '../constants';

/**
 * 로그 기록 처리
 * - 개발 환경(__DEV__): 콘솔에만 출력하고 원격 전송 생략
 * - 프로덕션 환경: error 레벨만 현재 콜스택 종료 직후 비동기 원격 전송
 * @param logLevel 로그 레벨
 * @param logContents 로그 내용
 */
const writeLog = (logLevel: TLogLevel, logContents: string) => {
  if (__DEV__) {
    console.log(`[${logLevel}] ${logContents}`);
    return;
  }

  // info/warn 등 일반 활동·디버그 로그는 원격 서버로 전송하지 않음
  if (logLevel !== 'error') {
    return;
  }

  // 호출자의 현재 동기 프레임(UI 콜백 등)을 막지 않으면서 크래시 직전 유실을 최소화하기 위해 microtask로 양보
  queueMicrotask(() => {
    void requestWriteLog(logLevel, logContents).catch(() => {
      // 프로덕션 원격 로그 전송 실패가 앱 흐름을 방해하지 않도록 무시
    });
  });
};

// 로그 기록을 위한 로거
const logger = {
  info: (contents: string) => {
    writeLog('info', contents);
  },
  warn: (contents: string) => {
    writeLog('warn', contents);
  },
  error: (contents: string) => {
    writeLog('error', contents);
  },
};

export default logger;
