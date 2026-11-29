import {
  MarketingBanner,
  WorkshopStory,
  CoreValues,
  ContactCallout,
} from '../components/Marketing.jsx';
export default function About() {
  return (
    <div className="marketing-page">
      <MarketingBanner title="About us" subtitle="A clearer way to care for your vehicle." />
      <WorkshopStory />
      <section className="marketing-section marketing-wrap">
        <p className="marketing-eyebrow">OUR WORKSHOP</p>
        <h2>From the first conversation to collection</h2>
        <p>
          We bring the repair process into one place: the agreed services, progress updates and an
          itemized invoice. Ask the team about your vehicle’s history and the work recommended for
          your next visit.
        </p>
        <p>
          Our aim is simple: help you understand what is happening with your car and what comes
          next.
        </p>
      </section>
      <CoreValues />
      <ContactCallout />
    </div>
  );
}
