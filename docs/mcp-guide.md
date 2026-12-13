# MCP

The official MCP TypeScript SDK serves stateless Streamable HTTP at `POST /mcp`. This endpoint requires a Supabase OAuth access token for the exact public MCP resource. Local demo mode leaves the protected MCP route unavailable. To offer a tokenless tour, set `BUILDORA_MCP_DEMO=1` and add a separate Claude connector at `/mcp/demo` with **No sign-in**. It exposes a read-only sample and catalog. Use the protected connector to create or edit saved projects.

| Area | Tools |
| --- | --- |
| Projects | create_project, get_project, list_projects, update_project, get_project_status |
| Design | save_design_proposal, get_building_design, update_design, save_room_layout, add_room, update_room, remove_room |
| Catalog | get_catalog_items, add_furniture, update_furniture, remove_furniture, update_materials |
| Budget | calculate_budget, get_design_budget, update_budget_item, compare_designs |
| Camera | get_camera_tour, save_camera_tour |

Use an MCP client that supports a static bearer header to test the deployed endpoint with an authenticated token. Initialize the client, call `tools/list`, then call `list_projects` with an empty object. A successful call returns a structured `result` array. An unauthorized request returns HTTP 401. Each write tool accepts the revision of the last project read and returns the updated project. A stale revision returns a tool error.

For a hosted connector, set `BUILDORA_PUBLIC_URL` and enable the [Supabase OAuth 2.1 server](https://supabase.com/docs/guides/auth/oauth-server/mcp-authentication). Configure the site's public URL and set its authorization path to `/oauth/consent`. Enable dynamic client registration if required by your connector. Configure OAuth access tokens issued for the connector to include the complete public `/mcp` URL in the verified `aud` claim. Leave normal browser-session claims intact. Supabase supports custom access-token hooks for this. Verify the resource metadata at `/.well-known/oauth-protected-resource/mcp` and the issuer's discovery document before connecting.

Add the public HTTPS `/mcp` URL as a custom connector in Claude. Complete the Buildora sign-in and consent screens. Ask Claude to list your projects, then use the example below and confirm the revision changes in the browser. Hosted OAuth and the Claude connection require testing against the configured Supabase project and public host.

Example prompt:

> List my Buildora projects and open The Courtyard House. Read its current revision and design, then add a 3 by 4 meter study inside the plot on the first floor. Save the revised design and calculate the budget.

For `get_project_status`, the structured result contains the project ID, positive integer revision, and ISO timestamp.

## Deployment test checklist

- Open the app from a different network and confirm the public HTTPS `/api/health` response reports `demo:false`.
- Read `/.well-known/oauth-protected-resource/mcp`. Confirm `resource` is exactly the HTTPS `/mcp` URL and the issuer is the Supabase project URL ending in `/auth/v1`.
- Read the Supabase discovery document at `/.well-known/oauth-authorization-server/auth/v1`. Verify it advertises the authorization and token endpoints.
- An unauthenticated `POST /mcp` should return 401 with a `WWW-Authenticate` header containing the resource metadata URL.
- Register the Claude redirect URI and enable the audience hook from [the deployment runbook](volopay-deployment.md). Connect in Claude, approve access, and run the demo prompt. Check the saved project in BUILDORA with the same account, edit it, reload and confirm the change persisted.
- Check that a separate account cannot see the first account's project.
- If you enable the tokenless demo, connect separately to `/mcp/demo`. Confirm the sample can be read and the write tools are absent. With the flag off, the demo connector should be unavailable.
