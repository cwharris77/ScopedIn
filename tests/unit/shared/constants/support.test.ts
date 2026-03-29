import {
  getFeedbackFormUrl,
  getSupportFormUrl,
  getSupportMailtoUrl,
  getSupportSubmissionUrl,
  SUPPORT_EMAIL,
  SUPPORT_SITE_ORIGIN,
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

  it('exposes form URLs on the public site origin', () => {
    expect(SUPPORT_SITE_ORIGIN).toBe('https://scopedin.app');
    expect(getSupportFormUrl()).toBe('https://scopedin.app/contact');
    expect(getFeedbackFormUrl()).toBe('https://scopedin.app/feedback');
  });

  it('builds support submission API URL', () => {
    expect(getSupportSubmissionUrl()).toBe('https://scopedin.app/api/support-submission');
    expect(getSupportSubmissionUrl('https://example.com/')).toBe(
      'https://example.com/api/support-submission'
    );
  });
});
