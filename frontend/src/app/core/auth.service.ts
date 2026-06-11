import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { User } from './models';

const TOKEN_KEY = 'casa_token';
const USER_KEY = 'casa_user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  user = signal<User | null>(this.loadUser());

  constructor(private http: HttpClient, private router: Router) {}

  private loadUser(): User | null {
    try { return JSON.parse(localStorage.getItem(USER_KEY) || 'null'); }
    catch { return null; }
  }

  get token(): string | null { return localStorage.getItem(TOKEN_KEY); }
  get isLoggedIn(): boolean { return !!this.token; }

  private store(res: { access_token: string; user: User }) {
    localStorage.setItem(TOKEN_KEY, res.access_token);
    localStorage.setItem(USER_KEY, JSON.stringify(res.user));
    this.user.set(res.user);
  }

  register(email: string, password: string, name: string) {
    return this.http.post<{ access_token: string; user: User }>('/api/auth/register',
      { email, password, name }).pipe(tap(r => this.store(r)));
  }

  login(email: string, password: string) {
    return this.http.post<{ access_token: string; user: User }>('/api/auth/login',
      { email, password }).pipe(tap(r => this.store(r)));
  }

  refreshMe() {
    return this.http.get<User>('/api/auth/me').pipe(tap(u => {
      localStorage.setItem(USER_KEY, JSON.stringify(u));
      this.user.set(u);
    }));
  }

  logout() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    this.user.set(null);
    this.router.navigateByUrl('/auth');
  }
}
