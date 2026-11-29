import { useState } from 'react';
import { GARAGE, telHref } from '../../../constants/garage.js';
import { MarketingBanner } from '../components/Marketing.jsx';

export default function Contact() {
  const [map, setMap] = useState(false);
  const [notice, setNotice] = useState('');
  function openDraft(event) {
    event.preventDefault();
    const values = new window.FormData(event.currentTarget);
    const subject = encodeURIComponent(`Garage enquiry: ${values.get('subject')}`);
    const body = encodeURIComponent(
      `Name: ${values.get('name')}\nReply email: ${values.get('email')}\n\n${values.get('message')}`,
    );
    window.location.href = `mailto:${GARAGE.email}?subject=${subject}&body=${body}`;
    setNotice(
      'Your email app will open a draft. Review it and press Send there. No message has been submitted through this website.',
    );
  }
  return (
    <div className="marketing-page">
      <MarketingBanner title="Contact us" subtitle="Let’s talk about your vehicle." />
      <section className="marketing-section marketing-wrap marketing-split">
        <div>
          <p className="marketing-eyebrow">VISIT THE GARAGE</p>
          <h2>We’re here to help</h2>
          <dl className="marketing-contact">
            <dt>Address</dt>
            <dd>{GARAGE.address || 'Contact the team for directions.'}</dd>
            <dt>Opening hours</dt>
            <dd>{GARAGE.hours || 'Please confirm opening hours with the team.'}</dd>
            <dt>Phone</dt>
            <dd>
              {GARAGE.phone ? (
                <a href={telHref(GARAGE.phone)}>{GARAGE.phone}</a>
              ) : (
                'Phone details will be available soon.'
              )}
            </dd>
            <dt>Email</dt>
            <dd>
              {GARAGE.email ? (
                <a href={`mailto:${GARAGE.email}`}>{GARAGE.email}</a>
              ) : (
                'Email details will be available soon.'
              )}
            </dd>
          </dl>
        </div>
        <div className="marketing-map">
          {GARAGE.address ? (
            map ? (
              <iframe
                title="Garage location on Google Maps"
                src={`https://maps.google.com/maps?q=${encodeURIComponent(GARAGE.address)}&output=embed`}
                loading="lazy"
                referrerPolicy="no-referrer"
              />
            ) : (
              <>
                <p>View the garage location on Google Maps.</p>
                <p>Loading the map connects to Google.</p>
                <button className="btn btn-primary" onClick={() => setMap(true)}>
                  Load map
                </button>
              </>
            )
          ) : (
            <p>The garage’s map will be available once its address is configured.</p>
          )}
        </div>
      </section>
      <section className="marketing-section marketing-muted">
        <div className="marketing-wrap">
          <p className="marketing-eyebrow">GET IN TOUCH</p>
          <h2>Write to our team</h2>
          <p>This form opens a draft in your email app. For urgent enquiries, call the garage.</p>
          {GARAGE.email ? (
            <form className="marketing-contact-form" onSubmit={openDraft}>
              <label>
                Your name
                <input
                  className="form-control"
                  name="name"
                  required
                  maxLength={120}
                  autoComplete="name"
                />
              </label>
              <label>
                Your email
                <input
                  className="form-control"
                  name="email"
                  type="email"
                  required
                  maxLength={254}
                  autoComplete="email"
                />
              </label>
              <label className="marketing-wide">
                Subject
                <input className="form-control" name="subject" required maxLength={150} />
              </label>
              <label className="marketing-wide">
                Message
                <textarea
                  className="form-control"
                  name="message"
                  required
                  maxLength={3000}
                  rows={5}
                />
              </label>
              <div>
                <button className="btn btn-primary">Open email draft →</button>
              </div>
              {notice && (
                <p className="marketing-wide" role="status">
                  {notice}
                </p>
              )}
            </form>
          ) : (
            <p>Email enquiries are not available yet. Please contact the garage directly.</p>
          )}
        </div>
      </section>
    </div>
  );
}
