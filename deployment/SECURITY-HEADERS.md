# Hosting configuration still required

This site currently uses GitHub Pages. The HTML changes do not add HTTP response headers. GitHub Pages will not apply a `_headers` file; use a response-header-capable proxy or hosting provider if these controls are required. No hosting settings have been changed.

Configure these response headers on every page and asset:

```text
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=()
Content-Security-Policy: frame-ancestors 'none'; object-src 'none'; base-uri 'self'
```

The storefront additionally enforces its resource restrictions through a CSP meta tag in index.html. It permits the existing Supabase connection and HTTPS product images, self-hosted scripts/fonts, and existing inline styles. It does not permit inline executable scripts, eval, or embedded frames. The legacy management page has only the global header protection above until its inline scripts/CDN dependencies are refactored; do not apply the storefront's strict resource policy to management without testing it.

For a proposed full resource CSP header, first test with Content-Security-Policy-Report-Only and a real report collector, then enforce after checking storefront, management sign-in, uploads, product/proof saves, Messenger and external video links. Report-only and frame-ancestors cannot be implemented through HTML meta tags.

Enable HTTPS enforcement in GitHub Pages. Test HSTS with `Strict-Transport-Security: max-age=300` on staging before increasing production to `max-age=31536000`. Do not add includeSubDomains or preload until every affected subdomain is verified HTTPS-ready. HSTS takes effect after a browser receives it over HTTPS.

After deployment, inspect actual GET/HEAD response headers and re-run the mobile audit. A repository file alone cannot close these header findings.

References:
- https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP
- https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/frame-ancestors
- https://docs.github.com/en/pages/getting-started-with-github-pages/securing-your-github-pages-site-with-https
- https://developers.cloudflare.com/pages/configuration/headers/
