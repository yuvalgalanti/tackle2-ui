import { type DefaultBodyType, rest } from "msw";

import { mockHub } from "../../../server/src/mockHub.js";

import { worker } from "./browser";

// Adapt the mock Hub's response methods to MSW so both previews share fixtures and CRUD behavior.
export async function startPagesMocks() {
  worker.use(
    rest.all("/hub/*", async (req, respond, ctx) => {
      const headers: Record<string, string> = {};
      let status = 200;
      const response = {
        set(key: string, value: string) {
          headers[key] = value;
          return this;
        },
        status(code: number) {
          status = code;
          return this;
        },
        type(value: string) {
          return this.set("content-type", value);
        },
        json(value: DefaultBodyType) {
          return respond(ctx.status(status), ctx.set(headers), ctx.json(value));
        },
        send(value: string) {
          return respond(ctx.status(status), ctx.set(headers), ctx.body(value));
        },
        sendStatus(code: number) {
          return respond(ctx.status(code));
        },
      };
      return mockHub(
        {
          path: req.url.pathname.slice("/hub".length),
          query: Object.fromEntries(req.url.searchParams),
          method: req.method,
          headers: { accept: req.headers.get("accept") },
          body: req.headers.get("content-type")?.includes("application/json")
            ? await req.json()
            : undefined,
        },
        response
      );
    })
  );
  await worker.start({
    serviceWorker: {
      url: new URL("mockServiceWorker.js", document.baseURI).href,
    },
    onUnhandledRequest: "bypass",
    quiet: true,
  });
}
