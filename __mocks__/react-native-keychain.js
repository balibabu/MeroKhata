module.exports = {
  __esModule: true,
  default: {
    ACCESSIBLE: { WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WhenUnlockedThisDeviceOnly' },
    ACCESS_CONTROL: { BIOMETRY_CURRENT_SET: 'BiometryCurrentSet' },
    setGenericPassword: jest.fn(() => Promise.resolve(true)),
    getGenericPassword: jest.fn(() => Promise.resolve(false)),
    hasGenericPassword: jest.fn(() => Promise.resolve(false)),
    resetGenericPassword: jest.fn(() => Promise.resolve(true)),
    getSupportedBiometryType: jest.fn(() => Promise.resolve(null)),
  },
};
