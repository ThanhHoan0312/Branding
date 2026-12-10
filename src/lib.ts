import type { Product } from './types';

export const PRODUCT_STORAGE_KEY = 'gs25-date-products-v1';
export const SETTINGS_STORAGE_KEY = 'gs25-date-settings-v1';

export const todayIso = () => {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
};

export const makeId = () => globalThis.crypto?.randomUUID?.() ?? `p-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

export function loadProducts(): Product[] {
  try {
    const raw = localStorage.getItem(PRODUCT_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isProduct) : [];
  } catch {
    return [];
  }
}

export function saveProducts(products: Product[]) {
  localStorage.setItem(PRODUCT_STORAGE_KEY, JSON.stringify(products));
}

function isProduct(value: unknown): value is Product {
  if (!value || typeof value !== 'object') return false;
  const p = value as Record<string, unknown>;
  return typeof p.id === 'string' && typeof p.name === 'string' && typeof p.expiryDate === 'string';
}

export function getDaysLeft(expiryDate: string): number {
  const target = new Date(`${expiryDate}T00:00:00`);
  const today = new Date(`${todayIso()}T00:00:00`);
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

export function getExpiryState(expiryDate: string): 'overdue' | 'urgent' | 'soon' | 'normal' {
  const days = getDaysLeft(expiryDate);
  if (days < 0) return 'overdue';
  if (days <= 3) return 'urgent';
  if (days <= 7) return 'soon';
  return 'normal';
}

export function formatDate(date: string): string {
  if (!date) return '—';
  const [year, month, day] = date.split('-');
  return `${day}/${month}/${year}`;
}

export function formatMonthLabel(key: string): string {
  const [year, month] = key.split('-').map(Number);
  return `Tháng ${month}/${year}`;
}

export function monthKey(date: string): string {
  return date.slice(0, 7);
}

export function csvEscape(value: string | number): string {
  return `"${String(value).replaceAll('"', '""')}"`;
}

export function downloadCsv(products: Product[]) {
  const headers = ['Mã vạch', 'Tên sản phẩm', 'Hạn sử dụng', 'Số lượng', 'Trạng thái'];
  const rows = products.map((p) => [
    p.barcode,
    p.name,
    p.expiryDate,
    p.quantity,
    p.removed ? 'Đã rút' : 'Chưa rút',
  ]);
  const csv = [headers, ...rows].map((row) => row.map(csvEscape).join(',')).join('\r\n');
  const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `gs25-kiem-date-${todayIso()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function sortByExpiry(products: Product[]): Product[] {
  return [...products].sort((a, b) => a.expiryDate.localeCompare(b.expiryDate) || a.name.localeCompare(b.name, 'vi'));
}
