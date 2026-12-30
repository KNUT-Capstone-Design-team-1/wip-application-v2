import React, { useCallback, useState } from 'react';
import { Keyboard, View, TextInput, TouchableOpacity } from 'react-native';
import { COLOR, COLOR_LINE, COLOR_TEXT } from '@constants/color';
import { styles } from '../../styles/molecules/SearchInput';
import { CircleX, Search } from 'lucide-react-native';
import { fontPx, px } from '@utils/responsive';

interface ISearchInputProps {
  value: string;
  onChangeText: (text: string) => void;
  onSearch: () => void;
  onClear?: () => void;
  placeholder?: string;
  disabled?: boolean;
}

const SearchInput = ({
  value,
  onChangeText,
  onSearch,
  onClear,
  placeholder = '검색어를 입력하세요',
  disabled = false,
}: ISearchInputProps) => {
  const [isFocused, setIsFocused] = useState(false);

  const handleSubmit = useCallback(() => {
    Keyboard.dismiss();
    onSearch();
  }, [onSearch]);

  const handleClear = useCallback(() => {
    if (onClear) {
      onClear();
      return;
    }
    onChangeText('');
  }, [onClear, onChangeText]);

  return (
    <View
      style={[
        styles.searchContainer,
        disabled && styles.searchContainerDisabled,
        isFocused
          ? { borderColor: COLOR['primary'] }
          : { borderColor: COLOR_LINE['border'] },
      ]}
    >
      <TextInput
        maxLength={50}
        style={styles.searchInput}
        placeholder={placeholder}
        placeholderTextColor={COLOR_TEXT['disabled']}
        value={value}
        onChangeText={onChangeText}
        onSubmitEditing={handleSubmit}
        returnKeyType="search"
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        editable={!disabled}
      />
      {value.length > 0 && (
        <TouchableOpacity
          style={styles.clearButton}
          onPress={handleClear}
          accessibilityRole="button"
          accessibilityLabel="검색어 지우기"
          hitSlop={{ top: px(6), bottom: px(6), left: px(6), right: px(4) }}
        >
          <CircleX
            size={fontPx(18)}
            strokeWidth={2}
            color={COLOR_TEXT['sub']}
          />
        </TouchableOpacity>
      )}
      <TouchableOpacity
        style={styles.searchButton}
        onPress={handleSubmit}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel="마크 검색"
      >
        <Search size={fontPx(18)} strokeWidth={2} color={COLOR_TEXT['sub']} />
      </TouchableOpacity>
    </View>
  );
};

export default SearchInput;
