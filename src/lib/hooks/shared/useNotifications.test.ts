import { describe, expect, it } from 'vite-plus/test';

import { isQuiet } from './useNotifications';

const at = (time: string) => new Date(`2026-11-05T${time}`);
const hours = { isOn: true, hasQuietHours: true, quietFrom: '22:00', quietTo: '08:00' };

describe('quiet hours', () => {
  it.each([
    ['21:59', false],
    ['22:00', true],
    ['03:00', true],
    ['08:00', false],
  ])('across midnight, at %s', (time, quiet) => expect(isQuiet(hours, at(time))).toBe(quiet));

  it('within one day, and when switched off', () => {
    expect(isQuiet({ ...hours, quietFrom: '13:00', quietTo: '15:00' }, at('14:00'))).toBe(true);
    expect(isQuiet({ ...hours, hasQuietHours: false }, at('23:00'))).toBe(false);
  });
});
