import { useEffect, useRef, useState } from 'react';
import { api } from '../../api.js';
import { maskPhone, rupees, timeOnly, dateTime } from '../../utils/format.js';
import CameraScannerModal from '../../components/CameraScannerModal.jsx';

function Verdict({ order, justAllowed, autoResult }) {
  if (autoResult) {
    return (
      <div className={`verdict ${autoResult.decision === 'GO' ? 'verdict-go' : 'verdict-stop'}`}>
        <strong>{autoResult.decision === 'GO' ? 'Turnstile Unlocked' : 'SECURITY LOCKDOWN'}</strong>
        <span>{autoResult.message}</span>
      </div>
    );
  }
  if (!order) return null;
  if (order.status === 'PAID') {
    return (
      <div className="verdict verdict-go">
        <strong>Valid pass</strong>
        <span>
          Paid {rupees(order.totals.grandTotal)} for {order.itemCount} {order.itemCount === 1 ? 'item' : 'items'} at{' '}
          {timeOnly(order.payment.paidAt)}
        </span>
      </div>
    );
  }
  if (order.status === 'COMPLETED') {
    return justAllowed ? (
      <div className="verdict verdict-go">
        <strong>Exit allowed</strong>
        <span>Recorded at {timeOnly(order.exitVerifiedAt)}. Ready for the next customer.</span>
      </div>
    ) : (
      <div className="verdict verdict-stop">
        <strong>Pass already used</strong>
        <span>This customer exited on {dateTime(order.exitVerifiedAt)}. Don't let it through again.</span>
      </div>
    );
  }
  if (order.status === 'PENDING_PAYMENT') {
    return (
      <div className="verdict verdict-stop">
        <strong>Not paid</strong>
        <span>Ask the customer to finish the payment in the app.</span>
      </div>
    );
  }
  return (
    <div className="verdict verdict-stop">
      <strong>Order cancelled</strong>
      <span>This order was cancelled and never paid.</span>
    </div>
  );
}

