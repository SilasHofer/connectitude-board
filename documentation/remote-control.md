# Mobile Companion / Remote Control

Control the board dashboard from a phone by scanning a QR code.

## How it works

1. Click the **QR button** in the navbar (grid icon, top-right area)
2. A QR overlay appears with a scannable code
3. Scan the QR code with a phone — opens a mobile controller page
4. The phone connects to the board via SignalR (real-time WebSocket)
5. Use the phone to: switch layouts, save, lock/unlock, scroll to widgets

## Architecture

```
┌──────────────┐  SignalR Hub   ┌──────────────────┐
│  Board (web) │ ◄────────────► │  .NET Backend     │
│  QR Overlay  │                │  RemoteControlHub │
└──────────────┘                └────────┬─────────┘
                                         │
                                         ▼
                                ┌──────────────────┐
                                │  Phone (web)      │
                                │  /remote/:session │
                                └──────────────────┘
```

### Files

**Backend (api/)**
| File | Purpose |
|------|---------|
| `Hubs/RemoteControlHub.cs` | SignalR hub — relays commands between phone & board |
| `Controllers/RemoteControlController.cs` | REST: create sessions, get config |
| `Services/RemoteControlSessionService.cs` | In-memory session store |
| `Models/RemoteControl/RemoteSession.cs` | Session model |
| `Models/RemoteControl/RemoteCommand.cs` | Command & state DTOs |

**Frontend (app/src/app/features/remote-control/)**
| File | Purpose |
|------|---------|
| `models/remote-control.models.ts` | TypeScript interfaces |
| `services/remote-control-config.service.ts` | REST client + URL resolution |
| `services/remote-session.service.ts` | SignalR connection management |
| `services/board-remote-handler.service.ts` | Board-side command dispatcher |
| `qr-overlay/qr-overlay.component.*` | QR code dialog (shown on board) |
| `remote-controller/remote-controller.component.*` | Mobile controller page |

**Integration points (minimal changes to existing files):**
- `Program.cs` — 3 lines added (import, DI registration, hub mapping)
- `app.routes.ts` — 1 route added (`/remote/:sessionId`)
- `navbar.ts` / `navbar.html` / `navbar.scss` — QR button + overlay toggle
- `proxy.conf.json` — `ws: true` added for WebSocket proxy

## Configuration

### Environment variable

| Variable | Required | Description |
|----------|----------|-------------|
| `REMOTE_CONTROL_PUBLIC_URL` | No | Full URL reachable from the phone. If empty, falls back to `window.location.origin`. |

### Scenario 1: Local dev (frontend + backend separately)

```bash
# Terminal 1: backend
cd api && dotnet run

# Terminal 2: frontend
cd app && npm start
```

The Angular dev server proxies `/api/*` (including the SignalR hub) to `http://localhost:5000`.

**For phone access on the same Wi-Fi network:**
Set `REMOTE_CONTROL_PUBLIC_URL` to `http://<your-lan-ip>:4200` in the `.env` file (or export it as an env var), so the QR code generates a phone-reachable URL.

```env
REMOTE_CONTROL_PUBLIC_URL=http://192.168.1.50:4200
```

If your phone is not on the same network, use a tunnel like ngrok:
```bash
ngrok http 4200
# Then set REMOTE_CONTROL_PUBLIC_URL to the ngrok URL
REMOTE_CONTROL_PUBLIC_URL=https://abc123.ngrok.io
```

### Scenario 2: Docker (docker-compose)

```bash
docker compose up --build
```

Board is at `http://localhost:8080`. Everything runs in a single container — SignalR hub and SPA are same-origin.

**For phone access:**
```env
REMOTE_CONTROL_PUBLIC_URL=http://<host-lan-ip>:8080
```

Or use ngrok pointing to port 8080.

### Scenario 3: Azure container deployment

In Azure App Services, the public URL is the app's domain. Set the env var in Azure Configuration:

```
REMOTE_CONTROL_PUBLIC_URL=https://boards.connectitude.com
```

No other configuration needed — SignalR runs on the same origin as the API and SPA.

## Extending the feature

- **Add new command types:** Define in `RemoteCommand.cs` / `remote-control.models.ts`, handle in `BoardRemoteHandlerService`
- **Add widget-specific actions:** Extend the `widget-action` handler to dispatch per-widget-type commands
- **Persist sessions:** Currently in-memory. Add EF Core model if sessions need to survive restarts.
- **Authentication:** Add session PIN or token validation in `RemoteControlHub.JoinAsController`

## Removing the feature

1. Delete `api/Hubs/`, `api/Models/RemoteControl/`, `api/Services/RemoteControlSessionService.cs`, `api/Controllers/RemoteControlController.cs`
2. Delete `app/src/app/features/remote-control/`
3. Remove 3 lines from `Program.cs` (SignalR registration + hub mapping)
4. Remove the QR button and imports from `navbar.ts/.html/.scss`
5. Remove the `/remote/:sessionId` route from `app.routes.ts`
6. Remove `ws: true` from `proxy.conf.json`
7. Uninstall: `npm uninstall @microsoft/signalr qrcode @types/qrcode`
