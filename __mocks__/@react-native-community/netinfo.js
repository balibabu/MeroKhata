const state = { isConnected: true, isInternetReachable: true, type: 'wifi', details: null };

module.exports = {
  useNetInfo: () => state,
  __setNetInfo: next => Object.assign(state, next),
  default: {
    fetch: () => Promise.resolve(state),
    addEventListener: () => () => {},
    configure: () => {},
  },
};
