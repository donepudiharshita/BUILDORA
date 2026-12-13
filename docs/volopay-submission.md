# Volopay submission status

**BUILDORA** is a layout review workspace for independent residential designers and small design-build firms. Claude turns a client brief into structured layout instructions. BUILDORA stores the design, makes it editable, renders a 3D view, and recalculates an itemized estimate.

| Requirement | Status |
| --- | --- |
| Product outside the website-builder and online-shop examples | Implemented locally |
| Claude can create a persistent project through MCP | Local HTTP fixture verified tool discovery, project creation and revision updates. Real Claude sign-in and cloud persistence still need verification. |
| A person can open and edit the result | Browser editor implemented. Repeat the save-and-reload check on the public deployment. |
| Public app and reviewer account | Pending deployment and creation of a dedicated test account. |
| No AI inside BUILDORA | Server uses Express, Supabase, and MCP. The browser uses React and Three.js. There is no embedded inference or model-provider key. |
| Demo video no longer than five minutes | Timed script ready. Founder recording, upload, and reviewer-access check pending. |

## Enter these in the company form after verification

- **Video** — Share URL for the recorded founder pitch. Confirm the video is 5:00 or shorter and opens while signed out.
- **Live app** — Public HTTPS app URL. Provide the email and password for a dedicated, disposable reviewer account in the private form. Never use a personal password or paste backend keys there.
- **MCP link** — Public HTTPS app origin followed by `/mcp`. Include the connection steps below.

## Reviewer connection steps

1. In Claude, add a custom connector using the submitted MCP URL.
2. Use the OAuth method configured for the submission and sign in with the provided BUILDORA test account. Approve access in BUILDORA.
3. Ask Claude to create a test project. Open Projects in BUILDORA using the same account, change a room name or finish, save, and refresh.

Use [the deployment runbook](volopay-deployment.md) for the app, [the demo script](volopay-demo.md) for the recording, and [Claude's custom connector guide](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) for the current connector interface.
