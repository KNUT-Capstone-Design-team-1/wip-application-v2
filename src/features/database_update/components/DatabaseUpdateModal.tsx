import React from 'react';
import { useAppInitStore } from '../store/app_init_store';
import BaseModal from '@components/common/BaseModal';
import { ModalHeader } from './DatabaseUpdateModal/ModalHeader';
import { ActionButtons } from './DatabaseUpdateModal/ActionButtons';
import { styles } from '../styles/DatabaseUpdateModal.styles';

// 데이터베이스 업데이트 확인 커스텀 모달 컴포넌트
const DatabaseUpdateModal = () => {
  const updateModalData = useAppInitStore((s) => s.updateModalData);
  const updateModalResolve = useAppInitStore((s) => s.updateModalResolve);
  const setUpdateModal = useAppInitStore.getState().setUpdateModal;

  if (!updateModalData || !updateModalResolve) {
    return null;
  }

  const handleConfirm = () => {
    updateModalResolve(true);
    setUpdateModal(null, null);
  };

  const handleCancel = () => {
    updateModalResolve(false);
    setUpdateModal(null, null);
  };

  return (
    <BaseModal
      visible={true}
      onBackPress={handleCancel}
      contentStyle={styles.modalContainer}
    >
      <ModalHeader />
      <ActionButtons onCancel={handleCancel} onConfirm={handleConfirm} />
    </BaseModal>
  );
};

export default DatabaseUpdateModal;
