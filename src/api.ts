import type { Product } from './types';

/**
 * Adapter đồng bộ cho Apps Script.
 * GET: nhận { success: true, products: Product[] }.
 * POST: gửi { action: 'replace', products: Product[] }.
 * Nếu Code.gs hiện tại dùng cấu trúc khác, chỉ cần chỉnh hai hàm ở file này.
 */
export async function pullProducts(apiUrl: string): Promise<Product[]> {
  const response = await fetch(apiUrl, { method: 'GET', redirect: 'follow', cache: 'no-store' });
  if (!response.ok) throw new Error(`Không tải được dữ liệu (HTTP ${response.status}).`);
  const payload: unknown = await response.json();
  const products = extractProducts(payload);
  if (!products) throw new Error('Dữ liệu từ Google Sheet không đúng định dạng mong đợi.');
  return products;
}

export async function pushProducts(apiUrl: string, products: Product[]): Promise<void> {
  const response = await fetch(apiUrl, {
    method: 'POST',
    redirect: 'follow',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action: 'replace', products }),
  });
  if (!response.ok) throw new Error(`Không đồng bộ được dữ liệu (HTTP ${response.status}).`);
  // Apps Script có thể trả JSON; đọc response để phát hiện lỗi logic nếu có.
  const text = await response.text();
  if (!text) return;
  try {
    const payload = JSON.parse(text) as { success?: boolean; message?: string };
    if (payload.success === false) throw new Error(payload.message || 'Apps Script từ chối cập nhật.');
  } catch (error) {
    if (error instanceof Error && error.message.includes('Apps Script')) throw error;
    // Cho phép endpoint cũ trả về nội dung không phải JSON.
  }
}

function extractProducts(payload: unknown): Product[] | null {
  if (Array.isArray(payload)) return payload as Product[];
  if (!payload || typeof payload !== 'object') return null;
  const data = payload as Record<string, unknown>;
  const candidates = [data.products, data.data, data.items];
  const found = candidates.find(Array.isArray);
  return found ? (found as Product[]) : null;
}
