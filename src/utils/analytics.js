// Sends a GA4 event if the analytics tag is on the page. Safe to call when it
// isn't (local dev, or no measurement ID set): it does nothing.
export const trackEvent = (name, params = {}) => {
  if (typeof window !== "undefined" && typeof window.gtag === "function") {
    window.gtag("event", name, params);
  }
};
