import React from 'react';
import { Image } from '@components/common/CustomImage';
import { View, ScrollView, TouchableOpacity } from 'react-native';
import { BaseText } from '@components/common/BaseText';
import { useSearchResultListStore } from '../../store/search_result_list_store';
import { styles } from '../../styles/molecules/SearchConditionTags';
import { SEARCH_CONDITION_LABELS } from '@constants/search';

interface SearchConditionTagsProps {
  markImages?: { code: string; base64: string }[];
  onPress?: () => void;
}

const SearchConditionTags = ({
  markImages,
  onPress,
}: SearchConditionTagsProps) => {
  const searchParam = useSearchResultListStore((s) => s.searchParam);

  if (!searchParam) {
    return null;
  }

  const renderTags = () => {
    const tags: { label: string; value: string; images?: string[] }[] = [];

    if (searchParam.KEYWORD) {
      tags.push({
        label: SEARCH_CONDITION_LABELS.KEYWORD,
        value: searchParam.KEYWORD,
      });
    }

    if (searchParam.ITEM_NAME) {
      tags.push({
        label: SEARCH_CONDITION_LABELS.ITEM_NAME,
        value: searchParam.ITEM_NAME,
      });
    }

    if (searchParam.ENTP_NAME) {
      tags.push({
        label: SEARCH_CONDITION_LABELS.ENTP_NAME,
        value: searchParam.ENTP_NAME,
      });
    }

    if (searchParam.PRINT_FRONT || searchParam.PRINT_FRONT_EXACTLY) {
      tags.push({
        label: SEARCH_CONDITION_LABELS.PRINT_FRONT,
        value: (searchParam.PRINT_FRONT ||
          searchParam.PRINT_FRONT_EXACTLY) as string,
      });
    }

    if (searchParam.PRINT_BACK || searchParam.PRINT_BACK_EXACTLY) {
      tags.push({
        label: SEARCH_CONDITION_LABELS.PRINT_BACK,
        value: (searchParam.PRINT_BACK ||
          searchParam.PRINT_BACK_EXACTLY) as string,
      });
    }

    if (searchParam.DRUG_SHAPE && searchParam.DRUG_SHAPE.length > 0) {
      tags.push({
        label: SEARCH_CONDITION_LABELS.SHAPE,
        value: searchParam.DRUG_SHAPE.join(', '),
      });
    }

    const colors = Array.from(
      new Set([
        ...(searchParam.COLOR_CLASS1 || []),
        ...(searchParam.COLOR_CLASS2 || []),
      ]),
    );

    if (colors.length > 0) {
      tags.push({
        label: SEARCH_CONDITION_LABELS.COLOR,
        value: colors.join(', '),
      });
    }

    const lines = Array.from(
      new Set([
        ...(searchParam.LINE_FRONT || []),
        ...(searchParam.LINE_BACK || []),
      ]),
    );

    if (lines.length > 0) {
      tags.push({
        label: SEARCH_CONDITION_LABELS.LINE,
        value: lines.join(', '),
      });
    }

    if (searchParam.FORM_CODE && searchParam.FORM_CODE.length > 0) {
      tags.push({
        label: SEARCH_CONDITION_LABELS.FORM,
        value: searchParam.FORM_CODE.join(', '),
      });
    }

    const marks = Array.from(
      new Set(
        [searchParam.MARK_CODE_FRONT, searchParam.MARK_CODE_BACK].filter(
          Boolean,
        ),
      ),
    ) as string[];

    if (marks.length > 0) {
      const images = marks
        .map((code) => markImages?.find((m) => m.code === code)?.base64)
        .filter((img): img is string => !!img);

      tags.push({ label: SEARCH_CONDITION_LABELS.MARK, value: '', images });
    }

    if (tags.length === 0) {
      return null;
    }

    return (
      <View style={styles.tagList}>
        {tags.map((tag, index) => (
          <TouchableOpacity
            key={`${tag.label}-${index}`}
            style={styles.tag}
            onPress={onPress}
            activeOpacity={0.7}
          >
            <BaseText style={styles.tagLabel} weight="semiBold" size={12}>
              {tag.label}:
            </BaseText>
            {tag.value ? (
              <BaseText style={styles.tagValue} weight="medium" size={12}>
                {tag.value}
              </BaseText>
            ) : null}
            {tag.images &&
              tag.images.map((uri, idx) => (
                <Image
                  key={`mark-img-${idx}`}
                  source={{ uri }}
                  style={styles.tagImage}
                />
              ))}
          </TouchableOpacity>
        ))}
      </View>
    );
  };

  return (
    <View style={styles.searchConditionContainer}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {renderTags()}
      </ScrollView>
    </View>
  );
};

export default SearchConditionTags;
