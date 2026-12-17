import axios from 'axios';
import { getToken } from './google_cloud_token';
import { TDataTable, TResourceDataSchemas } from '../../database/types';

export interface IResourceDataResponse<T extends TResourceDataSchemas> {
  resource: T[]; // API는 'resource' 필드 사용
  total: number;
  totalPage: number;
  current: number;
}

/**
 * pill_data 테이블 원천 데이터 요청
 * @param table 테이블 이름
 * @param page 페이지
 * @returns
 */
export async function requestResourceData<T extends TResourceDataSchemas>(
  table: TDataTable,
  page: number,
  limit: number = 5000,
) {
  const serviceURL = process.env
    .EXPO_PUBLIC_GOOGLE_CLOUD_PLATFORM_WIP_RESOURCE_DATA_URL as string;

  const token = getToken();

  const result = await axios.get<IResourceDataResponse<T>>(serviceURL, {
    params: { table, page, limit },
    headers: { Authorization: `Bearer ${token}` },
  });

  return result.data;
}

/**
 * 원천 데이터 API 응답을 JSON 원문 문자열 그대로 수신한다.
 * 캐시 파일 저장 시 불필요한 JSON.parse -> JSON.stringify 이중 직렬화를 피하기 위해 사용한다.
 */
export async function requestResourceDataRaw(
  table: TDataTable,
  page: number,
  limit: number = 5000,
): Promise<string> {
  const serviceURL = process.env
    .EXPO_PUBLIC_GOOGLE_CLOUD_PLATFORM_WIP_RESOURCE_DATA_URL as string;

  const token = getToken();

  const result = await axios.get<string>(serviceURL, {
    params: { table, page, limit },
    headers: { Authorization: `Bearer ${token}` },
    responseType: 'text',
    // Axios 기본 JSON 자동 파싱을 생략해 파일 캐시에 원문 문자열을 그대로 기록한다.
    transformResponse: [(data) => data],
  });

  return typeof result.data === 'string'
    ? result.data
    : JSON.stringify(result.data);
}
