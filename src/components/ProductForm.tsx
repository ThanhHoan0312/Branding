import { useEffect, useState, type FormEvent } from 'react';
import { Barcode, CalendarDays, Camera, Minus, Plus, Trash2, X } from 'lucide-react';
import type { Product } from '../types';
import { makeId, todayIso } from '../lib';

interface ProductFormProps {
  initialProduct?: Product | null;
  suggestedName?: string;
  scannedBarcode?: string;
  onClose: () => void;
  onSave: (product: Product) => void;
  onDelete?: (id: string) => void;
  onScan: () => void;
}

export default function ProductForm({ initialProduct, suggestedName, scannedBarcode, onClose, onSave, onDelete, onScan }: ProductFormProps) {
  const [barcode, setBarcode] = useState(initialProduct?.barcode ?? '');
  const [name, setName] = useState(initialProduct?.name ?? suggestedName ?? '');
  const [expiryDate, setExpiryDate] = useState(initialProduct?.expiryDate ?? todayIso());
  const [quantity, setQuantity] = useState(initialProduct?.quantity ?? 1);
  const [error, setError] = useState('');

  useEffect(() => {
    if (scannedBarcode) setBarcode(scannedBarcode);
  }, [scannedBarcode]);

  useEffect(() => {
    if (!initialProduct && suggestedName) setName(suggestedName);
  }, [initialProduct, suggestedName]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim()) return setError('Vui lòng nhập tên sản phẩm.');
    if (!expiryDate) return setError('Vui lòng chọn hạn sử dụng.');
    if (!Number.isInteger(quantity) || quantity < 1) return setError('Số lượng phải từ 1 trở lên.');
    const now = new Date().toISOString();
    onSave({
      id: initialProduct?.id ?? makeId(),
      barcode: barcode.trim(),
      name: name.trim(),
      expiryDate,
      quantity,
      removed: initialProduct?.removed ?? false,
      createdAt: initialProduct?.createdAt ?? now,
      updatedAt: now,
    });
  };

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="bottom-sheet" role="dialog" aria-modal="true" aria-labelledby="product-form-title">
        <div className="sheet-grabber" />
        <div className="sheet-heading">
          <div>
            <p className="eyebrow">DỮ LIỆU SẢN PHẨM</p>
            <h2 id="product-form-title">{initialProduct ? 'Chỉnh sửa sản phẩm' : 'Thêm sản phẩm'}</h2>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Đóng biểu mẫu"><X size={21} /></button>
        </div>

        <form onSubmit={submit} className="product-form">
          <div className="field-group">
            <label htmlFor="barcode">Mã vạch <span className="optional-label">Không bắt buộc</span></label>
            <div className="barcode-input-row">
              <div className="input-with-icon input-with-clear">
                <Barcode size={18} />
                <input id="barcode" value={barcode} onChange={(e) => setBarcode(e.target.value)} placeholder="Quét hoặc nhập mã vạch" inputMode="numeric" />
                {barcode && <button type="button" className="input-clear-button" onClick={() => setBarcode('')} aria-label="Xóa mã vạch"><X size={15} /></button>}
              </div>
              <button className="scan-button" type="button" onClick={onScan}><Camera size={18} /><span>Quét</span></button>
            </div>
          </div>

          <div className="field-group">
            <label htmlFor="product-name">Tên sản phẩm</label>
            <div className="text-input-with-clear">
              <input id="product-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ví dụ: Sữa tươi ít đường" autoFocus />
              {name && <button type="button" className="input-clear-button" onClick={() => setName('')} aria-label="Xóa tên sản phẩm"><X size={15} /></button>}
            </div>
          </div>

          <div className="form-grid">
            <div className="field-group">
              <label htmlFor="expiry-date">Hạn sử dụng</label>
              <div className="input-with-icon"><CalendarDays size={18} /><input id="expiry-date" type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} /></div>
            </div>
            <div className="field-group">
              <label>Số lượng</label>
              <div className="quantity-control">
                <button type="button" onClick={() => setQuantity((q) => Math.max(1, q - 1))} aria-label="Giảm số lượng"><Minus size={17} /></button>
                <span>{quantity}</span>
                <button type="button" onClick={() => setQuantity((q) => q + 1)} aria-label="Tăng số lượng"><Plus size={17} /></button>
              </div>
            </div>
          </div>

          {error && <p className="form-error">{error}</p>}
          <div className="form-actions">
            {initialProduct && onDelete && <button type="button" className="delete-button" onClick={() => onDelete(initialProduct.id)}><Trash2 size={17} /> Xóa</button>}
            <button type="button" className="secondary-button" onClick={onClose}>Hủy</button>
            <button type="submit" className="primary-button">{initialProduct ? 'Lưu thay đổi' : 'Lưu sản phẩm'}</button>
          </div>
        </form>
      </section>
    </div>
  );
}
