import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';

@Component({
  selector: 'app-poll-dialog',
  standalone: true,
  imports: [FormsModule, MatDialogModule, MatFormFieldModule, MatInputModule,
    MatButtonModule, MatIconModule, MatSlideToggleModule],
  template: `
    <h2 mat-dialog-title>Nuovo sondaggio</h2>
    <mat-dialog-content class="content">
      <mat-slide-toggle [(ngModel)]="isTask">
        Sondaggio attività (&#64;task)
      </mat-slide-toggle>
      <p class="hint">
        @if (isTask) {
          Chi vota "Lo faccio io" riceverà l'attività da fare.
        } @else {
          Sondaggio libero con le opzioni che vuoi.
        }
      </p>

      <mat-form-field appearance="outline">
        <mat-label>{{ isTask ? 'Attività (es. buttare la spazzatura la domenica)' : 'Domanda' }}</mat-label>
        <input matInput [(ngModel)]="question" maxlength="300">
      </mat-form-field>

      @if (!isTask) {
        @for (o of options; track $index) {
          <mat-form-field appearance="outline" class="opt">
            <mat-label>Opzione {{ $index + 1 }}</mat-label>
            <input matInput [(ngModel)]="options[$index]" maxlength="100">
            @if (options.length > 2) {
              <button mat-icon-button matSuffix (click)="options.splice($index, 1)">
                <mat-icon>close</mat-icon>
              </button>
            }
          </mat-form-field>
        }
        @if (options.length < 10) {
          <button mat-button (click)="options.push('')">
            <mat-icon>add</mat-icon> Aggiungi opzione
          </button>
        }
      } @else {
        <div class="fixed-opts">
          <span>💪 Lo faccio io</span>
          <span>🙅 Non posso</span>
        </div>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Annulla</button>
      <button mat-flat-button [disabled]="!valid" (click)="save()">Pubblica</button>
    </mat-dialog-actions>
  `,
  styles: [`
    .content { display: flex; flex-direction: column; padding-top: 8px; min-width: min(420px, 80vw); }
    .hint { color: var(--mat-sys-on-surface-variant); font-size: 13px; margin: 8px 0 16px; }
    .fixed-opts { display: flex; flex-direction: column; gap: 8px;
      span { padding: 10px 14px; border-radius: 14px;
        background: var(--mat-sys-surface-variant); } }
  `],
})
export class PollDialogComponent {
  question = '';
  isTask = false;
  options: string[] = ['', ''];

  constructor(private ref: MatDialogRef<PollDialogComponent>) {}

  get valid() {
    if (!this.question.trim()) return false;
    return this.isTask || this.options.filter(o => o.trim()).length >= 2;
  }

  save() {
    this.ref.close({
      question: this.question.trim(),
      options: this.options.map(o => o.trim()).filter(Boolean),
      is_task: this.isTask,
    });
  }
}
