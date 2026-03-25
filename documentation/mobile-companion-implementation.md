# Mobile Companion — Implementation Overview

## What is this feature?

The Mobile Companion adds real-time remote control to the Connectitude Board. A board operator can click a button in the navbar to display a QR code, scan it with a phone, and then control the board from that phone — switching layouts, saving, locking/unlocking, and navigating to widgets — without touching the computer running the board.

This is designed for factory-floor or meeting-room scenarios where the board is displayed on a wall screen and someone wants to interact with it from a distance.

---

## How to use it

1. Open the board in a browser
2. Click the **QR grid icon** in the top navbar (to the left of the Edit/Production toggle)
3. A QR overlay appears with a session code and scannable QR code
4. Scan the QR code with a phone — it opens a mobile-optimised controller page
5. The overlay shows **"Controller connected"** once the phone is linked
6. Use the phone to:
   - Switch between saved layouts
   - Trigger Save / Lock-Unlock / Refresh
   - Scroll the board to a specific widget

---

## Architecture

The feature follows a three-party relay pattern:

```
┌──────────────────────┐        ┌─────────────────────────┐
│  Board (browser)     │        │  .NET Backend           │
│                      │◄──────►│  RemoteControlHub       │
│  QR Overlay          │        │  (SignalR WebSocket)     │
│  BoardRemoteHandler  │        │                         │
└──────────────────────┘        └────────────┬────────────┘
                                             │
                                             ▼
                                ┌─────────────────────────┐
                                │  Phone (browser)        │
                                │  /remote/:sessionId     │
                                └─────────────────────────┘
```

1. The board creates a **session** via REST (`POST /api/remote-control/sessions`)
2. The board connects to the **SignalR hub** and registers as the board for that session
3. The QR code encodes the URL `/remote/{sessionId}` (prefixed with the configured public base URL)
4. The phone opens that URL, connects to the same hub, and registers as the controller
5. The hub notifies the board that the controller has arrived
6. From then on, the hub relays state updates (board → phone) and commands (phone → board) in real time

Sessions are ephemeral and in-memory. They expire after 60 minutes and are purged on creation of new sessions.

---

## File structure

The feature is entirely self-contained. It touches very few existing files.

### Backend — `api/`

```
api/
├── Hubs/
│   └── RemoteControlHub.cs          # SignalR hub: join, relay, disconnect
├── Controllers/
│   └── RemoteControlController.cs   # REST: create session, get config
├── Services/
│   └── RemoteControlSessionService.cs  # Thread-safe in-memory session store
└── Models/
    └── RemoteControl/
        ├── RemoteSession.cs         # Session model (ID, expiry, connection IDs)
        └── RemoteCommand.cs         # Command and state DTOs
```

### Frontend — `app/src/app/features/remote-control/`

```
features/remote-control/
├── models/
│   └── remote-control.models.ts         # TypeScript interfaces
├── services/
│   ├── remote-control-config.service.ts # REST client + environment-aware URL resolution
│   ├── remote-session.service.ts        # SignalR connection management (signals + subjects)
│   └── board-remote-handler.service.ts  # Dispatches incoming commands to Angular services
├── qr-overlay/
│   ├── qr-overlay.component.ts          # QR dialog: creates session, renders code, shows status
│   ├── qr-overlay.component.html
│   └── qr-overlay.component.scss
└── remote-controller/
    ├── remote-controller.component.ts   # Mobile page: connects as controller, shows actions
    ├── remote-controller.component.html
    └── remote-controller.component.scss
```

### Existing files modified (minimal changes)

| File | What changed |
|------|-------------|
| `api/Program.cs` | Added `using Api.Hubs;`, registered `RemoteControlSessionService` (singleton), registered `AddSignalR()`, mapped hub at `/api/remote-control-hub` |
| `app/src/app/app.routes.ts` | Added top-level `/remote/:sessionId` route before the layout wrapper, so the mobile page has no navbar/sidebar |
| `app/src/app/layout/navbar/navbar.ts` | Injected `BoardRemoteHandlerService`, added `showQrOverlay` signal, added `openRemoteControl()` / `closeRemoteControl()` methods |
| `app/src/app/layout/navbar/navbar.html` | Added QR trigger button (inline SVG) and conditional `<app-qr-overlay>` |
| `app/src/app/layout/navbar/navbar.scss` | Added `.rc-trigger-btn` styles |
| `app/proxy.conf.json` | Added `"ws": true` so the Angular dev server proxies WebSocket upgrades to the backend |
| `.env` | Added `REMOTE_CONTROL_PUBLIC_URL` variable with documentation comment |

