# Logica dei turni e degli scambi

## Rotazione

Ogni lavoro (`chore`) definisce:

- i **partecipanti** in un ordine preciso (`position` 0,1,2…) — un sottoinsieme dei membri della casa;
- la **frequenza** `frequency_days` ("va svolto ogni X giorni");
- quante **persone per turno** `people_per_shift`;
- la **data di inizio** `start_date`.

Il periodo k-esimo (`seq = k`) va da `start_date + k*frequency_days` a `start_date + (k+1)*frequency_days - 1`.

L'assegnazione è **deterministica**: con `m` partecipanti e `n` persone per turno, al periodo `k` toccano gli indici `(k*n + j) % m` per `j = 0..n-1`.

**Esempio** — coinquilini A,B,C,D,E registrati; lavoro "pulire bagno" con partecipanti A,B,C, una volta a settimana, 1 persona:

| Settimana | seq | Tocca a |
|---|---|---|
| 1 | 0 | A |
| 2 | 1 | B |
| 3 | 2 | C |
| 4 | 3 | A (si ricomincia) |

I turni vengono generati in anticipo (~10 periodi) alla creazione del lavoro e poi estesi automaticamente ogni 6 ore dallo scheduler. Poiché la formula dipende solo da `seq`, gli scambi (che modificano solo le righe esistenti) non alterano la rotazione futura.

## Scambio turno

Scenario: tocca a **B** ma B non può.

1. B preme "Chiedi scambio" sul suo turno. Il sistema individua il **successore**: il primo assegnatario dei periodi seguenti diverso da B (qui **C**) e gli invia la richiesta.
2. **C accetta** → gli assegnatari dei due turni vengono scambiati: C fa il turno di questa settimana, **B fa il turno che era di C** (la settimana dopo). Notifica a B.
3. **C rifiuta** → la richiesta passa automaticamente al successivo assegnatario diverso da B (qui **A**, settimana 4).
4. **Limite**: se scorrendo i turni successivi si incontra **di nuovo B** (il suo turno successivo) prima di trovare qualcuno, lo scambio non è più possibile: la richiesta diventa `expired` e B è avvisato che il turno resta suo. Per lo stesso motivo, se il successore immediato è già B (es. unico partecipante), la richiesta non parte affatto.

Regole aggiuntive:

- una sola richiesta `pending` per turno;
- non si può chiedere scambio per turni già completati o passati;
- le richieste pendenti su periodi terminati vengono fatte scadere automaticamente dallo scheduler;
- lo scambio è 1↔1 sugli assegnatari: con `people_per_shift > 1` viene scambiato solo il posto del richiedente.

## Completamento e solleciti

- **"Fatto!"**: l'assegnatario segna il turno completato → notifica (in-app + push) a tutti gli altri coinquilini.
- **"Ricorda a…"**: chiunque della casa può inviare un sollecito all'assegnatario di un turno non ancora completato.

## Promemoria personalizzati

Ogni utente può creare promemoria per i propri turni:

- su un **lavoro specifico** o su **tutti**;
- con **anticipo** configurabile (`days_before` rispetto alla fine del periodo);
- a un **orario** preciso (`time_of_day`);
- con **messaggio personalizzato** opzionale.

Lo scheduler li valuta ogni 5 minuti e invia al massimo una notifica al giorno per promemoria (campo `last_sent`).
