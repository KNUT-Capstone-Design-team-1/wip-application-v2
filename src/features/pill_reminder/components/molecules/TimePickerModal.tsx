import React, { useCallback } from 'react';
import { Keyboard } from 'react-native';
import BaseModal from '@components/common/BaseModal';
import { TimePickerModalContent } from './TimePickerModalContent';
import { styles } from '@features/pill_reminder/styles/molecules/TimePickerModal';

interface ITimePickerModalProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: (timeStr: string) => void;
  initialTime?: string;
}

// 복용 시간 스마트 선택 모달 (단일 책임 분리 및 가독성 최적화)
export const TimePickerModal = ({
  visible,
  onClose,
  onConfirm,
  initialTime = '08:00',
}: ITimePickerModalProps) => {
  const handleClose = useCallback(() => {
    Keyboard.dismiss();
    onClose();
  }, [onClose]);

  // 키보드가 열린 상태에서 모달 외부를 탭하면 입력값을 유지한 채 키보드만 먼저 내린다.
  const handleBackdropPress = useCallback(() => {
    if (Keyboard.isVisible()) {
      Keyboard.dismiss();
      return;
    }
    handleClose();
  }, [handleClose]);

  return (
    <BaseModal
      visible={visible}
      onBackPress={handleClose}
      onBackdropPress={handleBackdropPress}
      overlayStyle={styles.overlay}
      contentStyle={styles.modalContent}
    >
      <TimePickerModalContent
        key={initialTime}
        initialTime={initialTime}
        onClose={handleClose}
        onConfirm={onConfirm}
      />
    </BaseModal>
  );
};
