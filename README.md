# 🏠 Figghiozzi Casa

App full-stack per la gestione di una casa condivisa: turni dei lavori domestici con rotazione automatica e scambi, chat di gruppo in tempo reale, spese e bollette con bilanci tra coinquilini, notifiche in-app e Web Push.

## Stack

| Livello | Tecnologia |
|---|---|
| Frontend | Angular 19 + Angular Material (tema Material You verde, M3) |
| Backend | Python 3.12 + FastAPI + SQLAlchemy |
| Database | PostgreSQL 16 |
| Realtime | WebSocket (chat + notifiche) |
| Push | Web Push (VAPID) + Service Worker |
| Deploy | Docker Compose, build Angular servita da nginx |

## Avvio rapido

```bash
# 1. Configura le variabili d'ambiente
cp .env.example .env
# modifica .env: SECRET_KEY, POSTGRES_PASSWORD e (opzionale) chiavi VAPID

# 2. (Opzionale, per le notifiche push) genera le chiavi VAPID
pip install cryptography
python backend/generate_vapid_keys.py
# copia l'output nel file .env

# 3. Avvia tutto lo stack
docker compose up -d --build
```

L'app sarà disponibile su `http://localhost` (porta configurabile con `APP_PORT` in `.env`).

## Funzionalità principali

- **Registrazione email + password**, poi scelta tra **Crea casa** (genera un codice di 6 caratteri alfanumerici da condividere) o **Partecipa a una casa** (inserendo il codice).
- **Lavori di casa**: ogni lavoro ha un sottoinsieme di partecipanti, una frequenza ("ogni X giorni") e un numero di persone per turno. La rotazione è automatica.
- **Scambi di turno**: chi non può fare il proprio turno chiede lo scambio al successore. Se rifiuta, la richiesta passa al successivo, fino al limite del proprio turno successivo (a quel punto il turno resta suo).
- **"Fatto!"** notifica tutti i coinquilini; chiunque può **ricordare** un task a chi è di turno.
- **Promemoria personalizzabili** (per lavoro o globali, con anticipo e orario a scelta).
- **Calendario dei turni** mensile con filtri per lavoro.
- **Chat di gruppo** in tempo reale (WebSocket) con indicatore "sta scrivendo", invio di **foto, video e messaggi vocali**.
- **Sondaggi in chat**, anche speciali **@task** (scrivi `@task buttare la spazzatura la domenica` o usa il menu allega): chi vota "Lo faccio io" riceve l'attività, visibile in Home con il pulsante Fatto!.
- **Spese e bollette**: divisione tra partecipanti scelti, bilanci netti ("A deve 12€ a B"), scadenze bollette con avvisi automatici.
- **Mobile-first**: bottom navigation, animazioni, PWA-ready (manifest + service worker).

## Documentazione

| File | Contenuto |
|---|---|
| [docs/ARCHITETTURA.md](docs/ARCHITETTURA.md) | Panoramica dell'architettura e dei flussi |
| [docs/DATABASE.md](docs/DATABASE.md) | Schema del database |
| [docs/API.md](docs/API.md) | Endpoint REST e WebSocket |
| [docs/TURNI.md](docs/TURNI.md) | Logica di rotazione e scambio turni (con esempi) |
| [docs/FRONTEND.md](docs/FRONTEND.md) | Struttura dell'app Angular, tema e animazioni |
| [docs/DEPLOY.md](docs/DEPLOY.md) | Deploy, HTTPS, sviluppo locale |

## Sviluppo locale (senza Docker)

```bash
# Backend (richiede un PostgreSQL in esecuzione)
cd backend
pip install -r requirements.txt
export DATABASE_URL=postgresql://casa:casa@localhost:5432/casa
uvicorn app.main:app --reload

# Frontend
cd frontend
npm install
npm start   # dev server su http://localhost:4200 con proxy verso :8000
```
# fgcasa
