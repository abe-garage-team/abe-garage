import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock3, Wrench, CheckCircle2, Wallet, RefreshCw, Plus, ArrowRight } from 'lucide-react';
import { fetchDashboard } from '../../../services/dashboard.service.js';
import { formatAmount } from '../../../utils/order-helpers.js';
import { formatDateTime } from '../../../utils/format-date.js';
import LoadingState from '../../../components/common/LoadingState.jsx';
import '../../../styles/fe04.css';

const CARDS = [
  {
    key: 'awaiting_approval',
    title: 'Awaiting approval',
    icon: Clock3,
    url: '/admin/orders?status=1',
  },
  { key: 'in_progress', title: 'In progress', icon: Wrench, url: '/admin/orders?status=3' },
  {
    key: 'completed_today',
    title: 'Completed today',
    icon: CheckCircle2,
    url: '/admin/orders?status=4',
  },
  {
    key: 'unpaid',
    title: 'Completed & unpaid',
    icon: Wallet,
    url: '/admin/orders?status=4&paid=false',
  },
];

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let busy = false;
    async function load() {
      if (busy) return;
      busy = true;
      try {
        const result = await fetchDashboard({ signal: controller.signal });
        if (!controller.signal.aborted) {
          setData(result);
          setError('');
        }
      } catch (err) {
        if (err.name !== 'AbortError' && !controller.signal.aborted) setError(err.message);
      } finally {
        busy = false;
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    load();
    const timer = setInterval(() => {
      if (!document.hidden) load();
    }, 60000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [retry]);
  if (loading) return <LoadingState message="Loading garage overview…" />;
  return (
    <div className="fe04-page">
      <div className="fe-heading">
        <div>
          <p className="eyebrow">Your workshop at a glance</p>
          <h1 className="page-title">Admin dashboard</h1>
        </div>
        <div className="fe-actions">
          <button
            className="btn btn-outline-secondary"
            onClick={() => setRetry((value) => value + 1)}
          >
            <RefreshCw size={16} />
            Refresh
          </button>
          <Link className="btn btn-brand" to="/admin/order/new">
            <Plus size={16} />
            New order
          </Link>
        </div>
      </div>
      {error && (
        <p className="alert alert-warning" role="alert">
          {error}
          {data && ' Showing the last available figures.'}
        </p>
      )}
      {data && (
        <>
          <p className="muted">
            As of {formatDateTime(data.as_of)} · {data.timezone} · updates every minute while
            visible
          </p>
          <div className="dashboard-cards">
            {CARDS.map((card) => (
              <Link className="dashboard-card" to={card.url} key={card.key}>
                <card.icon size={32} strokeWidth={1.4} aria-hidden="true" />
                <span>{card.title}</span>
                <strong>{data.counters[card.key]}</strong>
                <small>
                  {card.key === 'completed_today' ? 'View all completed orders' : 'View orders'}{' '}
                  <ArrowRight size={14} />
                </small>
              </Link>
            ))}
          </div>
          <section className="ag-card dashboard-revenue">
            <div>
              <p className="eyebrow">Cash received</p>
              <h2>Revenue overview</h2>
              <p className="muted">
                Recorded full cash payments in {data.money.currency}. Figures use the payment date.
              </p>
            </div>
            <div>
              <span>This week</span>
              <strong>{formatAmount(data.money.paid_this_week, data.money.currency)}</strong>
              <small>Since {formatDateTime(data.money.week_start)}</small>
            </div>
            <div>
              <span>This month</span>
              <strong>{formatAmount(data.money.paid_this_month, data.money.currency)}</strong>
              <small>Since {formatDateTime(data.money.month_start)}</small>
            </div>
          </section>
          <section className="ag-card mt-4">
            <h2>Keep the workshop moving</h2>
            <div className="fe-actions mt-3">
              <Link className="btn btn-ink" to="/admin/orders">
                All repair orders
              </Link>
              <Link className="btn btn-outline-secondary" to="/admin/customers">
                Customers & vehicles
              </Link>
            </div>
          </section>
        </>
      )}
      {!data && (
        <button className="btn btn-ink" onClick={() => setRetry((value) => value + 1)}>
          Try again
        </button>
      )}
    </div>
  );
}
