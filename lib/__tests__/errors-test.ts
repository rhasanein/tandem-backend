import { describe, expect, it } from '@jest/globals';
import { errorMessage } from '../errors';

describe('errorMessage', () => {
  it('uses the message our functions send', () => {
    expect(errorMessage({ code: 'functions/not-found', message: 'Invite code not found.' })).toBe(
      'Invite code not found.'
    );
  });

  it('never shows raw errors', () => {
    const generic = 'Something went wrong. Please try again.';
    expect(errorMessage({ code: 'functions/internal', message: 'INTERNAL' })).toBe(generic);
    expect(errorMessage(new TypeError('undefined is not a function'))).toBe(generic);
    expect(errorMessage(undefined)).toBe(generic);
  });

  it("doesn't reveal whether an email has an account", () => {
    expect(errorMessage({ code: 'auth/user-not-found' })).toBe(
      errorMessage({ code: 'auth/wrong-password' })
    );
  });
});
