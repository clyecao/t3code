import { expect, it } from "@effect/vitest";
import { ServerNpmReleaseError } from "@t3tools/contracts";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Result from "effect/Result";
import * as TestClock from "effect/testing/TestClock";
import { HttpClient, HttpClientResponse } from "effect/http";

import * as NpmRelease from "./npmRelease.ts";

const api = "https://api.github.com/repos/clyecao/t3code/releases";
const makeService = (respond: (url: string) => Response) =>
  NpmRelease.make().pipe(
    Effect.provideService(
      HttpClient.HttpClient,
      HttpClient.make((request) =>
        Effect.succeed(HttpClientResponse.fromWeb(request, respond(request.url))),
      ),
    ),
  );

it.effect.each([
  { spec: "latest", endpoint: `${api}/latest`, version: "0.1.0" },
  { spec: "nightly", endpoint: `${api}?per_page=100&page=1`, version: "0.1.1-nightly.20261030.1" },
  { spec: "0.1.0", endpoint: `${api}/tags/v0.1.0`, version: "0.1.0" },
])(
  "pins the migration manifest to the fork's $spec release and caches it",
  ({ spec, endpoint, version }) =>
    Effect.gen(function* () {
      const urls: string[] = [];
      const release = { tag_name: `v${version}`, assets: [{ name: "t3-release.json" }] };
      const service = yield* makeService((url) => {
        urls.push(url);
        if (url === endpoint)
          return Response.json(spec === "nightly" ? [{ tag_name: "v0.1.0" }, release] : release);
        return Response.json({ version, t3code: { databaseMigration: 42 } });
      });
      const expected = { version, databaseMigration: 42 };
      expect(yield* service.get({ spec })).toEqual(expected);
      expect(yield* service.get({ spec })).toEqual(expected);
      expect(urls).toEqual([
        endpoint,
        `https://github.com/clyecao/t3code/releases/download/v${version}/t3-release.json`,
      ]);
      yield* TestClock.adjust("1 minute");
      expect(yield* service.get({ spec })).toEqual(expected);
      expect(urls).toHaveLength(4);
    }),
);

it.effect(
  "keeps a missing release distinct from a failed lookup and rejects mismatched metadata",
  () =>
    Effect.gen(function* () {
      const service = yield* makeService((url) => {
        if (url === `${api}/latest`)
          return Response.json({ tag_name: "v0.1.0", assets: [{ name: "t3-release.json" }] });
        if (url.endsWith(".json"))
          return Response.json({ version: "0.2.0", t3code: { databaseMigration: 99 } });
        if (url.endsWith("v9.9.9")) return new Response("{}", { status: 404 });
        return new Response("sensitive", { status: 403 });
      });
      expect(yield* service.get({ spec: "9.9.9" })).toBeNull();
      for (const spec of ["latest", "nightly"]) {
        const result = yield* service.get({ spec }).pipe(Effect.result);
        expect(Result.isFailure(result)).toBe(true);
        if (Result.isFailure(result)) {
          expect(result.failure).toBeInstanceOf(ServerNpmReleaseError);
          expect(result.failure.message).not.toContain("sensitive");
        }
      }
    }),
);

it.effect("bounds a stalled download and rejects invalid specs before lookup", () =>
  Effect.gen(function* () {
    const urls: string[] = [];
    const service = yield* makeService((url) => {
      urls.push(url);
      return new Response(new ReadableStream());
    });
    const stalled = yield* service.get({ spec: "latest" }).pipe(Effect.result, Effect.forkChild);
    yield* TestClock.adjust("15 seconds");
    expect(Result.isFailure(yield* Fiber.join(stalled))).toBe(true);
    expect(Result.isFailure(yield* service.get({ spec: "../elsewhere" }).pipe(Effect.result))).toBe(
      true,
    );
    expect(urls).toEqual([`${api}/latest`]);
  }),
);
