import { Component, OnInit, signal, computed } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { Chore, Shift } from '../../core/models';
import { todayIso } from '../../core/dates';
import { listStagger, fadeSlide } from '../../shared/animations';

@Component({
  selector: 'app-calendar',
  standalone: true,
  imports: [DatePipe, MatCardModule, MatButtonModule, MatIconModule, MatChipsModule, MatTooltipModule],
  animations: [listStagger, fadeSlide],
  template: `
    <div class="page">
      <div class="head" @fadeSlide>
        <button mat-icon-button (click)="shiftMonth(-1)"><mat-icon>chevron_left</mat-icon></button>
        <h2>{{ monthStart() | date:'MMMM yyyy' }}</h2>
        <button mat-icon-button (click)="shiftMonth(1)"><mat-icon>chevron_right</mat-icon></button>
      </div>

      <mat-chip-listbox class="filters" @fadeSlide>
        <mat-chip-option [selected]="!filter()" (click)="filter.set(null)">Tutti</mat-chip-option>
        @for (c of chores(); track c.id) {
          <mat-chip-option [selected]="filter() === c.id" (click)="filter.set(c.id)">
            <mat-icon>{{ c.icon }}</mat-icon> {{ c.name }}
          </mat-chip-option>
        }
      </mat-chip-listbox>

      <div [@listStagger]="visible().length">
        @for (s of visible(); track s.id) {
          <mat-card class="shift" [class.mine]="isMine(s)" [class.past]="isPast(s)">
            <div class="date-col">
              <span class="day">{{ s.period_start | date:'d' }}</span>
              <span class="mon">{{ s.period_start | date:'MMM' }}</span>
            </div>
            <div class="info">
              <strong><mat-icon class="mini">{{ s.chore_icon }}</mat-icon> {{ s.chore_name }}</strong>
              <small>{{ s.period_start | date:'d MMM' }} – {{ s.period_end | date:'d MMM' }}</small>
              <div class="people">
                @for (a of s.assignments; track a.id) {
                  <span class="avatar" [style.background]="a.user.color"
                        [class.done]="a.done" [matTooltip]="a.user.name + (a.done ? ' ✓' : '')">
                    {{ a.user.name.charAt(0).toUpperCase() }}
                    @if (a.done) { <mat-icon class="check">check</mat-icon> }
                  </span>
                  <span class="pname" [class.done-txt]="a.done">{{ a.user.name }}</span>
                }
              </div>
              @if (isCurrent(s)) {
                <div class="actions">
                  @if (myAssignment(s); as mine) {
                    @if (!mine.done) {
                      <button mat-flat-button (click)="done(s)">
                        <mat-icon>check</mat-icon> Fatto!
                      </button>
                      <button mat-stroked-button (click)="swap(s)">
                        <mat-icon>swap_horiz</mat-icon> Scambia
                      </button>
                    }
                  }
                  @for (a of s.assignments; track a.id) {
                    @if (!a.done && a.user.id !== auth.user()?.id) {
                      <button mat-stroked-button (click)="remind(a.id, a.user.name)">
                        <mat-icon>notifications</mat-icon> Ricorda a {{ a.user.name }}
                      </button>
                    }
                  }
                </div>
              }
            </div>
            @if (isMine(s)) { <div class="badge">Tu</div> }
          </mat-card>
        } @empty {
          <mat-card class="empty" @fadeSlide>
            <mat-icon>event_busy</mat-icon>
            <p>Nessun turno in questo mese</p>
          </mat-card>
        }
      </div>
    </div>
  `,
  styles: [`
    .head { display: flex; align-items: center; justify-content: space-between;
      h2 { font-weight: 500; margin: 0; text-transform: capitalize; } }
    .filters { display: block; margin: 12px 0 16px;
      mat-icon { font-size: 16px; width: 16px; height: 16px; } }
    .shift { display: flex; gap: 14px; padding: 14px; margin-bottom: 10px; position: relative;
      align-items: center; transition: transform .15s;
      &:active { transform: scale(.98); } }
    .shift.mine { border-left: 4px solid var(--mat-sys-primary); }
    .shift.past { opacity: .55; }
    .date-col { display: flex; flex-direction: column; align-items: center; min-width: 44px;
      padding: 6px; border-radius: 12px; background: var(--mat-sys-primary-container);
      color: var(--mat-sys-on-primary-container);
      .day { font-size: 20px; font-weight: 700; line-height: 1; }
      .mon { font-size: 11px; text-transform: uppercase; } }
    .info { flex: 1;
      strong { display: flex; align-items: center; gap: 6px; }
      .mini { font-size: 16px; width: 16px; height: 16px; color: var(--mat-sys-primary); }
      small { color: var(--mat-sys-on-surface-variant); } }
    .people { display: flex; align-items: center; gap: 4px; margin-top: 6px; flex-wrap: wrap; }
    .avatar { position: relative; width: 26px; height: 26px; border-radius: 50%;
      display: grid; place-items: center; color: #fff; font-size: 12px; font-weight: 600;
      .check { position: absolute; right: -5px; bottom: -5px; font-size: 16px; width: 16px;
        height: 16px; background: var(--mat-sys-primary); border-radius: 50%; color: #fff; } }
    .pname { font-size: 13px; margin-right: 6px; }
    .actions { display: flex; gap: 8px; margin-top: 10px; flex-wrap: wrap;
      button { border-radius: 18px; height: 38px; font-size: 13px; } }
    .done-txt { text-decoration: line-through; opacity: .6; }
    .badge { position: absolute; top: 10px; right: 12px; font-size: 11px; font-weight: 700;
      padding: 2px 10px; border-radius: 10px; background: var(--mat-sys-primary);
      color: var(--mat-sys-on-primary); }
    .empty { padding: 32px; text-align: center; color: var(--mat-sys-on-surface-variant);
      mat-icon { color: var(--mat-sys-primary); } }
  `],
})
export class CalendarPage implements OnInit {
  monthStart = signal(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  shifts = signal<Shift[]>([]);
  chores = signal<Chore[]>([]);
  filter = signal<number | null>(null);

  visible = computed(() => this.shifts()
    .filter(s => !this.filter() || s.chore_id === this.filter()));

  constructor(private api: ApiService, public auth: AuthService,
              private snack: MatSnackBar) {}

  ngOnInit() {
    this.api.getChores().subscribe(c => this.chores.set(c));
    this.load();
  }

  load() {
    const start = this.monthStart();
    const end = new Date(start.getFullYear(), start.getMonth() + 1, 0);
    const iso = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    this.api.calendar(iso(start), iso(end)).subscribe(s => this.shifts.set(s));
  }

  shiftMonth(delta: number) {
    const m = this.monthStart();
    this.monthStart.set(new Date(m.getFullYear(), m.getMonth() + delta, 1));
    this.load();
  }

  isMine(s: Shift) {
    return s.assignments.some(a => a.user.id === this.auth.user()?.id);
  }

  isPast(s: Shift) {
    return s.period_end < todayIso();
  }

  isCurrent(s: Shift) {
    const t = todayIso();
    return s.period_start <= t && s.period_end >= t;
  }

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

  remind(assignmentId: number, name: string) {
    this.api.remind(assignmentId).subscribe({
      next: () => this.snack.open(`Promemoria inviato a ${name}`, 'OK', { duration: 3000 }),
      error: (e) => this.snack.open(e.error?.detail || 'Errore', 'OK', { duration: 3000 }),
    });
  }
}
