import { useState } from 'react';
import { ean13Bars, ean13CheckDigitOk } from '../utils/ean13.js';
import CameraScannerModal from './CameraScannerModal.jsx';

/**
 * Barcode number input. The bars above the field are drawn from the digits
 * as they are typed (EAN-13), so it looks like the label on the pack.
 * USB barcode scanners type digits + Enter, so they work here as well.
 */
export default function BarcodeEntry({ value, onChange, onSubmit, busy, inputRef }) {
  const [cameraOpen, setCameraOpen] = useState(false);
  const bars = ean13Bars(value);
  const checkOk = ean13CheckDigitOk(value);

  function handleSubmit(e) {
    e.preventDefault();
    if (value.length >= 6 && !busy) onSubmit(value);
  }

  return (
    <>
      <form className="barcode-label" onSubmit={handleSubmit}>
        <svg className="barcode-bars" viewBox="-8 0 111 46" preserveAspectRatio="none" shapeRendering="crispEdges" aria-hidden="true">
          {bars.map((b) => (
            <rect key={b.x} x={b.x} y="0" width={b.width} height={b.guard ? 46 : 40} />
          ))}
        </svg>

        <label htmlFor="barcode" className="sr-only">Barcode number</label>
        <div className="barcode-row">
          <input
            id="barcode"
            ref={inputRef}
            className="barcode-input"
            inputMode="numeric"
            autoComplete="off"
            autoFocus
            spellCheck="false"
            placeholder="8906001000020"
            value={value}
            onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 14))}
          />
          <button className="btn btn-primary" disabled={busy || value.length < 6}>
            {busy ? 'Looking up…' : 'Look up'}
          </button>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => setCameraOpen(true)}
            disabled={busy}
            title="Scan barcode with camera"
          >
            Camera
          </button>
        </div>

        {checkOk === false && (
          <p className="barcode-hint">The last digit doesn't match the rest of this barcode. Check the number for a typo.</p>
        )}
      </form>

      {cameraOpen && (
        <CameraScannerModal
          onClose={() => setCameraOpen(false)}
          onDetected={(detected) => {
            setCameraOpen(false);
            onChange(detected);
            onSubmit(detected);
          }}
        />
      )}
    </>
  );
}
