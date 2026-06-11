import { Component, OnInit, signal, computed } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { WsService } from '../../core/ws.service';
import { AdHocTask, Shift, SwapRequest } from '../../core/models';
import { todayIso } from '../../core/dates';
import { listStagger, fadeSlide } from '../../shared/animations';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [DatePipe, MatCardModule, MatButtonModule, MatIconModule, MatChipsModule],
  animations: [listStagger, fadeSlide],
  template: `
    <div class="page">
      <h2 @fadeSlide>I miei turni</h2>

      @if (incoming().length) {
        <h3 class="section" @fadeSlide><mat-icon>swap_horiz</mat-icon> Richieste di scambio</h3>
        <div [@listStagger]="incoming().length">
          @for (sw of incoming(); track sw.id) {
            <mat-card class="swap-card">
              <div class="swap-body">
                <strong>{{ sw.requester.name }}</strong> ti chiede di fare
                <strong>{{ sw.chore_name }}</strong>
                ({{ sw.period_start | date:'d MMM' }} – {{ sw.period_end | date:'d MMM' }}).
                <small>In cambio il suo prossimo turno sarà il tuo
                  ({{ sw.target_period_start | date:'d MMM' }} – {{ sw.target_period_end | date:'d MMM' }}).</small>
              </div>
              <div class="swap-actions">
                <button mat-flat-button (click)="accept(sw)">Accetta</button>
                <button mat-stroked-button (click)="decline(sw)">Rifiuta</button>
              </div>
            </mat-card>
          }
        </div>
      }

      @if (myPending().length) {
        <div class="hint" @fadeSlide>
          <mat-icon>hourglass_top</mat-icon>
          Scambio in attesa di risposta da
          {{ myPending()[0].target_user.name }} ({{ myPending()[0].chore_name }})
        </div>
      }

      @if (adhoc().length) {
        <h3 class="section" @fadeSlide><mat-icon>assignment_turned_in</mat-icon> Attività extra</h3>
        <div [@listStagger]="adhoc().length">
          @for (t of adhoc(); track t.id) {
            <mat-card class="shift-card now">
              <div class="row">
                <div class="icon-wrap"><mat-icon>volunteer_activism</mat-icon></div>
                <div class="info">
                  <strong>{{ t.title }}</strong>
                  <small>ti sei offerto tu 💪</small>
                </div>
              </div>
              <div class="actions">
                <button mat-flat-button (click)="adhocDone(t)">
                  <mat-icon>check</mat-icon> Fatto!
                </button>
              </div>
            </mat-card>
          }
        </div>
      }

      @if (current().length) {
        <h3 class="section" @fadeSlide><mat-icon>bolt</mat-icon> Questa settimana tocca a te</h3>
        <div [@listStagger]="current().length">
          @for (s of current(); track s.id) {
            <mat-card class="shift-card now">
              <div class="row">
                <div class="icon-wrap pulse"><mat-icon>{{ s.chore_icon }}</mat-icon></div>
                <div class="info">
                  <strong>{{ s.chore_name }}</strong>
                  <small>entro {{ s.period_end | date:'EEEE d MMMM' }}</small>
                </div>
              </div>
              @if (!myAssignment(s)?.done) {
                <div class="actions">
                  <button mat-flat-button (click)="done(s)">
                    <mat-icon>check</mat-icon> Fatto!
                  </button>
                  <button mat-stroked-button (click)="swap(s)">
                    <mat-icon>swap_horiz</mat-icon> Chiedi scambio
                  </button>
                </div>
              } @else {
                <mat-chip class="done-chip"><mat-icon>check_circle</mat-icon> Completato</mat-chip>
              }
            </mat-card>
          }
        </div>
      } @else {
        <mat-card class="empty" @fadeSlide>
          <mat-icon>celebration</mat-icon>
          <p>Nessun turno in corso. Goditi il relax!</p>
        </mat-card>
      }

      @if (upcoming().length) {
        <h3 class="section" @fadeSlide><mat-icon>upcoming</mat-icon> Prossimi turni</h3>
        <div [@listStagger]="upcoming().length">
          @for (s of upcoming(); track s.id) {
            <mat-card class="shift-card">
              <div class="row">
                <div class="icon-wrap"><mat-icon>{{ s.chore_icon }}</mat-icon></div>
                <div class="info">
                  <strong>{{ s.chore_name }}</strong>
                  <small>{{ s.period_start | date:'d MMM' }} – {{ s.period_end | date:'d MMM' }}</small>
                </div>
              </div>
            </mat-card>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    h2 { font-weight: 500; margin: 8px 0 16px; }
    .section { display: flex; align-items: center; gap: 8px; font-weight: 500;
      margin: 24px 0 12px; color: var(--mat-sys-on-surface-variant);
      mat-icon { color: var(--mat-sys-primary); } }
    .shift-card { margin-bottom: 12px; padding: 16px; }
    .shift-card.now { border: 2px solid var(--mat-sys-primary);
      background: color-mix(in srgb, var(--mat-sys-primary-container) 40%, var(--mat-sys-surface)); }
    .row { display: flex; align-items: center; gap: 14px; }
    .icon-wrap { width: 48px; height: 48px; border-radius: 16px; display: grid;
      place-items: center; background: var(--mat-sys-primary-container);
      color: var(--mat-sys-on-primary-container); flex-shrink: 0; }
    .info { display: flex; flex-direction: column;
      small { color: var(--mat-sys-on-surface-variant); } }
    .actions { display: flex; gap: 8px; margin-top: 14px; flex-wrap: wrap;
      button { border-radius: 20px; } }
    .done-chip { margin-top: 12px;
      mat-icon { font-size: 16px; width: 16px; height: 16px; } }
    .swap-card { margin-bottom: 12px; padding: 16px;
      background: color-mix(in srgb, var(--mat-sys-tertiary-container) 60%, var(--mat-sys-surface));
      .swap-body small { display: block; margin-top: 4px; color: var(--mat-sys-on-surface-variant); }
      .swap-actions { display: flex; gap: 8px; margin-top: 12px;
        button { border-radius: 20px; } } }
    .hint { display: flex; align-items: center; gap: 8px; padding: 10px 14px;
      border-radius: 14px; background: var(--mat-sys-surface-variant);
      color: var(--mat-sys-on-surface-variant); font-size: 14px; margin-bottom: 8px;
      mat-icon { font-size: 16px; width: 16px; height: 16px; } }
    .empty { padding: 32px; text-align: center; color: var(--mat-sys-on-surface-variant);
      mat-icon { color: var(--mat-sys-primary); } }
  `],
})
export class DashboardPage implements OnInit {
  shifts = signal<Shift[]>([]);
  swaps = signal<SwapRequest[]>([]);
  adhoc = signal<AdHocTask[]>([]);

