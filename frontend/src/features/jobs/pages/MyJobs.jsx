import { useCallback, useEffect, useState } from 'react';
import { fetchMyJobs } from '../../../services/technician-job.service.js';
import ErrorMessage from '../../../components/common/ErrorMessage.jsx';
import LoadingState from '../../../components/common/LoadingState.jsx';
import Pagination from '../../../components/common/Pagination.jsx';
import JobRow from '../components/JobRow.jsx';
import '../../../styles/orders.css';
import '../../../styles/jobs.css';

const FILTERS = [
  { value: '', label: 'All' },
  { value: '0', label: 'Not started' },
  { value: '1', label: 'In progress' },
  { value: '2', label: 'Done' },
];

// BE-036 / BE-037 / BE-038: the technician's work list.
export default function MyJobs() {
  const [filter, setFilter] = useState('0');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(
    async (signal) => {
      setError(null);
      try {
        const result = await fetchMyJobs({
          line_status: filter === '' ? undefined : Number(filter),
          page,
          signal,
        });
        setData(result);
      } catch (err) {
        if (err.name !== 'AbortError') setError(err);
      } finally {
        setLoading(false);
      }
    },
    [filter, page],
  );

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const jobs = data?.jobs ?? [];
  const totalPages = data?.pagination?.total_pages ?? data?.pagination?.pages ?? 1;

  return (
    <section className="ag-card" aria-labelledby="my-jobs-title">
      <p className="eyebrow">Abe Garage / Technician jobs</p>
      <div className="card-title-row">
        <h1 id="my-jobs-title" className="page-title">
          My jobs
        </h1>
      </div>

      <div className="job-filters" role="tablist" aria-label="Filter jobs by progress">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            role="tab"
            aria-selected={filter === f.value}
            className={`job-filter${filter === f.value ? ' active' : ''}`}
            onClick={() => {
              setFilter(f.value);
              setPage(1);
            }}
          >
            {f.label}
          </button>
        ))}
      </div>

      {error && <ErrorMessage message={error.message || 'Could not load your jobs.'} />}
      {loading && !data && <LoadingState message="Loading your jobs…" />}

      {data && jobs.length === 0 && !error && (
        <p className="muted">No jobs here. Office staff assign jobs from the order page.</p>
      )}

      {jobs.length > 0 && (
        <div className="table-responsive">
          <table className="table align-middle ord-table">
            <caption className="visually-hidden">Jobs assigned to you</caption>
            <thead>
              <tr>
                <th scope="col">Service</th>
                <th scope="col">Vehicle</th>
                <th scope="col">Progress</th>
                <th scope="col">Note</th>
                <th scope="col" className="text-end">
                  Action
                </th>
              </tr>
            </thead>
            <tbody>
              {jobs.map((job) => (
                <JobRow key={job.line_id} job={job} onChanged={() => load()} />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />}
    </section>
  );
}
