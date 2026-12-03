import Keychain, { type ACCESSIBLE } from 'react-native-keychain';

export interface AiCredential {
  key: string;
  models: string[];
}

const SERVICE = 'com.balibabu.merokhata.ai';
const USERNAME = 'gemini-api-key';

const ACCESSIBLE_DEVICE: ACCESSIBLE = Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY;

function decode(password: string | undefined | null): AiCredential | null {
  if (!password) {
    return null;
  }
  try {
    const parsed = JSON.parse(password) as Partial<AiCredential> & { model?: unknown };
    if (typeof parsed.key !== 'string') {
      return null;
    }
    if (Array.isArray(parsed.models) && parsed.models.every(model => typeof model === 'string')) {
      return { key: parsed.key, models: parsed.models as string[] };
    }
    if (typeof parsed.model === 'string') {
      return { key: parsed.key, models: [parsed.model] };
    }
    return null;
  } catch {
    return null;
  }
}

export async function saveAiCredential(credential: AiCredential): Promise<void> {
  const saved = await Keychain.setGenericPassword(USERNAME, JSON.stringify(credential), {
    service: SERVICE,
    accessible: ACCESSIBLE_DEVICE,
  });
  if (!saved) {
    throw new Error('Could not save the Gemini key.');
  }
}

export async function readAiCredential(): Promise<AiCredential | null> {
  const stored = await Keychain.getGenericPassword({ service: SERVICE });
  return stored ? decode(stored.password) : null;
}

export async function clearAiCredential(): Promise<void> {
  await Keychain.resetGenericPassword({ service: SERVICE });
}
