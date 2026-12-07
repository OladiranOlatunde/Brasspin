// k6 load script for the invite and statement endpoints. NOT RUN: there is no k6 binary on the machine that wrote it.
//
// Run (needs k6): k6 run -e BASE_URL=https://staging.example.com -e P95_MS=<budget> tests/k6/invite-and-statement.js
//
// No latency budget is written here. The PRD sets none for these endpoints, and a number made up in a test would
// look like a requirement. Pass P95_MS (milliseconds) once the founder or Architect sets one; without it the run
// reports timings and fails only on server errors.
//
// What it exercises:
//  - GET  /api/v1/invites/{token} with a well-formed token that does not exist (the uniform not-open answer).
//    The per-IP lookup limit is 30 a minute, so from one address most requests come back 429 by design. 404 and 429
//    are both expected; anything 5xx, or a 200, is a failure.
//  - GET  /api/v1/invites/not-a-token (a malformed shape): must answer without a database lookup, so it should be
//    the fastest request in the run.
//  - Statements: the endpoints do not exist yet (B-9). The scenario is skipped unless STATEMENT_URL is set, so the
//    script never pretends to test them.
import http from "k6/http";
import { check, sleep } from "k6";
import { Trend, Rate } from "k6/metrics";

const BASE_URL = __ENV.BASE_URL;
const P95_MS = __ENV.P95_MS ? Number(__ENV.P95_MS) : null;
const STATEMENT_URL = __ENV.STATEMENT_URL || null; // a full URL to a statement read, with auth in STATEMENT_COOKIE
const STATEMENT_COOKIE = __ENV.STATEMENT_COOKIE || "";

const unknownTokenMs = new Trend("invite_unknown_token_ms", true);
const malformedMs = new Trend("invite_malformed_token_ms", true);
const statementMs = new Trend("statement_read_ms", true);
const unexpected = new Rate("unexpected_status");

export const options = {
  scenarios: {
    invites: { executor: "constant-arrival-rate", rate: 20, timeUnit: "1s", duration: "1m", preAllocatedVUs: 20, exec: "invites" },
    ...(STATEMENT_URL ? { statements: { executor: "constant-arrival-rate", rate: 10, timeUnit: "1s", duration: "1m", preAllocatedVUs: 10, exec: "statements" } } : {}),
  },
  thresholds: {
    unexpected_status: ["rate==0"],
    http_req_failed: ["rate<0.5"], // 429 counts as failed to k6; most unknown-token calls are 429 from one address
    ...(P95_MS !== null ? { invite_unknown_token_ms: [`p(95)<${P95_MS}`], invite_malformed_token_ms: [`p(95)<${P95_MS}`], ...(STATEMENT_URL ? { statement_read_ms: [`p(95)<${P95_MS}`] } : {}) } : {}),
  },
};

export function setup() {
  if (!BASE_URL) throw new Error("Set BASE_URL, for example -e BASE_URL=https://staging.example.com");
  if (!STATEMENT_URL) console.warn("STATEMENT_URL not set: the statement scenario is skipped (the endpoints are not built yet).");
}

function randomToken() {
  // 43 url-safe characters: the shape of a 256-bit token. Random, so it never exists.
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  let out = "";
  for (let i = 0; i < 43; i += 1) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out;
}

export function invites() {
  const unknown = http.get(`${BASE_URL}/api/v1/invites/${randomToken()}`, { tags: { name: "invite_unknown_token" } });
  unknownTokenMs.add(unknown.timings.duration);
  const okUnknown = check(unknown, { "unknown token answers 404 or 429": (r) => r.status === 404 || r.status === 429 });
  unexpected.add(!okUnknown);

  const bad = http.get(`${BASE_URL}/api/v1/invites/not-a-token`, { tags: { name: "invite_malformed_token" } });
  malformedMs.add(bad.timings.duration);
  const okBad = check(bad, { "malformed token answers 404 or 429": (r) => r.status === 404 || r.status === 429 });
  unexpected.add(!okBad);
  sleep(0.1);
}

export function statements() {
  const res = http.get(STATEMENT_URL, { headers: { cookie: STATEMENT_COOKIE }, tags: { name: "statement_read" } });
  statementMs.add(res.timings.duration);
  unexpected.add(!check(res, { "statement read answers 200": (r) => r.status === 200 }));
}
