import { describe, expect, it } from 'vitest';
import { createOpenAI, MAX_INPUT_CHARS } from './openai.js';

const answering = (sent) => async (_url, options) => { sent.push(JSON.parse(options.body)); return { ok: true, json: async () => ({ output_text: 'ok' }) }; };

describe('writing helper backstops', () => {
  it('is off without a key, or when switched off', () => {
    expect(createOpenAI({ apiKey: '' })).toBeNull();
    expect(createOpenAI({ apiKey: 'test', enabled: false })).toBeNull();
  });
  it('caps requests a day, what is sent and what comes back', async () => {
    let time = Date.parse('2026-12-19T10:00:00Z');
    const sent = [];
    const writer = createOpenAI({ apiKey: 'test', fetchImpl: answering(sent), dailyCap: 2, now: () => time });
    await writer.write({ instructions: 'x', input: 'y', maxOutputTokens: 99_999 });
    expect(sent[0].max_output_tokens).toBe(2000);
    expect(sent[0].store).toBe(false);
    await expect(writer.write({ instructions: 'x'.repeat(MAX_INPUT_CHARS), input: 'y' })).rejects.toMatchObject({ status: 400 });
    await writer.write({ instructions: 'x', input: 'y' });
    await expect(writer.write({ instructions: 'x', input: 'y' })).rejects.toMatchObject({ status: 429 });
    expect(sent).toHaveLength(2);
    time += 24 * 3600_000;
    await expect(writer.write({ instructions: 'x', input: 'y' })).resolves.toBe('ok');
  });
  it('never puts the key in an error', async () => {
    const writer = createOpenAI({ apiKey: 'sk-secret-test', fetchImpl: async () => ({ ok: false, status: 401, json: async () => ({ error: { code: 'invalid_api_key' } }) }) });
    const error = await writer.write({ instructions: 'x', input: 'y' }).catch((failure) => failure);
    expect(error.message).not.toContain('sk-');
  });
});
