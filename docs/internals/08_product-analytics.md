# Local feedback and client compatibility

A client and its host can upgrade independently. Feedback must stay in the host database even when versions differ. Clients use a separate local-save RPC for Codex notes and a `save` answer for agent reports so that an older host cannot interpret a local save as an upload. Only advertise local feedback settings when the host supports them.

The host accepts an older client’s `send` answer as local approval. A saved card carries `savedLocally` in its preview and uses the existing closed-without-sending status for older readers. Historical sent records keep their original meaning. A pending card can survive a crash between the database insert and the thread update. Recover the saved preview from that row without writing a second report.

Older browsers default to allowing T3 Connect tracing if the server omits its policy flag. Explicitly return false. Keep user-configured OTLP export, the local resource monitor, and optional agent activity for notifications independent of this compatibility flag.
