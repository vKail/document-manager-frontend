export type DocumentType = 'OFICIO' | 'MEMO';
export type DocumentCategory = 'NORMAL' | 'CIFRADO';
export type DocumentStatus = 'DRAFT' | 'SENT' | 'RECEIVED' | 'NO_ENVIADO';

export interface DocumentPayload {
  type: DocumentType;
  subject: string;
  body: string;
  category: DocumentCategory;
  password?: string;
  parentDocumentId?: string;
  senderId?: string;
}

export interface OfflineDocument {
  id: number;
  payload: DocumentPayload;
  status: 'NO_ENVIADO';
  createdAt: number;
}

export interface DocumentResponse extends DocumentPayload {
  id: number;
  createdAt: string;
  status: DocumentStatus;
}
