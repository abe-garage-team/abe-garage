import { createElement } from 'react';
import { Link } from 'react-router-dom';
import { Wrench, ShieldCheck, Clock, MessageCircle } from 'lucide-react';
import workshop from '../../../assets/images/workshop.png';
import '../../../styles/marketing.css';

export function MarketingBanner({ title, subtitle }) {
  return (
    <section
      className="marketing-banner"
      style={{
        backgroundImage: `linear-gradient(90deg,rgba(8,16,40,.94),rgba(8,16,40,.45)),url(${workshop})`,
      }}
    >
      <div className="marketing-wrap">
        <p className="marketing-eyebrow">ABE GARAGE · AUTO CARE</p>
        <h1>{title}</h1>
        <p>{subtitle}</p>
        <Link to="/">Home</Link> / {title}
      </div>
    </section>
  );
}

export function WorkshopStory() {
  return (
    <section className="marketing-section marketing-wrap marketing-split">
      <img src={workshop} alt="An engine on a workshop bench" loading="lazy" />
      <div>
        <p className="marketing-eyebrow">CARE FOR YOUR CAR</p>
        <h2>Welcome to Abe Garage</h2>
        <p>
          From routine maintenance to repairs, start with a clear conversation about what your
          vehicle needs.
        </p>
        <p>
          Follow your repair online, review the work and keep an itemized invoice for your records.
        </p>
        <Link className="btn btn-primary" to="/contact">
          Talk to our team
        </Link>
      </div>
    </section>
  );
}

export function CoreValues() {
  const values = [
    [ShieldCheck, 'Clear communication', 'Understand the proposed work before repairs begin.'],
    [Wrench, 'Practical care', 'Choose the services your vehicle needs.'],
    [Clock, 'Stay informed', 'Check your repair progress with a private tracking link.'],
    [MessageCircle, 'Here to help', 'Speak to our team when you have a question.'],
  ];
  return (
    <section className="marketing-section marketing-muted">
      <div className="marketing-wrap">
        <p className="marketing-eyebrow">OUR APPROACH</p>
        <h2>Care you can follow</h2>
        <div className="marketing-values">
          {values.map(([icon, title, text]) => (
            <article key={title}>
              {createElement(icon, { size: 32 })}
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function ContactCallout() {
  return (
    <section className="marketing-callout">
      <div className="marketing-wrap">
        <div>
          <h2>Let’s get your car ready for the road.</h2>
          <p>Contact the garage to discuss your next service.</p>
        </div>
        <Link className="btn btn-light" to="/contact">
          Contact us →
        </Link>
      </div>
    </section>
  );
}
