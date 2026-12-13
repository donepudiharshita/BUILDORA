# Deploy and check BUILDORA

This runbook uses Render for the Node service and Supabase for authentication and persistent storage. It requires access to both accounts and a repository that Render can read. The Dockerfile builds the frontend and serves it with the API from the same origin.

1. In Supabase SQL Editor, apply `database/schema.sql`, then `database/policies.sql`. Create a dedicated reviewer account with a verified email. Use a disposable password and share only that account through the application form.
2. Create a Render **Docker Web Service** from the repository. Configure the variables below. Use `/api/health` as the health check. Once Render gives you the HTTPS origin, set `BUILDORA_PUBLIC_URL` to that exact origin.

| Variable | Value |
| --- | --- |
| `BUILDORA_LOCAL_DEMO` | `0` |
| `NODE_ENV` | `production` |
| `BUILDORA_PUBLIC_URL` | The Render HTTPS origin |
| `SUPABASE_URL`, `VITE_SUPABASE_URL` | Supabase project origin |
| `SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PUBLISHABLE_KEY` | The same browser-safe Supabase publishable key |
| `SUPABASE_SECRET_KEY` | Server-only Supabase secret key |

3. Enable Supabase OAuth 2.1. Set the Site URL to the public BUILDORA origin and the authorization path to `/oauth/consent`. Register a Claude OAuth client with callback `https://claude.ai/api/mcp/auth_callback`, then use that registered client in Claude's custom connector settings. Check discovery under the Supabase origin at `/.well-known/oauth-authorization-server/auth/v1`.
4. Replace the two configuration values in [the SQL hook template](../database/mcp-audience-hook.sql), apply the SQL in Supabase, then select `public.buildora_mcp_audience` as the Custom Access Token Hook. This sets `aud` to the public BUILDORA `/mcp` URL for the registered Claude client and preserves the default audience for other clients. The hook still needs verification against the deployed Supabase project.
5. Open the public app in a fresh browser session and sign in as the reviewer. Confirm `GET /api/health` returns `demo:false`. Read `/.well-known/oauth-protected-resource/mcp` and verify that `resource` is the public `/mcp` URL and the authorization server ends with Supabase’s `/auth/v1`. An unauthenticated `POST /mcp` should return 401.
6. Connect Claude using the public `/mcp` URL. Run the [demo prompt](volopay-demo.md) with the reviewer account. Open the new project in the browser, save a room edit, refresh, and confirm it persists. Sign in with a separate account and confirm the reviewer’s project is absent from its list.
7. Record the founder video after the live smoke check, upload it, and verify playback and sharing in a signed-out browser. Use the [submission checklist](volopay-submission.md) to fill the form.

References [Render Docker deployment](https://render.com/docs/docker), [Supabase MCP authentication](https://supabase.com/docs/guides/auth/oauth-server/mcp-authentication), [Supabase token security](https://supabase.com/docs/guides/auth/oauth-server/token-security), [Claude custom connectors](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp).
