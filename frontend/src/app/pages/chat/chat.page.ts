import {
  AfterViewChecked, Component, ElementRef, OnDestroy, OnInit, ViewChild, signal, computed
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Subscription } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { WsService } from '../../core/ws.service';
import { ChatMessage, Poll } from '../../core/models';
import { fadeSlide } from '../../shared/animations';
import { PollDialogComponent } from './poll-dialog.component';

type Item = { kind: 'msg'; key: string; at: string; msg: ChatMessage }
          | { kind: 'poll'; key: string; at: string; poll: Poll };

@Component({
  selector: 'app-chat',
  standalone: true,
  imports: [DatePipe, FormsModule, MatFormFieldModule, MatInputModule, MatButtonModule,
    MatIconModule, MatMenuModule, MatTooltipModule],
  animations: [fadeSlide],
  template: `
    <div class="chat-wrap">
      <div class="messages" #scroller>
        @if (hasMore()) {
          <button mat-button class="more" (click)="loadMore()">Carica precedenti</button>
        }
        @for (it of timeline(); track it.key; let i = $index) {
          @if (showDate(i)) {
            <div class="date-sep">{{ it.at + 'Z' | date:'EEEE d MMMM' }}</div>
          }
          @if (it.kind === 'msg') {
            <div class="msg" [class.mine]="it.msg.user.id === auth.user()?.id" @fadeSlide>
              @if (it.msg.user.id !== auth.user()?.id) {
                <span class="avatar" [style.background]="it.msg.user.color">
                  {{ it.msg.user.name.charAt(0).toUpperCase() }}
                </span>
              }
              <div class="bubble" [class.has-media]="it.msg.attachment">
                @if (it.msg.user.id !== auth.user()?.id) {
                  <small class="author" [style.color]="it.msg.user.color">{{ it.msg.user.name }}</small>
                }
                @if (it.msg.attachment; as att) {
                  @switch (att.kind) {
                    @case ('image') {
                      <a [href]="att.url" target="_blank">
                        <img [src]="att.url" alt="foto" loading="lazy">
                      </a>
                    }
                    @case ('video') { <video [src]="att.url" controls preload="metadata"></video> }
                    @case ('audio') {
                      <div class="voice">
                        <mat-icon>mic</mat-icon>
                        <audio [src]="att.url" controls preload="metadata"></audio>
                      </div>
                    }
                  }
                }
                @if (it.msg.content) { <span class="text">{{ it.msg.content }}</span> }
                <small class="time">{{ it.msg.created_at + 'Z' | date:'HH:mm' }}</small>
              </div>
            </div>
          } @else {
            <div class="poll-card" @fadeSlide>
              <div class="poll-head">
                <mat-icon>{{ it.poll.is_task ? 'assignment_turned_in' : 'ballot' }}</mat-icon>
                <div>
                  <small>{{ it.poll.creator.name }} ·
                    {{ it.poll.is_task ? 'attività @task' : 'sondaggio' }}</small>
                  <strong>{{ it.poll.question }}</strong>
                </div>
              </div>
              @for (o of it.poll.options; track o.id) {
                <button class="poll-opt" [class.voted]="iVoted(o.voters)"
                        (click)="vote(it.poll, o.id)">
                  <span class="opt-text">{{ o.text }}</span>
                  <span class="voters">
                    @for (v of o.voters; track v.id) {
                      <span class="mini-avatar" [style.background]="v.color"
                            [matTooltip]="v.name">{{ v.name.charAt(0).toUpperCase() }}</span>
                    }
                  </span>
                  <span class="count">{{ o.voters.length }}</span>
                  @if (iVoted(o.voters)) { <mat-icon class="my-check">check_circle</mat-icon> }
                </button>
              }
              <small class="poll-time">{{ it.poll.created_at + 'Z' | date:'HH:mm' }}</small>
            </div>
          }
        } @empty {
          <div class="empty">
            <mat-icon>forum</mat-icon>
            <p>Nessun messaggio. Rompi il ghiaccio!</p>
          </div>
        }
        @if (typing()) {
          <div class="typing">{{ typing() }} sta scrivendo<span class="dots">...</span></div>
        }
      </div>

      <form class="composer" (ngSubmit)="send()">
        <button mat-icon-button type="button" [matMenuTriggerFor]="attachMenu"
                [disabled]="uploading()" aria-label="Allega">
          <mat-icon>add_circle</mat-icon>
        </button>
        <mat-menu #attachMenu="matMenu">
          <button mat-menu-item type="button" (click)="fileInput.click()">
            <mat-icon>photo_camera</mat-icon> Foto o video
          </button>
          <button mat-menu-item type="button" (click)="openPoll()">
            <mat-icon>ballot</mat-icon> Sondaggio o attività &#64;task
          </button>
        </mat-menu>
        <input #fileInput type="file" accept="image/*,video/*" hidden
               (change)="onFile($event)">

        <mat-form-field appearance="outline" subscriptSizing="dynamic" class="field">
          <input matInput [(ngModel)]="draft" name="draft"
                 [placeholder]="uploading() ? 'Invio in corso…' : recording() ? 'Sto registrando…' : 'Scrivi… (@task per proporre un\\'attività)'"
                 [disabled]="uploading() || recording()"
                 autocomplete="off" (input)="onTyping()">
        </mat-form-field>

        @if (draft.trim()) {
          <button mat-fab type="submit" aria-label="Invia">
            <mat-icon>send</mat-icon>
          </button>
        } @else {
          <button mat-fab type="button" [class.recording]="recording()"
                  (click)="toggleRecord()" [disabled]="uploading()"
                  [attr.aria-label]="recording() ? 'Ferma e invia' : 'Messaggio vocale'">
            <mat-icon>{{ recording() ? 'stop' : 'mic' }}</mat-icon>
          </button>
        }
      </form>
    </div>
  `,
  styles: [`
    .chat-wrap { display: flex; flex-direction: column;
      height: calc(100dvh - 64px - 72px - env(safe-area-inset-bottom));
      max-width: 760px; margin: 0 auto; }
    .messages { flex: 1; overflow-y: auto; padding: 16px 12px; display: flex;
      flex-direction: column; gap: 6px; }
    .more { align-self: center; }
    .date-sep { align-self: center; font-size: 12px; padding: 4px 14px; margin: 10px 0 4px;
      border-radius: 12px; background: var(--mat-sys-surface-variant);
      color: var(--mat-sys-on-surface-variant); text-transform: capitalize; }
    .msg { display: flex; align-items: flex-end; gap: 8px; max-width: 85%; }
    .msg.mine { align-self: flex-end; flex-direction: row-reverse; }
    .avatar { width: 30px; height: 30px; border-radius: 50%; display: grid;
      place-items: center; color: #fff; font-size: 13px; font-weight: 600; flex-shrink: 0; }
    .bubble { padding: 8px 12px; border-radius: 18px 18px 18px 4px;
      background: var(--mat-sys-surface); box-shadow: 0 1px 3px rgba(0,0,0,.08);
      display: flex; flex-direction: column;
      .author { font-weight: 600; font-size: 12px; }
      .text { white-space: pre-wrap; word-break: break-word; }
      .time { align-self: flex-end; font-size: 10px; margin-top: 2px;
        color: var(--mat-sys-on-surface-variant); }
      img, video { max-width: min(280px, 60vw); border-radius: 12px; margin: 4px 0; display: block; }
      .voice { display: flex; align-items: center; gap: 6px; margin: 4px 0;
        mat-icon { color: var(--mat-sys-primary); font-size: 24px; width: 24px; height: 24px; }
        audio { max-width: min(240px, 55vw); height: 40px; } } }
    .msg.mine .bubble { border-radius: 18px 18px 4px 18px;
      background: var(--mat-sys-primary-container); color: var(--mat-sys-on-primary-container); }
    .poll-card { align-self: center; width: min(420px, 92%); padding: 14px; margin: 6px 0;
      border-radius: 18px; background: var(--mat-sys-surface);
      border: 1.5px solid color-mix(in srgb, var(--mat-sys-primary) 35%, transparent);
      box-shadow: 0 2px 8px rgba(0,0,0,.06); display: flex; flex-direction: column; gap: 8px; }
    .poll-head { display: flex; gap: 10px; align-items: flex-start;
      mat-icon { color: var(--mat-sys-primary); font-size: 24px; width: 24px; height: 24px; }
      div { display: flex; flex-direction: column; }
      small { color: var(--mat-sys-on-surface-variant); font-size: 12px; } }
    .poll-opt { display: flex; align-items: center; gap: 8px; width: 100%;
      padding: 10px 12px; border-radius: 14px; border: 1px solid var(--mat-sys-outline-variant);
      background: transparent; cursor: pointer; font: inherit; text-align: left;
      transition: background .15s, transform .1s;
      &:active { transform: scale(.98); }
      &:hover { background: color-mix(in srgb, var(--mat-sys-primary) 8%, transparent); }
      &.voted { background: var(--mat-sys-primary-container);
        border-color: var(--mat-sys-primary); font-weight: 600; }
      .opt-text { flex: 1; }
      .count { font-weight: 700; color: var(--mat-sys-primary); }
      .my-check { color: var(--mat-sys-primary); font-size: 16px; width: 16px; height: 16px; } }
    .voters { display: flex; }
    .mini-avatar { width: 20px; height: 20px; border-radius: 50%; display: grid;
      place-items: center; color: #fff; font-size: 10px; font-weight: 700;
      margin-left: -6px; border: 1.5px solid var(--mat-sys-surface); }
    .poll-time { align-self: flex-end; font-size: 10px;
      color: var(--mat-sys-on-surface-variant); }
    .typing { font-size: 12px; color: var(--mat-sys-on-surface-variant); padding: 4px 8px;
      .dots { animation: fade-in 1s ease infinite alternate; } }
    .composer { display: flex; gap: 8px; align-items: center;
      padding: 8px 12px calc(8px + 72px + env(safe-area-inset-bottom));
      .field { flex: 1; }
      button mat-icon { font-size: 24px; width: 24px; height: 24px; }
      button[mat-fab] { flex-shrink: 0; transition: transform .15s;
        &:active { transform: scale(.9); }
        &.recording { background: var(--mat-sys-error) !important;
          color: var(--mat-sys-on-error) !important;
          animation: pulse-soft 1.2s ease-in-out infinite; } } }
    .empty { margin: auto; text-align: center; color: var(--mat-sys-on-surface-variant);
      mat-icon { color: var(--mat-sys-primary); } }
  `],
})
export class ChatPage implements OnInit, AfterViewChecked, OnDestroy {
  @ViewChild('scroller') scroller!: ElementRef<HTMLDivElement>;
  messages = signal<ChatMessage[]>([]);
  polls = signal<Poll[]>([]);
  hasMore = signal(false);
  typing = signal<string>('');
  uploading = signal(false);
  recording = signal(false);
  draft = '';

