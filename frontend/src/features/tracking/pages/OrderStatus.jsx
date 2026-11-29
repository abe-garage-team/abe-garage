import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Copy, Printer, RefreshCw, CheckCircle2 } from 'lucide-react';
import { fetchPublicOrder } from '../../../services/tracking.service.js';
import { formatAmount } from '../../../utils/order-helpers.js';
import { formatDateTime } from '../../../utils/format-date.js';
import StatusBadge from '../../../components/common/StatusBadge.jsx';
import LoadingState from '../../../components/common/LoadingState.jsx';
import TrackingSearch from '../../public/components/TrackingSearch.jsx';
import '../../../styles/fe04.css';

const JOB_NAMES = ['Not started', 'In progress', 'Done'];

export default function OrderStatus() {
  const { order_hash: hash } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [copied, setCopied] = useState('');
  const [updated, setUpdated] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    let busy = false;
    let timer;
    setOrder(null);
    setLoading(true);
    setError('');
    async function load() {
      if (busy) return;
      busy = true;
      try {
        if (!/^[a-f0-9]{64}$/.test(hash)) {
          setError('This tracking link is invalid or no longer available.');
          return;
        }
        const data = await fetchPublicOrder(hash, { signal: controller.signal });
        if (controller.signal.aborted) return;
        setOrder(data);
        setError('');
        setUpdated(new Date());
      } catch (err) {
        if (err.name === 'AbortError' || controller.signal.aborted) return;
        if (err.status === 429) {
          clearInterval(timer);
          setError(
            'Too many requests. Automatic refresh is paused. Please wait a minute, then refresh.',
          );
        } else
          setError(
            err.status === 404
              ? 'This tracking link is invalid or no longer available.'
              : err.message,
          );
      } finally {
        busy = false;
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    load();
    timer = setInterval(() => {
      if (!document.hidden) load();
    }, 30000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [hash, retry]);

  const link = `${window.location.origin}/order-status/${hash}`;
  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied('Tracking link copied. Keep it private.');
    } catch {
      setCopied('Select and copy the link below. Keep it private.');
    }
  }

  if (loading) return <LoadingState message="Looking up your repair…" />;
  return (
    <div className="tracking-page fe04-page">
      <div className="fe-heading">
        <div>
          <p className="eyebrow">Customer repair tracking</p>
          <h1 className="page-title">
            {order ? `Your repair #${order.order_id}` : 'Track your car'}
          </h1>
        </div>
        {order && <StatusBadge status={order.status} />}
      </div>
      <p className="muted">
        Follow your car’s progress here. When the status turns to completed, your car is ready for
        collection.
      </p>
      {error && (
        <p className="alert alert-warning" role="alert">
          {error}
        </p>
      )}
      {!order ? (
        <>
          <TrackingSearch />
          <Link to="/contact" className="btn btn-outline-secondary mt-3">
            Contact the garage
          </Link>
        </>
      ) : (
        <>
          <div className="fe-actions no-print">
            <button
              className="btn btn-outline-secondary"
              onClick={() => setRetry((value) => value + 1)}
            >
              <RefreshCw size={16} />
              Refresh
            </button>
            <button className="btn btn-outline-secondary" onClick={copy}>
              <Copy size={16} />
              Copy tracking link
            </button>
            <button className="btn btn-ink" onClick={() => window.print()}>
              <Printer size={16} />
              Print order status
            </button>
            <span className="muted">
              Updated {updated?.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} ·
              refreshes every 30 seconds while visible
            </span>
          </div>
          {copied && (
            <div className="no-print">
              <p role="status">{copied}</p>
              <input
                className="form-control"
                value={link}
                readOnly
                aria-label="Private tracking link"
                onFocus={(event) => event.target.select()}
              />
            </div>
          )}
          <div className="fe-two-col mt-4">
            <section className="ag-card">
              <p className="eyebrow">Car in service</p>
              <h2>
                {order.vehicle.year} {order.vehicle.make} {order.vehicle.model}
              </h2>
              <p>
                {order.vehicle.color} · {order.vehicle.plate}
              </p>
              <p>
                Estimated ready: <strong>{formatDateTime(order.estimated_ready_date)}</strong>
              </p>
              {order.notes_for_customer && <p className="fe-note">{order.notes_for_customer}</p>}
            </section>
            <section className="ag-card">
              <p className="eyebrow">Your estimate</p>
              <dl className="fe-money">
                <div>
                  <dt>Subtotal</dt>
                  <dd>{formatAmount(order.subtotal, order.currency)}</dd>
                </div>
                <div>
                  <dt>VAT ({Number(order.vat_rate)}%)</dt>
                  <dd>{formatAmount(order.vat_amount, order.currency)}</dd>
                </div>
                <div className="fe-total">
                  <dt>Total</dt>
                  <dd>{formatAmount(order.total, order.currency)}</dd>
                </div>
              </dl>
              <p className="mt-3">
                Payment: <strong>{order.paid ? 'Paid' : 'Not yet paid'}</strong>
              </p>
            </section>
          </div>
          <section className="ag-card mt-4">
            <p className="eyebrow">Service and repairs</p>
            <h2>Requested work</h2>
            <ul className="tracking-jobs">
              {order.jobs.map((job, index) => (
                <li key={`${job.service_name}-${index}`}>
                  <strong>{job.service_name}</strong>
                  <span className={`job-progress job-progress-${job.line_status}`}>
                    {job.line_status === 2 && <CheckCircle2 size={16} />}
                    {JOB_NAMES[job.line_status] || 'Pending'}
                  </span>
                </li>
              ))}
            </ul>
          </section>
          <p className="muted mt-3 no-print">
            This link is private. Share it only with people you trust.
          </p>
        </>
      )}
    </div>
  );
}
