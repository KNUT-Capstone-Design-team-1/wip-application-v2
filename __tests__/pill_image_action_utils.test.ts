import { extractPillFeatures } from '../src/features/pill_image_search/utils/pillImageActionUtils';
import { requestPillImageFeatureExtraction } from '../src/services/apis/google_cloud/wip_pill_image_feature_extraction';

jest.mock('expo-file-system', () => ({
  File: jest.fn().mockImplementation((uri: string) => ({
    base64: jest
      .fn()
      .mockResolvedValue(uri.includes('back') ? 'base64-back' : 'base64-front'),
  })),
}));

jest.mock(
  '../src/services/apis/google_cloud/wip_pill_image_feature_extraction',
  () => ({
    requestPillImageFeatureExtraction: jest.fn(),
  }),
);

jest.mock('../src/services/database/queries/pill_data', () => ({
  getPillDataCount: jest.fn(),
  getPillDatas: jest.fn(),
}));

describe('pillImageActionUtils', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('sends only { front } payload and normalizes missing PRINT_BACK to empty string for single-image search', async () => {
    jest.mocked(requestPillImageFeatureExtraction).mockResolvedValue({
      PRINT_FRONT: 'TYL',
      SHAPE: ['원형'],
      COLOR: ['하양'],
    });

    const result = await extractPillFeatures('file://front.jpg');

    expect(requestPillImageFeatureExtraction).toHaveBeenCalledWith({
      front: 'base64-front',
    });
    expect(result).toEqual({
      PRINT_FRONT: 'TYL',
      PRINT_BACK: '',
      DRUG_SHAPE: ['원형'],
      COLOR_CLASS1: ['하양'],
    });
  });

  it('sends { front, back } payload when two images are provided', async () => {
    jest.mocked(requestPillImageFeatureExtraction).mockResolvedValue({
      PRINT_FRONT: 'TYL',
      PRINT_BACK: '500',
      SHAPE: ['원형'],
      COLOR: ['하양'],
    });

    const result = await extractPillFeatures(
      'file://front.jpg',
      'file://back.jpg',
    );

    expect(requestPillImageFeatureExtraction).toHaveBeenCalledWith({
      front: 'base64-front',
      back: 'base64-back',
    });
    expect(result.PRINT_BACK).toBe('500');
  });
});
