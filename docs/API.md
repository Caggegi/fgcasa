# API

Base URL: `/api` (nginx inoltra al backend rimuovendo il prefisso).
Autenticazione: header `Authorization: Bearer <token>` (tranne register/login).
Documentazione interattiva: `/api/docs` (Swagger UI).

## Auth
| Metodo | Endpoint | Body | Risposta |
|---|---|---|---|
| POST | /auth/register | `{email, password, name}` | `{access_token, user}` |
| POST | /auth/login | `{email, password}` | `{access_token, user}` |
| GET | /auth/me | | `User` |

## Casa
| Metodo | Endpoint | Body | Note |
|---|---|---|---|
| POST | /house/create | `{name}` | genera il codice a 6 caratteri |
| POST | /house/join | `{code}` | |
| GET | /house | | casa + membri |
| POST | /house/leave | | abbandona la casa: esce dalle rotazioni, i turni futuri vengono rigenerati, gli scambi pendenti scadono; i lavori in cui era l'unico partecipante vengono eliminati; le spese restano come storico; se la casa resta vuota viene eliminata (codice compreso) |

## Lavori
| Metodo | Endpoint | Body |
|---|---|---|
| GET | /chores | |
| POST | /chores | `{name, description, icon, frequency_days, people_per_shift, start_date, participant_ids[]}` — l'ordine di `participant_ids` è l'ordine di rotazione |
| DELETE | /chores/{id} | |

## Turni
| Metodo | Endpoint | Note |
|---|---|---|
| GET | /shifts/calendar?date_from&date_to[&chore_id] | turni della casa nel periodo |
| GET | /shifts/mine | turni correnti e futuri dell'utente |
| POST | /shifts/assignments/{id}/done | segna fatto + notifica la casa |
| POST | /shifts/assignments/{id}/remind | "ricorda a" → notifica all'assegnatario |

## Scambi
| Metodo | Endpoint | Note |
|---|---|---|
| POST | /shifts/assignments/{id}/swap | crea la richiesta verso il successore |
| GET | /shifts/swaps | richieste che mi riguardano |
| POST | /shifts/swaps/{id}/accept | scambia gli assegnatari dei due turni |
| POST | /shifts/swaps/{id}/decline | passa al successivo o scade |

## Notifiche
`GET /notifications`, `GET /notifications/unread-count`, `POST /notifications/read-all`, `POST /notifications/{id}/read`

## Promemoria
`GET /reminders`, `POST /reminders`, `PUT /reminders/{id}`, `DELETE /reminders/{id}`
Body: `{chore_id|null, days_before, time_of_day "HH:MM", message, enabled}`

## Chat
`GET /chat/messages[?before_id=&limit=]` — paginazione all'indietro; i messaggi possono avere `attachment {kind: image|video|audio, url, mime}`.
`POST /chat/upload` — multipart `file` (foto/video/audio, max 30 MB) + `caption` opzionale → crea un messaggio con allegato e lo trasmette via WebSocket.
`GET /media/{name}` — serve i file caricati (nomi UUID).

## Sondaggi
| Metodo | Endpoint | Note |
|---|---|---|
| GET | /polls | sondaggi della casa (appaiono nella timeline della chat) |
| POST | /polls | `{question, options[], is_task}` — se `is_task` le opzioni sono fisse: "Lo faccio io" / "Non posso" |
| POST | /polls/{id}/vote | `{option_id}` — un voto per utente, modificabile. Nei sondaggi `@task`, votare "Lo faccio io" crea un'attività extra assegnata al votante; cambiare voto la rimuove (se non già completata) |
| GET | /polls/adhoc | le mie attività extra da completare |
| POST | /polls/adhoc/{id}/done | completa l'attività e notifica la casa |

## Spese
| Metodo | Endpoint | Note |
|---|---|---|
| GET | /expenses | ultimi 200 movimenti |
| POST | /expenses | `{title, amount, category, date, due_date?, is_paid?, notes, split_user_ids[]}` — divisione in parti uguali |
| POST | /expenses/{id}/pay | segna bolletta pagata (chi chiama diventa il pagante) |
| POST | /expenses/splits/{id}/settle | salda una quota |
| DELETE | /expenses/{id} | solo il creatore |
| GET | /expenses/balances | saldi netti per coppia |

## Push
`GET /push/public-key`, `POST /push/subscribe` (body: PushSubscription JSON), `POST /push/unsubscribe`

## WebSocket `/ws?token=<jwt>`

Eventi **dal client**:
```json
{"event": "chat", "content": "ciao!"}
{"event": "typing"}
```

Eventi **dal server**:
```json
{"event": "chat", "message": {...}}
{"event": "typing", "user_id": 3, "name": "Anna"}
{"event": "notification", "notification": {...}}
{"event": "shift_done", "assignment_id": 7, "chore_id": 2}
{"event": "shifts_changed", "chore_id": 2}
```
