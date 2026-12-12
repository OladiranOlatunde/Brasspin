import http from "k6/http";
import { check } from "k6";
import { Rate } from "k6/metrics";
const cookies = new Rate("set_cookie");
export const options = { vus: 5, duration: "30s", thresholds: { http_req_duration: ["p(95)<=150"], http_req_failed: ["rate==0"], set_cookie: ["rate==0"], checks: ["rate==1"] } };
export default function runTryRedirect() {
  if (!__ENV.BASE_URL || !__ENV.TRY_CODE) throw new Error("Set BASE_URL and TRY_CODE for staging");
  const response = http.get(__ENV.BASE_URL + "/try/" + encodeURIComponent(__ENV.TRY_CODE), { redirects: 0 });
  const hasCookie = Object.keys(response.headers).some(key => key.toLowerCase() === "set-cookie");
  cookies.add(hasCookie);
  check(response, { "redirect": r => [301,302,303,307,308].includes(r.status), "no cookie": () => !hasCookie });
}
