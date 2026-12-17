import { extractPillFeatures } from '../src/features/pill_image_search/utils/pillImageActionUtils';
import { requestTrainingDataCollection } from '../src/services/apis/cloud_flare/wip_training_data_collector';
import { requestPillImageFeatureExtraction } from '../src/services/apis/google_cloud/wip_pill_image_feature_extraction';

jest.mock('expo-file-system', () => ({
  File: jest.fn().mockImplementation((uri: string) => ({
    base64: jest
      .fn()
      .mockResolvedValue(uri.includes('back') ? 'base64-back' : 'base64-front'),
  })),
}));

jest.mock(
  '../src/services/apis/cloud_flare/wip_training_data_collector',
  () => ({
    requestTrainingDataCollection: jest.fn().mockResolvedValue({
      front: 'front.jpg',
    }),
  }),
);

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
    jest.mocked(requestTrainingDataCollection).mockResolvedValue({
      front: 'front.jpg',
    });
  });

  it('sends only { front } payload and normalizes missing PRINT_BACK to empty string for single-image search', async () => {
    const extraction = {
      PRINT_FRONT: 'TYL',
      SHAPE: ['원형'],
      COLOR: ['하양'],
    };
    jest
      .mocked(requestPillImageFeatureExtraction)
      .mockResolvedValue(extraction);

    const result = await extractPillFeatures('file://front.jpg');

    expect(requestPillImageFeatureExtraction).toHaveBeenCalledWith({
      front: 'base64-front',
    });
    expect(requestTrainingDataCollection).toHaveBeenCalledWith({
      front: 'base64-front',
      features: JSON.stringify(extraction),
    });
    expect(result).toEqual({
      PRINT_FRONT: 'TYL',
      PRINT_BACK: '',
      DRUG_SHAPE: ['원형'],
      COLOR_CLASS1: ['하양'],
    });
  });

  it('sends { front, back } payload when two images are provided', async () => {
    const extraction = {
      PRINT_FRONT: 'TYL',
      PRINT_BACK: '500',
      SHAPE: ['원형'],
      COLOR: ['하양'],
    };
    jest
      .mocked(requestPillImageFeatureExtraction)
      .mockResolvedValue(extraction);

    const result = await extractPillFeatures(
      'file://front.jpg',
      'file://back.jpg',
    );

    expect(requestPillImageFeatureExtraction).toHaveBeenCalledWith({
      front: 'base64-front',
      back: 'base64-back',
    });
    expect(requestTrainingDataCollection).toHaveBeenCalledWith({
      front: 'base64-front',
      back: 'base64-back',
      features: JSON.stringify(extraction),
    });
    expect(result.PRINT_BACK).toBe('500');
  });
});
