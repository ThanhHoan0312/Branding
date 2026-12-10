export interface Product {
  id: string;
  barcode: string;
  name: string;
  expiryDate: string;
  quantity: number;
  removed: boolean;
  createdAt: string;
  updatedAt: string;
}

export type FilterKey = 'month' | 'pending' | 'removed' | 'all';

export interface AppSettings {
  apiUrl: string;
}

export type SyncState = 'idle' | 'syncing' | 'success' | 'error';
