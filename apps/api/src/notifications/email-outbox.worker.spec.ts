import { renderEmail } from './email-outbox.worker';

describe('renderEmail', () => {
  it('renders the verification code as text and escaped HTML', () => {
    const result = renderEmail('verify-email', { code: '123456' });
    expect(result.subject).toContain('Mafkura Arena');
    expect(result.text).toContain('123456');
    expect(result.html).toContain('123456');
    expect(result.html).toContain('15 daqiqa');
  });

  it('rejects malformed verification codes', () => {
    expect(() => renderEmail('verify-email', { code: '<script>' })).toThrow('INVALID_EMAIL_TEMPLATE_DATA');
  });

  it('renders streak reminders with bounded remaining hours', () => {
    const result = renderEmail('streak-reminder', { hoursRemaining: 4 });
    expect(result.subject).toContain('streak');
    expect(result.text).toContain('4 soat');
    expect(result.html).toContain('5 ta maxsus savol');
  });

  it('rejects invalid streak reminder hours', () => {
    expect(() => renderEmail('streak-reminder', { hoursRemaining: 0 })).toThrow('INVALID_EMAIL_TEMPLATE_DATA');
  });

  it('rejects unknown templates', () => {
    expect(() => renderEmail('unknown', {})).toThrow('UNSUPPORTED_EMAIL_TEMPLATE');
  });
});
