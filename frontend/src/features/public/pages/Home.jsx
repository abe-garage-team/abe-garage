import { Link } from 'react-router-dom';
import TrackingSearch from '../components/TrackingSearch.jsx';
import ServiceCatalogue from '../components/ServiceCatalogue.jsx';
import { WorkshopStory, CoreValues, ContactCallout } from '../components/Marketing.jsx';
import workshop from '../../../assets/images/workshop.png';
import '../../../styles/marketing.css';

export default function Home() {
  return (
    <div className="marketing-page">
      <section
        className="marketing-hero"
        style={{
          backgroundImage: `linear-gradient(90deg,rgba(8,16,40,.88),rgba(8,16,40,.15)),url(${workshop})`,
        }}
      >
        <div className="marketing-wrap">
          <p className="marketing-eyebrow">WELCOME TO ABE GARAGE</p>
          <h1>
            Get your car ready
            <br />
            for the road ahead.
          </h1>
          <p>Vehicle care, clear communication and repair progress you can follow.</p>
          <Link className="btn btn-primary" to="/services">
            Explore our services →
          </Link>
        </div>
      </section>
      <section className="marketing-tracking marketing-wrap">
        <div>
          <p className="marketing-eyebrow">CHECK MY CAR</p>
          <h2>Your repair, at a glance.</h2>
          <p>Use the private tracking code or link the garage shared with you.</p>
        </div>
        <TrackingSearch />
      </section>
      <WorkshopStory />
      <section className="marketing-section marketing-muted">
        <div className="marketing-wrap">
          <p className="marketing-eyebrow">WHAT WE DO</p>
          <h2>Services for your vehicle</h2>
          <ServiceCatalogue preview />
          <Link className="marketing-more" to="/services">
            View all services and prices →
          </Link>
        </div>
      </section>
      <CoreValues />
      <ContactCallout />
    </div>
  );
}
