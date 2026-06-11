import { Component, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { forkJoin } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { Chore, House, Shift } from '../../core/models';
import { listStagger, fadeSlide } from '../../shared/animations';
import { todayIso } from '../../core/dates';
import { ChoreDialogComponent } from './chore-dialog.component';

@Component({
  selector: 'app-chores',
  standalone: true,
  imports: [DatePipe, MatCardModule, MatButtonModule, MatIconModule, MatTooltipModule],
  animations: [listStagger, fadeSlide],
  template: `
    <div class="page">
      <div class="head" @fadeSlide>
        <h2>Lavori di casa</h2>
        <button mat-fab extended (click)="openCreate()">
          <mat-icon>add</mat-icon> Nuovo
        </button>
      </div>

      <div [@listStagger]="chores().length">
        @for (c of chores(); track c.id) {
          <mat-card class="chore-card">
            <div class="row">
              <div class="icon-wrap"><mat-icon>{{ c.icon }}</mat-icon></div>
              <div class="info">
                <strong>{{ c.name }}</strong>
                <small>ogni {{ c.frequency_days }} giorni ·
                  {{ c.people_per_shift }} {{ c.people_per_shift === 1 ? 'persona' : 'persone' }}</small>
                <div class="people">
                  @for (p of c.participants; track p.id; let i = $index) {
                    <span class="avatar" [style.background]="p.color"
                          [matTooltip]="p.name + ' (turno ' + (i+1) + ')'">
                      {{ p.name.charAt(0).toUpperCase() }}
                    </span>
                  }
                </div>
              </div>
              @if (c.created_by === auth.user()?.id) {
                <button mat-icon-button (click)="remove(c)" aria-label="Elimina">
                  <mat-icon>delete</mat-icon>
                </button>
              }
            </div>

            @if (currentShift(c.id); as s) {
              <div class="turn">
                <mat-icon>schedule</mat-icon>
                <span>
                  Turno attuale:
                  @for (a of s.assignments; track a.id; let last = $last) {
                    <strong [class.done]="a.done">{{ a.user.name }}</strong>@if (!last) {, }
                  }
                  · entro {{ s.period_end | date:'d MMM' }}
                </span>
                @for (a of s.assignments; track a.id) {
                  @if (!a.done && a.user.id !== auth.user()?.id) {
                    <button mat-stroked-button class="remind-btn" (click)="remind(a.id, a.user.name)">
                      <mat-icon>notifications</mat-icon> Ricorda a {{ a.user.name }}
                    </button>
                  }
                }
              </div>
            }
          </mat-card>
        } @empty {
          <mat-card class="empty" @fadeSlide>
            <mat-icon>add_task</mat-icon>
            <p>Nessun lavoro ancora. Creane uno e scegli chi partecipa alla rotazione!</p>
          </mat-card>
        }
      </div>
    </div>
  `,
  styles: [`
    .head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px;
      h2 { font-weight: 500; margin: 0; }
      button { border-radius: 18px; } }
    .chore-card { margin-bottom: 12px; padding: 16px; }
    .row { display: flex; align-items: flex-start; gap: 14px; }
    .icon-wrap { width: 48px; height: 48px; border-radius: 16px; display: grid;
      place-items: center; background: var(--mat-sys-primary-container);
      color: var(--mat-sys-on-primary-container); flex-shrink: 0; }
    .info { flex: 1; display: flex; flex-direction: column;
      small { color: var(--mat-sys-on-surface-variant); } }
    .people { display: flex; gap: 4px; margin-top: 8px; flex-wrap: wrap; }
    .avatar { width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center;
      color: #fff; font-size: 13px; font-weight: 600; }
    .turn { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-top: 14px;
      padding: 10px 12px; border-radius: 14px; font-size: 14px;
      background: color-mix(in srgb, var(--mat-sys-primary-container) 35%, transparent);
      mat-icon { color: var(--mat-sys-primary); font-size: 16px; width: 16px; height: 16px; }
      .done { text-decoration: line-through; opacity: .6; }
      .remind-btn { border-radius: 16px; height: 34px; font-size: 13px; } }
    .empty { padding: 32px; text-align: center; color: var(--mat-sys-on-surface-variant);
      mat-icon { color: var(--mat-sys-primary); } }
  `],
})
export class ChoresPage implements OnInit {
  chores = signal<Chore[]>([]);
  shifts = signal<Shift[]>([]);
  house: House | null = null;

  constructor(private api: ApiService, public auth: AuthService,
              private dialog: MatDialog, private snack: MatSnackBar) {}

  ngOnInit() {
    this.api.getHouse().subscribe(h => this.house = h);
    this.load();
  }

  load() {
    const today = todayIso();
    forkJoin({
      chores: this.api.getChores(),
      shifts: this.api.calendar(today, today),
    }).subscribe(({ chores, shifts }) => {
      this.chores.set(chores);
      this.shifts.set(shifts);
    });
  }

  currentShift(choreId: number): Shift | undefined {
    return this.shifts().find(s => s.chore_id === choreId);
  }

  openCreate() {
    if (!this.house) return;
    this.dialog.open(ChoreDialogComponent, { data: { members: this.house.members } })
      .afterClosed().subscribe(body => {
        if (!body) return;
        this.api.createChore(body).subscribe({
          next: () => { this.snack.open('Lavoro creato!', 'OK', { duration: 3000 }); this.load(); },
          error: (e) => this.snack.open(e.error?.detail || 'Errore', 'OK', { duration: 3000 }),
        });
      });
  }

  remove(c: Chore) {
    if (!confirm(`Eliminare "${c.name}" e tutti i suoi turni?`)) return;
    this.api.deleteChore(c.id).subscribe(() => this.load());
  }

  remind(assignmentId: number, name: string) {
    this.api.remind(assignmentId).subscribe({
      next: () => this.snack.open(`Promemoria inviato a ${name}`, 'OK', { duration: 3000 }),
      error: (e) => this.snack.open(e.error?.detail || 'Errore', 'OK', { duration: 3000 }),
    });
  }
}
