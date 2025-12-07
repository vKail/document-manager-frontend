import { openDB, DBSchema } from 'idb';

interface OfflineDocument {
  id?: number;
  // Added userId to isolate offline documents per user
  userId: string;
  recipientId: string;
  recipientIds?: string[]; // Added to match create form schema
  type: 'OFICIO' | 'MEMORANDO';
  category: 'NORMAL' | 'CIFRADO' | 'ENCRYPTED';
  subject: string;
  content: string;
  password?: string;
  permissions?: {
    canPrint: boolean;
    canCopy: boolean;
  };
  file?: File;
  status: 'NO_ENVIADO';
  createdAt: Date;
}

interface DocumentDB extends DBSchema {
  documents: {
    key: number;
    value: OfflineDocument;
    indexes: { 'by-date': Date };
  };
}

const DB_NAME = 'doc-manager-db';
const STORE_NAME = 'documents';

export async function initDB() {
  return openDB<DocumentDB>(DB_NAME, 1, {
    upgrade(db) {
      const store = db.createObjectStore(STORE_NAME, {
        keyPath: 'id',
        autoIncrement: true,
      });
      store.createIndex('by-date', 'createdAt');
    },
  });
}

export async function saveOfflineDocument(doc: Omit<OfflineDocument, 'id' | 'createdAt'>) {
  const db = await initDB();
  return db.add(STORE_NAME, {
    ...doc,
    createdAt: new Date(),
  });
}

export async function getOfflineDocuments(userId: string) {
  const db = await initDB();
  const allDocs = await db.getAllFromIndex(STORE_NAME, 'by-date');
  // Filter by userId to ensure user isolation, but allow legacy (undefined) and fallback (unknown) docs
  return allDocs.filter(doc => doc.userId === userId || doc.userId === 'unknown' || !doc.userId);
}

export async function deleteOfflineDocument(id: number) {
  const db = await initDB();
  return db.delete(STORE_NAME, id);
}
