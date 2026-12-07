import { describe, expect, it } from "vitest";
import { createTickHandler } from "@/server/tick/handler";
import type { TickService } from "@/server/tick/service";

const SECRET = "c".repeat(40);

function build() {
  let runs = 0;
  const service = {
    async run() {
      runs += 1;
      return { started_at: "2026-12-05T12:00:00.000Z", steps: [], complete: true };
    },
  } as unknown as TickService;
  return { handler: createTickHandler({ service, cronSecret: SECRET }), runs: () => runs };
}

const post = (headers: Record<string, string> = {}) => new Request("https://app.example.com/api/cron/tick", { method: "POST", headers });

describe("POST /api/cron/tick", () => {
  it("runs the tick for the right bearer secret, with no Origin header and no session", async () => {
    const { handler, runs } = build();
    const response = await handler.tick(post({ authorization: `Bearer ${SECRET}` }));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toMatchObject({ complete: true });
    expect(runs()).toBe(1);
  });

  it("answers 401 and runs nothing for a missing, wrong, empty or differently-schemed secret", async () => {
    const { handler, runs } = build();
    const attempts: Record<string, string>[] = [{}, { authorization: "Bearer wrong" }, { authorization: "Bearer " }, { authorization: SECRET }, { authorization: `Basic ${SECRET}` }, { authorization: `bearer ${SECRET}` }];
    for (const headers of attempts) {
      const response = await handler.tick(post(headers));
      expect(response.status).toBe(401);
    }
    expect(runs()).toBe(0);
  });

  it("gives the same body for a missing and a wrong secret, and never echoes the secret", async () => {
    const { handler } = build();
    const missing = await (await handler.tick(post())).text();
    const wrong = await (await handler.tick(post({ authorization: `Bearer ${"d".repeat(40)}` }))).text();
    const normalize = (text: string) => text.replace(/"request_id":"[^"]*"/, "");
    expect(normalize(missing)).toBe(normalize(wrong));
    expect(missing).not.toContain(SECRET);
  });

  it("a secret that differs only in the last character is refused", async () => {
    const { handler, runs } = build();
    const response = await handler.tick(post({ authorization: `Bearer ${SECRET.slice(0, -1)}d` }));
    expect(response.status).toBe(401);
    expect(runs()).toBe(0);
  });
});
