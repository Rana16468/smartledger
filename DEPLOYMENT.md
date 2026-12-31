# Production deployment

Finora is a Vite single-page application. The frontend build does not include or deploy the API server or database; those must be deployed separately.

## 1. Prepare the backend

- Deploy the API and database to production and run the backend's documented migrations and seed/initialization steps.
- Use an HTTPS API origin. Configure the API's CORS allowlist for the exact frontend origin, including credentials if the authentication flow uses cookies.
- Configure production cookie flags (`Secure`, `HttpOnly`, and an appropriate `SameSite` policy), trusted proxy settings, and allowed origins on the backend.
- If real-time updates are enabled, allow Socket.IO/WebSocket connections from the frontend origin.
- Set the Google OAuth authorized JavaScript origin and redirect URI to the production values used by the backend and frontend.
- Verify sign-in, session refresh, sign-out, and a representative authenticated API request against the production API before releasing the frontend.

## 2. Configure frontend environment

Set these as build-time environment variables in the hosting provider. Vite embeds `VITE_*` values into the public browser bundle; never place passwords, private API keys, or other server credentials in them.

| Variable | Required | Production value |
| --- | --- | --- |
| `VITE_API_URL` | Yes | HTTPS API origin only, e.g. `https://api.example.com` (do not append `/api/v1`) |
| `VITE_SOCKET_URL` | No | HTTPS Socket.IO origin if it differs from the API origin |
| `VITE_TOKEN_NAME` | No | Token storage key; defaults to `accessToken` |
| `VITE_GOOGLE_CLIENT_ID` | If Google sign-in is enabled | Public OAuth client ID for this application |
| `VITE_IP_INFO_URL` | No | IP lookup endpoint; defaults to `https://api.ipify.org?format=json` |
| `VITE_SECRET_KEY` | No | Client-side local-storage encryption key. It is visible to users and is not a secret or a security boundary. |

Production builds fail if `VITE_API_URL` is missing or is not an HTTPS origin. Keep `.env` files out of version control.

## 3. Build and verify

Use the repository's supported Node.js LTS version and install from the lockfile:

```sh
npm ci
npm run build
npm run preview
```

The build runs the TypeScript check before generating `dist/`. Smoke-test the preview against the production API configuration: load the sign-in page, refresh a nested route directly, authenticate, and verify API and Socket.IO connectivity as applicable.

## 4. Publish the frontend

- Publish the generated `dist/` directory to a static hosting provider.
- Configure history fallback so unknown paths serve `index.html`; otherwise direct navigation and refresh on client-side routes will return 404.
- Use the exact deployed HTTPS frontend origin in backend CORS and OAuth settings.
- Enable HTTPS, compression, and immutable caching for hashed assets. Serve `index.html` with revalidation/no-cache so new deployments are picked up.
- Add security headers at the hosting layer: a restrictive Content-Security-Policy compatible with the configured API, Google sign-in, and font providers; `X-Content-Type-Options: nosniff`; `Referrer-Policy`; and an appropriate `frame-ancestors` policy.

## 5. Release checks

- Confirm the deployed build makes no requests to `localhost`.
- Test login/session renewal, logout, a create/update flow, reports, and one mobile viewport.
- Confirm API errors are observable in the hosting and backend logs, and configure uptime monitoring and rollback to the previous frontend build.
- Do not use the bundled illustrative starter records as business books. Replace or clear them before entering live financial data; production financial records must be stored and backed up by the authenticated backend.
