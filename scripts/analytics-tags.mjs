// Analytics snippets added to every prerendered page's <head>.
//
// GA4 enhanced measurement already records page views on client-side route
// changes, so the only custom event is `contact_click`: a click on an email,
// phone or WhatsApp link, tagged with the link type and the page it was on.
// The contact form sends `generate_lead` itself (see src/utils/analytics.js).

export const analyticsTags = ({ ga4MeasurementId, clarityProjectId } = {}) => {
  const tags = [];

  if (ga4MeasurementId) {
    const id = JSON.stringify(ga4MeasurementId);
    tags.push(
      `<script async src="https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4MeasurementId)}"></script>`,
      `<script>
      window.dataLayer = window.dataLayer || [];
      function gtag(){dataLayer.push(arguments);}
      gtag('js', new Date());
      gtag('config', ${id});
      document.addEventListener('click', function (e) {
        var a = e.target.closest && e.target.closest('a[href]');
        if (!a) return;
        var href = a.getAttribute('href') || '';
        var type = href.indexOf('mailto:') === 0 ? 'email'
          : href.indexOf('tel:') === 0 ? 'phone'
          : /(^|\\/\\/)(wa\\.me|api\\.whatsapp\\.com)/.test(href) ? 'whatsapp'
          : null;
        if (!type) return;
        gtag('event', 'contact_click', { link_type: type, page_path: location.pathname });
      }, true);
    </script>`
    );
  }

  if (clarityProjectId) {
    tags.push(
      `<script>
      (function(c,l,a,r,i,t,y){
        c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
        t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
        y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
      })(window, document, "clarity", "script", ${JSON.stringify(clarityProjectId)});
    </script>`
    );
  }

  return tags;
};
