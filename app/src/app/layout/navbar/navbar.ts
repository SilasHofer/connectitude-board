import { Component, inject, signal, OnDestroy, OnInit} from '@angular/core';
import { CommonModule, getLocaleMonthNames } from '@angular/common';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { Subscription } from 'rxjs';
import { LayoutRegistryService } from '../../services/layout-registry.service';
import { LayoutActionsService } from '../../services/layout-actions.service';
import { LayoutSelectionService } from '../../services/layout-selection.service';
import { PermissionService } from '../../services/permission.service';
import { APP_PERMISSIONS } from '../../services/permissions';
import { FormsModule } from '@angular/forms';
import { SelectButtonModule } from 'primeng/selectbutton';
import { QrOverlayComponent } from '../../features/remote-control/qr-overlay/qr-overlay.component';
import { BoardRemoteHandlerService } from '../../features/remote-control/services/board-remote-handler.service';
import { RemoteSessionService } from '../../features/remote-control/services/remote-session.service';
import { OpenLayoutsService } from '../../services/localstorage.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, CommonModule, SelectButtonModule, FormsModule, QrOverlayComponent],
  templateUrl: './navbar.html',
  styleUrls: ['./navbar.scss'],
})
export class Navbar implements OnInit, OnDestroy {

  registry = inject(LayoutRegistryService);
  router = inject(Router);
  private boardHandler = inject(BoardRemoteHandlerService);
  private sessionService = inject(RemoteSessionService);
  private openLayoutsService = inject(OpenLayoutsService);
  private layoutSelectionService = inject(LayoutSelectionService);
  openlayouts: { id: string; name: string }[] = [];
  permissions = inject(PermissionService);
  protected readonly appPermissions = APP_PERMISSIONS;
  lockRoute = "icons/play.png";
  Locktext = "Production Mode";

  showQrOverlay = signal(true);
  remoteActive = signal(false);
  cursorX = signal(0.5);
  cursorY = signal(0.5);
  showClickRipple = signal(false);
  currentBoardName = signal<string>('');

  private subs: Subscription[] = [];

  stateOptions = [
    { label: 'Edit', value: 'edit', icon: '/icons/edit.png', constant: false },
    { label: 'Production', value: 'production', icon: '/icons/play.png', constant: false },
  ];

  value = 'edit';

  constructor(public actions: LayoutActionsService) {
    // if (!this.permissions.hasPermission(this.appPermissions.layoutEdit)) {
    //   this.stateOptions = this.stateOptions.filter(opt => opt.value === 'production');
    //   this.value = 'production';
    // }
    this.updateDisabled();
  }

  ngOnInit(): void {
    this.subs.push(
      this.boardHandler.cursorPosition$.subscribe(({ x, y }) => {
        this.cursorX.set(x);
        this.cursorY.set(y);
      }),
      this.boardHandler.cursorClick$.subscribe(({ x, y }) => {
        this.cursorX.set(x);
        this.cursorY.set(y);
        this.showClickRipple.set(true);
        setTimeout(() => this.showClickRipple.set(false), 400);
      }),
      this.sessionService.controllerConnected$.subscribe(() => {
        this.remoteActive.set(true);
      }),
      this.sessionService.controllerDisconnected$.subscribe(() => {
        this.remoteActive.set(false);
      }),
      // Keep the edit/production SelectButton in sync when remote triggers lock
      this.actions.lock$.subscribe(() => {
        const newVal = this.actions.isLocked ? 'production' : 'edit';
        if (this.value !== newVal) {
          this.value = newVal;
          this.updateDisabled();
        }
      }),
       this.openLayoutsService.openLayouts$.subscribe(layouts => {
        this.openlayouts = layouts;
        console.log('Open layouts updated', layouts);
      }),
      this.layoutSelectionService.selection$.subscribe(() => {
        const board = this.layoutSelectionService.getSelectedBoard();
        this.currentBoardName.set(board?.boardName || '');
      })
    );

    // Auto-restore session after page refresh (e.g. remote "Refresh" action).
    // If a saved session exists, reconnect the board silently and start the handler.
    const savedSession = this.sessionService.getSavedSessionId();
    if (savedSession) {
      this.boardHandler.start();
      this.sessionService.connectAsBoard(savedSession).catch(() => {
        // Session expired — clear it and let the QR overlay create a new one
        this.sessionService.disconnect();
      });
    }

    // Always start the handler when the QR overlay is shown by default
    this.boardHandler.start();
  }

  onLockClick(newValue: string) {
    // if (!this.permissions.hasPermission(this.appPermissions.layoutEdit)) {
    //   this.value = 'production';
    //   return;
    // }

    if (!newValue) return;
    this.value = newValue;

    this.actions.triggerLock();
    this.updateDisabled();
  }

  openRemoteControl(): void {
    this.showQrOverlay.set(true);
    this.boardHandler.start();
  }

  closeRemoteControl(): void {
    this.showQrOverlay.set(false);
  }

  private updateDisabled() {
    this.stateOptions = this.stateOptions.map(opt => ({
      ...opt,
      constant: opt.value === this.value
    }));
  }


  addWidgetFromNav() {
    this.router.navigate(['/add-widget']);
  }

  addLayout(layout: { id: string; name: string }) {
    const updated = [...this.openlayouts, layout];
    this.openLayoutsService.set(updated);
  }

  removeLayout(layoutId: string) {
    const updated = this.openlayouts.filter(l => l.id !== layoutId);
    this.openLayoutsService.set(updated);
  }

  ngOnDestroy(): void {
    this.subs.forEach((s) => s.unsubscribe());
  }
  reloadPage(): void {
  window.location.reload();
}
}
