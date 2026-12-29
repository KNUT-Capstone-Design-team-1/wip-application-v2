/// <reference types="jest" />
import React from 'react';
import { Platform, View } from 'react-native';
import { render } from '@testing-library/react-native';
import Layout from '../src/layouts/Layout';
import { useDisableSwipeBack } from '../src/hooks/use_disable_swipe_back';
import { PillReminderSelectModal } from '../src/features/pill_reminder/components/organisms/PillReminderSelectModal';
import { PillSpecificReminderBottomSheet } from '../src/features/pill_reminder/components/organisms/PillSpecificReminderBottomSheet';

const mockSetOptions = jest.fn();
const mockNavigation = { setOptions: mockSetOptions };
const mockUseNavigation = jest.fn(() => mockNavigation);

const capturedStackProps: {
  screenOptions?: Record<string, unknown>;
  screens: { name: string; options?: Record<string, unknown> }[];
} = {
  screens: [],
};

jest.mock('expo-router', () => {
  const ReactActual = jest.requireActual('react');
  const StackScreen = ({
    name,
    options,
  }: {
    name: string;
    options?: Record<string, unknown>;
  }) => {
    capturedStackProps.screens.push({ name, options });
    return null;
  };
  const Stack = ({
    screenOptions,
    children,
  }: {
    screenOptions?: Record<string, unknown>;
    children?: React.ReactNode;
  }) => {
    capturedStackProps.screenOptions = screenOptions;
    return ReactActual.createElement(ReactActual.Fragment, null, children);
  };
  Stack.Screen = StackScreen;
  return {
    Stack,
    useNavigation: () => mockUseNavigation(),
  };
});

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 44, right: 0, bottom: 34, left: 0 }),
}));

jest.mock('@layouts/header/SearchHeader', () => () => null);
jest.mock('@layouts/header/SubHeader', () => () => null);

jest.mock('@components/common/BaseBottomSheet', () => ({
  BaseBottomSheet: ({
    visible,
    children,
  }: {
    visible: boolean;
    children?: React.ReactNode;
  }) => (visible ? children : null),
}));

jest.mock(
  '@features/pill_reminder/hooks/use_pill_reminder_select_modal',
  () => ({
    usePillReminderSelectModal: () => ({
      folders: [],
      selectedFolderId: null,
      folderPills: [],
      tempSelectedSeqs: [],
      displayedSelectedSeqs: [],
      isAllSelected: false,
      toastMessage: '',
      isToastVisible: false,
      toastOpacity: 0,
      handleSelectFolder: jest.fn(),
      toggleSelect: jest.fn(),
      toggleSelectAll: jest.fn(),
      handleConfirm: jest.fn(),
    }),
  }),
);

jest.mock('@features/pill_reminder/hooks/use_specific_reminders', () => ({
  useSpecificReminders: () => ({
    reminders: [],
    handleSelectReminder: jest.fn(),
    handleAddReminder: jest.fn(),
  }),
}));

jest.mock('@features/pill_reminder/components/atoms/FolderSelectTabs', () => ({
  FolderSelectTabs: () => null,
}));
jest.mock('@features/pill_reminder/components/atoms/ModalToast', () => ({
  ModalToast: () => null,
}));
jest.mock(
  '@features/pill_reminder/components/molecules/PillReminderSelectHeader',
  () => ({ PillReminderSelectHeader: () => null }),
);
jest.mock(
  '@features/pill_reminder/components/molecules/PillReminderSelectList',
  () => ({ PillReminderSelectList: () => null }),
);
jest.mock(
  '@features/pill_reminder/components/molecules/PillReminderSelectFooter',
  () => ({ PillReminderSelectFooter: () => null }),
);
jest.mock(
  '@features/pill_reminder/components/molecules/SpecificReminderHeader',
  () => ({ SpecificReminderHeader: () => null }),
);
jest.mock(
  '@features/pill_reminder/components/molecules/SpecificReminderCard',
  () => ({ SpecificReminderCard: () => null }),
);
jest.mock(
  '@features/pill_reminder/components/molecules/SpecificReminderFooter',
  () => ({ SpecificReminderFooter: () => null }),
);
jest.mock(
  '@features/pill_reminder/components/molecules/SpecificReminderEmptyView',
  () => ({ SpecificReminderEmptyView: () => null }),
);

