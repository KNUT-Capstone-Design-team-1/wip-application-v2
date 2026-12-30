/// <reference types="jest" />
import React from 'react';
import { Keyboard, TouchableWithoutFeedback } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { TimePickerModal } from '../src/features/pill_reminder/components/molecules/TimePickerModal';

jest.mock('lucide-react-native', () => {
  const ReactActual = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  return {
    X: () => ReactActual.createElement(View, { testID: 'icon-x' }),
  };
});

describe('TimePickerModal 키보드 내리기 동작', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('모달 내부의 입력칸 외부 영역을 클릭하면 모달은 유지되고 Keyboard.dismiss()가 호출된다', () => {
    const dismissSpy = jest
      .spyOn(Keyboard, 'dismiss')
      .mockImplementation(() => {});
    const onClose = jest.fn();
    const onConfirm = jest.fn();

    const { getByText } = render(
      <TimePickerModal
        visible={true}
        initialTime="08:00"
        onClose={onClose}
        onConfirm={onConfirm}
      />,
    );

    fireEvent.press(getByText('복용 시간 설정'));

    expect(dismissSpy).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('키보드가 열려 있을 때 모달 외부 배경을 클릭하면 모달을 닫지 않고 키보드만 내린다', () => {
    const dismissSpy = jest
      .spyOn(Keyboard, 'dismiss')
      .mockImplementation(() => {});
    jest.spyOn(Keyboard, 'isVisible').mockReturnValue(true);
    const onClose = jest.fn();
    const onConfirm = jest.fn();

    const { UNSAFE_getAllByType } = render(
      <TimePickerModal
        visible={true}
        initialTime="08:00"
        onClose={onClose}
        onConfirm={onConfirm}
      />,
    );

    const backdrop = UNSAFE_getAllByType(TouchableWithoutFeedback)[0];
    fireEvent.press(backdrop);

    expect(dismissSpy).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('키보드가 닫혀 있을 때 모달 외부 배경을 클릭하면 모달이 닫힌다', () => {
    const dismissSpy = jest
      .spyOn(Keyboard, 'dismiss')
      .mockImplementation(() => {});
    jest.spyOn(Keyboard, 'isVisible').mockReturnValue(false);
    const onClose = jest.fn();
    const onConfirm = jest.fn();

    const { UNSAFE_getAllByType } = render(
      <TimePickerModal
        visible={true}
        initialTime="08:00"
        onClose={onClose}
        onConfirm={onConfirm}
      />,
    );

    const backdrop = UNSAFE_getAllByType(TouchableWithoutFeedback)[0];
    fireEvent.press(backdrop);

    expect(dismissSpy).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('오전/오후 토글, 프리셋, 증감 버튼 클릭 시 키보드가 내려가고 직후 onBlur가 발생해도 변경된 값이 유지된다', () => {
    const dismissSpy = jest
      .spyOn(Keyboard, 'dismiss')
      .mockImplementation(() => {});
    const onClose = jest.fn();
    const onConfirm = jest.fn();

    const { getByDisplayValue, getByText } = render(
      <TimePickerModal
        visible={true}
        initialTime="08:00"
        onClose={onClose}
        onConfirm={onConfirm}
      />,
    );

    const hourInput = getByDisplayValue('08');
    fireEvent(hourInput, 'focus');
    fireEvent.changeText(hourInput, '7');

    // 오전/오후 토글 클릭 시 키보드 dismiss
    fireEvent.press(getByText('오후'));
    expect(dismissSpy).toHaveBeenCalledTimes(1);
    fireEvent(hourInput, 'blur');
    expect(hourInput.props.value).toBe('07');

    // 시간 증감 버튼 클릭 직후 onBlur가 뒤늦게 실행되어도 증가된 값('08') 유지
    fireEvent(hourInput, 'focus');
    fireEvent.press(getByText('+1시간'));
    expect(dismissSpy).toHaveBeenCalledTimes(2);
    fireEvent(hourInput, 'blur');
    expect(hourInput.props.value).toBe('08');

    // 프리셋 클릭 직후 onBlur가 뒤늦게 실행되어도 프리셋 값('12:30') 유지
    fireEvent(hourInput, 'focus');
    fireEvent.press(getByText('점심'));
    expect(dismissSpy).toHaveBeenCalledTimes(3);
    fireEvent(hourInput, 'blur');
    expect(hourInput.props.value).toBe('12');

    // 분 증감 버튼 클릭 시 키보드 dismiss
    fireEvent.press(getByText('+10분'));
    expect(dismissSpy).toHaveBeenCalledTimes(4);

    // 완료 클릭 시 키보드 dismiss 및 최종 시간 전달 ('12:40')
    fireEvent.press(getByText('완료'));
    expect(dismissSpy.mock.calls.length).toBeGreaterThanOrEqual(5);
    expect(onConfirm).toHaveBeenCalledWith('12:40');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('Keyboard.dismiss() 호출 즉시 동기 onBlur가 발생해도 프리셋/증감 변경 값이 이전 입력값으로 되돌아가지 않는다', () => {
    const onClose = jest.fn();
    const onConfirm = jest.fn();

    const { getByDisplayValue, getByText } = render(
      <TimePickerModal
        visible={true}
        initialTime="08:00"
        onClose={onClose}
        onConfirm={onConfirm}
      />,
    );

    const hourInput = getByDisplayValue('08');
    fireEvent(hourInput, 'focus');
    fireEvent.changeText(hourInput, '7');

    // Keyboard.dismiss() 직후 네이티브에서 동기적으로 blur가 발생하는 경합 시뮬레이션
    jest.spyOn(Keyboard, 'dismiss').mockImplementation(() => {
      fireEvent(hourInput, 'blur');
    });

    fireEvent.press(getByText('점심'));

    expect(hourInput.props.value).toBe('12');
  });
});
