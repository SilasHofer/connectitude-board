# Mobile Companion — Setup & Deployment Guide

## Quick Start

### Local development (frontend + backend separately)

```bash
# Terminal 1: Start backend
cd api
dotnet run
# Listens on http://localhost:5000
```

```bash
# Terminal 2: Start frontend
cd app
npm start
# Listens on http://localhost:4200, proxies /api/* to :5000
```

Then open http://localhost:4200 in a browser, click the QR icon in the navbar, and scan the QR code with your phone.

---

## Testing with a phone on the same Wi-Fi network

The QR code encodes a URL. By default it tries to use `window.location.origin` (e.g., `http://localhost:4200`), which is not reachable from a phone on a different machine.

### Option 1: Configure your machine's LAN IP (easiest)

1. Find your machine's local IP:
   ```bash
   ipconfig /all
   # Look for "IPv4 Address" under your Wi-Fi adapter, e.g., 192.168.1.50
   ```

2. Create or edit `.env` in the `app/` folder:
   ```env
   REMOTE_CONTROL_PUBLIC_URL=http://192.168.1.50:4200
   ```

3. The QR code now encodes `http://192.168.1.50:4200/remote/{sessionId}`, which is reachable from any device on your Wi-Fi.

4. Make sure your phone is on the same Wi-Fi network, then scan the QR code.

### Option 2: Use ngrok for phones on different networks

```bash
# In a new terminal
ngrok http 4200
# You'll see a forwarding URL like: https://abc123.ngrok.io
```

Set in `.env`:
```env
REMOTE_CONTROL_PUBLIC_URL=https://abc123.ngrok.io
```

Your phone can now reach the controller page from anywhere.

---

## Local development with Docker

If you prefer to test in a containerised environment that mirrors production more closely:

```bash
docker compose up --build
```

This starts:
- Backend on http://localhost:8080/api
- Frontend on http://localhost:8080
- Both in a shared network

To test with a phone on the same Wi-Fi:

1. Find your host machine's LAN IP (e.g., `192.168.1.50`)
2. Set in `.env`:
   ```env
   REMOTE_CONTROL_PUBLIC_URL=http://192.168.1.50:8080
   ```

The QR code will point to your machine's LAN IP, reachable from the phone.

---

## Deployment to Azure

### Prerequisites

- Azure Container Registry (ACR) or Docker Hub account
- Azure App Service (Linux) or Azure Container Instances
- A custom domain (e.g., `boards.connectitude.com`)

### Steps

1. **Build and push the Docker image:**
   ```bash
   docker build -f Dockerfile -t boards:latest .
   docker tag boards:latest myregistry.azurecr.io/boards:latest
   docker push myregistry.azurecr.io/boards:latest
   ```

2. **Deploy to Azure App Service:**
   - Create a new App Service (Linux)
   - Configure it to pull from your ACR/Docker Hub
   - Set the image to `myregistry.azurecr.io/boards:latest`

3. **Configure the app:**
   - Go to **Configuration** > **Application settings**
   - Add:
     ```
     REMOTE_CONTROL_PUBLIC_URL=https://boards.connectitude.com
     ```
   - Save and restart the app

4. **Point your domain:**
   - Add a CNAME or A record pointing to the App Service's URL

### Testing after deploy

1. Open https://boards.connectitude.com in a browser
2. Click the QR icon
3. Scan the QR code from anywhere — it will point to `https://boards.connectitude.com/remote/{sessionId}`
4. The phone connects to the backend via the same public domain

---

## Environment variables reference

### `REMOTE_CONTROL_PUBLIC_URL`

**Required for phones to reach the controller page.**

- **Local dev (frontend only):** `http://192.168.1.50:4200` (your machine's LAN IP)
- **Local dev (Docker):** `http://192.168.1.50:8080`
- **Azure:** `https://boards.connectitude.com` (your domain)
- **Demo tunnel (ngrok):** `https://abc123.ngrok.io`

If unset, the frontend falls back to `window.location.origin`. This works when you open the board URL in your phone's own browser (e.g., you manually type the phone's address), but **the QR code will be useless** because it will encode a non-reachable localhost URL.

---

## Troubleshooting

### "QR code appears but phone can't reach the URL"

The URL in the QR code is not reachable from your phone's network.

- **If on same Wi-Fi:** Set `REMOTE_CONTROL_PUBLIC_URL` to your machine's LAN IP (see "Testing with a phone" above)
- **If on different network:** Use ngrok (`ngrok http 4200`, then set `REMOTE_CONTROL_PUBLIC_URL=https://<ngrok-url>`)
- **After changing .env:** Restart `npm start` or `docker compose up`

### "Controller connects but commands don't work"

The SignalR connection succeeded, but the board isn't receiving the command.

- Check browser console on the board for errors
- Check the backend logs for any 500 errors
- Verify `BoardRemoteHandlerService` is injected in `navbar.ts`
- Verify the `<app-qr-overlay>` is rendered in `navbar.html`

### "SignalR connection fails after 1 minute"

In local dev with `ng serve`, the WebSocket proxy might time out.

- Restart `npm start`
- Or test with `docker compose up` instead (not affected by proxy timeouts)

### "Docker build fails"

Ensure:
- You are in the root of the repo (where `Dockerfile` and `docker-compose.yml` are)
- You have `docker` and `docker compose` installed
- Port `8080` is not already in use

---

## File structure for reference

```
connectitude-board/
├── api/                              # .NET backend
│   ├── Hubs/RemoteControlHub.cs      # SignalR hub
│   ├── Controllers/RemoteControlController.cs  # REST endpoints
│   ├── Services/RemoteControlSessionService.cs
│   ├── Models/RemoteControl/
│   ├── Program.cs                    # Add: SignalR, hub map, session service
│   └── Properties/launchSettings.json
├── app/                              # Angular frontend
│   ├── src/app/
│   │   ├── features/remote-control/  # New feature
│   │   ├── layout/navbar/            # Modified: QR button + overlay
│   │   ├── app.routes.ts             # Modified: /remote/:sessionId route
│   │   └── ...
│   ├── proxy.conf.json               # Modified: "ws": true
│   ├── .env                          # New: REMOTE_CONTROL_PUBLIC_URL
│   └── package.json
├── docker-compose.yml
├── Dockerfile
└── documentation/
    ├── mobile-companion-implementation.md
    ├── mobile-companion-tests.md
    └── mobile-companion-setup.md      # ← you are here
```

---

## Common deployment scenarios

| Scenario | Command | REMOTE_CONTROL_PUBLIC_URL |
|----------|---------|--------------------------|
| **Local (npm + dotnet)** | `npm start` + `dotnet run` | `http://192.168.1.50:4200` |
| **Local (Docker)** | `docker compose up` | `http://192.168.1.50:8080` |
| **Demo (ngrok tunnel)** | `ngrok http 4200`, then `npm start` | `https://abc123.ngrok.io` |
| **Azure** | Push image to ACR, deploy App Service | `https://boards.connectitude.com` |

---

## Next steps

- Test the feature locally first (smallest blast radius for debugging)
- When confident, test with Docker locally (closer to production)
- Deploy to Azure and verify with a phone on a real network
- Document any environment-specific quirks in your runbook
