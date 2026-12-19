// The one place the server talks to OpenAI. The key stays on the server (OPENAI_API_KEY),
// requests ask OpenAI not to store them, and callers send only what a request needs:
// never a child's name or a family's contact details.
export const DEFAULT_OPENAI_MODEL = 'gpt-5.6-sol';
const ENDPOINT = 'https://api.openai.com/v1/responses';

const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };

export function outputText(body) {
  if (typeof body?.output_text === 'string') return body.output_text;
  return (body?.output || [])
    .flatMap((item) => (item?.type === 'message' ? item.content || [] : []))
    .filter((part) => part?.type === 'output_text' && typeof part.text === 'string')
    .map((part) => part.text).join('');
}

export function createOpenAI({ apiKey = process.env.OPENAI_API_KEY, model = process.env.OPENAI_MODEL || DEFAULT_OPENAI_MODEL, fetchImpl = fetch, timeoutMs = 60_000 } = {}) {
  if (!apiKey) return null;
  return {
    model,
    // Returns the model's reply as plain text, or as an object when a JSON schema is given.
    async write({ instructions, input, schema = null, maxOutputTokens = 2000 }) {
      let response;
      try {
        response = await fetchImpl(ENDPOINT, {
          method: 'POST',
          headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
          body: JSON.stringify({ model, instructions, input, store: false, max_output_tokens: maxOutputTokens, ...(schema ? { text: { format: { type: 'json_schema', name: schema.name, schema: schema.schema, strict: true } } } : {}) }),
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch { fail(503, 'The writing helper did not answer. Please try again.'); }
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        console.warn(`OpenAI request failed (${response.status}): ${body?.error?.code || body?.error?.type || 'unknown'}`);
        fail(503, response.status === 429 ? 'The writing helper is busy. Try again in a minute.' : 'The writing helper is unavailable right now. Please try again.');
      }
      const text = outputText(body).trim();
      if (!text) fail(503, 'The writing helper returned nothing. Please try again.');
      if (!schema) return text;
      try { return JSON.parse(text); } catch { fail(503, 'The writing helper returned something unreadable. Please try again.'); }
    },
  };
}
