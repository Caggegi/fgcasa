import { Component, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ApiService } from '../../core/api.service';
import { Chore, Reminder } from '../../core/models';
import { listStagger, fadeSlide } from '../../shared/animations';

@Component({
  selector: 'app-reminders',
  standalone: true,
  imports: [FormsModule, MatCardModule, MatButtonModule, MatIconModule, MatFormFieldModule,
    MatInputModule, MatSelectModule, MatSlideToggleModule],
  animations: [listStagger, fadeSlide],
  template: `
    <div class="page">
      <h2 @fadeSlide>Promemoria personalizzati</h2>
      <p class="subtitle" @fadeSlide>
        Ricevi un avviso per i tuoi turni quando vuoi tu.
      </p>

      <mat-card class="new-card" @fadeSlide>
        <h3><mat-icon>add_alarm</mat-icon> Nuovo promemoria</h3>
        <mat-form-field appearance="outline">
          <mat-label>Lavoro</mat-label>
          <mat-select [(ngModel)]="choreId">
            <mat-option [value]="null">Tutti i miei lavori</mat-option>
            @for (c of chores(); track c.id) {
              <mat-option [value]="c.id">{{ c.name }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
        <div class="row2">
          <mat-form-field appearance="outline">
            <mat-label>Giorni prima della scadenza</mat-label>
            <input matInput type="number" min="0" max="30" [(ngModel)]="daysBefore">
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Ora</mat-label>
            <input matInput type="time" [(ngModel)]="timeOfDay">
          </mat-form-field>
        </div>
        <mat-form-field appearance="outline">
          <mat-label>Messaggio personalizzato (opzionale)</mat-label>
          <input matInput [(ngModel)]="message" placeholder="Es. Forza, tocca a te!">
        </mat-form-field>
        <button mat-flat-button (click)="create()">Crea promemoria</button>
      </mat-card>

      <div [@listStagger]="items().length">
        @for (r of items(); track r.id) {
          <mat-card class="rem-card">
            <div class="icon-wrap"><mat-icon>alarm</mat-icon></div>
            <div class="info">
              <strong>{{ r.chore_name || 'Tutti i lavori' }}</strong>
              <small>
                {{ r.days_before === 0 ? 'il giorno della scadenza' : r.days_before + ' giorni prima' }}
                alle {{ r.time_of_day }}
              </small>
              @if (r.message) { <small class="msg">"{{ r.message }}"</small> }
            </div>
            <mat-slide-toggle [checked]="r.enabled" (change)="toggle(r, $event.checked)"/>
            <button mat-icon-button (click)="remove(r)" aria-label="Elimina">
              <mat-icon>delete</mat-icon>
            </button>
          </mat-card>
        }
      </div>
    </div>
  `,
  styles: [`
    h2 { font-weight: 500; margin: 8px 0 4px; }
    .subtitle { color: var(--mat-sys-on-surface-variant); margin: 0 0 16px; }
    .new-card { padding: 16px; margin-bottom: 20px; display: flex; flex-direction: column;
      h3 { display: flex; align-items: center; gap: 8px; margin: 0 0 16px; font-weight: 500;
        mat-icon { color: var(--mat-sys-primary); } }
      button { border-radius: 20px; align-self: flex-start; } }
    .row2 { display: flex; gap: 12px; mat-form-field { flex: 1; } }
    .rem-card { display: flex; align-items: center; gap: 12px; padding: 14px; margin-bottom: 8px; }
    .icon-wrap { width: 42px; height: 42px; border-radius: 14px; display: grid; flex-shrink: 0;
      place-items: center; background: var(--mat-sys-primary-container);
      color: var(--mat-sys-on-primary-container); }
    .info { flex: 1; display: flex; flex-direction: column;
      small { color: var(--mat-sys-on-surface-variant); }
      .msg { font-style: italic; } }
  `],
})
export class RemindersPage implements OnInit {
  items = signal<Reminder[]>([]);
  chores = signal<Chore[]>([]);
  choreId: number | null = null;
  daysBefore = 0;
  timeOfDay = '18:00';
  message = '';

  constructor(private api: ApiService, private snack: MatSnackBar) {}

  ngOnInit() {
    this.api.getChores().subscribe(c => this.chores.set(c));
    this.load();
  }

  load() { this.api.reminders().subscribe(r => this.items.set(r)); }

  create() {
    this.api.createReminder({
      chore_id: this.choreId, days_before: this.daysBefore,
      time_of_day: this.timeOfDay, message: this.message, enabled: true,
    }).subscribe({
      next: () => {
        this.snack.open('Promemoria creato!', 'OK', { duration: 2500 });
        this.message = '';
        this.load();
      },
      error: (e) => this.snack.open(e.error?.detail || 'Errore', 'OK', { duration: 3000 }),
    });
  }

  toggle(r: Reminder, enabled: boolean) {
    this.api.updateReminder(r.id, {
      chore_id: r.chore_id, days_before: r.days_before,
      time_of_day: r.time_of_day, message: r.message, enabled,
    }).subscribe(() => this.load());
  }

  remove(r: Reminder) {
    this.api.deleteReminder(r.id).subscribe(() => this.load());
  }
}
