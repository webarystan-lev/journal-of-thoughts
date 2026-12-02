import { findJournalModel, type ProviderId } from '../src/shared/models';
import {
  consumeLoginRateLimit,
  createSessionToken,
  expiredSessionCookie,
  getClientIp,
  getGeminiApiKey,
  hasValidSession,
  isSameOrigin,
  isSecureRequest,
  normalizeApiKey,
  resetLoginRateLimit,
  secretsMatch,
  sessionCookie,
  verifyGeminiLoginKey,
} from './auth';

interface Env {
  AI: Ai;
  ASSETS: Fetcher;
  GEMINI_API_KEY?: string;
  GEMINI_API_KEYS?: string;
  GOOGLE_API_KEY?: string;
  MISTRAL_API_KEY?: string;
  MISTRAL_API_KEYS?: string;
  ANTHROPIC_API_KEY?: string;
  ANTHROPIC_API_KEYS?: string;
}

const MAX_PROMPT_CHARS = 60_000;

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' },
  });
}

function splitKeys(...values: Array<string | undefined>): string[] {
  return values
    .filter((v): v is string => Boolean(v))
    .flatMap((v) => v.split(','))
    .map((k) => k.trim())
    .filter(Boolean);
}

async function handleGoogle(modelId: string, prompt: string, grounding: boolean, env: Env): Promise<string> {
  const apiKeys = splitKeys(env.GEMINI_API_KEYS, env.GEMINI_API_KEY, env.GOOGLE_API_KEY);
  if (apiKeys.length === 0) throw new Error('Gemini is not configured');

  const body: Record<string, unknown> = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { temperature: 0.7, maxOutputTokens: 4096 },
  };
  if (grounding) body.tools = [{ google_search: {} }];

  let lastError = 'unknown error';
  for (const apiKey of apiKeys) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent?key=${apiKey}`,
        { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      );
      if (res.status === 429 || res.status === 503) {
        lastError = `HTTP ${res.status}`;
        continue;
      }
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        error?: { message?: string };
      };
      if (data.error) {
        const msg = data.error.message ?? '';
        if (/quota|rate limit|demand/i.test(msg)) {
          lastError = msg;
          continue;
        }
        throw new Error(`Gemini: ${msg}`);
      }
      const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('').trim();
      if (!text) throw new Error('Gemini returned an empty response');
      return text;
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('Gemini')) throw error;
      lastError = error instanceof Error ? error.message : String(error);
    }
  }
  throw new Error(`All Gemini keys exhausted. Last error: ${lastError}`);
}

async function handleAnthropic(modelId: string, prompt: string, env: Env): Promise<string> {
  const apiKeys = splitKeys(env.ANTHROPIC_API_KEYS, env.ANTHROPIC_API_KEY);
  if (apiKeys.length === 0) throw new Error('Anthropic is not configured');

  const maxTokens = /claude-(opus|sonnet|haiku)-4-/.test(modelId) ? 8192 : 4096;
  let lastError = 'unknown error';
  for (const apiKey of apiKeys) {
    try {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: modelId,
          messages: [{ role: 'user', content: prompt }],
          max_tokens: maxTokens,
          temperature: 0.7,
        }),
      });
      if (res.status === 429 || res.status === 503) {
        lastError = `HTTP ${res.status}`;
        continue;
      }
      const data = (await res.json()) as {
        content?: Array<{ type: string; text?: string }>;
        error?: { message?: string };
      };
      if (data.error) {
        const msg = data.error.message ?? '';
        if (/quota|rate limit|demand/i.test(msg)) {
          lastError = msg;
          continue;
        }
        throw new Error(`Claude: ${msg}`);
      }
      const text = data.content?.find((b) => b.type === 'text')?.text?.trim();
      if (!text) throw new Error('Claude returned an empty response');
      return text;
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('Claude')) throw error;
      lastError = error instanceof Error ? error.message : String(error);
    }
  }
  throw new Error(`All Anthropic keys exhausted. Last error: ${lastError}`);
}

async function handleMistral(modelId: string, prompt: string, env: Env): Promise<string> {
  const apiKeys = splitKeys(env.MISTRAL_API_KEYS, env.MISTRAL_API_KEY);
  if (apiKeys.length === 0) throw new Error('Mistral is not configured');

  const maxTokens = modelId.includes('tiny') ? 800 : modelId.includes('small') ? 1500 : 2048;
  let lastError = 'unknown error';
  for (const apiKey of apiKeys) {
    try {
      const res = await fetch('https://api.mistral.ai/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: modelId,
          messages: [{ role: 'user', content: prompt }],
          max_tokens: maxTokens,
          temperature: 0.7,
        }),
      });
      if (res.status === 429 || res.status === 503) {
        lastError = `HTTP ${res.status}`;
        continue;
      }
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
        error?: { message?: string };
      };
      if (data.error) {
        const msg = data.error.message ?? '';
        if (/quota|rate limit|demand/i.test(msg)) {
          lastError = msg;
          continue;
        }
        throw new Error(`Mistral: ${msg}`);
      }
      const content = data.choices?.[0]?.message?.content;
      const text = (
        typeof content === 'string'
          ? content
          : Array.isArray(content)
            ? content.map((part) => (typeof part === 'string' ? part : (part?.text ?? ''))).join('')
            : ''
      ).trim();
      if (!text) {
        console.error('Mistral unexpected payload:', JSON.stringify(data).slice(0, 500));
        throw new Error('Mistral returned an empty response');
      }
      return text;
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('Mistral')) throw error;
      lastError = error instanceof Error ? error.message : String(error);
    }
  }
  throw new Error(`All Mistral keys exhausted. Last error: ${lastError}`);
}

async function handleWorkersAi(modelId: string, prompt: string, env: Env): Promise<string> {
  const response = await env.AI.run(modelId as keyof AiModels, {
    messages: [{ role: 'user', content: prompt }],
    max_tokens: 2048,
  });

  if (typeof response === 'string') return response;
  const res = response as Record<string, unknown>;
  const choices = res.choices as Array<{ message?: { content?: string } }> | undefined;
  if (choices?.[0]?.message?.content) return choices[0].message.content;
  const output = res.output as Array<{ content?: Array<{ text?: string }> }> | undefined;
  if (output?.[0]?.content?.[0]?.text) return output[0].content[0].text;
  if (typeof res.response === 'string') return res.response;
  throw new Error('Workers AI returned an empty response');
}

async function handleLogin(request: Request, env: Env): Promise<Response> {
  const secure = isSecureRequest(request);
  if (!isSameOrigin(request)) {
    return json({ error: 'Request rejected' }, 403);
  }

  const rate = consumeLoginRateLimit(getClientIp(request));
  if (!rate.allowed) {
    return json({ error: 'Too many attempts. Try again later.' }, 429);
  }

  let body: { key?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return json({ error: 'Invalid JSON body' }, 400);
  }
  const provided = normalizeApiKey(body.key);
  const expected = getGeminiApiKey(env);
  if (!expected) {
    return json({ error: 'Server is not configured' }, 503);
  }
  if (!(await secretsMatch(provided, expected))) {
    return json({ error: 'Invalid personal pass' }, 401);
  }

  const verification = await verifyGeminiLoginKey(provided, expected);
  if (verification === 'invalid_key') {
    return json({ error: 'Personal pass could not be verified with the provider' }, 401);
  }
  if (verification !== 'valid') {
    return json({ error: 'Provider is temporarily unavailable. Try again.' }, 503);
  }

  resetLoginRateLimit(getClientIp(request));
  const token = await createSessionToken(expected);
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'private, no-store',
      'Set-Cookie': sessionCookie(token, secure),
    },
  });
}

function handleLogout(request: Request): Response {
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'private, no-store',
      'Set-Cookie': expiredSessionCookie(isSecureRequest(request)),
    },
  });
}

async function handleSession(request: Request, env: Env): Promise<Response> {
  const authenticated = await hasValidSession(request, getGeminiApiKey(env));
  return json({ authenticated });
}

async function handleAsk(request: Request, env: Env): Promise<Response> {
  if (!(await hasValidSession(request, getGeminiApiKey(env)))) {
    return json({ error: 'Authentication required' }, 401);
  }

  let body: { prompt?: unknown; model?: unknown; grounding?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return json({ error: 'Invalid JSON body' }, 400);
  }

  const prompt = typeof body.prompt === 'string' ? body.prompt : '';
  const modelKey = typeof body.model === 'string' ? body.model : '';
  const grounding = body.grounding === true;

  if (!prompt.trim() || prompt.length > MAX_PROMPT_CHARS) {
    return json({ error: 'Invalid prompt' }, 400);
  }
  const model = findJournalModel(modelKey);
  if (!model) {
    return json({ error: `Unknown model: ${modelKey}` }, 400);
  }

  try {
    let text: string;
    switch (model.provider as ProviderId) {
      case 'google':
        text = await handleGoogle(model.id, prompt, grounding, env);
        break;
      case 'anthropic':
        text = await handleAnthropic(model.id, prompt, env);
        break;
      case 'mistral':
        text = await handleMistral(model.id, prompt, env);
        break;
      case 'cf':
        text = await handleWorkersAi(model.id, prompt, env);
        break;
    }
    return json({ text, model: model.key });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Provider request failed';
    console.error(`AI provider error [${model.key}]:`, message);
    return json({ error: message }, 502);
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/ai/ask') {
      if (request.method !== 'POST') {
        return json({ error: 'Method not allowed' }, 405);
      }
      return handleAsk(request, env);
    }

    if (url.pathname === '/api/auth/login' && request.method === 'POST') {
      return handleLogin(request, env);
    }
    if (url.pathname === '/api/auth/logout' && request.method === 'POST') {
      return handleLogout(request);
    }
    if (url.pathname === '/api/auth/session' && request.method === 'GET') {
      return handleSession(request, env);
    }

    if (url.pathname === '/api/health') {
      return json({ ok: true });
    }

    return env.ASSETS.fetch(request);
  },
};