const HookHarness = ({ disabled }: { disabled: boolean }) => {
  useDisableSwipeBack(disabled);
  return <View />;
};

describe('iOS 스와이프 뒤로가기 제스처 충돌 방지', () => {
  const originalOS = Platform.OS;

  beforeEach(() => {
    jest.clearAllMocks();
    capturedStackProps.screenOptions = undefined;
    capturedStackProps.screens = [];
    Object.defineProperty(Platform, 'OS', {
      configurable: true,
      value: 'ios',
    });
  });

  afterAll(() => {
    Object.defineProperty(Platform, 'OS', {
      configurable: true,
      value: originalOS,
    });
  });

  it('Layout 스택에 화면별 iOS 뒤로가기 제스처 옵션이 올바르게 설정된다', () => {
    render(<Layout />);

    expect(capturedStackProps.screenOptions?.headerShown).toBe(true);

    const screenMap = new Map(
      capturedStackProps.screens.map((screen) => [screen.name, screen.options]),
    );

    expect(screenMap.get('pill-image-search/index')).toEqual(
      expect.objectContaining({ fullScreenGestureEnabled: false }),
    );
    expect(screenMap.get('nearby-pharmacy-inquiry/index')).toEqual(
      expect.objectContaining({ gestureEnabled: false }),
    );
    expect(screenMap.get('camera/index')).toEqual(
      expect.objectContaining({ gestureEnabled: false }),
    );
  });

  it('useDisableSwipeBack은 iOS에서 열림 시 비활성화하고 닫힘/언마운트 시 복구하며 중첩 잠금을 참조 카운팅한다', () => {
    const first = render(<HookHarness disabled={true} />);
    expect(mockSetOptions).toHaveBeenCalledTimes(1);
    expect(mockSetOptions).toHaveBeenLastCalledWith({ gestureEnabled: false });

    const second = render(<HookHarness disabled={true} />);
    expect(mockSetOptions).toHaveBeenCalledTimes(1);

    // 첫 번째 잠금이 해제되어도 두 번째 잠금이 유지 중이면 복구하지 않는다
    first.rerender(<HookHarness disabled={false} />);
    expect(mockSetOptions).toHaveBeenCalledTimes(1);

    // 마지막 잠금이 해제될 때 복구한다
    second.unmount();
    expect(mockSetOptions).toHaveBeenCalledTimes(2);
    expect(mockSetOptions).toHaveBeenLastCalledWith({ gestureEnabled: true });

    first.unmount();
  });

  it('useDisableSwipeBack은 Android에서 navigation.setOptions를 호출하지 않는다', () => {
    Object.defineProperty(Platform, 'OS', {
      configurable: true,
      value: 'android',
    });

    const rendered = render(<HookHarness disabled={true} />);
    rendered.unmount();

    expect(mockSetOptions).not.toHaveBeenCalled();
  });

  it('스택 내부 바텀시트 2종은 iOS에서 열릴 때 스와이프 뒤로가기를 잠그고 닫힐 때 복구한다', () => {
    const selectSheet = render(
      <PillReminderSelectModal
        visible={false}
        onClose={jest.fn()}
        selectedItemSeqs={[]}
        onConfirm={jest.fn()}
      />,
    );
    expect(mockSetOptions).not.toHaveBeenCalled();

    selectSheet.rerender(
      <PillReminderSelectModal
        visible={true}
        onClose={jest.fn()}
        selectedItemSeqs={[]}
        onConfirm={jest.fn()}
      />,
    );
    expect(mockSetOptions).toHaveBeenLastCalledWith({ gestureEnabled: false });

    selectSheet.rerender(
      <PillReminderSelectModal
        visible={false}
        onClose={jest.fn()}
        selectedItemSeqs={[]}
        onConfirm={jest.fn()}
      />,
    );
    expect(mockSetOptions).toHaveBeenLastCalledWith({ gestureEnabled: true });
    selectSheet.unmount();

    mockSetOptions.mockClear();

    const specificSheet = render(
      <PillSpecificReminderBottomSheet
        visible={true}
        onClose={jest.fn()}
        itemSeq="123"
        itemName="타이레놀"
      />,
    );
    expect(mockSetOptions).toHaveBeenLastCalledWith({ gestureEnabled: false });

    specificSheet.unmount();
    expect(mockSetOptions).toHaveBeenLastCalledWith({ gestureEnabled: true });
  });
});