  timeline = computed<Item[]>(() => {
    const items: Item[] = [
      ...this.messages().map(m => ({ kind: 'msg' as const, key: 'm' + m.id, at: m.created_at, msg: m })),
      ...this.polls().map(p => ({ kind: 'poll' as const, key: 'p' + p.id, at: p.created_at, poll: p })),
    ];
    return items.sort((a, b) => a.at.localeCompare(b.at));
  });

  private subs: Subscription[] = [];
  private shouldScroll = false;
  private lastTyping = 0;
  private typingTimer: ReturnType<typeof setTimeout> | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];

  constructor(private api: ApiService, public auth: AuthService, private ws: WsService,
              private dialog: MatDialog, private snack: MatSnackBar) {}

  ngOnInit() {
    this.api.chatMessages().subscribe(ms => {
      this.messages.set(ms);
      this.hasMore.set(ms.length >= 50);
      this.shouldScroll = true;
    });
    this.api.polls().subscribe(ps => { this.polls.set(ps); this.shouldScroll = true; });
    this.subs.push(this.ws.chat$.subscribe(m => {
      this.messages.update(arr => arr.some(x => x.id === m.id) ? arr : [...arr, m]);
      this.typing.set('');
      this.shouldScroll = true;
    }));
    this.subs.push(this.ws.poll$.subscribe(({ isNew, poll }) => {
      this.polls.update(arr => {
        const i = arr.findIndex(p => p.id === poll.id);
        if (i >= 0) { const copy = [...arr]; copy[i] = poll; return copy; }
        return [...arr, poll];
      });
      if (isNew) this.shouldScroll = true;
    }));
    this.subs.push(this.ws.typing$.subscribe(t => {
      if (t.user_id === this.auth.user()?.id) return;
      this.typing.set(t.name);
      if (this.typingTimer) clearTimeout(this.typingTimer);
      this.typingTimer = setTimeout(() => this.typing.set(''), 2500);
    }));
  }

  ngAfterViewChecked() {
    if (this.shouldScroll && this.scroller) {
      this.scroller.nativeElement.scrollTop = this.scroller.nativeElement.scrollHeight;
      this.shouldScroll = false;
    }
  }

  ngOnDestroy() {
    this.subs.forEach(s => s.unsubscribe());
    this.recorder?.stream.getTracks().forEach(t => t.stop());
  }

  showDate(i: number): boolean {
    const tl = this.timeline();
    if (i === 0) return true;
    return tl[i].at.slice(0, 10) !== tl[i - 1].at.slice(0, 10);
  }

  loadMore() {
    const first = this.messages()[0];
    if (!first) return;
    this.api.chatMessages(first.id).subscribe(ms => {
      this.messages.update(arr => [...ms, ...arr]);
      this.hasMore.set(ms.length >= 50);
    });
  }

  onTyping() {
    const now = Date.now();
    if (now - this.lastTyping > 1500) {
      this.ws.sendTyping();
      this.lastTyping = now;
    }
  }

  send() {
    const text = this.draft.trim();
    if (!text) return;
    if (text.toLowerCase().startsWith('@task ')) {
      const question = text.slice(6).trim();
      if (!question) return;
      this.api.createPoll({ question, options: [], is_task: true }).subscribe({
        error: (e) => this.snack.open(e.error?.detail || 'Errore', 'OK', { duration: 3000 }),
      });
    } else {
      this.ws.sendChat(text);
    }
    this.draft = '';
  }

  // ---- Sondaggi ----
  iVoted(voters: { id: number }[]): boolean {
    return voters.some(v => v.id === this.auth.user()?.id);
  }

  vote(poll: Poll, optionId: number) {
    this.api.votePoll(poll.id, optionId).subscribe({
      error: (e) => this.snack.open(e.error?.detail || 'Errore', 'OK', { duration: 3000 }),
    });
  }

  openPoll() {
    this.dialog.open(PollDialogComponent).afterClosed().subscribe(body => {
      if (!body) return;
      this.api.createPoll(body).subscribe({
        error: (e) => this.snack.open(e.error?.detail || 'Errore', 'OK', { duration: 3000 }),
      });
    });
  }

  // ---- Media ----
  onFile(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.upload(file, file.name);
  }

  private upload(blob: Blob, name: string) {
    this.uploading.set(true);
    this.api.uploadMedia(blob, name, this.draft.trim()).subscribe({
      next: () => { this.uploading.set(false); this.draft = ''; },
      error: (e) => {
        this.uploading.set(false);
        this.snack.open(e.error?.detail || 'Caricamento fallito', 'OK', { duration: 4000 });
      },
    });
  }

  async toggleRecord() {
    if (this.recording()) {
      this.recorder?.stop();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4') ? 'audio/mp4' : '';
      this.chunks = [];
      this.recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      this.recorder.ondataavailable = (e) => { if (e.data.size) this.chunks.push(e.data); };
      this.recorder.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
        this.recording.set(false);
        const type = this.recorder?.mimeType || 'audio/webm';
        const blob = new Blob(this.chunks, { type });
        this.recorder = null;
        if (blob.size > 0) {
          this.upload(blob, type.includes('mp4') ? 'vocale.m4a' : 'vocale.webm');
        }
      };
      this.recorder.start();
      this.recording.set(true);
    } catch {
      this.snack.open('Microfono non disponibile o permesso negato', 'OK', { duration: 4000 });
    }
  }
}
