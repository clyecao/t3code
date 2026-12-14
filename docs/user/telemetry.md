# Local feedback and diagnostics

This build does not send product usage events, T3 Connect client traces, or mobile crash reports. You can still copy the startup crash log from the mobile diagnostics screen. An official app installed separately follows its own settings.

Feedback stays in the local database on the computer running your environment. When you connect from a phone, that computer stores the report. Run `t3 feedback list` on that computer to read recent reports, or use `t3 feedback list --json` to see their full contents.

## Agent feedback

Choose how agents can save feedback about T3 Code in **Settings → Labs → Agent feedback**.

- **Off** disables agent feedback tools. This is the default.
- **When I ask** lets you review a report in the thread before you save or decline it. The preview includes an outline of recent turns. Enable **Include the conversation** to add message text.
- **Automatic** also lets agents save reports about problems they encounter without waiting for approval. These reports contain no conversation trace. This mode enables the `t3 feedback` command.

## Codex feedback

In an existing Codex thread, type `/feedback <description>` to save a note of up to 300 characters. The report includes the thread ID and your description. It contains no session logs or conversation history. This direct command works even when agent feedback is off.

## Agent activity for mobile notifications

**Settings → Sharing & access → Publish agent activity** sends project/thread titles, model names, and turn status to the T3 Connect relay for [mobile notifications and live activities](./mobile-notifications.md). Turn this off on the host to stop sharing agent activity.

## Export diagnostics to your own OpenTelemetry receiver

Open **Settings → Maintenance → Diagnostics** (per environment) and enter OTLP HTTP endpoints (e.g. `http://localhost:4318/v1/traces`), save, and restart the server. Use **Test** to verify connectivity.

`T3CODE_OTLP_*_URL` and standard `OTEL_EXPORTER_OTLP_*` env vars override saved settings (use `T3CODE_OTLP_HEADERS` / `T3CODE_OTLP_PROTOCOL=http/protobuf` or the standard `OTEL_EXPORTER_OTLP_*` equivalents for auth and protobuf). Saved endpoints are sent without headers (neither `T3CODE_OTLP_HEADERS` nor `OTEL_EXPORTER_OTLP_*HEADERS`). For a collector that needs auth headers, set its endpoint with `T3CODE_OTLP_*_URL` plus `T3CODE_OTLP_HEADERS`, or with `OTEL_EXPORTER_OTLP_ENDPOINT` / `OTEL_EXPORTER_OTLP_<SIGNAL>_ENDPOINT` plus the matching `OTEL_EXPORTER_OTLP_[<SIGNAL>_]HEADERS`.
