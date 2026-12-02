# Recallo: web app installabile

Recallo è un'app di flashcard con ripasso a intervalli, in italiano e inglese. È fatta solo di file statici:
- `index.html`, `app.js` e `style.css`: l'app vera e propria;
- `manifest.webmanifest`, `sw.js` e `icone/`: servono a installarla e a usarla offline.

Non serve Python né un server con dati. Ogni persona che apre l'app parte vuota, e materie, carte e progressi restano **solo nel suo browser** (localStorage). Non passano mai da internet.

## Cosa fa

- **Studia:** set di carte per materia e argomento, carta che si gira, scorciatoie da tastiera.
- **Statistiche:**
  - in home, una riga con i giorni di fila e la percentuale di risposte giuste;
  - nella pagina Statistiche, il grafico degli ultimi 30 giorni e le carte per scatola.
- **Importa:** testo pronto da dare a un'AI (Gemini, Claude, ChatGPT) insieme al PDF, poi incolli la risposta. Accetta sia `ARGOMENTO:` sia `TOPIC:`. Puoi scegliere tra flashcard e quiz a scelta multipla.
- **Quiz:** domande con 4 risposte e una spiegazione. È solo allenamento: non sposta le carte tra le scatole e non cambia le statistiche.
- **Archivio:** set compressi, con «Condividi» che copia il set come testo da incollare in chat. Chi lo riceve lo incolla nella sua pagina Importa.
- **Lingua:** pulsante IT/EN nel menu. La prima volta segue la lingua del browser.
- **Guida:** appare al primo avvio; si riapre da «Come funziona» o da Backup.

## Provarla sul PC

Apri PowerShell nella cartella del progetto ed esegui:

```powershell
.\.venv\Scripts\python.exe -m http.server 8000 --bind 127.0.0.1 --directory recallo
```

Poi apri http://127.0.0.1:8000 in Chrome o Edge. Per installarla usa l'icona di installazione nella barra degli indirizzi. In alternativa vai su «Backup» › «Installa Recallo».

## Portare le carte da un dispositivo all'altro

Pagina **Backup**:
- «Scarica il backup» salva un file `.json`;
- «Ripristina» carica quel file su un altro dispositivo e sostituisce i dati presenti lì.

Funzionano anche i backup fatti quando l'app si chiamava Ripasso.

## Metterla sul telefono

È già pubblicata su **https://magnasavun.github.io/recallo/**: aprila dal telefono e installala.

Per installarla su Android o iPhone l'app deve stare su un indirizzo `https`. Basta pubblicare **questa cartella** così com'è. Online va solo il codice dell'app, mai i dati degli utenti.

### Sicurezza: Recallo deve avere un indirizzo tutto suo

Il browser lega le carte all'**indirizzo** dell'app (dominio e porta, non la cartella). Qualsiasi altra pagina pubblicata sullo stesso indirizzo può leggerle e cancellarle.

- **Consigliato, Netlify:** trascina questa cartella su https://app.netlify.com/drop. L'app riceve un indirizzo solo suo, tipo `recallo-xxxx.netlify.app`. Non pubblicare altre pagine su quell'indirizzo.
- **GitHub Pages solo se Recallo è l'unico sito del tuo account.** Tutti i progetti di un account stanno sotto lo stesso indirizzo `tuonome.github.io`, quindi condividerebbero i dati. In alternativa usa un dominio personale dedicato, per esempio `recallo.tuodominio.it`.
- **Sul PC:** tieni la porta `8000` solo per Recallo. Non avviare altri siti di prova su `http://127.0.0.1:8000`.

Quando modifichi un file dell'app, aumenta `VERSIONE` in `sw.js`, così chi l'ha già installata riceve l'aggiornamento.

Nota tecnica: i dati restano nella chiave del browser `ripasso-dati-v1` anche col nuovo nome, così nessuno perde le carte. Non cambiarla.
