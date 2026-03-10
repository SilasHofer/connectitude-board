import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { LayoutRegistryService} from '../../services/layout-registry.service';
import { LayoutActionsService } from '../../services/layout-actions.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, CommonModule],
  templateUrl: './navbar.html',
  styleUrls: ['./navbar.scss'],
})
export class Navbar {
  registry = inject(LayoutRegistryService);
  lockRoute = "icons/play.png";
  Locktext = "Production Mode";
  constructor(public actions: LayoutActionsService) {}

  onLockClick() {
    this.actions.triggerLock();
    this.lockRoute = this.lockRoute === "icons/play.png" ?  "icons/edit.png" : "icons/play.png";
    this.Locktext = this.Locktext === "Production Mode" ? "Edit Mode" : "Production Mode";
  }

}
