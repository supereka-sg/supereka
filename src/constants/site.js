export const SITE = {
  name: "SUPEREKA",
  legalName: "SUPEREKA LLP",
  // Unique Entity Number issued by ACRA.
  uen: "T18LL1787A",
  url: "https://supereka-sg.com",
  foundingYear: 2018,
  email: "admin@supereka-sg.com",
  phone: "+65 9667 4754",
  address: {
    street: "National Design Centre, 111 Middle Road, #03-01",
    locality: "Singapore",
    postalCode: "188969",
    country: "SG",
  },
  // Public profiles for the company (LinkedIn company page, Google Business
  // Profile). Add any directory listings here too. They are published in the
  // structured data as `sameAs`, which helps search and AI tools recognise
  // these profiles as the same company.
  sameAs: [
    "https://www.linkedin.com/company/96142158/",
    "https://share.google/GyaHio9dbtY3dqEdo",
    "https://www.archdaily.com/professional/supereka",
  ],
  // Sets the company apart from unrelated businesses with a similar name,
  // such as a Malaysian interior design studio also called Supereka.
  disambiguatingDescription:
    "SUPEREKA LLP (UEN T18LL1787A) is a Singapore building services (M&E) engineering consultancy at the National Design Centre. It is not affiliated with other businesses named Supereka or Reka.",
  // The founder, shown in the About section and published in the structured
  // data, so search and AI tools can link the firm's work to a named,
  // experienced engineer. Confirm the wording with the founder before deploy.
  // TODO: add the title, professional registrations (PE, QP, LEW),
  // years of experience and LinkedIn URL.
  founder: {
    name: "Rohaidah Ahmad",
    role: "Founder and principal consultant",
    previousFirms: ["WSP (formerly Parsons Brinckerhoff)", "Meinhardt"],
    linkedIn: "",
  },
  // Analytics IDs. Both are public values that appear in the page source.
  // Leave a value empty to leave that tool off the site.
  analytics: {
    // Google Analytics 4 measurement ID, for example "G-XXXXXXXXXX".
    ga4MeasurementId: "",
    // Microsoft Clarity project ID (heatmaps and session replays).
    clarityProjectId: "",
  },
  tagline: "Building services consultancy in Singapore",
  description:
    "SUPEREKA is a Singapore building services consultancy, founded in 2018, providing air-conditioning and mechanical ventilation (ACMV), electrical, fire protection, Qualified Person (QP) endorsement, project management and due diligence services, in Singapore and overseas.",
};
