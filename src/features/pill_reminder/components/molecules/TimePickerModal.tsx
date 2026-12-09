import React from 'react';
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
  return (
    <BaseModal
      visible={visible}
      onBackPress={onClose}
      onBackdropPress={onClose}
      overlayStyle={styles.overlay}
      contentStyle={styles.modalContent}
    >
      <TimePickerModalContent
        key={initialTime}
        initialTime={initialTime}
        onClose={onClose}
        onConfirm={onConfirm}
      />
    </BaseModal>
  );
};
