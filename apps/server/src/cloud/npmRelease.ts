import {
  ServerNpmReleaseError,
  ServerNpmReleaseInput,
  type ServerNpmRelease,
} from "@t3tools/contracts";
import {
  cliReleaseAssetUrl,
  cliReleaseIndexPageUrl,
  newestCliReleaseVersion,
  npmReleaseDatabaseMigration,
} from "@t3tools/shared/cliRelease";
import { RELEASES_API_URL } from "@t3tools/shared/releaseUrls";
import * as Cache from "effect/Cache";
import * as Context from "effect/Context";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import { HttpClient, HttpClientResponse } from "effect/http";

const Release = Schema.Struct({
  tag_name: Schema.String,
  draft: Schema.optionalKey(Schema.Boolean),
  assets: Schema.optionalKey(Schema.Array(Schema.Struct({ name: Schema.String }))),
});
const Manifest = Schema.Struct({ version: Schema.String, t3code: Schema.Unknown });
const decodeInput = Schema.decodeUnknownEffect(ServerNpmReleaseInput);

// Keep the existing RPC for clients that know it as server.getNpmRelease.
export class NpmRelease extends Context.Service<
  NpmRelease,
  {
    readonly get: (
      input: ServerNpmReleaseInput,
    ) => Effect.Effect<ServerNpmRelease | null, ServerNpmReleaseError>;
  }
>()("t3/cloud/npmRelease") {}

export const make = Effect.fn("NpmRelease.make")(function* () {
  const http = yield* HttpClient.HttpClient;
  const findRelease = Effect.fn("NpmRelease.findRelease")(function* (spec: string) {
    if (spec === "nightly") {
      for (let page = 1; page <= 10; page++) {
        const releases = yield* http
          .get(cliReleaseIndexPageUrl(page))
          .pipe(
            Effect.flatMap(HttpClientResponse.filterStatusOk),
            Effect.flatMap(HttpClientResponse.schemaBodyJson(Schema.Array(Release))),
          );
        const version = newestCliReleaseVersion(releases, "nightly");
        if (version !== undefined)
          return releases.find((entry) => entry.tag_name === `v${version}`);
        if (releases.length < 100) break;
      }
      return undefined;
    }
    const url =
      spec === "latest" ? `${RELEASES_API_URL}/latest` : `${RELEASES_API_URL}/tags/v${spec}`;
    const response = yield* http.get(url);
    if (response.status === 404) return undefined;
    const release = yield* HttpClientResponse.filterStatusOk(response).pipe(
      Effect.flatMap(HttpClientResponse.schemaBodyJson(Release)),
    );
    if (
      release.draft ||
      (spec === "latest"
        ? !/^v\d+\.\d+\.\d+$/.test(release.tag_name)
        : release.tag_name !== `v${spec}`)
    ) {
      return yield* new ServerNpmReleaseError({ reason: "Unexpected GitHub release tag." });
    }
    return release;
  });
  const lookup = Effect.fn("NpmRelease.lookup")(function* (spec: string) {
    const release = yield* findRelease(spec);
    if (!release) return null;
    const version = release.tag_name.slice(1);
    if (!release.assets?.some((asset) => asset.name === "t3-release.json")) return { version };
    const manifest = yield* http
      .get(cliReleaseAssetUrl(version, "t3-release.json"))
      .pipe(
        Effect.flatMap(HttpClientResponse.filterStatusOk),
        Effect.flatMap(HttpClientResponse.schemaBodyJson(Manifest)),
      );
    const databaseMigration = npmReleaseDatabaseMigration(manifest);
    if (manifest.version !== version || databaseMigration === undefined) {
      return yield* new ServerNpmReleaseError({ reason: "Invalid release manifest." });
    }
    return { version, databaseMigration };
  });
  const cache = yield* Cache.make({
    capacity: 32,
    timeToLive: Duration.minutes(1),
    lookup: (spec: string) =>
      lookup(spec).pipe(
        Effect.timeout(Duration.seconds(15)),
        Effect.tapError((error) =>
          Effect.logInfo("GitHub release lookup failed", { tag: error._tag }),
        ),
        Effect.mapError(
          () => new ServerNpmReleaseError({ reason: "Could not read GitHub release metadata." }),
        ),
      ),
  });
  return NpmRelease.of({
    get: Effect.fn("NpmRelease.get")(function* (input) {
      const { spec } = yield* decodeInput(input).pipe(
        Effect.mapError(
          // oxlint-disable-next-line t3code/require-error-cause -- RPC wire error with no cause field; the reason already names the invalid input
          () => new ServerNpmReleaseError({ reason: "Invalid release version or track." }),
        ),
      );
      return yield* Cache.get(cache, spec);
    }),
  });
});

export const layer = Layer.effect(NpmRelease, make());
