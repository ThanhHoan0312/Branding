import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  Barcode,
  CalendarDays,
  Check,
  CheckCheck,
  ChevronDown,
  CircleHelp,
  Clock3,
  Download,
  PackageSearch,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  Wifi,
  X,
} from 'lucide-react';
import ProductForm from './components/ProductForm';
import ScannerModal from './components/ScannerModal';
import { pullProducts, pushProducts } from './api';
import {
  downloadCsv,
  formatDate,
  formatMonthLabel,
  getDaysLeft,
  getExpiryState,
  loadProducts,
  monthKey,
  saveProducts,
  SETTINGS_STORAGE_KEY,
  sortByExpiry,
  todayIso,
} from './lib';
import type { AppSettings, FilterKey, Product, SyncState } from './types';

const emptySettings: AppSettings = { apiUrl: '' };

function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    return raw ? { ...emptySettings, ...JSON.parse(raw) as Partial<AppSettings> } : emptySettings;
  } catch {
    return emptySettings;
  }
}

function App() {
  const [products, setProducts] = useState<Product[]>(loadProducts);
  const [settings, setSettings] = useState<AppSettings>(loadSettings);
  const [filter, setFilter] = useState<FilterKey>('month');
  const [selectedMonth, setSelectedMonth] = useState(monthKey(todayIso()));
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannedBarcode, setScannedBarcode] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [draftApiUrl, setDraftApiUrl] = useState(settings.apiUrl);
  const [syncState, setSyncState] = useState<SyncState>('idle');
  const [syncMessage, setSyncMessage] = useState('');
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    saveProducts(products);
  }, [products]);

  useEffect(() => {
    if (!formOpen && !scannerOpen && !settingsOpen) return;
    const scrollY = window.scrollY;
    const previousOverflow = document.body.style.overflow;
    const previousPosition = document.body.style.position;
    const previousTop = document.body.style.top;
    const previousWidth = document.body.style.width;
    document.body.style.overflow = 'hidden';
    document.body.style.position = 'fixed';
    document.body.style.top = `-${scrollY}px`;
    document.body.style.width = '100%';
    return () => {
      document.body.style.overflow = previousOverflow;
      document.body.style.position = previousPosition;
      document.body.style.top = previousTop;
      document.body.style.width = previousWidth;
      window.scrollTo(0, scrollY);
    };
  }, [formOpen, scannerOpen, settingsOpen]);

  useEffect(() => {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
    const online = () => setIsOnline(true);
    const offline = () => setIsOnline(false);
    window.addEventListener('online', online);
    window.addEventListener('offline', offline);
    return () => {
      window.removeEventListener('online', online);
      window.removeEventListener('offline', offline);
    };
  }, []);

  const currentMonth = monthKey(todayIso());
  const monthOptions = useMemo(() => {
    const months = new Set(products.map((p) => monthKey(p.expiryDate)));
    months.add(currentMonth);
    return [...months].sort((a, b) => b.localeCompare(a));
  }, [products, currentMonth]);

  const pendingCount = useMemo(() => products.filter((p) => !p.removed).length, [products]);
  const urgentProducts = useMemo(
    () => products.filter((p) => !p.removed && getDaysLeft(p.expiryDate) <= 7),
    [products],
  );
  const urgentQuantity = urgentProducts.reduce((sum, p) => sum + p.quantity, 0);
  const totalQuantity = products.reduce((sum, p) => sum + p.quantity, 0);

  const visibleProducts = useMemo(() => {
    let result = products;
    if (filter === 'month') result = result.filter((p) => monthKey(p.expiryDate) === selectedMonth);
    if (filter === 'pending') result = result.filter((p) => !p.removed);
    if (filter === 'removed') result = result.filter((p) => p.removed);
    if (search.trim()) {
      const keyword = search.trim().toLocaleLowerCase('vi');
      result = result.filter((p) => p.name.toLocaleLowerCase('vi').includes(keyword) || p.barcode.includes(keyword));
    }
    return sortByExpiry(result);
  }, [products, filter, selectedMonth, search]);

  const visibleUnits = visibleProducts.reduce((sum, p) => sum + p.quantity, 0);
  const existingByBarcode = scannedBarcode
    ? products.find((p) => p.barcode === scannedBarcode || p.barcode.endsWith(scannedBarcode.slice(-6)))
    : undefined;

  const showAddForm = () => {
    setEditingProduct(null);
    setScannedBarcode('');
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingProduct(null);
    setScannedBarcode('');
  };

  const saveProduct = (product: Product) => {
    setProducts((current) => {
      const exists = current.some((p) => p.id === product.id);
      return exists ? current.map((p) => p.id === product.id ? product : p) : [product, ...current];
    });
    closeForm();
    setSyncMessage('Đã lưu trên thiết bị. Nhớ đồng bộ lên Sheet sau ca.');
  };

  const deleteProduct = (id: string) => {
    const product = products.find((p) => p.id === id);
    if (!product || !window.confirm(`Xóa sản phẩm “${product.name}”?`)) return;
    setProducts((current) => current.filter((p) => p.id !== id));
    closeForm();
  };

  const toggleRemoved = (product: Product) => {
    setProducts((current) => current.map((p) => p.id === product.id
      ? { ...p, removed: !p.removed, updatedAt: new Date().toISOString() }
      : p));
  };

  const onBarcodeDetected = useCallback((barcode: string) => {
    setScannedBarcode(barcode);
    setScannerOpen(false);
  }, []);

  const saveApiSettings = () => {
    setSettings({ apiUrl: draftApiUrl.trim() });
    setSettingsOpen(false);
    setSyncMessage('Đã lưu địa chỉ Apps Script.');
  };

  const syncPush = async () => {
    if (!settings.apiUrl) {
      setDraftApiUrl(settings.apiUrl);
      setSettingsOpen(true);
      setSyncMessage('Cần cấu hình URL Apps Script trước khi đồng bộ.');
      return;
    }
    if (!window.confirm(`Gửi ${products.length} sản phẩm lên Google Sheet? Thao tác này thay thế toàn bộ dữ liệu trên Sheet.`)) return;
    setSyncState('syncing');
    setSyncMessage('Đang gửi dữ liệu lên Google Sheet…');
    try {
      await pushProducts(settings.apiUrl, products);
      setSyncState('success');
      setSyncMessage(`Đã gửi ${products.length} sản phẩm lên Sheet.`);
    } catch (error) {
      setSyncState('error');
      setSyncMessage(error instanceof Error ? error.message : 'Không thể đồng bộ.');
    }
  };

  const syncPull = async () => {
    if (!settings.apiUrl) {
      setDraftApiUrl(settings.apiUrl);
      setSettingsOpen(true);
      setSyncMessage('Cần cấu hình URL Apps Script trước khi tải dữ liệu.');
      return;
    }
    if (products.length > 0 && !window.confirm('Tải dữ liệu từ Sheet sẽ thay thế danh sách đang lưu trên thiết bị. Tiếp tục?')) return;
    setSyncState('syncing');
    setSyncMessage('Đang tải dữ liệu từ Google Sheet…');
    try {
      const incoming = await pullProducts(settings.apiUrl);
      setProducts(incoming);
      setSyncState('success');
      setSyncMessage(`Đã tải ${incoming.length} sản phẩm từ Sheet.`);
    } catch (error) {
      setSyncState('error');
      setSyncMessage(error instanceof Error ? error.message : 'Không thể tải dữ liệu.');
    }
  };



  const getEmptyMessage = () => {
    if (search) return { title: 'Không tìm thấy sản phẩm', description: 'Thử một từ khóa hoặc mã vạch khác.' };
    if (filter === 'removed') return { title: 'Chưa có sản phẩm đã rút', description: 'Những sản phẩm đã đánh dấu sẽ xuất hiện ở đây.' };
    if (filter === 'pending') return { title: 'Đã xử lý hết rồi', description: 'Hiện không còn sản phẩm nào đang chờ rút.' };
    return { title: 'Chưa có sản phẩm trong tháng này', description: 'Thêm sản phẩm đầu tiên để bắt đầu theo dõi hạn sử dụng.' };
  };

  const activeFilterLabel = filter === 'month'
    ? formatMonthLabel(selectedMonth)
    : filter === 'pending' ? 'Chưa rút' : filter === 'removed' ? 'Đã rút' : 'Tất cả';

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-lockup">
          <div className="brand-mark">GS</div>
          <div className="brand-copy"><strong>GS25</strong><span>KIỂM DATE SẢN PHẨM</span></div>
        </div>
        <div className="topbar-actions">
          <span className={`connection-dot ${isOnline ? 'online' : 'offline'}`} title={isOnline ? 'Đang online' : 'Đang offline'} />
          <button className="icon-button top-icon" onClick={() => { setDraftApiUrl(settings.apiUrl); setSettingsOpen(true); }} aria-label="Cài đặt"><Settings2 size={20} /></button>
        </div>
      </header>

      <main>
        <section className="intro-section">
          <div className="intro-copy">
            <p className="eyebrow">QUẢN LÝ HẠN SỬ DỤNG</p>
            <h1>Kiểm date <span>{formatMonthLabel(currentMonth)}</span></h1>
            <p className="intro-subtitle">Theo dõi hàng sắp hết hạn, tránh bỏ sót khi đến kỳ rút.</p>
          </div>
          <button className="quick-scan-button" onClick={showAddForm} aria-label="Thêm sản phẩm"><Plus size={22} /></button>
        </section>

        <section className="overview-strip" aria-label="Tổng quan sản phẩm">
          <div className="overview-item"><span className="overview-value">{pendingCount}</span><span className="overview-label">Đang theo dõi</span></div>
          <div className="overview-divider" />
          <div className="overview-item"><span className={`overview-value ${urgentQuantity > 0 ? 'danger-text' : ''}`}>{urgentQuantity}</span><span className="overview-label">Sắp/quá hạn</span></div>
          <div className="overview-divider" />
          <div className="overview-item"><span className="overview-value">{totalQuantity}</span><span className="overview-label">Tổng số lượng</span></div>
        </section>

        {urgentProducts.length > 0 && (
          <section className="attention-banner">
            <div className="attention-icon"><AlertTriangle size={18} /></div>
            <div className="attention-copy"><strong>{urgentQuantity} sản phẩm cần chú ý</strong><span>Có hạn trong 7 ngày tới hoặc đã quá hạn.</span></div>
            <button onClick={() => setFilter('pending')} className="attention-action">Xem</button>
          </section>
        )}

        <section className="list-section">
          <div className="section-heading">
            <div>
              <p className="eyebrow">DANH SÁCH</p>
              <h2>Sản phẩm <span className="result-count">{visibleProducts.length}</span></h2>
            </div>
            <button className="text-action" onClick={() => downloadCsv(visibleProducts)} disabled={visibleProducts.length === 0}>
              <Download size={16} /> Xuất CSV
            </button>
          </div>

          <div className="filter-tabs" role="tablist" aria-label="Lọc danh sách">
            <button role="tab" aria-selected={filter === 'month'} className={filter === 'month' ? 'active' : ''} onClick={() => setFilter('month')}><CalendarDays size={15} /> Theo tháng</button>
            <button role="tab" aria-selected={filter === 'pending'} className={filter === 'pending' ? 'active' : ''} onClick={() => setFilter('pending')}>Chưa rút</button>
            <button role="tab" aria-selected={filter === 'removed'} className={filter === 'removed' ? 'active' : ''} onClick={() => setFilter('removed')}>Đã rút</button>
            <button role="tab" aria-selected={filter === 'all'} className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>Tất cả</button>
          </div>

          {filter === 'month' && (
            <div className="month-select-wrap">
              <select className="month-select" value={selectedMonth} onChange={(event) => setSelectedMonth(event.target.value)} aria-label="Chọn tháng hạn sử dụng">
                {monthOptions.map((month) => <option value={month} key={month}>{formatMonthLabel(month)}</option>)}
              </select>
              <ChevronDown size={16} />
            </div>
          )}

          <label className="search-field">
            <Search size={18} />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tìm tên hoặc 6 số cuối mã vạch" />
            {search && <button type="button" onClick={() => setSearch('')} aria-label="Xóa tìm kiếm"><X size={16} /></button>}
          </label>

          <div className="list-meta"><span>{activeFilterLabel}</span><span>{visibleUnits} đơn vị</span></div>

          {visibleProducts.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon"><PackageSearch size={27} /></div>
              <strong>{getEmptyMessage().title}</strong>
              <p>{getEmptyMessage().description}</p>
              {!search && filter === 'month' && <button className="primary-button empty-cta" onClick={showAddForm}><Plus size={17} /> Thêm sản phẩm</button>}
            </div>
          ) : (
            <div className="product-list">
              {visibleProducts.map((product) => {
                const expiryState = getExpiryState(product.expiryDate);
                const days = getDaysLeft(product.expiryDate);
                const isAttention = !product.removed && expiryState !== 'normal';
                return (
                  <article className={`product-row ${product.removed ? 'is-removed' : ''}`} key={product.id}>
                    <button className={`date-marker ${isAttention ? expiryState : 'normal'}`} onClick={() => { setEditingProduct(product); setScannedBarcode(''); setFormOpen(true); }} aria-label={`Chỉnh sửa ${product.name}`}>
                      <strong>{formatDate(product.expiryDate).slice(0, 5)}</strong>
                      <span>{product.removed ? 'Đã rút' : days < 0 ? `Quá ${Math.abs(days)}N` : days === 0 ? 'Hôm nay' : `Còn ${days}N`}</span>
                    </button>
                    <button className="product-main" onClick={() => { setEditingProduct(product); setScannedBarcode(''); setFormOpen(true); }}>
                      <strong>{product.name}</strong>
                      <span className="product-subline">
                        {product.barcode ? <><Barcode size={13} /> {product.barcode.slice(-6)}</> : <span className="no-barcode">Chưa có mã vạch</span>}
                        <span className="subline-dot">·</span>
                        <span>{product.quantity} sản phẩm</span>
                      </span>
                    </button>
                    <button
                      className={`row-check ${product.removed ? 'checked' : ''}`}
                      onClick={() => toggleRemoved(product)}
                      aria-label={product.removed ? 'Đánh dấu chưa rút' : 'Đánh dấu đã rút'}
                      title={product.removed ? 'Đã rút' : 'Đánh dấu đã rút'}
                    >
                      <Check size={17} />
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section className="sync-section">
          <div className="sync-heading">
            <div className="sync-icon"><ShieldCheck size={18} /></div>
            <div><strong>Đồng bộ dữ liệu</strong><span>{isOnline ? 'Dữ liệu đang lưu trên thiết bị' : 'Đang offline · dữ liệu vẫn được lưu'}</span></div>
          </div>
          <div className="sync-actions">
            <button className="secondary-button" onClick={syncPull} disabled={syncState === 'syncing'}><ArrowDownToLine size={17} /> Tải từ Sheet</button>
            <button className="primary-button" onClick={syncPush} disabled={syncState === 'syncing'}><ArrowUpFromLine size={17} /> Gửi lên Sheet</button>
          </div>
          {syncMessage && <p className={`sync-message ${syncState}`}>{syncState === 'error' ? <AlertTriangle size={14} /> : syncState === 'success' ? <CheckCheck size={14} /> : <CircleHelp size={14} />}{syncMessage}</p>}
          <p className="sync-footnote"><Wifi size={13} /> Đồng bộ ghi đè toàn bộ · Nên dùng một thiết bị chính.</p>
        </section>
      </main>

      <footer className="bottom-bar">
        <div className="bottom-bar-note"><Clock3 size={15} /><span>Lưu tự động trên thiết bị</span></div>
        <button className="primary-button add-main-button" onClick={showAddForm}><Plus size={19} /> Thêm sản phẩm</button>
      </footer>

      {formOpen && (
        <ProductForm
          initialProduct={editingProduct}
          suggestedName={existingByBarcode?.name}
          scannedBarcode={scannedBarcode}
          onClose={closeForm}
          onSave={saveProduct}
          onDelete={deleteProduct}
          onScan={() => setScannerOpen(true)}
        />
      )}

      {scannerOpen && <ScannerModal onClose={() => setScannerOpen(false)} onDetected={onBarcodeDetected} />}

      {settingsOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setSettingsOpen(false)}>
          <section className="bottom-sheet settings-sheet" role="dialog" aria-modal="true" aria-labelledby="settings-title">
            <div className="sheet-grabber" />
            <div className="sheet-heading">
              <div><p className="eyebrow">KẾT NỐI GOOGLE SHEETS</p><h2 id="settings-title">Cài đặt đồng bộ</h2></div>
              <button className="icon-button" onClick={() => setSettingsOpen(false)} aria-label="Đóng cài đặt"><X size={21} /></button>
            </div>
            <div className="field-group">
              <label htmlFor="api-url">Apps Script Web App URL</label>
              <div className="text-input-with-clear">
                <input id="api-url" value={draftApiUrl} onChange={(event) => setDraftApiUrl(event.target.value)} placeholder="https://script.google.com/macros/s/.../exec" autoCapitalize="none" autoCorrect="off" />
                {draftApiUrl && <button type="button" className="input-clear-button" onClick={() => setDraftApiUrl('')} aria-label="Xóa URL Apps Script"><X size={15} /></button>}
              </div>
              <p className="helper-text">Dán đường dẫn kết thúc bằng <code>/exec</code>. URL được lưu trên thiết bị này.</p>
            </div>
            <div className="settings-note"><AlertTriangle size={17} /><p>Endpoint hiện cần trả về danh sách sản phẩm theo cấu trúc mà ứng dụng đọc được. Không chia sẻ công khai đường dẫn Apps Script vì người có link có thể truy cập dữ liệu.</p></div>
            <div className="form-actions settings-actions"><button className="secondary-button" onClick={() => setSettingsOpen(false)}>Hủy</button><button className="primary-button" onClick={saveApiSettings}>Lưu cài đặt</button></div>
          </section>
        </div>
      )}
    </div>
  );
}

export default App;
