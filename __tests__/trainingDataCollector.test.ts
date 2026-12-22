import axios from 'axios';
import { extractPillFeatures } from '@features/pill_image_search/utils/pillImageActionUtils';
import { requestPillImageFeatureExtraction } from '@services/apis/google_cloud/wip_pill_image_feature_extraction';

jest.mock('axios');
jest.mock('@services/apis/cloud_flare/token', () => ({
  getToken: async () => 'token',
}));
jest.mock(
  '@services/apis/google_cloud/wip_pill_image_feature_extraction',
  () => ({
    requestPillImageFeatureExtraction: jest.fn(),
  }),
);
jest.mock('@services/database/queries/pill_data', () => ({}));
jest.mock('expo-file-system', () => ({
  File: jest.fn((uri: string) => ({ base64: async () => uri + '-base64' })),
}));

beforeEach(() => {
  jest.clearAllMocks();
});

test('uploads both images with the original extraction result serialized once', async () => {
  process.env.EXPO_PUBLIC_CLOUD_FLARE_WIP_TRAINING_DATA_COLLECTOR_URL =
    'https://collector.test';
  const features = {
    PRINT_FRONT: 'AB',
    PRINT_BACK: '',
    SHAPE: ['round'],
    COLOR: ['white'],
  };
  jest.mocked(requestPillImageFeatureExtraction).mockResolvedValue(features);
  jest.mocked(axios.post).mockResolvedValue({ data: { key: 'image.jpg' } });

  await extractPillFeatures('front', 'back');

  expect(axios.post).toHaveBeenCalledTimes(2);
  for (const side of ['front', 'back']) {
    expect(axios.post).toHaveBeenCalledWith(
      'https://collector.test',
      { base64Image: side + '-base64', features: JSON.stringify(features) },
      expect.any(Object),
    );
  }
});

test('uploads only front image when back image is omitted', async () => {
  process.env.EXPO_PUBLIC_CLOUD_FLARE_WIP_TRAINING_DATA_COLLECTOR_URL =
    'https://collector.test';
  const features = {
    PRINT_FRONT: 'AB',
    SHAPE: ['round'],
    COLOR: ['white'],
  };
  jest.mocked(requestPillImageFeatureExtraction).mockResolvedValue(features);
  jest.mocked(axios.post).mockResolvedValue({ data: { key: 'image.jpg' } });

  await extractPillFeatures('front');

  expect(axios.post).toHaveBeenCalledTimes(1);
  expect(axios.post).toHaveBeenCalledWith(
    'https://collector.test',
    { base64Image: 'front-base64', features: JSON.stringify(features) },
    expect.any(Object),
  );
});

test('skips uploads when extraction fails', async () => {
  jest
    .mocked(requestPillImageFeatureExtraction)
    .mockRejectedValue(new Error('failed'));
  await expect(extractPillFeatures('front', 'back')).rejects.toThrow('failed');
  expect(axios.post).not.toHaveBeenCalled();
});
