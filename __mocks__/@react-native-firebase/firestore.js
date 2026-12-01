const batch = {
  set: jest.fn(),
  update: jest.fn(),
  delete: jest.fn(),
  commit: jest.fn(() => Promise.resolve()),
};

module.exports = {
  getFirestore: () => ({}),
  collection: jest.fn(() => ({})),
  doc: jest.fn(() => ({ id: 'doc-id' })),
  query: jest.fn(() => ({})),
  where: jest.fn(() => ({})),
  orderBy: jest.fn(() => ({})),
  limit: jest.fn(() => ({})),
  onSnapshot: jest.fn((_target, onNext) => {
    onNext({ docs: [], exists: false, data: () => undefined });
    return () => {};
  }),
  getDoc: jest.fn(() => Promise.resolve({ exists: false, data: () => undefined })),
  getDocs: jest.fn(() => Promise.resolve({ docs: [], empty: true, size: 0 })),
  setDoc: jest.fn(() => Promise.resolve()),
  updateDoc: jest.fn(() => Promise.resolve()),
  deleteDoc: jest.fn(() => Promise.resolve()),
  writeBatch: () => batch,
  runTransaction: jest.fn((_db, update) => update({ get: () => Promise.resolve({ data: () => undefined }), update: jest.fn() })),
  serverTimestamp: jest.fn(() => new Date()),
  increment: jest.fn(n => ({ increment: n })),
  arrayUnion: jest.fn((...items) => ({ arrayUnion: items })),
  arrayRemove: jest.fn((...items) => ({ arrayRemove: items })),
  deleteField: jest.fn(() => ({ deleteField: true })),
  Timestamp: { fromDate: date => date, now: () => new Date() },
};
