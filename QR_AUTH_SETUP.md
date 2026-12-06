# Finora QR sign-in setup

The browser displays a QR code and polls for approval. A separate, already-authenticated Finora mobile client must scan the code and authorize it. The browser cannot authenticate a phone number by itself.

## 1. Configure the frontend

Create `D:\smartledger\.env.local` using `.env.example`:

```env
VITE_API_URL=http://localhost:5000
VITE_SOCKET_URL=http://localhost:5000
VITE_TOKEN_NAME=accessToken
```

`VITE_API_URL` is the backend origin only (do not append `/api/v1`). For deployment, use the HTTPS backend origin. Set `VITE_SOCKET_URL` to the Socket.IO server origin.

## 2. Configure the backend sdata

Add this to the existing `D:\fcm\fcm-backend\.env` without replacing its database/JWT secrets:

```env
FRONTEND_URL=http://localhost:5173
REFRESH_COOKIE_MAX_AGE_MS=2592000000
```

Set `FRONTEND_URL` to the exact deployed frontend origin in production. The refresh cookie is `HttpOnly`; production cookies use `Secure` and `SameSite=None`, so both sites must use HTTPS. The backend determines the client IP from the request; do not send an IP obtained from a third-party lookup service. If deployed behind a proxy, configure Express `trust proxy` only for the actual trusted proxy topology.

## 3. Update Prisma's generated client

From `D:\fcm\fcm-backend`:

```powershell
npx prisma generate
npx prisma db push
npm run build
```

The QR session schema adds optional fields, so existing documents remain valid. `db push` updates the MongoDB schema/index metadata; take your usual database backup before applying schema changes.

## 4. Start both applications

In separate terminals:

```powershell
Set-Location D:\fcm\fcm-backend
npm run dev
```

```powershell
Set-Location D:\smartledger
npm run dev
```

Unauthenticated users land on the QR sign-in page at `/`. An authenticated user opening `/` enters the dashboard. The refresh token is sent only in a backend-set, `HttpOnly` cookie; the short-lived access token is kept in Local Storage to match the current Redux/API setup. JavaScript must not copy the refresh token into Local Storage or a script-readable cookie.

## 5. Mobile scanner contract

The QR image contains the `sessionId` only. Keep the separate `watchToken` returned by `GET /api/v1/user/qr-generate` in the browser; never put it in the QR code or send it to the scanner.

After scanning, the companion app must POST to `/api/v1/user/qr-authorize` with the signed-in user's access token:

```json
{
  "sessionId": "value read from the QR code",
  "phone": "the signed-in account phone number",
  "os": "Android 15",
  "browser": "Finora Mobile",
  "device": "Example phone"
}
```

Send `Authorization: Bearer <mobile-access-token>`. The backend verifies the account and checks that its stored phone matches the submitted phone; an unauthenticated phone number alone cannot sign in. The QR session is single-use and expires after two minutes.

The browser polls `POST /api/v1/user/qr-status` with its private `{ "sessionId": "...", "watchToken": "..." }`. When approved, the backend returns the access token and sets the refresh cookie. The browser stops polling, saves the access token via the auth helper, updates Redux, and opens the dashboard.

`POST /api/v1/user/refresh-token` renews an access token using the `HttpOnly` refresh cookie. `POST /api/v1/user/logout` clears that cookie. Socket.IO now authenticates with `handshake.auth.token`, not a token in the URL query string.
