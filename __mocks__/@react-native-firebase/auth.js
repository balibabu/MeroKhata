const authInstance = {
  currentUser: null,
  onAuthStateChanged: jest.fn(listener => {
    listener(null);
    return () => {};
  }),
  signOut: jest.fn(() => Promise.resolve()),
};

module.exports = {
  getAuth: () => authInstance,
  onAuthStateChanged: jest.fn((_auth, listener) => {
    listener(null);
    return () => {};
  }),
  signInWithEmailAndPassword: jest.fn(() => Promise.resolve({ user: {} })),
  createUserWithEmailAndPassword: jest.fn(() => Promise.resolve({ user: {} })),
  sendPasswordResetEmail: jest.fn(() => Promise.resolve()),
  signOut: jest.fn(() => Promise.resolve()),
  updatePassword: jest.fn(() => Promise.resolve()),
  reauthenticateWithCredential: jest.fn(() => Promise.resolve({ user: {} })),
  updateProfile: jest.fn(() => Promise.resolve()),
  EmailAuthProvider: { credential: jest.fn() },
};
