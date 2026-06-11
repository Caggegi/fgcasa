# Frontend

Angular 19 (standalone components, signals, control flow `@if/@for`) + Angular Material.

## Tema — Material You verde

Tema M3 definito in `src/styles.scss` con la API `mat.theme`:

```scss
@include mat.theme((
  color: (primary: mat.$green-palette, tertiary: mat.$yellow-palette, theme-type: light),
  typography: Roboto,
  density: 0,
));
```

Tutti gli stili custom usano le **system variables** M3 (`--mat-sys-primary`, `--mat-sys-primary-container`, `--mat-sys-surface`, ecc.), quindi cambiare palette basta e avanza per ritematizzare l'app. Niente Tailwind: solo SCSS + Material.

## Mobile-first

- **Bottom navigation** fissa (Home, Lavori, Turni, Chat, Spese) con safe-area per iPhone; su desktop (≥900px) diventa una pill centrata.
- Layout a colonna singola, `max-width: 760px` su tablet/desktop.
- Toolbar con blur translucido, FAB estesi, target touch ≥44px.
- `manifest.webmanifest` + `theme-color`: installabile come PWA.

## Animazioni

- `withViewTransitions()` sul router (transizioni di pagina native).
- Trigger riutilizzabili in `shared/animations.ts`: `fadeSlide`, `listStagger` (ingresso scaglionato delle liste), `scaleIn`.
- Keyframes CSS globali: `pop-in`, `fade-in`, classe `.stagger`, pulsazione `.pulse` sul turno corrente.
- Micro-interazioni: scale sui tap, icone della bottom nav che "saltano" quando attive, tab animati.

## Struttura

```
src/app/
├── core/
│   ├── models.ts            # interfacce TypeScript
│   ├── api.service.ts       # tutte le chiamate REST
│   ├── auth.service.ts      # login/registrazione, token, signal user
│   ├── auth.interceptor.ts  # Bearer token + logout su 401
│   ├── guards.ts            # authGuard, houseGuard, noHouseGuard
│   ├── ws.service.ts        # WebSocket con riconnessione esponenziale
│   └── push.service.ts      # registrazione sw.js + sottoscrizione VAPID
├── shared/animations.ts
└── pages/
    ├── auth/                # login/registrazione a tab
    ├── house-setup/         # crea casa / partecipa con codice
    ├── shell/               # toolbar, bottom nav, badge notifiche, menu
    ├── dashboard/           # i miei turni, fatto!, scambi (richieste in/out)
    ├── chores/              # elenco lavori + dialog creazione (rotazione ordinata)
    ├── calendar/            # agenda mensile dei turni con filtri
    ├── chat/                # chat realtime con typing indicator
    ├── expenses/            # movimenti, bollette da pagare, bilanci
    ├── notifications/       # centro notifiche
    └── reminders/           # promemoria personalizzati
```

## Notifiche push lato client

1. L'utente attiva le push dal menu (in alto a destra).
2. `PushService` registra `sw.js`, chiede il permesso, recupera la chiave pubblica VAPID da `/api/push/public-key` e invia la sottoscrizione al backend.
3. `sw.js` mostra le notifiche in arrivo e porta in foreground l'app al tap.

Richiede HTTPS in produzione (eccezione: `localhost`).
