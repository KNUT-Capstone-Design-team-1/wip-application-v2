import { memo, useMemo } from 'react';
import { View, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import type { ImageProps } from 'expo-image';
import { COLOR_BG } from '@constants/color';
import { px } from '@utils/responsive';
import { usePillImageSource } from '@features/shared/hooks/use_pill_image_source';
import { Image } from './CustomImage';
import PillImageFallback from './PillImageFallback';

const COMPACT_FALLBACK_MAX_SIZE = px(48);

interface PillThumbnailProps {
  uri?: string | null;
  style: StyleProp<ViewStyle>;
  contentFit?: ImageProps['contentFit'];
}

const PillThumbnail = memo(function PillThumbnail({
  uri,
  style,
  contentFit = 'cover',
}: PillThumbnailProps) {
  const { source, hasImage, onError } = usePillImageSource(uri);

  const showFallbackLabel = useMemo(() => {
    const flat = StyleSheet.flatten(style);
    const width = typeof flat?.width === 'number' ? flat.width : undefined;
    const height = typeof flat?.height === 'number' ? flat.height : undefined;
    if (width !== undefined && width <= COMPACT_FALLBACK_MAX_SIZE) {
      return false;
    }
    if (height !== undefined && height <= COMPACT_FALLBACK_MAX_SIZE) {
      return false;
    }
    return true;
  }, [style]);

  return (
    <View style={[style, styles.container]}>
      {hasImage ? (
        <Image
          source={source}
          recyclingKey={source?.uri}
          contentFit={contentFit}
          style={styles.image}
          onError={onError}
        />
      ) : (
        <PillImageFallback showLabel={showFallbackLabel} />
      )}
    </View>
  );
});

PillThumbnail.displayName = 'PillThumbnail';

export default PillThumbnail;

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLOR_BG.base,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  image: { width: '100%', height: '100%' },
});
