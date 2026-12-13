# BUILDORA

BUILDORA is an architectural design workspace for editing a shared floor plan, inspecting procedural 3D geometry, and calculating indicative costs. The app contains no model inference or AI provider keys. An MCP client can submit structured changes to the same backend that serves the browser.

## Run on Windows

Use Node.js 24 and npm.

```powershell
npm.cmd ci
Copy-Item .env.example .env
npm.cmd run dev
```

Open [localhost:5173](http://localhost:5173/). The API is on port 3001. The local demo binds the API to loopback, stores data in `.buildora/demo.sqlite`, and opens a shared demonstration workspace without a sign-in. Keep this mode on your machine.

```powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd start
```

After a build, the Express server also serves the browser application at [localhost:3001](http://localhost:3001/).

## Configure Supabase

Run [schema.sql](database/schema.sql), then [policies.sql](database/policies.sql) in a new Supabase project's SQL editor. Configure the site's URL and email confirmation redirects in Supabase Auth. Sign up through Buildora and confirm the account as directed by Supabase.

| Variable | Purpose |
| --- | --- |
| `PORT` | Express port. Defaults to 3001. |
| `BUILDORA_LOCAL_DEMO` | Use `1` for loopback demo or `0` for Supabase. |
| `SUPABASE_URL` | Supabase project URL for server requests. |
| `SUPABASE_PUBLISHABLE_KEY` | Server-side verification of user tokens. |
| `SUPABASE_SECRET_KEY` | Backend-only database credential. |
| `BUILDORA_PUBLIC_URL` | Public HTTPS origin. Enables MCP OAuth discovery and resource audience enforcement. |
| `VITE_SUPABASE_URL` | Supabase project URL embedded at frontend build time. |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Browser-safe Supabase key embedded at build time. |
| `NODE_ENV` | Set to `production` on hosting. Express rejects local demo mode with this setting. |

## Documentation

- [Architecture](docs/architecture.md)
- [3D asset credits](docs/asset-credits.md)
- [MCP tools and connection](docs/mcp-guide.md)
- [Demo script and founder pitch](docs/demo-script.md)
- [Volopay submission checklist](docs/volopay-submission.md), [deployment runbook](docs/volopay-deployment.md), and [timed founder demo](docs/volopay-demo.md)

## Source files

| Area | Files |
| --- | --- |
| App setup | `index.html`, `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`, `.env.example`, `.gitignore` |
| Browser | `frontend/src/main.tsx`, `api.ts`, `state.ts`, `Plan.tsx`, `Scene.tsx`, `style.css` |
| Shared model and calculations | `shared/model.ts`, `project.ts`, `walls.ts`, `catalog.ts` |
| Server | `backend/src/server.ts`, `backend/src/store.ts`, `mcp/src/server.ts` |
| Supabase | `database/schema.sql`, `database/policies.sql` |
| Tests | `tests/project.test.ts`, `tests/mcp.test.ts` |
| Guides | `README.md`, `docs/architecture.md`, `docs/mcp-guide.md`, `docs/demo-script.md` |

BUILDORA produces conceptual design studies and indicative estimates. Qualified local professionals should verify setbacks, FAR/FSI, soil conditions, fire safety, structural calculations, and permits.
