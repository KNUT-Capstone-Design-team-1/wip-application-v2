import SearchBarHeader from '@features/shared/components/SearchBarHeader';
import UnifiedSearchBar from '@features/unified_search/components/UnifiedSearchBar';

const SearchHeader = ({ autoFocus = false }: { autoFocus?: boolean }) => {
  return (
    <SearchBarHeader>
      <UnifiedSearchBar focus={autoFocus} />
    </SearchBarHeader>
  );
};

export default SearchHeader;
