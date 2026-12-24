const defaultBaseUrl = 'https://api.grok.com/v1';
const captionModel = 'grok-4.3';

function apiKey(): string | undefined {
  const key = process.env.XAI_API_KEY?.trim() ?? '';
  return key === '' ? undefined : key;
}

function baseUrl(): string {
  const configured = process.env.XAI_BASE_URL?.trim() ?? '';
  return configured === '' ? defaultBaseUrl : configured.replace(/\/$/, '');
}

export async function rewriteCaptionWithGrok(caption: string, language: 'en' | 'pt'): Promise<string | undefined> {
  const key = apiKey();
  if (!key || caption.trim() === '') {
    return undefined;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25_000);
  try {
    const response = await fetch(`${baseUrl()}/responses`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${key}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: captionModel,
        store: false,
        reasoning: { effort: 'none' },
        input: [{
          role: 'user',
          content: [{
            type: 'input_text',
            text: `Rewrite this ${language === 'pt' ? 'Portuguese' : 'English'} Instagram caption. Keep the facts, hashtags, and ticket line. Return only the caption.\n\n${caption}`,
          }],
        }],
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      return undefined;
    }
    const body: unknown = await response.json();
    if (typeof body !== 'object' || body === null) {
      return undefined;
    }
    const record = body as Record<string, unknown>;
    if (typeof record.output_text === 'string' && record.output_text.trim() !== '') {
      return record.output_text.trim();
    }
    return undefined;
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}
