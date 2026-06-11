# Schema del database

PostgreSQL 16. Le tabelle sono create automaticamente all'avvio del backend.

## Tabelle

### houses
| Colonna | Tipo | Note |
|---|---|---|
| id | int PK | |
| name | varchar(100) | |
| code | varchar(6) unique | codice alfanumerico di invito |
| created_at | timestamp | |

### users
| Colonna | Tipo | Note |
|---|---|---|
| id | int PK | |
| email | varchar(255) unique | |
| name | varchar(100) | |
| hashed_password | varchar(255) | bcrypt |
| color | varchar(7) | colore avatar |
| house_id | FK houses | null finché non crea/partecipa a una casa |

### chores (lavori)
| Colonna | Tipo | Note |
|---|---|---|
| id | int PK | |
| house_id | FK houses | |
| name, description, icon | | |
| frequency_days | int | "ogni X giorni" |
| people_per_shift | int | persone per turno |
| start_date | date | inizio della rotazione |
| created_by | FK users | |

### chore_participants
Sottoinsieme di utenti che partecipa al lavoro, con l'ordine di rotazione.

| Colonna | Tipo | Note |
|---|---|---|
| chore_id | FK chores | unique con user_id |
| user_id | FK users | |
| position | int | ordine nella rotazione (0,1,2…) |

### shifts (turni)
Un periodo di un lavoro. `seq` è l'indice del periodo dalla data di inizio.

| Colonna | Tipo | Note |
|---|---|---|
| chore_id | FK chores | unique con seq |
| seq | int | k-esimo periodo |
| period_start, period_end | date | `start_date + k*frequency_days`, durata `frequency_days` |

### shift_assignments
Chi deve svolgere il turno (1..N righe per shift).

| Colonna | Tipo | Note |
|---|---|---|
| shift_id | FK shifts | |
| user_id | FK users | modificato in caso di scambio accettato |
| done | bool | |
| done_at | timestamp | |

### swap_requests
| Colonna | Tipo | Note |
|---|---|---|
| assignment_id | FK shift_assignments | turno che il richiedente non può fare |
| requester_id | FK users | |
| target_assignment_id | FK shift_assignments | turno del destinatario corrente |
| target_user_id | FK users | avanza a ogni rifiuto |
| status | varchar | `pending` / `accepted` / `expired` |

### notifications
| Colonna | Tipo | Note |
|---|---|---|
| user_id | FK users | |
| type | varchar | task_done, remind, swap_request, swap_accepted, swap_expired, reminder, bill, expense, chore_new |
| title, body | | |
| data | text (JSON) | id correlati |
| read | bool | |

### reminders (promemoria personalizzati)
| Colonna | Tipo | Note |
|---|---|---|
| user_id | FK users | |
| chore_id | FK chores nullable | null = tutti i lavori |
| days_before | int | giorni prima della fine periodo |
| time_of_day | varchar(5) | "HH:MM" |
| message | varchar(200) | testo personalizzato |
| enabled | bool | |
| last_sent | date | anti-duplicato giornaliero |

### messages (chat)
| Colonna | Tipo |
|---|---|
| house_id | FK houses |
| user_id | FK users |
| content | text |
| created_at | timestamp |

### message_attachments
Allegato (1:1 col messaggio): `kind` (image|video|audio), `path` (file UUID in MEDIA_DIR), `mime`.

### polls / poll_options / poll_votes
Sondaggi della chat: `question`, `is_task`, creatore; opzioni ordinate; un voto per utente per sondaggio (unique `poll_id+user_id`), modificabile.

### adhoc_tasks
Attività una tantum nate dai sondaggi `@task`: chi vota "Lo faccio io" ne riceve una (`title` = domanda del sondaggio). Campi: `user_id`, `poll_id`, `done`, `done_at`. Cambiare voto la elimina se non completata.

### expenses
| Colonna | Tipo | Note |
|---|---|---|
| house_id | FK houses | |
| title, notes | | |
| amount | numeric(10,2) | |
| category | varchar | spesa / bolletta / altro |
| paid_by_id | FK users nullable | per le bollette è null finché nessuno paga |
| date | date | |
| due_date | date nullable | scadenza bolletta |
| is_paid | bool | bollette: false finché non pagata |
| created_by | FK users | |

### expense_splits
| Colonna | Tipo | Note |
|---|---|---|
| expense_id | FK expenses | |
| user_id | FK users | |
| amount | numeric(10,2) | quota |
| settled | bool | true quando il debito è saldato |

I **bilanci** sono calcolati al volo: per ogni quota non saldata di una spesa pagata, `user` deve `amount` a `paid_by`; le coppie vengono compensate (netting) prima di essere mostrate.

### push_subscriptions
| Colonna | Tipo |
|---|---|
| user_id | FK users |
| endpoint | text unique |
| p256dh, auth | text |
