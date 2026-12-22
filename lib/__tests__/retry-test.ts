import { describe, expect, it, jest } from '@jest/globals';
import { withRetry } from '../retry';

const failWith = (code: string) => Object.assign(new Error(code), { code });

describe('withRetry', () => {
  it('tries again when the backend says aborted', async () => {
    const call = jest
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(failWith('functions/aborted'))
      .mockResolvedValue('ok');
    await expect(withRetry(call)).resolves.toBe('ok');
    expect(call).toHaveBeenCalledTimes(2);
  });

  it('gives up after 4 tries', async () => {
    const call = jest.fn<() => Promise<string>>().mockRejectedValue(failWith('functions/aborted'));
    await expect(withRetry(call)).rejects.toMatchObject({ code: 'functions/aborted' });
    expect(call).toHaveBeenCalledTimes(4);
  });

  it("doesn't retry other errors, because the call may have gone through", async () => {
    const call = jest.fn<() => Promise<string>>().mockRejectedValue(failWith('functions/internal'));
    await expect(withRetry(call)).rejects.toMatchObject({ code: 'functions/internal' });
    expect(call).toHaveBeenCalledTimes(1);
  });
});
