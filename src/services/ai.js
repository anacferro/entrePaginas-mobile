import { Platform } from 'react-native';
import { File } from 'expo-file-system';
import { webImages } from './webImages';
import { getAI, getGenerativeModel, GoogleAIBackend } from 'firebase/ai';
import { app } from './firebase';
import { createAssistant, parseJson } from './readingAssistant';
import { profilePrompt, validateProfile } from './stats/bookProfile';
import { modelChain, withFallback } from './aiFallback';

const MODELS = modelChain(process.env.EXPO_PUBLIC_GEMINI_MODEL);
const TIMEOUT_MS = 40000;

const models = {};

function getModel(name, json) {
  if (!app) {
    throw new Error('O recurso de IA precisa do Firebase configurado. Veja o README.');
  }
  const key = `${name}:${json ? 'json' : 'text'}`;
  if (!models[key]) {
    models[key] = getGenerativeModel(getAI(app, { backend: new GoogleAIBackend() }), {
      model: name,
      ...(json ? { generationConfig: { responseMimeType: 'application/json', ...(name.includes('lite') ? {} : { thinkingConfig: { thinkingBudget: 0 } }) } } : {}),
    });
  }
  return models[key];
}

function friendly(error) {
  const text = String(error?.message || error);
  if (error?.code === 'timeout') {
    return 'A IA demorou demais para responder. Tente novamente.';
  }
  if (/404|no longer available|not found/i.test(text)) {
    return 'O modelo de IA configurado não está mais disponível. Defina outro em EXPO_PUBLIC_GEMINI_MODEL.';
  }
  if (/failed to fetch|network request failed|offline|unavailable/i.test(text) && !/\[\d{3}/.test(text)) {
    return 'Sem conexão com a internet. Verifique a rede e tente novamente.';
  }
  if (/\[(500|503)|high demand|overloaded/i.test(text)) {
    return 'A IA está com muita procura agora. Tente novamente em alguns instantes.';
  }
  if (/429|quota|rate limit/i.test(text)) {
    return 'O limite de uso da IA foi atingido. Tente novamente em alguns minutos.';
  }
  if (/403|permission|disabled|not enabled|API has not/i.test(text)) {
    return 'O serviço de IA ainda não está habilitado neste projeto Firebase.';
  }
  return 'Não foi possível usar a IA agora. O restante do app continua funcionando.';
}

async function generate(parts, { json = false, timeoutMs = TIMEOUT_MS } = {}) {
  try {
    const result = await withFallback(MODELS, (name) =>
      Promise.race([
        getModel(name, json).generateContent(parts),
        new Promise((_, reject) =>
          setTimeout(() => reject(Object.assign(new Error('timeout'), { code: 'timeout' })), timeoutMs)
        ),
      ])
    );
    const text = result.response.text().trim();
    if (!text) throw new Error('A IA não retornou texto.');
    return text;
  } catch (e) {
    console.warn('Falha na chamada de IA:', e);
    const wrapped = new Error(e.message === 'A IA não retornou texto.' ? e.message : friendly(e));
    wrapped.cause = e;
    throw wrapped;
  }
}

async function readBase64(uri) {
  if (Platform.OS === 'web') {
    const blob = await (await fetch(await webImages.resolve(uri))).blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve({ data: String(reader.result).split(',')[1], mimeType: blob.type || 'image/jpeg' });
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }
  return { data: await new File(uri).base64(), mimeType: 'image/jpeg' };
}

export const ai = {
  isAvailable: Boolean(app),

  ...createAssistant(generate),


  async profileBook(input) {
    const raw = await generate([profilePrompt(input)], { json: true, timeoutMs: 25000 });
    return validateProfile(parseJson(raw));
  },

  async adviseConversion(system, payload) {
    const raw = await generate([`${system}

DADOS:
${JSON.stringify(payload)}`], { json: true, timeoutMs: 25000 });
    return parseJson(raw);
  },

  async pickCover(images) {
    const parts = [
      `Você verá ${images.length} imagens numeradas de 0 a ${images.length - 1}, extraídas das primeiras páginas de um arquivo de livro. ` +
        'Diga qual delas é a CAPA do livro: a imagem de capa, com arte ou título, e não uma ilustração interna, logotipo, selo, ornamento ou página de texto. ' +
        'Se nenhuma for a capa, use null. Responda só em JSON: {"indice": número ou null, "confianca": "alta" | "media" | "baixa"}.',
    ];
    images.forEach((image, i) => {
      parts.push(`Imagem ${i}:`, { inlineData: { data: image.base64, mimeType: image.mime } });
    });
    const raw = await generate(parts, { json: true, timeoutMs: 30000 });
    return parseJson(raw);
  },

  async transcribePhoto(uri) {
    let image;
    try {
      image = await readBase64(uri);
    } catch {
      throw new Error('Não foi possível ler a foto para transcrição.');
    }
    return generate([
      'Transcreva fielmente o texto desta página de livro, em português, mantendo os parágrafos. ' +
        'Não resuma, não traduza e não comente. Se não houver texto legível, responda exatamente: SEM_TEXTO.',
      { inlineData: image },
    ]);
  },
};
