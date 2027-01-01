import { afterEach, expect, it, vi } from "vitest";
import { findDeadLinks } from "./deadLinks.mjs";

afterEach(() => vi.unstubAllGlobals());

it("reports only links that are definitively gone", async () => {
  const pages = {
    "https://x.test/missing": 404,
    "https://x.test/live": 200,
    "https://x.test/erroring": 503,
  };
  const urls = [...Object.keys(pages), "https://x.test/unreachable", null];
  vi.stubGlobal("fetch", async (url) => {
    if (url === "https://data.test/analyses.json") {
      return Response.json(
        urls.map((_, i) => ({ city_id: "c", analysis_id: `${i}` })),
      );
    }
    const id = url.match(
      /^https:\/\/data\.test\/c\/(\d)\/manifest\.json$/,
    )?.[1];
    if (id) {
      const link = urls[Number(id)];
      return Response.json({
        analysis: { consultation: link && { url: link } },
      });
    }
    if (!(url in pages)) throw new TypeError("fetch failed");
    return new Response("", { status: pages[url] });
  });

  expect(await findDeadLinks("https://data.test")).toEqual([
    "https://x.test/missing",
  ]);
});

it("reports nothing when the published data is unreachable", async () => {
  vi.stubGlobal("fetch", async () => {
    throw new TypeError("fetch failed");
  });
  expect(await findDeadLinks("https://data.test")).toEqual([]);
});
