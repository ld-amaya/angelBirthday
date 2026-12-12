import { event } from "@/config/event";

export function ContactLine() {
  const { name, phoneDisplay, phoneE164 } = event.contact;
  return (
    <p className="contact">
      If anything changes, contact {name} at{" "}
      <a className="phone" href={`tel:${phoneE164}`}>
        {phoneDisplay}
      </a>
    </p>
  );
}
