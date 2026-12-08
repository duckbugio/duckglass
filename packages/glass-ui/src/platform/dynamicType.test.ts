import {afterEach, expect, it} from 'vitest';
import {installDynamicType} from './dynamicType';

const scale = () => document.documentElement.style.getPropertyValue('--dg-text-size-adjust');

afterEach(() => {
    document.documentElement.style.removeProperty('--dg-text-size-adjust');
});

it('scales the phone type with the system body size and reads it again in the foreground', () => {
    let body = 17;
    const remove = installDynamicType(document, () => body);
    expect(scale()).toBe('100%');
    body = 21;
    document.dispatchEvent(new Event('visibilitychange'));
    expect(scale()).toBe('124%');
    remove();
    expect(scale()).toBe('');
});

it('keeps the layouts usable at the accessibility sizes and without a reading', () => {
    installDynamicType(document, () => 53);
    expect(scale()).toBe('140%');
    installDynamicType(document, () => Number.NaN);
    expect(scale()).toBe('100%');
});

it('scales iPad text through a property the iOS bundle multiplies', () => {
    const remove = installDynamicType(document, () => 21, true);
    expect(document.documentElement.style.getPropertyValue('--dg-text-scale')).toBe('1.24');
    expect(scale()).toBe('');
    remove();
});
