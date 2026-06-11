import { Component, OnInit, signal, computed } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTabsModule } from '@angular/material/tabs';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { Balance, Expense, House } from '../../core/models';
import { listStagger, fadeSlide } from '../../shared/animations';
import { ExpenseDialogComponent } from './expense-dialog.component';

@Component({
  selector: 'app-expenses',
  standalone: true,
  imports: [DatePipe, MatCardModule, MatButtonModule, MatIconModule, MatTabsModule,
    MatExpansionModule],
  animations: [listStagger, fadeSlide],
  template: `
    <div class="page">
      <div class="head" @fadeSlide>
        <h2>Spese di casa</h2>
        <button mat-fab extended (click)="openCreate()">
          <mat-icon>add</mat-icon> Aggiungi
        </button>
      </div>

      @if (unpaidBills().length) {
        <h3 class="section" @fadeSlide><mat-icon>receipt_long</mat-icon> Bollette da pagare</h3>
        <div [@listStagger]="unpaidBills().length">
          @for (b of unpaidBills(); track b.id) {
            <mat-card class="bill-card">
              <div class="row">
                <div class="icon-wrap warn"><mat-icon>bolt</mat-icon></div>
                <div class="info">
                  <strong>{{ b.title }}</strong>
                  <small>@if (b.due_date) { scade il {{ b.due_date | date:'d MMM' }} }</small>
                </div>
                <span class="amount">{{ b.amount }} €</span>
              </div>
              <button mat-flat-button (click)="pay(b)">
                <mat-icon>check</mat-icon> L'ho pagata
              </button>
            </mat-card>
          }
        </div>
      }

      <mat-tab-group animationDuration="250ms" mat-stretch-tabs>
        <mat-tab label="Movimenti">
          <div class="tab-body" [@listStagger]="expenses().length">
            @for (e of expenses(); track e.id) {
              <mat-expansion-panel class="exp-panel">
                <mat-expansion-panel-header>
                  <mat-panel-title class="exp-title">
                    <mat-icon [class.warn-c]="e.category === 'bolletta'">
                      {{ e.category === 'bolletta' ? 'receipt_long' : 'shopping_bag' }}
                    </mat-icon>
                    <span class="t">{{ e.title }}</span>
                    <span class="amount">{{ e.amount }} €</span>
                  </mat-panel-title>
                </mat-expansion-panel-header>
                <p class="meta">
                  {{ e.date | date:'d MMMM yyyy' }}
                  @if (e.paid_by) { · pagata da <strong>{{ e.paid_by.name }}</strong> }
                  @if (!e.is_paid) { · <span class="warn-c">da pagare</span> }
                </p>
                @for (s of e.splits; track s.id) {
                  <div class="split">
                    <span class="avatar" [style.background]="s.user.color">
                      {{ s.user.name.charAt(0).toUpperCase() }}
                    </span>
                    <span class="sname">{{ s.user.name }}</span>
                    <span class="samount">{{ s.amount }} €</span>
                    @if (s.settled) {
                      <mat-icon class="ok">check_circle</mat-icon>
                    } @else if (canSettle(e, s.user.id)) {
                      <button mat-stroked-button (click)="settle(s.id)">Salda</button>
                    } @else {
                      <span class="pending">da saldare</span>
                    }
                  </div>
                }
                @if (e.created_by === auth.user()?.id) {
                  <button mat-button class="del" (click)="remove(e)">
                    <mat-icon>delete</mat-icon> Elimina
                  </button>
                }
              </mat-expansion-panel>
            } @empty {
              <div class="empty">
                <mat-icon>savings</mat-icon>
                <p>Nessuna spesa registrata</p>
              </div>
            }
          </div>
        </mat-tab>

        <mat-tab label="Bilanci">
          <div class="tab-body" [@listStagger]="balances().length">
            @for (b of balances(); track b.from_user.id + '-' + b.to_user.id) {
              <mat-card class="bal-card">
                <span class="avatar" [style.background]="b.from_user.color">
                  {{ b.from_user.name.charAt(0).toUpperCase() }}
                </span>
                <span class="who">
                  <strong>{{ b.from_user.name }}</strong> deve a
                  <strong>{{ b.to_user.name }}</strong>
                </span>
                <span class="amount owe">{{ b.amount }} €</span>
              </mat-card>
            } @empty {
              <div class="empty">
                <mat-icon>balance</mat-icon>
                <p>Tutti in pari! 🎉</p>
              </div>
            }
          </div>
        </mat-tab>
      </mat-tab-group>
    </div>
  `,
  styles: [`
    .head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px;
      h2 { font-weight: 500; margin: 0; }
      button { border-radius: 18px; } }
    .section { display: flex; align-items: center; gap: 8px; font-weight: 500;
      margin: 8px 0 12px; color: var(--mat-sys-on-surface-variant);
      mat-icon { color: var(--mat-sys-error); } }
    .bill-card { margin-bottom: 12px; padding: 16px;
      border-left: 4px solid var(--mat-sys-error);
      button { margin-top: 12px; border-radius: 20px; } }
    .row { display: flex; align-items: center; gap: 12px; }
    .icon-wrap { width: 44px; height: 44px; border-radius: 14px; display: grid;
      place-items: center; background: var(--mat-sys-primary-container);
      color: var(--mat-sys-on-primary-container);
      &.warn { background: var(--mat-sys-error-container); color: var(--mat-sys-on-error-container); } }
    .info { flex: 1; display: flex; flex-direction: column;
      small { color: var(--mat-sys-on-surface-variant); } }
    .amount { font-weight: 700; font-size: 16px; }
    .amount.owe { color: var(--mat-sys-error); }
    .tab-body { padding: 16px 0; }
    .exp-panel { margin-bottom: 8px; border-radius: 16px !important;
      &::before { display: none; } }
    .exp-title { display: flex; align-items: center; gap: 10px; width: 100%;
      mat-icon { color: var(--mat-sys-primary); }
      .t { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; } }
    .warn-c { color: var(--mat-sys-error) !important; }
    .meta { color: var(--mat-sys-on-surface-variant); font-size: 14px; margin-top: 0; }
    .split { display: flex; align-items: center; gap: 10px; padding: 6px 0;
      .sname { flex: 1; }
      .samount { font-weight: 600; }
      .ok { color: var(--mat-sys-primary); font-size: 16px; width: 16px; height: 16px; }
      .pending { font-size: 12px; color: var(--mat-sys-on-surface-variant); }
      button { height: 32px; font-size: 13px; border-radius: 14px; } }
    .avatar { width: 30px; height: 30px; border-radius: 50%; display: grid;
      place-items: center; color: #fff; font-size: 13px; font-weight: 600; flex-shrink: 0; }
    .del { color: var(--mat-sys-error); margin-top: 8px; }
    .bal-card { display: flex; align-items: center; gap: 12px; padding: 14px 16px;
      margin-bottom: 10px;
      .who { flex: 1; } }
    .empty { padding: 40px 16px; text-align: center; color: var(--mat-sys-on-surface-variant);
      mat-icon { color: var(--mat-sys-primary); } }
  `],
})
export class ExpensesPage implements OnInit {
  expenses = signal<Expense[]>([]);
  balances = signal<Balance[]>([]);
  house: House | null = null;

