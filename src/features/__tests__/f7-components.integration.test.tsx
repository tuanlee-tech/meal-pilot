// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import '../../f7-init';
import { useAppStore } from '../../store/useAppStore';
import { App } from '../../App';
import { f7 } from 'framework7-react';
import { installF7JsdomStubs } from '../../test/installF7JsdomStubs';

beforeAll(() => {
  installF7JsdomStubs();
});

describe('Framework7 lite module registry', () => {
  afterEach(() => {
    cleanup();
  });

  it('đúng 9 thành phần thực dùng, module nặng không đăng ký', () => {
    useAppStore.setState({ onboardingCompleted: true });
    render(<App />);

    expect(f7.sheet).toBeDefined();
    expect(f7.tab).toBeDefined();
    expect(f7.toggle).toBeDefined();
    expect(f7.stepper).toBeDefined();
    expect(f7.sortable).toBeDefined();
    expect(f7.pieChart).toBeDefined();
    expect(f7.tooltip).toBeDefined();
    expect(f7.input).toBeDefined();
    expect(f7.dialog).toBeDefined();

    expect(f7.swiper).toBeUndefined();
    expect(f7.calendar).toBeUndefined();
    expect(f7.picker).toBeUndefined();
    expect(f7.photoBrowser).toBeUndefined();
    expect(f7.textEditor).toBeUndefined();
    expect(f7.colorPicker).toBeUndefined();
  });
});
