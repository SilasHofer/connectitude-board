/** A command sent from the mobile controller to the board. */
export interface RemoteCommand {
  type:
    | 'request-board-state'
    | 'navigate'
    | 'layout-action'
    | 'ai-command'
    | 'widget-action'
    | 'cursor-move'
    | 'cursor-click'
    | 'cursor-double-click'
    | 'cursor-drag-start'
    | 'cursor-drag-end'
    | 'scroll'
    | 'keyboard-input';
  payload?: Record<string, unknown>;
}

/** An event sent from the board back to the controller (e.g. "keyboard needed"). */
export interface BoardEvent {
  type: string;
  payload?: unknown;
}

/** State snapshot the board sends to the controller after connect or change. */
export interface BoardStateUpdate {
  currentLayoutId?: string;
  currentLayoutName?: string;
  availableLayouts: LayoutSummary[];
  isLoadingLayout?: boolean;
  widgets: WidgetSummary[];
}

export interface LayoutSummary {
  id: string;
  name?: string;
}

export interface WidgetSummary {
  id: string;
  type?: string;
  label?: string;
  inputs?: Record<string, any>;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
}

/** Response from POST /api/remote-control/sessions */
export interface SessionCreatedResponse {
  sessionId: string;
  expiresAt: string;
  controllerUrl: string;
}

/** Response from GET /api/remote-control/config */
export interface RemoteControlConfig {
  publicUrl: string;
  hubEndpoint: string;
}
