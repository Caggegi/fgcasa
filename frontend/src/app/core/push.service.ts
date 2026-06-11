import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiService } from './api.service';

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(b64);
  return Uint8Array.from([...raw].map(c => c.charCodeAt(0)));
}

@Injectable({ providedIn: 'root' })
export class PushService {
  constructor(private api: ApiService) {}

  get supported(): boolean {
    return 'serviceWorker' in navigator && 'PushManager' in window;
  }

  /** Registra il service worker e sottoscrive le notifiche push. */
  async enable(): Promise<boolean> {
    if (!this.supported) return false;
    try {
      const reg = await navigator.serviceWorker.register('/sw.js');
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') return false;
      const { publicKey } = await firstValueFrom(this.api.pushPublicKey());
      if (!publicKey) return false;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
      await firstValueFrom(this.api.pushSubscribe(sub.toJSON()));
      return true;
    } catch (e) {
      console.warn('Push non abilitate', e);
      return false;
    }
  }
}
