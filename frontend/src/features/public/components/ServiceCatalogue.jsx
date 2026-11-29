import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Wrench } from 'lucide-react';
import { fetchPublicServices } from '../../../services/catalog.service.js';

export default function ServiceCatalogue({ preview = false }) {
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    fetchPublicServices({ search: query, page, limit: preview ? 3 : 9, signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) setData(result);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError(
            'Our service catalogue is temporarily unavailable. Contact the garage for current services and prices.',
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [query, page, retry, preview]);
  return (
    <div>
      {!preview && (
        <form
          className="marketing-search"
          onSubmit={(event) => {
            event.preventDefault();
            setQuery(search.trim());
            setPage(1);
          }}
        >
          <label htmlFor="service-search">Find a service</label>
          <input
            id="service-search"
            className="form-control"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search services"
            maxLength={100}
          />
          <button className="btn btn-primary">Search</button>
        </form>
      )}
      {loading ? (
        <p role="status">Loading services…</p>
      ) : error ? (
        <div className="marketing-notice" role="alert">
          <p>{error}</p>
          <button className="btn btn-outline-secondary" onClick={() => setRetry(retry + 1)}>
            Try again
          </button>{' '}
          <Link to="/contact">Contact us</Link>
        </div>
      ) : (
        <>
          {!data?.services?.length ? (
            <p>No services found. Try another search.</p>
          ) : (
            <div className="marketing-services">
              {data.services.map((service) => (
                <article key={service.service_id}>
                  <span className="marketing-eyebrow">VEHICLE CARE</span>
                  <h3>{service.name}</h3>
                  <p>{service.description}</p>
                  <p className="marketing-price">
                    {service.currency} {service.price}
                    <small> excluding VAT</small>
                  </p>
                  {service.labor_hours != null && (
                    <p>Estimated labor: {service.labor_hours} hours</p>
                  )}
                  <Link to="/contact">Ask about this service →</Link>
                  <Wrench className="marketing-service-icon" size={42} aria-hidden="true" />
                </article>
              ))}
            </div>
          )}
          {!preview && data?.pagination?.total_pages > 1 && (
            <nav aria-label="Service pages" className="marketing-pagination">
              <button
                className="btn btn-outline-secondary"
                disabled={page === 1}
                onClick={() => setPage(page - 1)}
              >
                Previous
              </button>
              <span>
                Page {page} of {data.pagination.total_pages}
              </span>
              <button
                className="btn btn-outline-secondary"
                disabled={page >= data.pagination.total_pages}
                onClick={() => setPage(page + 1)}
              >
                Next
              </button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
