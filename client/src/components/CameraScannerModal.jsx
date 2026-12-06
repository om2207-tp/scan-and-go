import { useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader } from '@zxing/browser';

export default function CameraScannerModal({
  onDetected,
  onClose,
  title = 'Scan barcode',
  pattern = /^\d{6,14}$/,
}) {
  const videoRef = useRef(null);
  const [status, setStatus] = useState('Starting camera…');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    let controls = null;
    const reader = new BrowserMultiFormatReader();

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Camera access is not available in this browser.');
        return;
      }
      try {
        controls = await reader.decodeFromConstraints(
          { video: { facingMode: { ideal: 'environment' } }, audio: false },
          videoRef.current,
          (result) => {
            if (!active || !result) return;
            const text = String(result.getText() || '').trim().toUpperCase();
            if (pattern.test(text)) {
              active = false;
              controls?.stop();
              onDetected(text);
            }
          }
        );
        if (active) setStatus('Point camera at barcode or QR code');
      } catch (err) {
        if (!active) return;
        setError(
          err?.name === 'NotAllowedError'
            ? 'Camera permission was denied. Allow camera access or enter the code manually.'
            : 'Could not start camera. Please enter the code manually.'
        );
      }
    }

    start();

    return () => {
      active = false;
      controls?.stop();
    };
  }, [onDetected, pattern]);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal-card">
        <div className="modal-head">
          <h2>{title}</h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            Close
          </button>
        </div>

        {error ? (
          <div className="alert" role="alert">{error}</div>
        ) : (
          <div className="scanner-viewport">
            <video ref={videoRef} playsInline muted className="scanner-video" />
            <div className="scanner-reticle" aria-hidden="true">
              <span className="scanner-laser" />
            </div>
            <p className="scanner-status">{status}</p>
          </div>
        )}
      </div>
    </div>
  );
}
