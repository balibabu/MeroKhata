import Keychain from 'react-native-keychain';
import { clearAiCredential, readAiCredential, saveAiCredential, type AiCredential } from '@/services/ai/credential';

const SERVICE = 'com.balibabu.merokhata.ai';
const sample: AiCredential = { key: 'AIza-test', models: ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'] };

const getGenericPassword = Keychain.getGenericPassword as jest.Mock;
const setGenericPassword = Keychain.setGenericPassword as jest.Mock;
const resetGenericPassword = Keychain.resetGenericPassword as jest.Mock;

beforeEach(() => {
  getGenericPassword.mockReset().mockResolvedValue(false);
  setGenericPassword.mockReset().mockResolvedValue(true);
  resetGenericPassword.mockReset().mockResolvedValue(true);
});

describe('AI credential storage', () => {
  it('is off when nothing is stored', async () => {
    expect(await readAiCredential()).toBeNull();
  });

  it('decodes the list form and the legacy single-model form, and refuses garbage', async () => {
    getGenericPassword.mockResolvedValueOnce({ username: 'gemini-api-key', password: JSON.stringify(sample) });
    expect(await readAiCredential()).toEqual(sample);
    getGenericPassword.mockResolvedValueOnce({ username: 'gemini-api-key', password: JSON.stringify({ key: 'k', model: 'old' }) });
    expect(await readAiCredential()).toEqual({ key: 'k', models: ['old'] });
    getGenericPassword.mockResolvedValueOnce({ username: 'gemini-api-key', password: '{not json' });
    expect(await readAiCredential()).toBeNull();
    getGenericPassword.mockResolvedValueOnce({ username: 'gemini-api-key', password: JSON.stringify({ key: 'k', models: [1] }) });
    expect(await readAiCredential()).toBeNull();
  });

  it('saves as a device-bound Keystore entry and fails loudly when the Keystore refuses', async () => {
    await saveAiCredential(sample);
    expect(setGenericPassword).toHaveBeenCalledWith(
      'gemini-api-key',
      JSON.stringify(sample),
      expect.objectContaining({ service: SERVICE, accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY }),
    );
    setGenericPassword.mockResolvedValueOnce(false);
    await expect(saveAiCredential(sample)).rejects.toThrow('Could not save the Gemini key.');
  });

  it('clears only its own entry', async () => {
    await clearAiCredential();
    expect(resetGenericPassword).toHaveBeenCalledWith({ service: SERVICE });
  });
});
