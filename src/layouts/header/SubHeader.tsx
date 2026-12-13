import { memo } from 'react';
import { Keyboard, Pressable, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  ChevronLeft,
  CircleQuestionMark,
  Search,
  X,
} from 'lucide-react-native';
import { BaseText } from '@components/common/BaseText';
import { COLOR } from '@constants/color';
import { fontPx } from '@utils/responsive';
import { useHeaderActionStore } from './store/header_action_store';
import { useHeaderTitleStore } from './store/header_title_store';
import { styles } from './styles';

const SubHeader = () => {
  const router = useRouter();
  const onHelp = useHeaderActionStore((state) => state.onHelp);
  const onSearch = useHeaderActionStore((state) => state.onSearch);
  const isSearchOpen = useHeaderActionStore((state) => state.isSearchOpen);
  const title = useHeaderTitleStore((state) => state.title);
  const SearchIcon = isSearchOpen ? X : Search;

  const handleBackPress = () => {
    Keyboard.dismiss();
    router.back();
  };

  const handleTitleContainerPress = () => {
    if (Keyboard.isVisible()) {
      Keyboard.dismiss();
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.subHeaderContent}>
        <TouchableOpacity
          onPress={handleBackPress}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="뒤로가기"
        >
          <ChevronLeft
            size={fontPx(24)}
            color={COLOR.secondary}
            strokeWidth={2.5}
          />
        </TouchableOpacity>
        <Pressable
          style={styles.headerTitleContainer}
          onPress={handleTitleContainerPress}
          accessible={false}
        >
          <BaseText
            weight="bold"
            size={18}
            style={styles.headerTitle}
            numberOfLines={1}
            ellipsizeMode="tail"
          >
            {title}
          </BaseText>
        </Pressable>
        {onHelp ? (
          <TouchableOpacity
            onPress={onHelp}
            style={styles.backButton}
            accessibilityRole="button"
            accessibilityLabel="사용법 보기"
          >
            <CircleQuestionMark size={fontPx(22)} color={COLOR.secondary} />
          </TouchableOpacity>
        ) : onSearch ? (
          <TouchableOpacity
            onPress={onSearch}
            style={styles.backButton}
            accessibilityRole="button"
            accessibilityLabel={
              isSearchOpen ? '본문 검색 닫기' : '상세 정보에서 찾기'
            }
            accessibilityHint="상세 정보 검색창을 열거나 닫습니다"
          >
            <SearchIcon
              size={fontPx(isSearchOpen ? 20 : 18)}
              color={COLOR.secondary}
              strokeWidth={2.5}
            />
          </TouchableOpacity>
        ) : (
          <View style={styles.backButton} />
        )}
      </View>
    </View>
  );
};

export default memo(SubHeader);