  unpaidBills = computed(() => this.expenses().filter(e => !e.is_paid));

  constructor(private api: ApiService, public auth: AuthService,
              private dialog: MatDialog, private snack: MatSnackBar) {}

  ngOnInit() {
    this.api.getHouse().subscribe(h => this.house = h);
    this.load();
  }

  load() {
    this.api.expenses().subscribe(e => this.expenses.set(e));
    this.api.balances().subscribe(b => this.balances.set(b));
  }

  canSettle(e: Expense, splitUserId: number): boolean {
    const me = this.auth.user()?.id;
    return !!e.paid_by && (me === splitUserId || me === e.paid_by.id);
  }

  openCreate() {
    if (!this.house) return;
    this.dialog.open(ExpenseDialogComponent, { data: { members: this.house.members } })
      .afterClosed().subscribe(body => {
        if (!body) return;
        this.api.createExpense(body).subscribe({
          next: () => { this.snack.open('Aggiunta!', 'OK', { duration: 2500 }); this.load(); },
          error: (e) => this.snack.open(e.error?.detail || 'Errore', 'OK', { duration: 3000 }),
        });
      });
  }

  pay(e: Expense) {
    this.api.payBill(e.id).subscribe(() => {
      this.snack.open('Bolletta segnata come pagata', 'OK', { duration: 3000 });
      this.load();
    });
  }

  settle(splitId: number) {
    this.api.settleSplit(splitId).subscribe(() => this.load());
  }

  remove(e: Expense) {
    if (!confirm(`Eliminare "${e.title}"?`)) return;
    this.api.deleteExpense(e.id).subscribe(() => this.load());
  }
}
