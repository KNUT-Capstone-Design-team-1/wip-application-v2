import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  container: {
    flexShrink: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  indicator: { fontSize: 12, fontWeight: '500' },
  skip: { fontSize: 13, fontWeight: '500' },
  bodyScroll: {
    flexShrink: 1,
  },
  title: { fontSize: 17, fontWeight: '700', marginBottom: 8 },
  subtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  subtitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
  },
  description: { fontSize: 14, lineHeight: 21, marginBottom: 18 },
  descriptionWithImage: {
    marginBottom: 12,
  },
  imageWrapper: {
    width: '100%',
    alignItems: 'center',
    marginBottom: 14,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    paddingVertical: 8,
  },
  guideImage: {
    width: '92%',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
  },
  prevButton: {
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  prevText: { fontSize: 14, fontWeight: '500' },
  nextButton: {
    height: 44,
    paddingHorizontal: 24,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextText: { fontSize: 15, fontWeight: '600' },
});
