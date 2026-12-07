import type { NextConfig } from "next";

// PRD hardening (section 10): HTTPS only with HSTS, nosniff, strict referrer policy, CSP.
// The full CSP is report-only until it has been observed in real traffic. Next.js emits inline
// bootstrap scripts, so script-src allows 'unsafe-inline' for now; moving to nonces is the follow-up.
// frame-ancestors is not honoured in a report-only policy for enforcement, so it ships as its own
// enforced Content-Security-Policy header.
const reportOnlyCsp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // PRD 11: the product uses none of these browser features, so each is switched off for the page
  // and for any frame in it. Creator evidence uploads use a file input, which needs none of them.
  {
    key: "Permissions-Policy",
    value: "accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=(), interest-cohort=()",
  },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "Content-Security-Policy-Report-Only", value: reportOnlyCsp },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
