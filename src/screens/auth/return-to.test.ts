import { describe, expect, it } from 'vitest';
import { loginAddress, pathAfterLogin } from './return-to.ts';

describe('the address of the login page for a login that expired', () => {
  it('keeps the screen to return to', () => {
    expect(loginAddress('/dashboard/abc?tab=2')).toBe('/login?next=%2Fdashboard%2Fabc%3Ftab%3D2');
  });

  it('keeps nothing for Groups, where a login leads anyway', () => {
    expect(loginAddress('/groups')).toBe('/login');
  });
});

describe('where a login leads', () => {
  it('is the screen it was asked for', () => {
    expect(pathAfterLogin('/dashboard/abc?tab=2#top')).toBe('/dashboard/abc?tab=2#top');
  });

  it('is Groups without one', () => {
    expect(pathAfterLogin()).toBe('/groups');
  });

  // Anyone can write the address, so it must never lead off this app.
  it.each([
    'https://evil.example/',
    '//evil.example/',
    '/\\evil.example/',
    '/.//evil.example/',
    '/\t/evil.example/',
    String.raw`/..\/evil.example`,
    'javascript:alert(1)',
    'dashboard',
  ])('is never %j', (next) => {
    expect(pathAfterLogin(next)).toBe('/groups');
  });
});
