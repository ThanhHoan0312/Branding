import { useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { AlertCircle, Camera, X } from 'lucide-react';

interface ScannerModalProps {
  onClose: () => void;
  onDetected: (barcode: string) => void;
}

export default function ScannerModal({ onClose, onDetected }: ScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<{ stop: () => void } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const reader = new BrowserMultiFormatReader();

    reader.decodeFromVideoDevice(undefined, videoRef.current!, (result, _error, controls) => {
      controlsRef.current = controls;
      if (!active || !result) return;
      active = false;
      controls.stop();
      onDetected(result.getText());
    }).catch((reason: unknown) => {
      if (!active) return;
      const message = reason instanceof Error ? reason.message : 'Không thể mở camera.';
      setError(message.includes('Permission') ? 'Bạn chưa cấp quyền sử dụng camera. Hãy kiểm tra quyền camera của Safari.' : message);
    });

    return () => {
      active = false;
      controlsRef.current?.stop();
    };
  }, [onDetected]);

  return (
    <div className="modal-backdrop scanner-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="scanner-panel" role="dialog" aria-modal="true" aria-labelledby="scanner-title">
        <div className="sheet-grabber" />
        <div className="scanner-heading">
          <div>
            <p className="eyebrow">QUÉT SẢN PHẨM</p>
            <h2 id="scanner-title">Đưa mã vạch vào khung</h2>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Đóng quét mã"><X size={21} /></button>
        </div>
        <div className="camera-frame">
          <video ref={videoRef} muted playsInline />
          <span className="scan-corner top-left" />
          <span className="scan-corner top-right" />
          <span className="scan-corner bottom-left" />
          <span className="scan-corner bottom-right" />
          <div className="scan-line" />
        </div>
        {error ? (
          <div className="inline-error"><AlertCircle size={18} /> <span>{error}</span></div>
        ) : (
          <p className="helper-text scanner-hint"><Camera size={16} /> Giữ mã vạch ngay ngắn, đủ sáng và nằm trong khung.</p>
        )}
      </section>
    </div>
  );
}
