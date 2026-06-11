import { Component, Inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { User } from '../../core/models';

export const CHORE_ICONS = [
  { v: 'cleaning_services', l: 'Pulizie' }, { v: 'kitchen', l: 'Cucina' },
  { v: 'bathtub', l: 'Bagno' }, { v: 'delete', l: 'Spazzatura' },
  { v: 'local_laundry_service', l: 'Bucato' }, { v: 'yard', l: 'Giardino' },
  { v: 'shopping_cart', l: 'Spesa' }, { v: 'pets', l: 'Animali' },
  { v: 'mop', l: 'Pavimenti' }, { v: 'countertops', l: 'Superfici' },
];

@Component({
  selector: 'app-chore-dialog',
  standalone: true,
  imports: [FormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatSelectModule,
    MatButtonModule, MatIconModule, MatDatepickerModule, MatChipsModule],
  template: `
    <h2 mat-dialog-title>Nuovo lavoro</h2>
    <mat-dialog-content class="content">
      <mat-form-field appearance="outline">
        <mat-label>Nome (es. Pulire bagno)</mat-label>
        <input matInput [(ngModel)]="name" required>
      </mat-form-field>

      <mat-form-field appearance="outline">
        <mat-label>Icona</mat-label>
        <mat-select [(ngModel)]="icon">
          @for (i of icons; track i.v) {
            <mat-option [value]="i.v">
              <mat-icon>{{ i.v }}</mat-icon> {{ i.l }}
            </mat-option>
          }
        </mat-select>
      </mat-form-field>

      <div class="row2">
        <mat-form-field appearance="outline">
          <mat-label>Ogni quanti giorni</mat-label>
          <input matInput type="number" min="1" [(ngModel)]="frequencyDays">
          <span matSuffix>gg</span>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Persone per turno</mat-label>
          <input matInput type="number" min="1" [max]="participantIds.length || 1"
                 [(ngModel)]="peoplePerShift">
        </mat-form-field>
      </div>

      <mat-form-field appearance="outline">
        <mat-label>Data di inizio</mat-label>
        <input matInput [matDatepicker]="dp" [(ngModel)]="startDate">
        <mat-datepicker-toggle matSuffix [for]="dp"/>
        <mat-datepicker #dp/>
      </mat-form-field>

      <p class="label">Chi partecipa alla rotazione? (l'ordine di selezione è l'ordine dei turni)</p>
      <mat-chip-listbox multiple>
        @for (m of data.members; track m.id) {
          <mat-chip-option [selected]="participantIds.includes(m.id)"
                           (selectionChange)="toggle(m.id, $event.selected)">
            {{ m.name }}
            @if (participantIds.includes(m.id)) {
              <span class="order">{{ participantIds.indexOf(m.id) + 1 }}</span>
            }
          </mat-chip-option>
        }
      </mat-chip-listbox>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Annulla</button>
      <button mat-flat-button [disabled]="!valid" (click)="save()">Crea</button>
    </mat-dialog-actions>
  `,
  styles: [`
    .content { display: flex; flex-direction: column; padding-top: 8px; min-width: min(420px, 80vw); }
    .row2 { display: flex; gap: 12px; mat-form-field { flex: 1; } }
    .label { margin: 4px 0 8px; font-size: 14px; color: var(--mat-sys-on-surface-variant); }
    .order { display: inline-grid; place-items: center; width: 18px; height: 18px;
      margin-left: 6px; border-radius: 50%; background: var(--mat-sys-primary);
      color: var(--mat-sys-on-primary); font-size: 11px; }
  `],
})
export class ChoreDialogComponent {
  icons = CHORE_ICONS;
  name = '';
  icon = 'cleaning_services';
  frequencyDays = 7;
  peoplePerShift = 1;
  startDate: Date = new Date();
  participantIds: number[] = [];

  constructor(private ref: MatDialogRef<ChoreDialogComponent>,
              @Inject(MAT_DIALOG_DATA) public data: { members: User[] }) {}

  toggle(id: number, selected: boolean) {
    if (selected && !this.participantIds.includes(id)) this.participantIds.push(id);
    if (!selected) this.participantIds = this.participantIds.filter(x => x !== id);
  }

  get valid() {
    return this.name.trim() && this.frequencyDays >= 1 && this.participantIds.length >= 1
      && this.peoplePerShift >= 1;
  }

  save() {
    const d = this.startDate;
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    this.ref.close({
      name: this.name.trim(),
      icon: this.icon,
      description: '',
      frequency_days: this.frequencyDays,
      people_per_shift: this.peoplePerShift,
      start_date: iso,
      participant_ids: this.participantIds,
    });
  }
}