export default function Gate() {
  const inputRef = useRef(null);
  const [autoMode, setAutoMode] = useState(true);
  const [code, setCode] = useState('');
  const [bagWeight, setBagWeight] = useState('');
  const [order, setOrder] = useState(null);
  const [autoResult, setAutoResult] = useState(null);
  const [countdown, setCountdown] = useState(0);
  const [justAllowed, setJustAllowed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [cameraOpen, setCameraOpen] = useState(false);
  const [scaleConnected, setScaleConnected] = useState(false);

  async function connectScale() {
    if (!('serial' in navigator)) {
      setError('WebSerial is not supported in this browser. Use Chrome/Edge or enter bag weight manually.');
      return;
    }
    try {
      const port = await navigator.serial.requestPort();
      await port.open({ baudRate: 9600 });
      setScaleConnected(true);
      const decoder = new TextDecoderStream();
      port.readable.pipeTo(decoder.writable).catch(() => {});
      const reader = decoder.readable.getReader();
      let buf = '';
      (async () => {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += value;
          const lines = buf.split(/\r?\n/);
          buf = lines.pop() || '';
          for (const line of lines) {
            const match = line.match(/(\d+(?:\.\d+)?)/);
            if (match) setBagWeight(String(Math.round(Number(match[1]))));
          }
        }
      })().catch(() => setScaleConnected(false));
    } catch {
      setScaleConnected(false);
    }
  }

  useEffect(() => {
    if (countdown <= 0) return;
    const t = setTimeout(() => {
      if (countdown === 1) {
        setAutoResult(null);
        setOrder(null);
        inputRef.current?.focus();
      }
      setCountdown((c) => c - 1);
    }, 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  async function verifyCode(targetCode) {
    if (!targetCode.trim()) return;
    setBusy(true);
    setError('');
    setOrder(null);
    setAutoResult(null);
    setJustAllowed(false);

    if (autoMode) {
      try {
        const res = await api.admin.autoVerifyGate(targetCode, bagWeight ? Number(bagWeight) : null);
        setAutoResult(res);
        setOrder(res.order);
        setCode('');
        setBagWeight('');
        setCountdown(5);
      } catch (err) {
        setAutoResult({
          decision: 'STOP',
          alarm: true,
          message: err.message,
        });
        if (err.data?.order) setOrder(err.data.order);
      } finally {
        setBusy(false);
        inputRef.current?.focus();
      }
      return;
    }

    try {
      setOrder(await api.admin.orderByCode(targetCode));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    await verifyCode(code);
  }

  async function allowExit() {
    setBusy(true);
    setError('');
    try {
      setOrder(await api.admin.allowExit(order._id));
      setJustAllowed(true);
      setCode('');
      inputRef.current?.focus();
    } catch (err) {
      setError(err.message);
      if (err.data?.order) setOrder(err.data.order);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="gate">
      <div className="page-head">
        <h1>{autoMode ? 'Unmanned Auto-Gate' : 'Exit gate'}</h1>
        <div className="segmented" role="tablist" aria-label="Gate mode">
          <button
            type="button"
            role="tab"
            aria-selected={autoMode}
            className={autoMode ? 'active' : ''}
            onClick={() => {
              setAutoMode(true);
              setAutoResult(null);
              setError('');
            }}
          >
            Auto-Gate
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={!autoMode}
            className={!autoMode ? 'active' : ''}
            onClick={() => {
              setAutoMode(false);
              setAutoResult(null);
              setCountdown(0);
              setError('');
            }}
          >
            Manual
          </button>
        </div>
      </div>

      <p className="muted">
        {autoMode
          ? 'Unmanned kiosk mode: automatically verifies payment + bag weight scale, unlocks turnstile for 5s, and logs unpaid exit attempts.'
          : "Type the code from the customer's exit pass."}
      </p>

      {autoMode && (
        <div className={`gate-status-bar ${countdown > 0 ? 'unlocked' : autoResult?.decision === 'STOP' ? 'alarm' : 'locked'}`}>
          <span>
            {countdown > 0
              ? `TURNSTILE OPEN — Re-locking in ${countdown}s`
              : autoResult?.decision === 'STOP'
                ? 'ALARM ACTIVE — Gate Locked & Incident Logged'
                : 'TURNSTILE LOCKED — Ready for Exit Pass Scan'}
          </span>
        </div>
      )}

      <form className="gate-form" onSubmit={handleSubmit}>
        <label htmlFor="gate-code" className="sr-only">Exit pass code</label>
        <input
          id="gate-code"
          ref={inputRef}
          className="input mono gate-input"
          placeholder="SG7K2PQX"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10))}
          autoComplete="off"
          autoFocus
        />
        {autoMode && (
          <input
            type="number"
            min="0"
            className="input gate-weight-input"
            placeholder="Bag scale (g)"
            title="Optional bag weight sensor reading in grams"
            value={bagWeight}
            onChange={(e) => setBagWeight(e.target.value)}
            aria-label="Bag scale weight in grams"
          />
        )}
        <button className="btn btn-primary" disabled={busy || !code.trim()}>
          {busy ? 'Verifying…' : autoMode ? 'Scan & Unlock' : 'Check pass'}
        </button>
        <button
          type="button"
          className="btn btn-outline"
          onClick={() => setCameraOpen(true)}
          disabled={busy}
        >
          Camera QR
        </button>
        {autoMode && (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={connectScale}
            disabled={scaleConnected}
            title="Connect a USB serial load-cell scale"
          >
            {scaleConnected ? 'Scale Connected' : 'Connect Scale'}
          </button>
        )}
      </form>

      {cameraOpen && (
        <CameraScannerModal
          title="Scan Exit Pass QR"
          pattern={/^[A-Z0-9]{4,14}$/}
          onClose={() => setCameraOpen(false)}
          onDetected={(detected) => {
            setCameraOpen(false);
            setCode(detected);
            verifyCode(detected);
          }}
        />
      )}

      {error && <div className="alert" role="alert">{error}</div>}

      {(order || autoResult) && (
        <div className="gate-result">
          <Verdict order={order} justAllowed={justAllowed} autoResult={autoResult} />

          {!autoMode && order?.status === 'PAID' && (
            <button type="button" className="btn btn-primary btn-lg btn-wide" onClick={allowExit} disabled={busy}>
              {busy ? 'Recording…' : 'Allow exit'}
            </button>
          )}

          {order && (
            <div className="gate-details">
              <div>
                <h2>In the bag ({order.itemCount})</h2>
                <ul className="bag-list">
                  {order.items.map((item) => (
                    <li key={item.barcode}>
                      <span className="bag-qty">{item.qty}x</span>
                      <span>
                        {item.name} {item.unit && <span className="muted">{item.unit}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <dl className="kv">
                <dt>Customer</dt>
                <dd>{order.customer?.name}</dd>
                <dt>Phone</dt>
                <dd className="mono">{maskPhone(order.customer?.phone)}</dd>
                <dt>Expected weight</dt>
                <dd className="mono">{order.expectedWeightGrams || order.itemCount * 250} g</dd>
                {order.payment?.transactionId && (
                  <>
                    <dt>Txn ID</dt>
                    <dd className="mono">{order.payment.transactionId}</dd>
                  </>
                )}
                <dt>Bill total</dt>
                <dd>
                  <strong>{rupees(order.totals.grandTotal)}</strong>
                </dd>
              </dl>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
