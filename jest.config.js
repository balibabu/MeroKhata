module.exports = {
  preset: '@react-native/jest-preset',
  resolver: require.resolve('react-native-reanimated/jest/resolver'),
  setupFiles: ['<rootDir>/jest.setup.js'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|react-native-svg|react-native-reanimated|react-native-worklets|react-native-gesture-handler|react-native-screens|react-native-keychain|@gorhom/bottom-sheet|react-native-safe-area-context)',
  ],
  testPathIgnorePatterns: ['/node_modules/', '/android/', '/ios/'],
};
