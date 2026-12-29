# AI Coach

[![HACS Custom](https://img.shields.io/badge/HACS-Custom-41BDF5.svg)](https://hacs.xyz/docs/faq/custom_repositories/)
[![GitHub release](https://img.shields.io/github/v/release/artech-lab/ha-ai-coach)](https://github.com/artech-lab/ha-ai-coach/releases)
[![Downloads](https://img.shields.io/github/downloads/artech-lab/ha-ai-coach/total)](https://github.com/artech-lab/ha-ai-coach/releases)
[![Validate](https://github.com/artech-lab/ha-ai-coach/actions/workflows/validate.yml/badge.svg)](https://github.com/artech-lab/ha-ai-coach/actions/workflows/validate.yml)
[![Licenza: GPL-3.0](https://img.shields.io/badge/license-GPL--3.0-blue.svg)](LICENSE)

[English](README.md) | **Italiano**

Un'integrazione per Home Assistant che trasforma qualunque gruppo di entità in un **coach AI**: secondo una
pianificazione chiede al modello AI che usi già, tramite [AI Task](https://www.home-assistant.io/integrations/ai_task/)
di Home Assistant, un **punteggio**, una breve **sintesi**, fino a cinque **consigli attuabili** e quanto sono
**affidabili** i dati. I risultati sono entità normali, con cronologia e statistiche a lungo termine, e una
card per le plance è inclusa.

<img src="https://raw.githubusercontent.com/artech-lab/ha-ai-coach/main/images/light-it.png" alt="La card con dati dimostrativi: il coach legge la sintesi, il grafico delle ultime 24 ore di un valore" width="760">

<sub>Schermate realizzate con dati dimostrativi.</sub>

## Funzionalità

- **Qualunque argomento**: comfort in casa, energia, benessere, giardino, stampante 3D... Una voce per coach.
- **Scegli i dati** con un elenco di entità e/o un'[etichetta](https://www.home-assistant.io/docs/organizing/labels/):
  nome, area, valore e unità di ogni entità vengono inviati all'AI; i valori offline sono segnalati e
  abbassano solo l'affidabilità.
- **Funziona da sola**: ogni N ore, eventualmente solo in una fascia oraria, e/o a un orario fisso ogni giorno;
  la prima analisi parte subito dopo la configurazione. Un pulsante e un'azione la avviano su richiesta.
- **Il tuo prompt, se vuoi**: istruzioni aggiuntive al prompt standard, oppure un template Jinja completo con
  accesso a ogni stato, per coach costruiti su misura per la tua casa.
- **Entità**: punteggio e affidabilità con statistiche a lungo termine, sintesi, consigli (come attributo
  elenco), ora dell'ultima analisi, analisi in corso, problema nell'analisi, pulsante *Esegui analisi*.
- **Evento** `ai_coach_analysis_completed` dopo ogni analisi, per notifiche e automazioni.
- **Un coach che parla**: la card inclusa, caricata automaticamente, legge ad alta voce la sintesi e i consigli,
  sul telefono, sul tablet a muro o su un altoparlante di casa. Le parole si illuminano mentre parla, e quando
  pronuncia un valore l'onda della voce diventa il grafico delle ultime 24 ore di quel sensore.
- **Altri due layout**: completo, con consigli per tema, affidabilità, statistiche in tempo reale e un grafico,
  oppure compatto.
- **Qualunque fornitore AI** supportato da AI Task (OpenAI, Google Gemini, Anthropic, Ollama e altri), in
  locale o nel cloud. Le risposte seguono la lingua di Home Assistant.
- **Interfaccia in inglese e italiano**, nella card anche in tedesco; gli ID delle entità sono sempre in inglese.

## Requisiti

- Home Assistant **2025.8** o successivo.
- Un'integrazione AI che fornisce un'entità **AI Task**. Il coach usa quella scelta, oppure la prima che trova.
- Per ascoltare il coach, un'integrazione di [sintesi vocale](https://www.home-assistant.io/integrations/tts/)
  con un'entità `tts` che parla la lingua di Home Assistant (Home Assistant Cloud, Piper, Google Translate e
  altre). Senza, la card mostra testi e grafici.

## Installazione

### HACS (consigliato)

[![Apri la tua istanza di Home Assistant e apri questo repository in HACS.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=artech-lab&repository=ha-ai-coach&category=integration)

1. In HACS (*Marketplace* da Home Assistant 2026.11) cerca **AI Coach**. Se non compare, aggiungi
   `https://github.com/artech-lab/ha-ai-coach` come repository personalizzato di tipo **Integrazione**.
2. Scaricalo e riavvia Home Assistant.

### Manuale

Copia `custom_components/ai_coach` dall'[ultima release](https://github.com/artech-lab/ha-ai-coach/releases/latest)
in `/config/custom_components/ai_coach` e riavvia Home Assistant.

## Configurazione

[![Apri la tua istanza di Home Assistant e avvia la configurazione di AI Coach.](https://my.home-assistant.io/badges/config_flow_start.svg)](https://my.home-assistant.io/redirect/config_flow_start/?domain=ai_coach)

Impostazioni > Dispositivi e servizi > **Aggiungi integrazione** > **AI Coach**, poi compila:

| Campo | Descrizione |
| --- | --- |
| Nome | Nome del dispositivo e ID delle entità: *Energy* dà `sensor.ai_coach_energy_score` e così via |
| Argomento | Cosa valuta l'AI, per esempio *consumi energetici della casa* |
| Entità da analizzare / Etichetta | I dati: un elenco di entità, tutte le entità e i sensori dei dispositivi con un'etichetta, o entrambi (massimo 60) |
| Istruzioni aggiuntive | Obiettivi, contesto e riferimenti, aggiunti al prompt standard |
| Entità AI Task | Vuoto: la prima trovata |
| Analizza ogni | Ore tra un'analisi e l'altra, `0` = nessuna |
| Solo dalle / Alle | Fascia oraria facoltativa per l'analisi periodica (anche a cavallo della mezzanotte) |
| Anche ogni giorno alle | Analisi giornaliera facoltativa a orario fisso |

Aggiungi una voce per ogni coach. Ogni opzione si cambia poi con **Configura**, dove c'è anche il
**template del prompt**.

### Template del prompt (avanzato)

Lascialo vuoto per usare il prompt standard. Se impostato, sostituisce tutte le istruzioni inviate all'AI e
viene calcolato come template Jinja a ogni analisi, con tutte le funzioni di Home Assistant più queste
variabili:

| Variabile | Contenuto |
| --- | --- |
| `coach_data` | Le entità scelte, una per riga: `- Nome [Area]: valore unità` |
| `topic` | L'argomento |
| `language` | Lingua di Home Assistant in inglese, per esempio `Italian` |
| `instructions` | Le istruzioni aggiuntive |

La risposta è sempre strutturata come `summary`, `score` (5-100), `tips` (3-5) e `confidence` (1-10), quindi
descrivi questi quattro elementi nel prompt. Un quinto campo, `key_values`, viene chiesto
dall'integrazione stessa: i valori citati nel testo con il nome del sensore e la soglia. Non devi aggiungere nulla al template. Esempio: [`examples/prompt_template.jinja`](examples/prompt_template.jinja).

## Entità

Per un coach chiamato *Energy*:

| Entità | Descrizione |
| --- | --- |
| `sensor.ai_coach_energy_score` | Punteggio 0-100, con statistiche a lungo termine |
| `sensor.ai_coach_energy_confidence` | Affidabilità 0-10 dei dati, con statistiche a lungo termine |
| `sensor.ai_coach_energy_summary` | Sintesi (primi 255 caratteri); l'attributo `text` contiene la sintesi intera, `links` i valori citati |
| `sensor.ai_coach_energy_tips` | Numero di consigli; l'attributo `tips` contiene l'elenco, `links` i valori citati in ogni consiglio |
| `sensor.ai_coach_energy_last_analysis` | Ora dell'ultima analisi; attributi `error`, `duration`, `topic` |
| `binary_sensor.ai_coach_energy_analysing` | Acceso mentre l'AI lavora |
| `binary_sensor.ai_coach_energy_problem` | Acceso se l'ultima analisi non è riuscita (il risultato precedente resta) |
| `button.ai_coach_energy_run_analysis` | Esegue subito l'analisi |

L'ultimo risultato viene salvato e ripristinato dopo un riavvio.

## Azioni ed eventi

- `ai_coach.run_analysis` (`config_entry_id`): esegue subito l'analisi e restituisce il risultato.
- `ai_coach.set_result` (`config_entry_id`, `summary`, `score`, `confidence`, `tips`): scrive a mano un risultato,
  per esempio per riportare l'ultima analisi quando si migra dagli helper.
- Evento `ai_coach_analysis_completed` con `config_entry_id`, `name`, `time`, `summary`, `score`, `confidence`,
  `tips`. Esempio di notifica: [`examples/notify_low_score.yaml`](examples/notify_low_score.yaml).

## Card

L'integrazione pubblica e carica la card da sola: nessuna risorsa da aggiungere alla plancia. Modifica una
plancia, aggiungi la card **AI Coach Card** e scegli un coach (un suo sensore qualsiasi), oppure in YAML:

```yaml
type: custom:ai-coach-card
entity: sensor.ai_coach_energy_score
color: amber
icon: mdi:lightning-bolt
```

Con voce e altoparlanti scelti: [`examples/card.yaml`](examples/card.yaml).

Il titolo predefinito è il nome del coach; il pulsante aggiorna preme *Esegui analisi*; toccando il punteggio si
apre la sua cronologia. Ogni opzione è nell'editor visuale.

| Opzione | Descrizione |
| --- | --- |
| `entity` | Un sensore qualsiasi del coach |
| `name`, `icon`, `color` | Titolo, icona e colore |
| `layout` | `voice` (predefinito), `full` o `compact` |
| `tts_entity` | Layout voce: il servizio di sintesi vocale (un'entità `tts`). Vuoto: il primo che parla la lingua di Home Assistant |
| `tts_voice` | Layout voce: una voce di quel servizio, con il suo ID; l'editor visuale le elenca. Vuoto: la voce predefinita del servizio |
| `speakers` | Layout voce: lettori multimediali tra cui scegliere, oltre al dispositivo in uso. Vuoto: solo questo dispositivo |

### Layout voce

- **Ascoltare**: tocca play. Il coach legge la sintesi e poi ogni consiglio; le frecce passano a un altro
  messaggio, toccando l'onda si salta a quel punto, e dopo la fine play riparte dalla sintesi. La voce non parte
  mai da sola, e si ferma quando arriva una nuova analisi o la card esce dallo schermo.
- **Scegliere l'altoparlante**: con `speakers` impostato, il pulsante in alto nel riquadro passa da *Qui* (il
  dispositivo che hai in mano) a quei lettori multimediali. Su un altoparlante la voce non si può mettere in
  pausa: dopo uno stop riparte dall'inizio del messaggio.
- **Scegliere la voce**: `tts_entity`, *Servizio di sintesi vocale (TTS)* nell'editor visuale, può essere una
  qualsiasi entità `tts`, e `tts_voice` una delle sue voci, quando ne ha più di una. Non dipendono dalla voce di
  Assist, che resta com'è, e ogni card può avere la sua.
- **I valori colorati** vengono da un sensore: toccane uno per vedere le sue ultime 24 ore. Il colore della card
  vuol dire a posto, o senza una soglia; l'arancione vuol dire oltre il limite, con una freccia quando il colore
  della card somiglia all'arancione.
- **Il grafico** ha una barra ogni mezz'ora, la media del sensore. La linea tratteggiata è il limite, le barre
  arancioni lo superano, quelle mancanti sono i momenti in cui il sensore era offline. Passa il dito sulle barre
  per leggere valore e ora.

Da sapere:

- I motori di sintesi vocale non comunicano quando pronunciano ciascuna parola: le parole illuminate seguono una
  stima, che riparte da zero a ogni messaggio e può essere un po' in anticipo o in ritardo.
- Le unità si leggono per intero in italiano, inglese e tedesco: "1,1 L" sulla card diventa "1,1 litri" per la
  voce. Nelle altre lingue il testo viene inviato com'è.
- L'AI indica da quale sensore viene ogni valore e l'integrazione controlla che il sensore avesse davvero quel
  valore. Un valore viene collegato solo se non ci sono dubbi; altrimenti resta testo normale. I limiti sono suggeriti dall'AI, non da una norma.
- Dopo l'aggiornamento dalla 1.x i valori colorati compaiono dalla prossima analisi. Serve un coach: con le altre
  due fonti qui sotto la card parla, ma senza valori colorati.

### Tornare alla card di prima

Fino alla 1.x il layout predefinito era quello completo. Aggiungi `layout: full`, o sceglilo nell'editor visuale,
per riaverlo con le opzioni che aveva.

<img src="https://raw.githubusercontent.com/artech-lab/ha-ai-coach/main/images/layouts.png" alt="Layout completo con statistiche e grafico, layout compatto" width="760">

### Layout completo e compatto

Entrambi mostrano punteggio, sintesi, consigli e affidabilità. Il layout completo accetta anche fino a tre
statistiche (`stat1_entity` o `stat1_template`, `stat1_name`, `stat1_icon`, `stat1_decimals`, `stat1_suffix`,
`stat1_warn_above`) e un grafico (`graph_entity`, `graph_name`, `graph_hours`): vedi
[`examples/card_full.yaml`](examples/card_full.yaml). `tips_name` cambia il titolo dei consigli.

I consigli scritti come `Tema: testo` ricevono un'etichetta colorata: *Attività*, *Sonno*, *Idratazione*,
*Alimentazione*, *Recupero*, *Dati*, *Aria*, *Temperatura*, *Umidità*, *Energia*, *Risparmio*, *Luce*,
*Sicurezza* e *Manutenzione* (e i loro nomi inglesi) hanno colori fissi, ogni altro tema riceve un colore
proprio e stabile.

### Senza l'integrazione

La card funziona anche senza l'integrazione, con le due fonti di prima: helper scritti dalle tue automazioni
(`summary_entity`, `score_entity`, `tip1_entity`... e `update_automation`), oppure l'analisi integrata nel
browser (`entities`, `label`, `topic`), che gira solo con la plancia aperta.

## Se usavi AI Coach Card (Dashboard di HACS)

Questa integrazione sostituisce la card autonoma `artech-lab/ai-coach-card`, non più mantenuta:

1. Rimuovi *AI Coach Card* da HACS (o la sua risorsa della plancia), in modo che venga caricata solo la copia
   inclusa nell'integrazione; la console segnala i duplicati.
2. Crea una voce AI Coach per ogni coach. Per mantenere un prompt messo a punto in un'automazione, incollalo
   nel template del prompt, con le variabili dell'automazione come blocchi `{% set %}`.
3. Se vuoi riporta l'ultimo risultato con `ai_coach.set_result`, poi collega le card alla nuova entità
   (`entity:`) e disattiva la vecchia automazione e gli helper.

Le configurazioni esistenti della card continuano a funzionare, compresa `custom:ai-coach-lite-card`; senza
l'opzione `layout` mostrano il layout voce.

## Lingue

La card segue la lingua del profilo utente di Home Assistant, con i suoi formati di numeri e ore: sono inclusi
inglese, italiano e tedesco, le altre lingue usano l'inglese. Le risposte dell'AI e la voce seguono la lingua del
server di Home Assistant. Per aggiungere una lingua (`xx`) traduci i valori, non le chiavi né i `{segnaposto}`:

1. `ACC_I18N` in [`frontend/ai-coach-card.js`](custom_components/ai_coach/frontend/ai-coach-card.js): copia il
   blocco `en` (la card).
2. `custom_components/ai_coach/translations/xx.json`: copia `en.json` (configurazione e nomi delle entità).

Scrivi lettere accentate e simboli così come sono: i file sono UTF-8. Poi apri una pull request: i test
controllano che ci siano tutte le chiavi e i segnaposto.

## Privacy

I valori delle entità scelte, e tutto ciò che legge il template del prompt, vengono inviati all'integrazione AI
configurata in Home Assistant: con un fornitore cloud escono dalla tua rete, con un modello locale no. La
voce invia il testo dei messaggi al motore di sintesi vocale, che può essere anch'esso un servizio cloud. La
diagnostica esclude elenchi di entità, istruzioni e template del prompt.

## Risoluzione dei problemi

- **Sensore problema acceso e nessuna analisi**: non esiste un'entità AI Task; configura
  un'integrazione AI e scegli la sua entità AI Task nelle opzioni.
- **Errore dal modello** (modello non trovato, quota, timeout): guarda l'attributo `error` del sensore
  dell'ultima analisi. I modelli locali possono impiegare un minuto alla prima richiesta.
- **Manca il pulsante play**: non c'è un'entità `tts` che parla la lingua di Home Assistant; aggiungi
  un'integrazione di sintesi vocale, poi ricarica la pagina.
- **"La voce non è partita"**: il messaggio viene dal motore di sintesi vocale; tocca play per riprovare.
- **Nessun valore colorato**: esegui una nuova analisi; i valori che potrebbero appartenere a più sensori restano
  testo normale.
- **La card mostra "Questo non è un sensore dell'integrazione AI Coach"**: scegli uno dei sensori del coach.
- **Due copie della card**: rimuovi la card autonoma *AI Coach Card* da HACS o da Impostazioni > Plance > Risorse.

## Sviluppo

```bash
python3.13 -m venv .venv && . .venv/bin/activate && pip install -r requirements_test.txt
scripts/check.sh     # ruff, sintassi della card, test della card (node), test dell'integrazione (pytest)
npm install && npx playwright install chromium
npm run test:e2e     # il layout voce in un browser vero, con dati dimostrativi
npm run screenshots  # le immagini di questa pagina
```

La card è un unico modulo ES senza dipendenze, `custom_components/ai_coach/frontend/ai-coach-card.js`. La
versione sta solo in `manifest.json`: pubblicarne una nuova su `main` crea la release quando i controlli passano.

## Avvertenze

I consigli sono generati da un modello AI e possono essere sbagliati. Non sono consulenze professionali: per
salute, sicurezza o lavori elettrici affidati sempre a una persona qualificata.

## Licenza

Copyright © 2026 The ha-ai-coach contributors. Rilasciato sotto la
[GNU General Public License v3.0 o successiva](LICENSE).
