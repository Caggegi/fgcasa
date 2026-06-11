import { Injectable, signal } from '@angular/core';
import { Subject } from 'rxjs';
import { AuthService } from './auth.service';
import { ChatMessage, AppNotification, Poll } from './models';

@Injectable({ providedIn: 'root' })
export class WsService {
  private ws: WebSocket | null = null;
  private reconnectDelay = 1000;
  private shouldRun = false;

  chat$ = new Subject<ChatMessage>();
  poll$ = new Subject<{ isNew: boolean; poll: Poll }>();
  notification$ = new Subject<AppNotification>();
  typing$ = new Subject<{ user_id: number; name: string }>();
  refresh$ = new Subject<string>(); // shift_done | shifts_changed
  connected = signal(false);

  constructor(private auth: AuthService) {}

  connect() {
    if (this.ws && this.ws.readyState <= WebSocket.OPEN) return;
    const token = this.auth.token;
    if (!token) return;
    this.shouldRun = true;
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    this.ws = new WebSocket(`${proto}://${location.host}/ws?token=${token}`);
    this.ws.onopen = () => { this.connected.set(true); this.reconnectDelay = 1000; };
    this.ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        switch (msg.event) {
          case 'chat': this.chat$.next(msg.message); break;
          case 'poll': this.poll$.next({ isNew: true, poll: msg.poll }); break;
          case 'poll_update': this.poll$.next({ isNew: false, poll: msg.poll }); break;
          case 'notification': this.notification$.next(msg.notification); break;
          case 'typing': this.typing$.next(msg); break;
          case 'shift_done':
          case 'shifts_changed': this.refresh$.next(msg.event); break;
        }
      } catch { /* ignore */ }
    };
    this.ws.onclose = () => {
      this.connected.set(false);
      this.ws = null;
      if (this.shouldRun) {
        setTimeout(() => this.connect(), this.reconnectDelay);
        this.reconnectDelay = Math.min(this.reconnectDelay * 2, 15000);
      }
    };
  }

  sendChat(content: string) {
    this.ws?.send(JSON.stringify({ event: 'chat', content }));
  }

  sendTyping() {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ event: 'typing' }));
    }
  }

  disconnect() {
    this.shouldRun = false;
    this.ws?.close();
    this.ws = null;
  }
}
