import { contactSubmissionBodySchema } from '@shared/validation/contactSubmission';

describe('contactSubmissionBodySchema', () => {
  it('accepts a valid support payload', () => {
    const r = contactSubmissionBodySchema.safeParse({
      kind: 'support',
      message: 'Need help with billing.',
      email: 'user@example.com',
    });
    expect(r.success).toBe(true);
  });

  it('rejects short messages', () => {
    const r = contactSubmissionBodySchema.safeParse({
      kind: 'feedback',
      message: 'short',
      email: '',
    });
    expect(r.success).toBe(false);
  });

  it('allows empty email string', () => {
    const r = contactSubmissionBodySchema.safeParse({
      kind: 'support',
      message: 'Ten chars ok.',
      email: '',
    });
    expect(r.success).toBe(true);
  });
});
