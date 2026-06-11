import { Component, OnDestroy, OnInit, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatBadgeModule } from '@angular/material/badge';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatToolbarModule } from '@angular/material/toolbar';
import { Subscription } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { PushService } from '../../core/push.service';
import { WsService } from '../../core/ws.service';
import { House } from '../../core/models';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatToolbarModule, MatIconModule,
    MatButtonModule, MatBadgeModule, MatMenuModule],
  template: `
    <mat-toolbar class="topbar">
      <span class="title">{{ house()?.name || 'Figghiozzi Casa' }}</span>
      <span class="spacer"></span>
      <button mat-icon-button routerLink="/app/notifications" aria-label="Notifiche">
        <mat-icon [matBadge]="unread() || null" matBadgeColor="warn" matBadgeSize="small">
          notifications
        </mat-icon>
      </button>
      <button mat-icon-button [matMenuTriggerFor]="menu" aria-label="Menu">
        <mat-icon>account_circle</mat-icon>
      </button>
      <mat-menu #menu="matMenu">
        <div class="menu-head">
          <strong>{{ auth.user()?.name }}</strong>
          <small>{{ auth.user()?.email }}</small>
        </div>
        <button mat-menu-item (click)="shareCode()">
          <mat-icon>key</mat-icon>
          Codice casa: {{ house()?.code }}
        </button>
        <button mat-menu-item routerLink="/app/reminders">
          <mat-icon>alarm</mat-icon> Promemoria
        </button>
        <button mat-menu-item (click)="enablePush()">
          <mat-icon>notifications_active</mat-icon> Attiva notifiche push
        </button>
        <button mat-menu-item class="danger" (click)="leaveHouse()">
          <mat-icon>door_open</mat-icon> Abbandona casa
        </button>
        <button mat-menu-item (click)="logout()">
          <mat-icon>logout</mat-icon> Esci
        </button>
      </mat-menu>
    </mat-toolbar>

    <main>
      <router-outlet />
    </main>

    <nav class="bottom-nav">
      @for (item of nav; track item.path) {
        <a [routerLink]="item.path" routerLinkActive="active" class="nav-item">
          <mat-icon>{{ item.icon }}</mat-icon>
          <span>{{ item.label }}</span>
        </a>
      }
    </nav>
  `,
  styles: [`
    :host { display: block; min-height: 100dvh; }
    .topbar {
      position: sticky; top: 0; z-index: 10;
      background: color-mix(in srgb, var(--mat-sys-surface) 80%, transparent);
      backdrop-filter: blur(12px);
      .title { font-weight: 500; font-size: 19px; }
      button mat-icon { font-size: 24px; width: 24px; height: 24px; }
    }
    .menu-head { padding: 10px 16px; display: flex; flex-direction: column;
      small { color: var(--mat-sys-on-surface-variant); } }
    .danger, .danger mat-icon { color: var(--mat-sys-error) !important; }
    .bottom-nav {
      position: fixed; bottom: 0; left: 0; right: 0; z-index: 10;
      display: flex; justify-content: space-around;
      padding: 6px 4px calc(6px + env(safe-area-inset-bottom));
      background: color-mix(in srgb, var(--mat-sys-surface) 88%, var(--mat-sys-primary) 4%);
      backdrop-filter: blur(12px);
      border-top: 1px solid color-mix(in srgb, var(--mat-sys-outline) 25%, transparent);
    }
    .nav-item {
      display: flex; flex-direction: column; align-items: center; gap: 3px;
      text-decoration: none; color: var(--mat-sys-on-surface-variant);
      font-size: 13px; padding: 6px 12px; border-radius: 18px; min-width: 60px;
      transition: color .2s;
      mat-icon { font-size: 24px; width: 24px; height: 24px;
        transition: transform .25s cubic-bezier(.2,.8,.3,1.4); }
      &.active {
        color: var(--mat-sys-primary); font-weight: 600;
        mat-icon { transform: translateY(-2px) scale(1.1);
          background: var(--mat-sys-primary-container); border-radius: 14px;
          padding: 2px 14px; width: auto; }
      }
      &:active mat-icon { transform: scale(.9); }
    }
    @media (min-width: 900px) {
      .bottom-nav { left: 50%; right: auto; transform: translateX(-50%);
        border-radius: 28px 28px 0 0; padding-inline: 24px; gap: 16px;
        border: 1px solid color-mix(in srgb, var(--mat-sys-outline) 25%, transparent); }
    }
  `],
})
export class ShellComponent implements OnInit, OnDestroy {
  house = signal<House | null>(null);
  unread = signal(0);
  private subs: Subscription[] = [];

  nav = [
    { path: '/app/home', icon: 'home', label: 'Home' },
    { path: '/app/chores', icon: 'checklist', label: 'Lavori' },
    { path: '/app/calendar', icon: 'calendar_month', label: 'Turni' },
    { path: '/app/chat', icon: 'forum', label: 'Chat' },
    { path: '/app/expenses', icon: 'payments', label: 'Spese' },
  ];

  constructor(public auth: AuthService, private api: ApiService, private ws: WsService,
              private push: PushService, private snack: MatSnackBar, private router: Router) {}

  ngOnInit() {
    this.api.getHouse().subscribe(h => this.house.set(h));
    this.api.unreadCount().subscribe(r => this.unread.set(r.count));
    this.ws.connect();
    this.subs.push(this.ws.notification$.subscribe(n => {
      this.unread.update(v => v + 1);
      this.snack.open(n.title, 'Vedi', { duration: 4000 })
        .onAction().subscribe(() => this.router.navigateByUrl('/app/notifications'));
    }));
    // riazzera il badge quando si apre la pagina notifiche
    this.subs.push(this.router.events.subscribe(() => {
      if (this.router.url.includes('/notifications')) this.unread.set(0);
    }));
  }

  ngOnDestroy() {
    this.subs.forEach(s => s.unsubscribe());
    this.ws.disconnect();
  }

  shareCode() {
    const code = this.house()?.code || '';
    if (navigator.share) {
      navigator.share({ title: 'Figghiozzi Casa', text: `Unisciti alla nostra casa! Codice: ${code}` });
    } else {
      navigator.clipboard?.writeText(code);
      this.snack.open(`Codice ${code} copiato!`, 'OK', { duration: 3000 });
    }
  }

  async enablePush() {
    const ok = await this.push.enable();
    this.snack.open(ok ? 'Notifiche push attivate ✓' : 'Notifiche push non disponibili',
      'OK', { duration: 3000 });
  }

  logout() {
    this.ws.disconnect();
    this.auth.logout();
  }

  leaveHouse() {
    const name = this.house()?.name || 'questa casa';
    if (!confirm(`Vuoi davvero abbandonare ${name}? Verrai rimosso da tutte le rotazioni dei turni.`)) return;
    this.api.leaveHouse().subscribe({
      next: () => {
        this.ws.disconnect();
        this.auth.refreshMe().subscribe(() => {
          this.snack.open('Hai abbandonato la casa', 'OK', { duration: 3000 });
          this.router.navigateByUrl('/setup');
        });
      },
      error: (e) => this.snack.open(e.error?.detail || 'Errore', 'OK', { duration: 3000 }),
    });
  }
}
