// Load test for your own machine. Never point it at Vercel, which forbids unapproved load tests.
//   pnpm build && pnpm --filter web exec next start -p 4312
//   k6 run load/app.js
import { check, group, sleep } from "k6";
import http from "k6/http";

const BASE = __ENV.BASE || "http://localhost:4312";
if (!/^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(`${BASE}/`))
  throw new Error("This test only runs against this machine");

export const options = {
  scenarios: {
    readers: {
      executor: "ramping-vus",
      exec: "reader",
      stages: [
        { duration: "10s", target: 40 },
        { duration: "30s", target: 40 },
      ],
    },
    guests: {
      executor: "ramping-vus",
      exec: "guest",
      stages: [
        { duration: "10s", target: 15 },
        { duration: "30s", target: 15 },
      ],
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.01"],
    "http_req_duration{kind:page}": ["p(95)<800"],
    "http_req_duration{kind:step}": ["p(95)<1200"],
  },
};
const json = { headers: { "content-type": "application/json", origin: BASE }, tags: { kind: "step" } };

export function reader() {
  for (const path of ["/", "/rules", "/quality"])
    check(http.get(BASE + path, { tags: { kind: "page" } }), { ok: (r) => r.status === 200 });
  sleep(1);
}
export function guest() {
  http.cookieJar().clear(BASE);
  group("one claim", () => {
    check(http.post(`${BASE}/api/auth/sign-in/anonymous`, "{}", json), { "signed in": (r) => r.status === 200 });
    const key = () => `load-${__VU}-${__ITER}-${Math.random()}`;
    const made = http.post(
      `${BASE}/api/cases`,
      JSON.stringify({ key: key(), timeZone: "UTC", actions: [{ type: "set-type", caseType: "payment" }] }),
      json,
    );
    check(made, { "case made": (r) => r.status === 200 });
    const id = made.json("case.id");
    for (const [k, value] of [
      ["place", "IN"],
      ["payment.arrived", false],
      ["payment.returned", false],
    ])
      check(
        http.post(
          `${BASE}/api/cases/${id}`,
          JSON.stringify({ key: key(), timeZone: "UTC", actions: [{ type: "set-fact", key: k, value }] }),
          json,
        ),
        { "fact saved": (r) => r.status === 200 },
      );
    check(http.get(`${BASE}/api/cases/${id}`, { tags: { kind: "step" } }), { "case read": (r) => r.status === 200 });
  });
  sleep(1);
}
