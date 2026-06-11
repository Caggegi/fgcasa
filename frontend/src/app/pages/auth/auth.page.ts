import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTabsModule } from '@angular/material/tabs';
import { AuthService } from '../../core/auth.service';
import { fadeSlide, scaleIn } from '../../shared/animations';

@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [FormsModule, MatCardModule, MatTabsModule, MatFormFieldModule, MatInputModule,
    MatButtonModule, MatIconModule, MatProgressSpinnerModule],
  animations: [fadeSlide, scaleIn],
  template: `
    <div class="wrap">
      <div class="logo" @scaleIn>
        <mat-icon>home</mat-icon>
      </div>
      <h1 @fadeSlide>Figghiozzi Casa</h1>
      <p class="subtitle" @fadeSlide>Turni, spese e chat per la tua casa</p>

      <mat-card @fadeSlide>
        <mat-tab-group [(selectedIndex)]="tab" animationDuration="300ms" mat-stretch-tabs>
          <mat-tab label="Accedi">
            <form class="form" (ngSubmit)="login()">
              <mat-form-field appearance="outline">
                <mat-label>Email</mat-label>
                <input matInput type="email" name="email" [(ngModel)]="email" required>
                <mat-icon matSuffix>mail</mat-icon>
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Password</mat-label>
                <input matInput [type]="showPw() ? 'text' : 'password'" name="password"
                       [(ngModel)]="password" required>
                <button mat-icon-button matSuffix type="button" (click)="showPw.set(!showPw())">
                  <mat-icon>{{ showPw() ? 'visibility_off' : 'visibility' }}</mat-icon>
                </button>
              </mat-form-field>
              <button mat-flat-button color="primary" [disabled]="loading()">
                @if (loading()) { <mat-spinner diameter="22"/> } @else { Accedi }
              </button>
            </form>
          </mat-tab>
          <mat-tab label="Registrati">
            <form class="form" (ngSubmit)="register()">
              <mat-form-field appearance="outline">
                <mat-label>Nome</mat-label>
                <input matInput name="name" [(ngModel)]="name" required>
                <mat-icon matSuffix>person</mat-icon>
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Email</mat-label>
                <input matInput type="email" name="remail" [(ngModel)]="email" required>
                <mat-icon matSuffix>mail</mat-icon>
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Password (min 6 caratteri)</mat-label>
                <input matInput type="password" name="rpassword" [(ngModel)]="password" required>
                <mat-icon matSuffix>lock</mat-icon>
              </mat-form-field>
              <button mat-flat-button color="primary" [disabled]="loading()">
                @if (loading()) { <mat-spinner diameter="22"/> } @else { Crea account }
              </button>
            </form>
          </mat-tab>
        </mat-tab-group>
      </mat-card>
    </div>
  `,
  styles: [`
    .wrap {
      min-height: 100dvh; display: flex; flex-direction: column; align-items: center;
      justify-content: center; padding: 24px 16px; gap: 4px;
    }
    .logo {
      width: 72px; height: 72px; border-radius: 24px; display: grid; place-items: center;
      background: var(--mat-sys-primary); color: var(--mat-sys-on-primary);
      box-shadow: 0 8px 24px color-mix(in srgb, var(--mat-sys-primary) 40%, transparent);
      mat-icon { font-size: 32px; width: 32px; height: 32px; }
    }
    h1 { margin: 16px 0 0; font-weight: 500; }
    .subtitle { margin: 4px 0 20px; color: var(--mat-sys-on-surface-variant); }
    mat-card { width: 100%; max-width: 420px; padding: 8px; }
    .form { display: flex; flex-direction: column; gap: 4px; padding: 20px 12px 12px; }
    button[mat-flat-button] { height: 48px; border-radius: 24px; font-size: 16px; }
  `],
})
export class AuthPage {
  tab = 0;
  email = '';
  password = '';
  name = '';
  loading = signal(false);
  showPw = signal(false);

  constructor(private auth: AuthService, private router: Router, private snack: MatSnackBar) {
    if (this.auth.isLoggedIn) this.router.navigateByUrl('/app');
  }

  private go() {
    const u = this.auth.user();
    this.router.navigateByUrl(u?.house_id ? '/app' : '/setup');
  }

  login() {
    if (!this.email || !this.password) return;
    this.loading.set(true);
    this.auth.login(this.email, this.password).subscribe({
      next: () => this.go(),
      error: (e) => {
        this.loading.set(false);
        this.snack.open(e.error?.detail || 'Errore di accesso', 'OK', { duration: 3000 });
      },
    });
  }

  register() {
    if (!this.email || !this.password || !this.name) return;
    this.loading.set(true);
    this.auth.register(this.email, this.password, this.name).subscribe({
      next: () => this.go(),
      error: (e) => {
        this.loading.set(false);
        this.snack.open(e.error?.detail || 'Errore di registrazione', 'OK', { duration: 3000 });
      },
    });
  }
}
