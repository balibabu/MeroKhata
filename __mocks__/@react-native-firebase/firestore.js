const batch = {
  set: jest.fn(),
  update: jest.fn(),
  delete: jest.fn(),
  commit: jest.fn(() => Promise.resolve()),
};
const metadata = { fromCache: true, hasPendingWrites: false };
const documentSnapshot = { exists: false, data: () => undefined, metadata };

function ref(...args) {
  const last = args[args.length - 1];
  const segments = args.map(arg => (typeof arg === 'string' ? arg : arg?.path ?? 'db'));
  return { id: typeof last === 'string' ? last : 'doc-id', path: segments.join('/') };
}

module.exports = {
  getFirestore: () => ({}),
  getPersistentCacheIndexManager: jest.fn(() => ({})),
  enablePersistentCacheIndexAutoCreation: jest.fn(() => Promise.resolve()),
  waitForPendingWrites: jest.fn(() => Promise.resolve()),
  collection: jest.fn((...args) => ref(...args)),
  doc: jest.fn((...args) => ref(...args)),
  query: jest.fn((...args) => ({ constraints: args })),
  where: jest.fn((...args) => ({ where: args })),
  orderBy: jest.fn((...args) => ({ orderBy: args })),
  limit: jest.fn(n => ({ limit: n })),
  startAt: jest.fn((...args) => ({ startAt: args })),
  endAt: jest.fn((...args) => ({ endAt: args })),
  FieldPath: { documentId: jest.fn(() => '__name__') },
  documentId: jest.fn(() => '__name__'),
  onSnapshot: jest.fn((target, a, b) => {
    const onNext = typeof a === 'function' ? a : b;
    onNext({ docs: [], exists: false, data: () => undefined, metadata });
    return () => {};
  }),
  getDoc: jest.fn(() => Promise.resolve(documentSnapshot)),
  getDocFromCache: jest.fn(() => Promise.resolve(documentSnapshot)),
  getDocs: jest.fn(() => Promise.resolve({ docs: [], empty: true, size: 0 })),
  getDocsFromCache: jest.fn(() => Promise.resolve({ docs: [], empty: true, size: 0 })),
  setDoc: jest.fn(() => Promise.resolve()),
  updateDoc: jest.fn(() => Promise.resolve()),
  deleteDoc: jest.fn(() => Promise.resolve()),
  writeBatch: () => batch,
  runTransaction: jest.fn((_db, update) =>
    update({ get: () => Promise.resolve({ data: () => undefined }), set: jest.fn(), update: jest.fn() }),
  ),
  serverTimestamp: jest.fn(() => new Date()),
  increment: jest.fn(n => ({ increment: n })),
  arrayUnion: jest.fn((...items) => ({ arrayUnion: items })),
  arrayRemove: jest.fn((...items) => ({ arrayRemove: items })),
  deleteField: jest.fn(() => ({ deleteField: true })),
  Timestamp: { fromDate: date => date, now: () => new Date() },
};
