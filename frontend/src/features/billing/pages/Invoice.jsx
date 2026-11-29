import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Printer, Wallet, CheckCircle2 } from 'lucide-react';
import {
  fetchInvoice,
  issueInvoice,
  recordCashPayment,
} from '../../../services/billing.service.js';
import { fetchOrder } from '../../../services/order.service.js';
import { formatAmount, fullName } from '../../../utils/order-helpers.js';
import { formatDateTime } from '../../../utils/format-date.js';
import LoadingState from '../../../components/common/LoadingState.jsx';
import '../../../styles/estimate.css';
import '../../../styles/fe04.css';

export default function Invoice() {
  const { order_id: orderId } = useParams();
  const [invoice, setInvoice] = useState(null);
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmPayment, setConfirmPayment] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setInvoice(null);
    setOrder(null);
    setError('');
    setConfirmPayment(false);
    setNotice('');
    async function load() {
      try {
        const result = await fetchInvoice(orderId, { signal: controller.signal });
        if (!controller.signal.aborted) setInvoice(result);
      } catch (err) {
        if (err.name === 'AbortError' || controller.signal.aborted) return;
        if (err.status === 404) {
          try {
            const result = await fetchOrder(orderId, { signal: controller.signal });
            if (!controller.signal.aborted) setOrder(result);
          } catch (orderError) {
            if (orderError.name !== 'AbortError' && !controller.signal.aborted)
              setError(
                orderError.status === 404
                  ? 'This repair order does not exist.'
                  : orderError.message,
              );
          }
        } else setError(err.message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    load();
    return () => controller.abort();
  }, [orderId]);

  async function issue() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      setInvoice(await issueInvoice(orderId));
      setNotice('Invoice issued. Its document details are now fixed.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function markPaid() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const payment = await recordCashPayment(orderId);
      setInvoice((current) => ({
        ...current,
        paid: payment.paid,
        paid_at: payment.paid_at,
        paid_received_by: payment.paid_received_by,
      }));
      setConfirmPayment(false);
      setNotice('Cash payment recorded successfully.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LoadingState message="Loading invoice…" />;
  const canIssue =
    order?.status === 4 &&
    order.lines?.length > 0 &&
    order.lines.every((line) => line.line_status === 2);
  return (
    <article className="estimate invoice-page">
      <div className="estimate-toolbar no-print">
        <Link className="btn btn-outline-secondary" to={`/admin/order/${orderId}`}>
          <ArrowLeft size={16} />
          Back to order
        </Link>
        {invoice && (
          <div className="fe-actions">
            <button className="btn btn-ink" onClick={() => window.print()}>
              <Printer size={16} />
              Print / Save as PDF
            </button>
            {!invoice.paid && (
              <button
                className="btn btn-brand"
                disabled={busy || confirmPayment}
                onClick={() => setConfirmPayment(true)}
              >
                <Wallet size={16} />
                Mark paid in cash
              </button>
            )}
          </div>
        )}
      </div>
      {error && (
        <p className="alert alert-danger no-print" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="alert alert-success no-print" role="status">
          {notice}
        </p>
      )}
      {invoice && confirmPayment && !invoice.paid && (
        <section className="cash-confirm no-print" aria-labelledby="cash-confirm-title">
          <h2 id="cash-confirm-title">Confirm cash received</h2>
          <p>
            Have you received the full{' '}
            <strong>{formatAmount(invoice.total, invoice.currency)}</strong> in cash? This records
            full settlement and cannot be undone here.
          </p>
          <div className="fe-actions">
            <button className="btn btn-brand" disabled={busy} onClick={markPaid}>
              {busy ? 'Recording…' : 'Confirm cash received'}
            </button>
            <button
              className="btn btn-outline-secondary"
              disabled={busy}
              onClick={() => setConfirmPayment(false)}
            >
              Cancel
            </button>
          </div>
        </section>
      )}
      {!invoice ? (
        <section className="invoice-empty">
          <p className="eyebrow">Official invoice</p>
          <h1 className="page-title">Invoice not issued</h1>
          {order && (
            <p>
              {canIssue
                ? 'All jobs are complete. Issue the invoice to freeze its details and enable cash payment.'
                : 'The order and every job must be completed before an invoice can be issued.'}
            </p>
          )}
          {canIssue && (
            <button className="btn btn-brand" disabled={busy} onClick={issue}>
              {busy ? 'Issuing…' : 'Issue official invoice'}
            </button>
          )}
        </section>
      ) : (
        <>
          <header className="estimate-head">
            <div>
              <h1>{invoice.garage.name}</h1>
              <p>
                {invoice.garage.address}
                <br />
                {[invoice.garage.phone, invoice.garage.email].filter(Boolean).join(' · ')}
              </p>
            </div>
            <div className="estimate-meta">
              <p className="estimate-kind">Official invoice</p>
              <p className="estimate-number">{invoice.invoice_number}</p>
              <p>Issued {formatDateTime(invoice.issued_at)}</p>
              <strong className={`invoice-payment ${invoice.paid ? 'paid' : 'unpaid'}`}>
                {invoice.paid && <CheckCircle2 size={16} />}
                {invoice.paid ? 'Paid in cash' : 'Unpaid'}
              </strong>
            </div>
          </header>
          <section className="estimate-parties">
            <div>
              <h2>Bill to</h2>
              <p>
                <strong>{fullName(invoice.customer)}</strong>
                <br />
                {invoice.customer.email}
                <br />
                {invoice.customer.phone}
              </p>
            </div>
            <div>
              <h2>Vehicle</h2>
              <p>
                <strong>
                  {invoice.vehicle.year} {invoice.vehicle.make} {invoice.vehicle.model}
                </strong>
                <br />
                {invoice.vehicle.plate} · {invoice.vehicle.color}
                <br />
                Mileage: {invoice.vehicle.mileage.toLocaleString()}{' '}
                {invoice.vehicle.vin && (
                  <>
                    <br />
                    VIN: {invoice.vehicle.vin}
                  </>
                )}
              </p>
            </div>
          </section>
          <table className="estimate-table">
            <caption className="visually-hidden">Invoiced repair services</caption>
            <thead>
              <tr>
                <th scope="col">Service</th>
                <th scope="col" className="num">
                  Amount ({invoice.currency})
                </th>
              </tr>
            </thead>
            <tbody>
              {invoice.lines.map((line) => (
                <tr key={line.line_id}>
                  <td>
                    <strong>{line.service_name}</strong>
                    {line.description && <span className="estimate-desc">{line.description}</span>}
                  </td>
                  <td className="num">{formatAmount(line.line_price, invoice.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <dl className="estimate-totals">
            <div>
              <dt>Subtotal</dt>
              <dd>{formatAmount(invoice.subtotal, invoice.currency)}</dd>
            </div>
            <div>
              <dt>VAT ({Number(invoice.vat_rate)}%)</dt>
              <dd>{formatAmount(invoice.vat_amount, invoice.currency)}</dd>
            </div>
            <div className="grand">
              <dt>Total</dt>
              <dd>{formatAmount(invoice.total, invoice.currency)}</dd>
            </div>
          </dl>
          {invoice.paid && (
            <p className="invoice-receipt">
              Cash payment received {formatDateTime(invoice.paid_at)} · recorded by staff #
              {invoice.paid_received_by}
            </p>
          )}
          <p className="estimate-foot">
            Thank you for choosing {invoice.garage.name}. Please keep this invoice for your records.
            Order #{invoice.order_id}.
          </p>
        </>
      )}
    </article>
  );
}
