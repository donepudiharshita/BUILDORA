# Architecture

The React workspace uses Zustand for edits and undo history. React Konva and React Three Fiber read the same versioned `BuildingProject` from `shared/model.ts`. Dimensions persist in meters. The browser converts dimensions for display and the create endpoint converts input units. Both the browser and API validate edits, and the backend owns the durable revision number.

Express verifies hosted bearer tokens with Supabase Auth. The REST and MCP handlers share the same persistence operations. Hosted requests scope reads and writes to a verified owner. PostgreSQL keeps an ownership-indexed project document and a transactionally generated revision snapshot. Supabase RLS protects direct reads, while writes are restricted to the backend credential. Design entities currently live inside the JSON document. The bundled demo catalog supplies deterministic prices. Local mode uses a loopback SQLite database with revision snapshots.

The browser refreshes saved project revisions every five seconds when there are no unsaved changes. A compare-and-swap write protects against overwriting concurrent saves. The 2D and 3D views immediately consume draft edits before a save.

The renderer merges collinear wall spans and subdivides them at opening boundaries. It renders procedural furniture and accepts local GLB asset paths. The tour uses geometry-derived room viewpoints and cuts between rooms. The WebM recorder downloads the current canvas recording locally.

Hosted deployment needs a Supabase project and an HTTPS Node.js host. For Claude, the backend exposes OAuth resource discovery and the frontend hosts the consent page. Follow the MCP guide to configure the issuer and audience. Build with the public Vite variables and run `npm start` with the server variables. The private storage bucket and export metadata table are prepared for a future upload and retrieval workflow.
