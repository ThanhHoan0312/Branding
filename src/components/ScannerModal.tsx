import { useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';
import { AlertCircle, Camera, Flashlight, FlashlightOff, X } from 'lucide-react';

interface ScannerModalProps {
  onClose: () => void;
  onDetected: (barcode: string) => void;
}

export default function ScannerModal({ onClose, onDetected }: ScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<{ stop: () => void } | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const readerRef = useRef<BrowserMultiFormatReader | null>(null);
  const [error, setError] = useState('');
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchEnabled, setTorchEnabled] = useState(false);
  const [captureBusy, setCaptureBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const hints = new Map<DecodeHintType, unknown>();
    hints.set(DecodeHintType.TRY_HARDER, true);
    hints.set(DecodeHintType.POSSIBLE_FORMATS, [
      BarcodeFormat.EAN_13,
      BarcodeFormat.EAN_8,
      BarcodeFormat.UPC_A,
      BarcodeFormat.UPC_E,
      BarcodeFormat.CODE_128,
      BarcodeFormat.CODE_39,
      BarcodeFormat.CODE_93,
      BarcodeFormat.ITF,
      BarcodeFormat.CODABAR,
    ]);

    const reader = new BrowserMultiFormatReader(hints, {
      delayBetweenScanAttempts: 150,
      delayBetweenScanSuccess: 500,
    });
    readerRef.current = reader;

    const startCamera = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Trình duyệt không hỗ trợ truy cập camera.');
        return;
      }

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: {
              facingMode: { exact: 'environment' },
              width: { ideal: 1920, min: 1280 },
              height: { ideal: 1080, min: 720 },
              frameRate: { ideal: 30, max: 30 },
            },
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: {
              facingMode: { ideal: 'environment' },
              width: { ideal: 1920 },
              height: { ideal: 1080 },
              frameRate: { ideal: 30 },
            },
          });
        }

        if (!active) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;
        const track = stream.getVideoTracks()[0];
        setTorchSupported(BrowserMultiFormatReader.mediaStreamIsTorchCompatibleTrack(track));

        const controls = await reader.decodeFromStream(stream, videoRef.current!, (result, _error, scannerControls) => {
          controlsRef.current = scannerControls;
          if (!active || !result) return;
          active = false;
          scannerControls.stop();
          onDetected(result.getText());
        });
        controlsRef.current = controls;
      } catch (reason: unknown) {
        if (!active) return;
        const message = reason instanceof Error ? reason.message : 'Không thể mở camera.';
        setError(/permission|denied|not allowed/i.test(message)
          ? 'Bạn chưa cấp quyền camera. Hãy bật Camera cho Safari trong Cài đặt.'
          : message);
      }
    };

    void startCamera();

    return () => {
      active = false;
      controlsRef.current?.stop();
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      readerRef.current = null;
    };
  }, [onDetected]);

  const toggleTorch = async () => {
    const stream = streamRef.current;
    const track = stream?.getVideoTracks()[0];
    if (!track) return;
    const nextState = !torchEnabled;
    try {
      await BrowserMultiFormatReader.mediaStreamSetTorch(track, nextState);
      setTorchEnabled(nextState);
    } catch {
      setTorchEnabled(false);
    }
  };

  const captureBarcode = () => {
    const video = videoRef.current;
    const reader = readerRef.current;
    if (!video || !reader || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
      setError('Camera chưa sẵn sàng. Giữ máy ổn định thêm một giây.');
      return;
    }

    setCaptureBusy(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (!context) throw new Error('Không thể xử lý ảnh camera.');
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const result = reader.decodeFromCanvas(canvas);
      controlsRef.current?.stop();
      onDetected(result.getText());
    } catch {
      setError('Chưa nhận diện được mã. Giữ điện thoại song song, đủ sáng và đưa mã vào khung.');
    } finally {
      setCaptureBusy(false);
    }
  };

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
        <div className="scanner-actions">
          {torchSupported && (
            <button type="button" className="scanner-tool-button" onClick={toggleTorch}>
              {torchEnabled ? <FlashlightOff size={18} /> : <Flashlight size={18} />}
              {torchEnabled ? 'Tắt đèn' : 'Bật đèn'}
            </button>
          )}
          <button type="button" className="capture-button" onClick={captureBarcode} disabled={captureBusy}>
            <Camera size={19} />
            {captureBusy ? 'Đang nhận diện...' : 'Chụp mã'}
          </button>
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
