import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { fadeSlide, scaleIn } from '../../shared/animations';

@Component({
  selector: 'app-house-setup',
  standalone: true,
  imports: [FormsModule, MatCardModule, MatButtonModule, MatIconModule,
    MatFormFieldModule, MatInputModule],
  animations: [fadeSlide, scaleIn],
  template: `
    <div class="wrap">
      <h1 @fadeSlide>Ciao {{ auth.user()?.name }} 👋</h1>
      <p class="subtitle" @fadeSlide>Per iniziare, crea una casa o unisciti a una esistente</p>

      @if (!mode()) {
        <div class="choices" @fadeSlide>
          <mat-card class="choice" (click)="mode.set('create')" @scaleIn>
            <mat-icon>add_home</mat-icon>
            <h2>Crea casa</h2>
            <p>Ottieni un codice da condividere con i tuoi coinquilini</p>
          </mat-card>
          <mat-card class="choice" (click)="mode.set('join')" @scaleIn>
            <mat-icon>meeting_room</mat-icon>
            <h2>Partecipa</h2>
            <p>Inserisci il codice di 6 caratteri della tua casa</p>
          </mat-card>
        </div>
      } @else if (mode() === 'create') {
        <mat-card class="form-card" @fadeSlide>
          <mat-form-field appearance="outline">
            <mat-label>Nome della casa</mat-label>
            <input matInput [(ngModel)]="houseName" placeholder="Es. Casa Figghiozzi">
            <mat-icon matSuffix>home</mat-icon>
          </mat-form-field>
          <button mat-flat-button (click)="create()" [disabled]="!houseName.trim()">Crea casa</button>
          <button mat-button (click)="mode.set(null)">Indietro</button>
        </mat-card>
      } @else {
        <mat-card class="form-card" @fadeSlide>
          <mat-form-field appearance="outline">
            <mat-label>Codice casa</mat-label>
            <input matInput [(ngModel)]="code" maxlength="6" class="code-input"
                   placeholder="ABC123" (ngModelChange)="code = code.toUpperCase()">
            <mat-icon matSuffix>key</mat-icon>
          </mat-form-field>
          <button mat-flat-button (click)="join()" [disabled]="code.length !== 6">Partecipa</button>
          <button mat-button (click)="mode.set(null)">Indietro</button>
        </mat-card>
      }

      <button mat-button class="logout" (click)="auth.logout()">
        <mat-icon>logout</mat-icon> Esci
      </button>
    </div>
  `,
  styles: [`
    .wrap {
      min-height: 100dvh; display: flex; flex-direction: column; align-items: center;
      justify-content: center; padding: 24px 16px;
    }
    h1 { font-weight: 500; margin: 0; }
    .subtitle { color: var(--mat-sys-on-surface-variant); margin: 8px 0 24px; text-align: center; }
    .choices { display: flex; gap: 16px; flex-wrap: wrap; justify-content: center; width: 100%; max-width: 560px; }
    .choice {
      flex: 1 1 220px; padding: 28px 20px; text-align: center; cursor: pointer;
      transition: transform .2s, box-shadow .2s;
      &:hover, &:active { transform: translateY(-4px) scale(1.02);
        box-shadow: 0 12px 28px color-mix(in srgb, var(--mat-sys-primary) 25%, transparent); }
      mat-icon { font-size: 32px; width: 32px; height: 32px; color: var(--mat-sys-primary); }
      h2 { margin: 12px 0 4px; font-weight: 500; }
      p { margin: 0; color: var(--mat-sys-on-surface-variant); font-size: 14px; }
    }
    .form-card { width: 100%; max-width: 420px; padding: 24px; display: flex;
      flex-direction: column; gap: 8px; }
    .code-input { letter-spacing: 6px; font-size: 20px; text-transform: uppercase; }
    button[mat-flat-button] { height: 48px; border-radius: 24px; }
    .logout { margin-top: 32px; color: var(--mat-sys-on-surface-variant); }
  `],
})
export class HouseSetupPage {
  mode = signal<'create' | 'join' | null>(null);
  houseName = '';
  code = '';

  constructor(public auth: AuthService, private api: ApiService,
              private router: Router, private snack: MatSnackBar) {}

  private done(code?: string) {
    this.auth.refreshMe().subscribe(() => {
      if (code) this.snack.open(`Casa creata! Codice: ${code}`, 'OK', { duration: 8000 });
      this.router.navigateByUrl('/app');
    });
  }

  create() {
    this.api.createHouse(this.houseName.trim()).subscribe({
      next: (h) => this.done(h.code),
      error: (e) => this.snack.open(e.error?.detail || 'Errore', 'OK', { duration: 3000 }),
    });
  }

  join() {
    this.api.joinHouse(this.code).subscribe({
      next: () => this.done(),
      error: (e) => this.snack.open(e.error?.detail || 'Codice non valido', 'OK', { duration: 3000 }),
    });
  }
}
