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
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { User } from '../../core/models';

@Component({
  selector: 'app-expense-dialog',
  standalone: true,
  imports: [FormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatSelectModule,
    MatButtonModule, MatIconModule, MatDatepickerModule, MatChipsModule, MatSlideToggleModule],
  template: `
    <h2 mat-dialog-title>Nuova {{ category === 'bolletta' ? 'bolletta' : 'spesa' }}</h2>
    <mat-dialog-content class="content">
      <mat-form-field appearance="outline">
        <mat-label>Descrizione</mat-label>
        <input matInput [(ngModel)]="title" placeholder="Es. Spesa al supermercato">
      </mat-form-field>

      <div class="row2">
        <mat-form-field appearance="outline">
          <mat-label>Importo</mat-label>
          <input matInput type="number" step="0.01" min="0.01" [(ngModel)]="amount">
          <span matSuffix>€</span>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Categoria</mat-label>
          <mat-select [(ngModel)]="category">
            <mat-option value="spesa">Spesa</mat-option>
            <mat-option value="bolletta">Bolletta</mat-option>
            <mat-option value="altro">Altro</mat-option>
          </mat-select>
        </mat-form-field>
      </div>

      <mat-form-field appearance="outline">
        <mat-label>Data</mat-label>
        <input matInput [matDatepicker]="dp" [(ngModel)]="date">
        <mat-datepicker-toggle matSuffix [for]="dp"/>
        <mat-datepicker #dp/>
      </mat-form-field>

      @if (category === 'bolletta') {
        <mat-form-field appearance="outline">
          <mat-label>Scadenza</mat-label>
          <input matInput [matDatepicker]="dp2" [(ngModel)]="dueDate">
          <mat-datepicker-toggle matSuffix [for]="dp2"/>
          <mat-datepicker #dp2/>
        </mat-form-field>
        <mat-slide-toggle [(ngModel)]="isPaid">L'ho già pagata io</mat-slide-toggle>
      }

      <p class="label">Divisa tra:</p>
      <mat-chip-listbox multiple>
        @for (m of data.members; track m.id) {
          <mat-chip-option [selected]="splitIds.includes(m.id)"
                           (selectionChange)="toggle(m.id, $event.selected)">
            {{ m.name }}
          </mat-chip-option>
        }
      </mat-chip-listbox>
      @if (splitIds.length && amount > 0) {
        <p class="share">≈ {{ (amount / splitIds.length).toFixed(2) }} € a testa</p>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Annulla</button>
      <button mat-flat-button [disabled]="!valid" (click)="save()">Aggiungi</button>
    </mat-dialog-actions>
  `,
  styles: [`
    .content { display: flex; flex-direction: column; padding-top: 8px; min-width: min(420px, 80vw); }
    .row2 { display: flex; gap: 12px; mat-form-field { flex: 1; } }
    .label { margin: 8px 0; font-size: 14px; color: var(--mat-sys-on-surface-variant); }
    .share { color: var(--mat-sys-primary); font-weight: 600; margin: 8px 0 0; }
    mat-slide-toggle { margin-bottom: 12px; }
  `],
})
export class ExpenseDialogComponent {
  title = '';
  amount = 0;
  category = 'spesa';
  date: Date = new Date();
  dueDate: Date | null = null;
  isPaid = false;
  splitIds: number[] = [];

  constructor(private ref: MatDialogRef<ExpenseDialogComponent>,
              @Inject(MAT_DIALOG_DATA) public data: { members: User[] }) {
    this.splitIds = data.members.map(m => m.id);
  }

  toggle(id: number, selected: boolean) {
    if (selected && !this.splitIds.includes(id)) this.splitIds.push(id);
    if (!selected) this.splitIds = this.splitIds.filter(x => x !== id);
  }

  get valid() {
    return this.title.trim() && this.amount > 0 && this.splitIds.length > 0;
  }

  save() {
    const iso = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    this.ref.close({
      title: this.title.trim(),
      amount: this.amount,
      category: this.category,
      date: iso(this.date),
      due_date: this.category === 'bolletta' && this.dueDate ? iso(this.dueDate) : null,
      is_paid: this.category === 'bolletta' ? this.isPaid : true,
      notes: '',
      split_user_ids: this.splitIds,
    });
  }
}
