import axios from 'axios';
import { getToken } from './token';

// 특징 추출에 사용한 앞면(필수)·뒷면(선택) 이미지를 그대로 받아 이미지당 한 번씩 업로드한다.
export async function requestTrainingDataCollection(payload: {
  front: string;
  back?: string;
  features: string;
}) {
  const serviceURL =
    process.env.EXPO_PUBLIC_CLOUD_FLARE_WIP_TRAINING_DATA_COLLECTOR_URL;

  if (!serviceURL) {
    throw new Error('Missing training data collector URL');
  }

  const token = await getToken();

  if (!token) {
    throw new Error('Missing training data collector token');
  }

  const upload = async (base64Image: string) => {
    const { data } = await axios.post<{ key: string }>(
      serviceURL,
      { base64Image, features: payload.features },
      {
        headers: { 'x-auth-token': token },
        timeout: 15000,
        validateStatus: (status) => status === 201,
      },
    );

    return data.key;
  };

  if (!payload.back) {
    const front = await upload(payload.front);
    return { front };
  }

  const [front, back] = await Promise.all([
    upload(payload.front),
    upload(payload.back),
  ]);

  return { front, back };
}
