const batch = {
  set: jest.fn(),
  update: jest.fn(),
  delete: jest.fn(),
  commit: jest.fn(() => Promise.resolve()),
};
const metadata = { fromCache: true, hasPendingWrites: false };
const documentSnapshot = { exists: false, data: () => undefined, metadata };

module.exports = {
  getFirestore: () => ({}),
  getPersistentCacheIndexManager: jest.fn(() => ({})),
  enablePersistentCacheIndexAutoCreation: jest.fn(() => Promise.resolve()),
  waitForPendingWrites: jest.fn(() => Promise.resolve()),
  collection: jest.fn(() => ({})),
  doc: jest.fn(() => ({ id: 'doc-id' })),
  query: jest.fn(() => ({})),
  where: jest.fn(() => ({})),
  orderBy: jest.fn(() => ({})),
  limit: jest.fn(() => ({})),
  onSnapshot: jest.fn((target, a, b) => {
    const onNext = typeof a === 'function' ? a : b;
    onNext({ docs: [], exists: false, data: () => undefined, metadata });
    return () => {};
  }),
  getDoc: jest.fn(() => Promise.resolve(documentSnapshot)),
  getDocFromCache: jest.fn(() => Promise.resolve(documentSnapshot)),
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
