# Phone Widget Remote Review Notes

Date: 2026-05-03

## Summary

This change improves the QR phone remote so the phone can browse the board's actual widgets one at a time. The board now sends a richer live layout snapshot to the connected phone, and the phone renders each widget in a swipeable mobile carousel.

The work also polishes the Sprint 6 usability feedback around scrollable QR widgets and phone-per-widget interaction:

- The phone has a `Widgets` mode for viewing individual widgets.
- The existing `Remote` mode still has the trackpad, scroll controls, keyboard, and AI command button.
- The currently selected widget is always visible as `current / total + widget name`.
- The horizontal widget chip rail keeps the active widget visible when navigating past the first visible chips.
- The widget carousel supports swipe and previous/next buttons.
- The `Focus` button scrolls the physical board to the selected widget, highlights it, and sends feedback back to the phone.

## User-Facing Behavior

1. Open a board on the dashboard.
2. Click the QR button in the navbar.
3. Scan the QR code with a phone.
4. The phone opens `/remote/:sessionId`.
5. In `Widgets` mode:
   - Swipe between widgets.
   - Tap a widget chip to jump to it.
   - Use previous/next controls for deterministic navigation.
   - Use `Focus` to scroll to and highlight that widget on the board.
6. In `Remote` mode:
   - Use the existing trackpad controls.
   - Use the existing save/mode/refresh/scroll/keyboard actions.
   - Use the AI command button from the newer dev branch work.

## Technical Changes

### Board State Snapshot

The remote state contract was extended so each `WidgetSummary` can include:

- `inputs`
- `x`, `y`
- `w`, `h`

This exists in both:

- `api/Models/RemoteCommand.cs`
- `app/src/app/features/remote-control/models/remote-control.models.ts`

The dashboard now publishes board state through `BoardRemoteHandlerService` whenever the layout or widgets change. That state includes the active layout id/name and all widgets from the current layout.

### Phone Widget Rendering

The phone remote component now uses `LayoutRendererService.componentMap` to render widget components dynamically. Calendar variants still map to the shared calendar component.

The phone widget body has its own scroll area, so wide or tall widgets can be inspected without breaking the phone page layout.

### Focus To Board

The previous `Show` action was renamed to `Focus` because it is meant to focus the board display on the selected widget.

When pressed:

1. Phone sends a `widget-action` command.
2. Board finds the matching widget DOM element.
3. Board scrolls it into view and applies `.rc-highlight`.
4. Board sends a `widget-focus-result` event back to the phone.
5. Phone shows a short status message, for example `Focused Delivery on board.`

### Usability Fixes

- Active widget chip is auto-centered after swipe, previous/next, and chip tap.
- Current widget name is shown in a fixed row, so later widgets like `Delivery`, `People`, and `TODO` are not hidden behind horizontal chip scrolling.
- Carousel dots provide a quick visual indication that the widget area is swipeable.
- Rapid previous/next taps are guarded so smooth-scroll events do not pull the selected index back.
- Stale focus feedback is cleared when moving to a different widget.

### Widget Input Cleanup

Some widgets received standard `widgetId` / `boardId` inputs to prevent Angular dev-mode warnings when rendered through the remote snapshot:

- Produced Units
- TODO
- Label + Text Input

## Files To Review

Core remote/phone work:

- `app/src/app/features/remote-control/remote-controller/remote-controller.component.ts`
- `app/src/app/features/remote-control/remote-controller/remote-controller.component.html`
- `app/src/app/features/remote-control/remote-controller/remote-controller.component.scss`
- `app/src/app/features/remote-control/services/board-remote-handler.service.ts`

Board snapshot publishing:

- `app/src/app/dashboard-gridstack/dashboard-gridstack.ts`

Board focus highlight:

- `app/src/app/dashboard-gridstack/dashboard-gridstack.scss`

Shared DTO/model changes:

- `api/Models/RemoteCommand.cs`
- `app/src/app/features/remote-control/models/remote-control.models.ts`

Widget input cleanup:

- `app/src/app/widgets/generic-widget/generic-widget.ts`
- `app/src/app/widgets/todo/todo.ts`
- `app/src/app/widgets/label-text-input/label-text-input.ts`

## Validation

Commands run successfully:

```bash
npm run build
dotnet build api.csproj
```

Browser smoke test performed with a 7-widget layout:

- Produced Units
- Green Cross
- Quality
- Cost
- Delivery
- People
- TODO

Verified:

- Phone rendered 7 widget panels.
- Phone rendered 7 widget chips.
- Navigating to `5 / 7` showed `Delivery`.
- The `Delivery` chip stayed visible.
- Pressing `Focus` returned `Focused Delivery on board.`
- The matching board widget received `.rc-highlight`.
- Navigating to `7 / 7` showed `TODO`.
- The `TODO` chip stayed visible.
- No relevant phone or board console errors remained in the smoke test.

## Deployment Notes

Before deploying, check these points:

- `REMOTE_CONTROL_PUBLIC_URL` must be phone-reachable in the target environment.
- The backend must support SignalR/WebSocket traffic at `/api/remote-control-hub`.
- The deployed frontend and backend must be from the same build/version because the board state DTO now includes richer widget fields.
- Existing Angular build warnings remain:
  - Initial bundle budget.
  - SCSS budget for some components, including the remote controller.
  - CommonJS warnings for `qrcode` and `dom-to-image-more`.
- These warnings do not block the build, but the remote controller SCSS budget may be worth raising or splitting later.

## Reviewer Checklist

- Scan QR code from a phone on the same network or public deployment URL.
- Confirm `Widgets` mode opens by default.
- Confirm all widgets in the active layout are listed.
- Swipe between widgets.
- Tap a later widget chip, such as `Delivery`, `People`, or `TODO`.
- Confirm the selected chip remains visible.
- Press `Focus` and confirm the board scrolls/highlights that widget.
- Switch to `Remote` mode and confirm AI, trackpad, scroll, and keyboard controls still appear.
- Try a layout with zero widgets and confirm the empty state is understandable.
