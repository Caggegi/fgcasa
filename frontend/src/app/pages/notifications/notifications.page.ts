import { Component, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { ApiService } from '../../core/api.service';
import { WsService } from '../../core/ws.service';
import { AppNotification } from '../../core/models';
import { listStagger, fadeSlide } from '../../shared/animations';

const ICONS: Record<string, string> = {
  task_done: 'check_circle', remind: 'notifications_active', swap_request: 'swap_horiz',
  swap_accepted: 'handshake', swap_expired: 'hourglass_disabled', reminder: 'alarm',
  bill: 'receipt_long', expense: 'payments', chore_new: 'add_task', house: 'home',
  poll: 'ballot', adhoc: 'volunteer_activism',
};

@Component({
  selector: 'app-notifications',
  standalone: true,
  imports: [DatePipe, MatCardModule, MatButtonModule, MatIconModule],
  animations: [listStagger, fadeSlide],
  template: `
    <div class="page">
      <div class="head" @fadeSlide>
        <h2>Notifiche</h2>
        <button mat-button (click)="readAll()">Segna tutte lette</button>
      </div>
      <div [@listStagger]="items().length">
        @for (n of items(); track n.id) {
          <mat-card class="notif" [class.unread]="!n.read" (click)="read(n)">
            <div class="icon-wrap"><mat-icon>{{ icon(n.type) }}</mat-icon></div>
            <div class="body">
              <strong>{{ n.title }}</strong>
              @if (n.body) { <span>{{ n.body }}</span> }
              <small>{{ n.created_at + 'Z' | date:'d MMM, HH:mm' }}</small>
            </div>
            @if (!n.read) { <span class="dot"></span> }
          </mat-card>
        } @empty {
          <mat-card class="empty" @fadeSlide>
            <mat-icon>notifications_off</mat-icon>
            <p>Nessuna notifica</p>
          </mat-card>
        }
      </div>
    </div>
  `,
  styles: [`
    .head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px;
      h2 { font-weight: 500; margin: 0; } }
    .notif { display: flex; gap: 12px; padding: 14px; margin-bottom: 8px; align-items: center;
      cursor: pointer; transition: transform .15s;
      &:active { transform: scale(.98); } }
    .notif.unread { background: color-mix(in srgb, var(--mat-sys-primary-container) 45%, var(--mat-sys-surface)); }
    .icon-wrap { width: 42px; height: 42px; border-radius: 14px; display: grid; flex-shrink: 0;
      place-items: center; background: var(--mat-sys-primary-container);
      color: var(--mat-sys-on-primary-container); }
    .body { flex: 1; display: flex; flex-direction: column;
      span { font-size: 14px; }
      small { color: var(--mat-sys-on-surface-variant); margin-top: 2px; } }
    .dot { width: 10px; height: 10px; border-radius: 50%; background: var(--mat-sys-primary); }
    .empty { padding: 40px; text-align: center; color: var(--mat-sys-on-surface-variant);
      mat-icon { color: var(--mat-sys-primary); } }
  `],
})
export class NotificationsPage implements OnInit {
  items = signal<AppNotification[]>([]);

  constructor(private api: ApiService, private ws: WsService) {}

  ngOnInit() {
    this.load();
    this.ws.notification$.subscribe(() => this.load());
  }

  load() { this.api.notifications().subscribe(n => this.items.set(n)); }

  icon(type: string) { return ICONS[type] || 'info'; }

  read(n: AppNotification) {
    if (n.read) return;
    this.api.readOne(n.id).subscribe(() => {
      this.items.update(arr => arr.map(x => x.id === n.id ? { ...x, read: true } : x));
    });
  }

  readAll() {
    this.api.readAll().subscribe(() => {
      this.items.update(arr => arr.map(x => ({ ...x, read: true })));
    });
  }
}