---

## Configuration

### Environment variable

| Variable | Required | Description |
|----------|----------|-------------|
| `REMOTE_CONTROL_PUBLIC_URL` | No | Full public URL reachable from a phone. Falls back to `window.location.origin` if unset. |

### Local development (frontend + backend separately)

```bash
# Terminal 1
cd api && dotnet run          # listens on http://localhost:5000

# Terminal 2
cd app && npm start           # listens on http://localhost:4200, proxies /api/* to :5000
```

For the QR code to work from a phone on the same Wi-Fi network, set the public URL to your machine's LAN IP:

```env
# .env
REMOTE_CONTROL_PUBLIC_URL=http://192.168.1.50:4200
```

For a phone on a different network, use a tunnel:

```bash
ngrok http 4200
# then set:
REMOTE_CONTROL_PUBLIC_URL=https://abc123.ngrok.io
```

### Docker (local)

```bash
docker compose up --build     # serves everything on http://localhost:8080
```

Set the public URL to your host machine's LAN IP:

```env
REMOTE_CONTROL_PUBLIC_URL=http://192.168.1.50:8080
```

### Azure

No additional configuration needed beyond the app's own domain. Set in Azure App Service → Configuration → Application settings:

```
REMOTE_CONTROL_PUBLIC_URL=https://boards.connectitude.com
```

---

## Design decisions

**Why SignalR?** It is built into ASP.NET Core (no extra NuGet package), it automatically negotiates WebSockets with long-polling fallback, and it has first-class Azure support including Azure SignalR Service for scaling.

**Why in-memory sessions?** Remote control sessions are short-lived and tied to a browser tab. There is no value in persisting them across restarts, and keeping them in memory avoids adding a database table for ephemeral state.

**Why a top-level route for `/remote`?** The mobile controller page is intentionally stripped of the board's navbar and sidebar — it is a dedicated touch-optimised UI, not a board view. Placing it outside the `LayoutComponent` wrapper achieves this without any conditional rendering inside the existing layout.

**Why inject the QR overlay into the navbar?** The navbar is always present while the board is in use, which makes it the natural owner of the session lifecycle. The overlay is rendered at the `<nav>` level so it can cover the full viewport using `position: fixed`.

---

## Extending the feature

**Add a new command type:**
1. Add the type string to `RemoteCommand.type` in both `RemoteCommand.cs` and `remote-control.models.ts`
2. Handle it in `BoardRemoteHandlerService.handleLayoutAction()` or add a new `switch` case

**Send richer board state:**
- `BoardRemoteHandlerService.sendBoardState()` currently sends layout list and an empty widget array
- Wire it into the dashboard component to pass the actual widget list from `DashboardComponent.widgets`

**Protect sessions with a PIN:**
- Add a `Pin` field to `RemoteSession`
- Validate it in `RemoteControlHub.JoinAsController()` before allowing the join

**Scale to multiple servers:**
- Add `Microsoft.Azure.SignalR` NuGet package and call `builder.Services.AddSignalR().AddAzureSignalR()` — no other changes needed

---

## Removing the feature

1. Delete `api/Hubs/`, `api/Models/RemoteControl/`, `api/Services/RemoteControlSessionService.cs`, `api/Controllers/RemoteControlController.cs`
2. Delete `app/src/app/features/remote-control/`
3. Revert the four lines added to `api/Program.cs`
4. Remove the QR button and imports from `navbar.ts`, `navbar.html`, `navbar.scss`
5. Remove the `/remote/:sessionId` route from `app.routes.ts`
6. Remove `"ws": true` from `proxy.conf.json`
7. Remove `REMOTE_CONTROL_PUBLIC_URL` from `.env`
8. Run: `npm uninstall @microsoft/signalr qrcode @types/qrcode`