  current = computed(() => this.shifts().filter(s =>
    s.period_start <= todayIso() && this.isMine(s)));
  upcoming = computed(() => this.shifts().filter(s =>
    s.period_start > todayIso() && this.isMine(s)).slice(0, 5));
  incoming = computed(() => this.swaps().filter(s =>
    s.status === 'pending' && s.target_user.id === this.auth.user()?.id));
  myPending = computed(() => this.swaps().filter(s =>
    s.status === 'pending' && s.requester.id === this.auth.user()?.id));

  constructor(private api: ApiService, public auth: AuthService,
              private ws: WsService, private snack: MatSnackBar) {}

  ngOnInit() {
    this.load();
    this.ws.refresh$.subscribe(() => this.load());
  }

  load() {
    this.api.myShifts().subscribe(s => this.shifts.set(s));
    this.api.swaps().subscribe(s => this.swaps.set(s));
    this.api.adhocTasks().subscribe(t => this.adhoc.set(t));
  }

  adhocDone(t: AdHocTask) {
    this.api.adhocDone(t.id).subscribe(() => {
      this.snack.open('Ottimo lavoro! I coinquilini sono stati avvisati 🎉', 'OK', { duration: 3000 });
      this.load();
    });
  }

  isMine(s: Shift) { return !!this.myAssignment(s); }
  myAssignment(s: Shift) {
    return s.assignments.find(a => a.user.id === this.auth.user()?.id);
  }

  done(s: Shift) {
    const a = this.myAssignment(s);
    if (!a) return;
    this.api.markDone(a.id).subscribe(() => {
      this.snack.open('Ottimo lavoro! I coinquilini sono stati avvisati 🎉', 'OK', { duration: 3000 });
      this.load();
    });
  }

  swap(s: Shift) {
    const a = this.myAssignment(s);
    if (!a) return;
    this.api.requestSwap(a.id).subscribe({
      next: (sw) => {
        this.snack.open(`Richiesta inviata a ${sw.target_user.name}`, 'OK', { duration: 3000 });
        this.load();
      },
      error: (e) => this.snack.open(e.error?.detail || 'Scambio non possibile', 'OK', { duration: 4000 }),
    });
  }

  accept(sw: SwapRequest) {
    this.api.acceptSwap(sw.id).subscribe(() => {
      this.snack.open('Scambio accettato', 'OK', { duration: 3000 });
      this.load();
    });
  }

  decline(sw: SwapRequest) {
    this.api.declineSwap(sw.id).subscribe(() => {
      this.snack.open('Richiesta passata al prossimo della rotazione', 'OK', { duration: 3000 });
      this.load();
    });
  }
}
