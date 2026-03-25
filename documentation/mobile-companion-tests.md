# Mobile Companion — Test Results

Tests were run on **2026-03-15** against the local development environment:
- Backend: `dotnet run` on `http://localhost:5000`
- Frontend build: `ng build` (production bundle verification)
- Test runner: Node.js scripts using `@microsoft/signalr` client library

All tests passed.

---

## 1. Build verification

### 1.1 Backend build

```
dotnet build api/
```

| Result | Details |
|--------|---------|
| **PASS** | 0 errors, 2 warnings (pre-existing migration name warnings unrelated to this feature) |

### 1.2 Frontend build

```
ng build
```

| Result | Details |
|--------|---------|
| **PASS** | Bundle generated successfully in `dist/frontend/` |
| Note | `qrcode` CommonJS warning is expected (same pattern as pre-existing `dom-to-image-more` warning). No errors. |
| Lazy chunk | `remote-controller-component` compiled as its own lazy chunk (7.23 kB) — confirms route-level code splitting works correctly |

---

## 2. REST API tests

### 2.1 Health check (baseline)

```
GET /api/health
```

| Result | Response |
|--------|---------|
| **PASS** | `200 Healthy` |

### 2.2 Remote control config endpoint

```
GET /api/remote-control/config
```

| Result | Response |
|--------|---------|
| **PASS** | `{"publicUrl":"","hubEndpoint":"/api/remote-control-hub"}` |

`publicUrl` is empty because `REMOTE_CONTROL_PUBLIC_URL` is not set in the test environment — correct fallback behaviour.

### 2.3 Session creation

```
POST /api/remote-control/sessions
```

| Result | Response |
|--------|---------|
| **PASS** | `{"sessionId":"22f9f611","expiresAt":"2026-03-15T20:57:03Z","controllerUrl":"/remote/22f9f611"}` |

Session ID is an 8-character hex string. `controllerUrl` is a relative path because `REMOTE_CONTROL_PUBLIC_URL` is unset — the frontend prepends `window.location.origin` at runtime.

### 2.4 Session retrieval — valid session

```
GET /api/remote-control/sessions/{sessionId}
```

| Result | Response |
|--------|---------|
| **PASS** | `{"sessionId":"...","expiresAt":"...","hasBoard":false,"hasController":false}` |

Returns session metadata without exposing internal SignalR connection IDs.

### 2.5 Session retrieval — invalid session

```
GET /api/remote-control/sessions/nonexistent
```

| Result | Response |
|--------|---------|
| **PASS** | `404 Not Found` |

### 2.6 SignalR hub negotiate

```
POST /api/remote-control-hub/negotiate?negotiateVersion=1
```

| Result | Available transports |
|--------|---------------------|
| **PASS** | WebSockets, ServerSentEvents, LongPolling |

All three SignalR transports are available. In development the Angular proxy forwards WebSocket upgrades via `"ws": true` in `proxy.conf.json`.

---

## 3. SignalR end-to-end tests

These tests used two real SignalR connections (simulating a board and a phone) to verify the complete message relay flow.

### 3.1 Board joins session

A new session was created, then a SignalR client invoked `JoinAsBoard(sessionId)`.

| Result | Hub response |
|--------|-------------|
| **PASS** | `Joined` event received: `{"role":"board","sessionId":"95578790"}` |

### 3.2 Controller joins session

A second SignalR client invoked `JoinAsController(sessionId)` on the same session.

| Result | Hub response |
|--------|-------------|
| **PASS** | `Joined` event received: `{"role":"controller","sessionId":"95578790"}` |

### 3.3 Board notified when controller connects

After the controller joined, the board-side connection received the `ControllerConnected` event.

| Result | Details |
|--------|---------|
| **PASS** | Board received `ControllerConnected` notification with no delay |

### 3.4 Board state relay (board → controller)

The board invoked `SendBoardState` with a payload containing two layouts and one widget. The controller-side connection received the state.

| Result | Received state |
|--------|---------------|
| **PASS** | `{"currentLayoutId":"1","currentLayoutName":"Main Dashboard","availableLayouts":[{"id":"1","name":"Main Dashboard"},{"id":"2","name":"KPI View"}],"widgets":[{"id":"widget-1","type":"green-cross","label":"Green Cross"}]}` |

Full fidelity — all fields preserved through the hub relay.

### 3.5 Remote command relay (controller → board)

The controller invoked `SendCommand` with a `navigate` command. The board-side connection received the command.

| Result | Received command |
|--------|-----------------|
| **PASS** | `{"type":"navigate","payload":{"layoutId":"2"}}` |

### 3.6 Session status reflects both parties

After both connections joined, the REST session endpoint was re-queried.

| Result | Response |
|--------|---------|
| **PASS** | `{"hasBoard":true,"hasController":true,"..."}` |

---

## 4. Edge case tests

### 4.1 Hub rejects invalid session ID

A SignalR client invoked `JoinAsBoard("invalid-session")`.

| Result | Hub response |
|--------|-------------|
| **PASS** | `Error` event received: `"Session not found or expired."` |

The connection stays open — the caller is informed of the error without being disconnected.

### 4.2 Board receives disconnect notification

A board and controller both joined a session. The controller connection was then stopped (`conn.stop()`).

| Result | Details |
|--------|---------|
| **PASS** | Board received `ControllerDisconnected` event after the controller dropped |

Symmetric behaviour is implemented in both directions (board disconnect notifies controller, controller disconnect notifies board).

---

## 5. Summary

| # | Test | Result |
|---|------|--------|
| 1.1 | Backend build | PASS |
| 1.2 | Frontend build | PASS |
| 2.1 | Health check | PASS |
| 2.2 | Config endpoint | PASS |
| 2.3 | Session creation | PASS |
| 2.4 | Session retrieval (valid) | PASS |
| 2.5 | Session retrieval (invalid) | PASS |
| 2.6 | SignalR hub negotiate | PASS |
| 3.1 | Board joins session | PASS |
| 3.2 | Controller joins session | PASS |
| 3.3 | Board notified on controller connect | PASS |
| 3.4 | Board state relayed to controller | PASS |
| 3.5 | Remote command relayed to board | PASS |
| 3.6 | Session status reflects both parties | PASS |
| 4.1 | Hub rejects invalid session | PASS |
| 4.2 | Disconnect notification | PASS |

**16 / 16 tests passed.**

---

## What was not tested

| Area | Reason |
|------|--------|
| QR code rendering in browser | Requires a browser with canvas — verified indirectly by a clean `ng build` with no errors from the `qrcode` import |
| Angular component rendering | No Karma/Playwright tests exist in the project yet; manual smoke-test can be done by running `npm start` and opening the board |
| Session expiry (TTL enforcement) | Session TTL is 60 minutes; a time-accelerated test was not written but the logic is a simple `DateTime.UtcNow < ExpiresAt` check |
| Multi-server / Azure SignalR Service | Not applicable for the current single-container deployment model |
