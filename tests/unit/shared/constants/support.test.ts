import {
  getSupportMailtoUrl,
  SUPPORT_EMAIL,
} from '@shared/constants/support';

describe('support constants', () => {
  it('uses the production support address', () => {
    expect(SUPPORT_EMAIL).toBe('support@scopedin.app');
  });

  it('getSupportMailtoUrl returns bare mailto without subject', () => {
    expect(getSupportMailtoUrl()).toBe('mailto:support@scopedin.app');
  });

  it('getSupportMailtoUrl encodes subject', () => {
    expect(getSupportMailtoUrl({ subject: 'Hello & help' })).toBe(
      'mailto:support@scopedin.app?subject=Hello%20%26%20help'
    );
  });
});
