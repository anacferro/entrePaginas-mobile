export const DEFAULT_MODELS = ['gemini-3.5-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];

export function modelChain(preferred) {
  return [...new Set([preferred, ...DEFAULT_MODELS].filter(Boolean))];
}

export function canTryAnother(error) {
  if (error?.code === 'timeout') return true;
  return /\[(404|429|500|503)|high demand|quota|overloaded|no longer available/i.test(String(error?.message || error));
}

export async function withFallback(models, attempt) {
  let failure;
  for (const model of models) {
    try {
      return await attempt(model);
    } catch (error) {
      failure = error;
      if (!canTryAnother(error)) break;
    }
  }
  throw failure;
}
