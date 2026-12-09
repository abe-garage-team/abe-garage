import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Play, Check } from 'lucide-react';
import { LINE_STATUS_LABELS, ORDER_STATUS } from '../../../constants/orders.js';
import { updateJobNote, updateJobStatus } from '../../../services/technician-job.service.js';

const LINE = { NOT_STARTED: 0, IN_PROGRESS: 1, DONE: 2 };

// One job line: what to do, for whom, and the Start / Finish / note actions.
export default function JobRow({ job, onChanged }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [editingNote, setEditingNote] = useState(false);
  const [note, setNote] = useState(job.technician_note ?? '');

  // Progress is only allowed while the order is approved or in progress.
  const orderOpen =
    job.order_status === ORDER_STATUS.APPROVED || job.order_status === ORDER_STATUS.IN_PROGRESS;
  const nextStatus =
    job.line_status === LINE.NOT_STARTED
      ? LINE.IN_PROGRESS
      : job.line_status === LINE.IN_PROGRESS
        ? LINE.DONE
        : null;

  async function run(action) {
    setBusy(true);
    setError('');
    try {
      await action();
      await onChanged();
    } catch (err) {
      setError(err.message || 'Could not update the job.');
    } finally {
      setBusy(false);
    }
  }

  function saveNote() {
    const text = note.trim();
    if (!text) {
      setError('Write a note before saving.');
      return;
    }
    run(async () => {
      await updateJobNote(job.line_id, text);
      setEditingNote(false);
    });
  }

  return (
    <tr>
      <td>
        <span className="ord-line-name">{job.service_name}</span>
        <span className="ord-line-desc">
          Order{' '}
          <Link to={`/admin/order/${job.order_id}`} className="job-order-link">
            #{job.order_id}
          </Link>
          {' · '}
          {job.customer_name}
        </span>
      </td>
      <td>
        {job.year} {job.make} {job.model}
        <span className="ord-line-desc">{job.plate}</span>
      </td>
      <td>
        <span className={`job-status job-status-${job.line_status}`}>
          {LINE_STATUS_LABELS[job.line_status] ?? '—'}
        </span>
        {!orderOpen && <span className="ord-line-desc">{job.order_status_name}</span>}
      </td>
      <td className="job-note-cell">
        {editingNote ? (
          <div className="job-note-edit">
            <label className="visually-hidden" htmlFor={`note-${job.line_id}`}>
              Note for {job.service_name}
            </label>
            <textarea
              id={`note-${job.line_id}`}
              className="form-control form-control-sm"
              rows={2}
              maxLength={1000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              disabled={busy}
            />
            <div className="d-flex gap-2 mt-1">
              <button
                type="button"
                className="btn btn-sm btn-danger"
                onClick={saveNote}
                disabled={busy}
              >
                Save note
              </button>
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                onClick={() => {
                  setEditingNote(false);
                  setNote(job.technician_note ?? '');
                }}
                disabled={busy}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            className="btn btn-link btn-sm p-0 job-note-btn"
            onClick={() => setEditingNote(true)}
            disabled={busy || !orderOpen}
          >
            <Pencil size={14} aria-hidden="true" />
            {job.technician_note ? job.technician_note : 'Add note'}
          </button>
        )}
      </td>
      <td className="text-end">
        {orderOpen && nextStatus === LINE.IN_PROGRESS && (
          <button
            type="button"
            className="btn btn-sm btn-dark"
            onClick={() => run(() => updateJobStatus(job.line_id, LINE.IN_PROGRESS))}
            disabled={busy}
          >
            <Play size={14} aria-hidden="true" /> Start
          </button>
        )}
        {orderOpen && nextStatus === LINE.DONE && (
          <button
            type="button"
            className="btn btn-sm btn-danger"
            onClick={() => run(() => updateJobStatus(job.line_id, LINE.DONE))}
            disabled={busy}
          >
            <Check size={14} aria-hidden="true" /> Finish
          </button>
        )}
        {error && (
          <span className="d-block text-danger small mt-1" role="alert">
            {error}
          </span>
        )}
      </td>
    </tr>
  );
}
