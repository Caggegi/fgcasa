# Deploy

## Docker Compose (produzione)

```bash
cp .env.example .env       # personalizza SECRET_KEY, POSTGRES_PASSWORD, chiavi VAPID
docker compose up -d --build
```

Servizi:

| Servizio | Immagine | Porta |
|---|---|---|
| frontend | build Angular → nginx 1.27 | `${APP_PORT:-80}:80` (unica porta esposta) |
| backend | python:3.12-slim + uvicorn | interna (8000) |
| db | postgres:16-alpine | interna, volume `pgdata` |

nginx serve la SPA e fa da unico punto d'ingresso: `/api/*` e `/ws` vengono proxati al backend, quindi non servono CORS né porte aggiuntive esposte.

## Variabili d'ambiente (`.env`)

| Variabile | Descrizione |
|---|---|
| `APP_PORT` | porta pubblica (default 80) |
| `POSTGRES_PASSWORD` | password DB |
| `SECRET_KEY` | firma dei JWT — **obbligatorio cambiarla** |
| `VAPID_PRIVATE_KEY` / `VAPID_PUBLIC_KEY` | chiavi Web Push (`python backend/generate_vapid_keys.py`) |
| `VAPID_CLAIMS_EMAIL` | `mailto:` richiesto dal protocollo VAPID |

Senza chiavi VAPID l'app funziona comunque: restano notifiche in-app e realtime, mancano solo le push ad app chiusa.

## HTTPS

**Incluso di serie con certificato self-signed**: al primo avvio il container frontend genera un certificato per `SSL_HOST` (default `192.168.1.168`, configurabile in `.env`) e lo salva nel volume `certs`. nginx serve l'app su 443 e reindirizza 80 → 443.

Serve perché fotocamera, microfono (vocali) e PWA richiedono un *secure context* sui dispositivi mobili. Essendo self-signed, al primo accesso il browser mostra un avviso: accetta/"procedi comunque" una volta per dispositivo. Se cambi `SSL_HOST`, elimina il volume per rigenerare il certificato: `docker compose down && docker volume rm <progetto>_certs && docker compose up -d`.

Nota: le notifiche **Web Push** su mobile potrebbero richiedere un certificato fidato; con self-signed funzionano solo se installi il certificato sul dispositivo. Per un dominio pubblico usa un reverse proxy con certificato vero (es. Caddy):

```
casa.miodominio.it {
    reverse_proxy localhost:8080
}
```

con `APP_PORT=8080` nel `.env` (e a quel punto puoi non esporre la 443 self-signed).

## Backup

Il dato vive nel volume `pgdata`:

```bash
docker compose exec db pg_dump -U casa casa > backup.sql
```

## Aggiornamenti

```bash
git pull            # o copia dei nuovi sorgenti
docker compose up -d --build
```

Lo schema è creato con `create_all`: le nuove tabelle/colonne additive richiedono al massimo un riavvio; per migrazioni complesse valutare Alembic.

## Sviluppo locale

```bash
# DB
docker run -d -p 5432:5432 -e POSTGRES_USER=casa -e POSTGRES_PASSWORD=casa \
  -e POSTGRES_DB=casa postgres:16-alpine

# Backend con hot reload
cd backend && pip install -r requirements.txt
uvicorn app.main:app --reload

# Frontend con hot reload + proxy verso :8000 (vedi proxy.conf.json)
cd frontend && npm install && npm start
```
