export type ProviderId = 'google' | 'anthropic' | 'mistral' | 'cf';

export interface JournalModel {
  key: string;
  label: string;
  provider: ProviderId;
  id: string;
}

export const PROVIDER_LABELS: Record<ProviderId, string> = {
  google: 'Google Gemini',
  anthropic: 'Anthropic Claude',
  mistral: 'Mistral AI',
  cf: 'Cloudflare Workers AI',
};

export const PROVIDER_ORDER: ProviderId[] = ['google', 'anthropic', 'mistral', 'cf'];

export const JOURNAL_MODELS: JournalModel[] = [
  { key: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash', provider: 'google', id: 'gemini-2.5-flash' },
  { key: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash-Lite', provider: 'google', id: 'gemini-2.5-flash-lite' },
  { key: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro', provider: 'google', id: 'gemini-2.5-pro' },
  { key: 'gemini-3-flash-preview', label: 'Gemini 3 Flash (web)', provider: 'google', id: 'gemini-3-flash-preview' },
  { key: 'claude-haiku-4-5', label: 'Claude Haiku 4.5', provider: 'anthropic', id: 'claude-haiku-4-5-20251001' },
  { key: 'claude-sonnet-4-6', label: 'Claude Sonnet 4.6', provider: 'anthropic', id: 'claude-sonnet-4-6' },
  { key: 'claude-opus-4-7', label: 'Claude Opus 4.7', provider: 'anthropic', id: 'claude-opus-4-7' },
  { key: 'mistral-small-latest', label: 'Mistral Small', provider: 'mistral', id: 'mistral-small-latest' },
  { key: 'mistral-medium-latest', label: 'Mistral Medium', provider: 'mistral', id: 'mistral-medium-latest' },
  { key: 'magistral-medium-latest', label: 'Magistral Medium', provider: 'mistral', id: 'magistral-medium-latest' },
  { key: 'llama-3.3-70b', label: 'Llama 3.3 70B', provider: 'cf', id: '@cf/meta/llama-3.3-70b-instruct-fp8-fast' },
  { key: 'qwen3-30b', label: 'Qwen3 30B', provider: 'cf', id: '@cf/qwen/qwen3-30b-a3b-fp8' },
  { key: 'mistral-small-24b', label: 'Mistral Small 24B (CF)', provider: 'cf', id: '@cf/mistralai/mistral-small-3.1-24b-instruct' },
  { key: 'deepseek-r1-32b', label: 'DeepSeek R1 32B', provider: 'cf', id: '@cf/deepseek-ai/deepseek-r1-distill-qwen-32b' },
  { key: 'gpt-oss-120b', label: 'GPT-OSS 120B', provider: 'cf', id: '@cf/openai/gpt-oss-120b' },
];

export function findJournalModel(key: string): JournalModel | undefined {
  return JOURNAL_MODELS.find((model) => model.key === key);
}
