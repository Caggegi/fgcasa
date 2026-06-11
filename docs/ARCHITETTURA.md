# Architettura

## Panoramica

```
┌─────────────┐     HTTP /api/*      ┌──────────────┐      ┌────────────┐
│   Browser    │ ──────────────────► │              │      │            │
│  (Angular)   │     WS /ws          │   FastAPI    │ ───► │ PostgreSQL │
│              │ ◄─────────────────► │   (uvicorn)  │      │            │
└─────────────┘                      └──────────────┘      └────────────┘
       ▲                                    │
       │  Web Push (VAPID)                  │ APScheduler (job in background)
       └────────────────────────────────────┘
```

Tre container Docker:

1. **frontend** — nginx serve la build di produzione di Angular e fa da reverse proxy:
   - `/api/*` → backend (prefisso rimosso)
   - `/ws` → backend con upgrade WebSocket
   - tutto il resto → SPA (`index.html`)
2. **backend** — FastAPI con uvicorn. Crea le tabelle all'avvio (`Base.metadata.create_all`). Espone REST + WebSocket. Uno scheduler in background (APScheduler) si occupa di: estendere i turni futuri, inviare i promemoria personalizzati, avvisare delle bollette in scadenza, far scadere gli scambi non più validi.
3. **db** — PostgreSQL 16 con volume persistente.

## Flussi principali

### Autenticazione
JWT firmato con `SECRET_KEY` (HS256), validità 30 giorni. Il frontend lo salva in `localStorage` e lo allega a ogni richiesta tramite interceptor. Il WebSocket si autentica passando il token come query param (`/ws?token=...`).

### Notifiche (3 canali)
1. **In-app**: riga nella tabella `notifications`, contatore non lette, pagina dedicata.
2. **Realtime**: se l'utente è connesso al WebSocket riceve l'evento `notification` e una snackbar.
3. **Web Push**: se l'utente ha attivato le push (service worker `sw.js` + sottoscrizione VAPID), riceve la notifica anche ad app chiusa.

Ogni evento (task completato, promemoria, richiesta di scambio, spesa aggiunta, bolletta in scadenza...) passa per l'helper `notify()` del backend che alimenta tutti e tre i canali.

### Chat realtime
Il WebSocket per casa gestisce gli eventi `chat` e `typing`. I messaggi sono persistiti in `messages` e caricati con paginazione (50 alla volta).

### Turni
Vedi [TURNI.md](TURNI.md) per la logica completa di rotazione e scambio.

## Struttura del repository

```
figghiozzi casa/
├── docker-compose.yml
├── .env.example
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── generate_vapid_keys.py
│   └── app/
│       ├── main.py          # bootstrap FastAPI, lifespan, CORS
│       ├── config.py        # variabili d'ambiente
│       ├── database.py      # engine + session SQLAlchemy
│       ├── models.py        # tabelle
│       ├── schemas.py       # modelli Pydantic I/O
│       ├── security.py      # hash password + JWT
│       ├── deps.py          # dependency auth
│       ├── services.py      # rotazione turni, scambi, notifiche, codici casa
│       ├── ws.py            # connection manager WebSocket
│       ├── push.py          # invio Web Push
│       ├── scheduler.py     # job in background
│       └── routers/         # auth, house, chores, shifts, notifications,
│                            # reminders, chat, expenses, push
└── frontend/
    ├── Dockerfile           # build Angular -> nginx
    ├── nginx.conf
    └── src/app/
        ├── core/            # servizi: api, auth, ws, push, guards, interceptor
        ├── shared/          # animazioni riutilizzabili
        └── pages/           # auth, setup casa, shell, dashboard, lavori,
                             # calendario, chat, spese, notifiche, promemoria
```
