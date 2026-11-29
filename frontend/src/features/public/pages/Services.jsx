import { MarketingBanner, ContactCallout } from '../components/Marketing.jsx';
import ServiceCatalogue from '../components/ServiceCatalogue.jsx';
export default function Services() {
  return (
    <div className="marketing-page">
      <MarketingBanner
        title="Our services"
        subtitle="Explore current services and prices from the garage."
      />
      <section className="marketing-section marketing-wrap">
        <p className="marketing-eyebrow">WHAT WE OFFER</p>
        <h2>Services and prices</h2>
        <p>
          Listed prices exclude VAT. Your repair order and invoice show the applicable tax and
          agreed total.
        </p>
        <ServiceCatalogue />
      </section>
      <ContactCallout />
    </div>
  );
}
