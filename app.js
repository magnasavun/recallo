/* ==========================================================================
   Recallo — web app installabile (PWA) di flashcard con ripasso a intervalli.
   Tutti i dati restano nel browser di chi la usa (localStorage), mai online.
   Pagine (indirizzi con #): / · /studia · /statistiche · /importa · /archivio
   · /modifica · /materie · /backup
   Testi in italiano e inglese: vedi TESTI e la funzione t().
   ========================================================================== */
'use strict';

// Nome storico della chiave: NON cambiarlo, contiene i dati già salvati dagli utenti.
var CHIAVE_DATI = 'ripasso-dati-v1';
var CHIAVE_LINGUA = 'lingua';
var CHIAVE_GUIDA = 'guida-vista';
var VERSIONE_DATI = 1;

// Ripasso a intervalli (metodo a scatole): "Sapevo" sposta la carta avanti e
// la fa tornare dopo questi giorni; "Non sapevo" la riporta alla scatola 0.
var GIORNI_PER_SCATOLA = { 1: 1, 2: 3, 3: 7, 4: 14, 5: 30 };
var ULTIMA_SCATOLA = 5;
var LUNGHEZZA_ARGOMENTO = 100;
var GIORNI_GRAFICO = 30;
var FORMATO_DATA = /^\d{4}-\d{2}-\d{2}$/;

var URL_AI = {
    gemini: 'https://gemini.google.com/app',
    claude: 'https://claude.ai/new',
    chatgpt: 'https://chatgpt.com/'
};

// Frasi del testo per l'AI (in tutte le lingue): se compaiono nel testo da
// importare, l'utente ha incollato le istruzioni invece della risposta dell'AI.
var FRASI_ISTRUZIONI = [
    'leggi il documento allegato e crea',
    'ogni flashcard su una riga',
    'nessuna numerazione, nessun titolo',
    'non usare il punto e virgola dentro domanda o risposta',
    'read the attached document and create',
    'each flashcard on one line',
    'no numbering, no headings',
    'do not use semicolons inside',
    'ogni domanda su una riga',
    'le 3 risposte sbagliate devono essere plausibili',
    'each question on one line',
    'the 3 wrong answers must be plausible'
];

// Prima riga con l'argomento e riga di intestazione, in tutte le lingue.
var PREFISSI_ARGOMENTO = ['argomento:', 'topic:'];
var INTESTAZIONI = ['domanda', 'question'];

// Quiz a scelta multipla: domanda;giusta;sbagliata;sbagliata;sbagliata[;spiegazione]
var CAMPI_QUIZ = 5;
var MAX_SBAGLIATE = 3;

/* --- Testi in due lingue --------------------------------------------------- */

function plurale(n, uno, tanti) { return n + ' ' + (n === 1 ? uno : tanti); }

var TESTI = {
    it: {
        navStudia: 'Studia', navStatistiche: 'Statistiche', navImporta: 'Importa',
        navArchivio: 'Archivio', navMaterie: 'Materie', navBackup: 'Backup',
        temaAria: 'Cambia tema chiaro o scuro',
        linguaSigla: 'EN', linguaTitolo: 'Switch to English',
        salvataggioFallito: 'Non riesco a salvare nel browser (memoria piena o bloccata). Esporta un backup.',

        testoPerAi: [
            "Leggi il documento allegato e crea 100 flashcard per ripassarlo (meno se il documento è breve).",
            "Prima di tutto dimmi qual è l'argomento delle domande: nella PRIMA riga scrivi solo",
            "ARGOMENTO: titolo breve dell'argomento trattato (al massimo 6 parole)",
            "Regole:",
            "- Scrivi in italiano, usando solo informazioni presenti nel documento.",
            "- Dalla seconda riga in poi, ogni flashcard su UNA riga, nel formato: domanda;risposta",
            "- Domande chiare su concetti, definizioni, cause ed effetti, formule. Niente numeri di pagina o figure.",
            "- Risposte brevi: al massimo due frasi.",
            "- Non usare il punto e virgola dentro domanda o risposta.",
            "- Nessuna numerazione, nessun titolo, nessun altro testo: solo la riga ARGOMENTO e le righe domanda;risposta."
        ].join('\n'),
        testoPerAiQuiz: [
            "Leggi il documento allegato e crea 50 domande a risposta multipla per ripassarlo (meno se il documento è breve).",
            "Prima di tutto dimmi qual è l'argomento delle domande: nella PRIMA riga scrivi solo",
            "ARGOMENTO: titolo breve dell'argomento trattato (al massimo 6 parole)",
            "Regole:",
            "- Scrivi in italiano, usando solo informazioni presenti nel documento.",
            "- Dalla seconda riga in poi, ogni domanda su UNA riga, nel formato: domanda;risposta giusta;sbagliata 1;sbagliata 2;sbagliata 3;spiegazione",
            "- Le 3 risposte sbagliate devono essere plausibili: usa concetti dello stesso documento, non risposte assurde.",
            "- Risposte brevi. La spiegazione è una frase che aggiunge un dettaglio utile, senza ripetere la domanda.",
            "- Mescola i tipi di domanda: definizioni, cause ed effetti, confronti, «quale di questi NON è...», valori e date.",
            "- Non usare il punto e virgola dentro i campi.",
            "- Nessuna numerazione, nessun titolo, nessun altro testo: solo la riga ARGOMENTO e le righe delle domande."
        ].join('\n'),
        prefissoArgomento: 'ARGOMENTO: ',

        homeTitolo: 'Cosa ripassi<br><span class="tenue">oggi.</span>',
        homeDaRipassare: function (n) { return 'Hai <strong>' + n + '</strong> ' + (n === 1 ? 'carta' : 'carte') + ' da ripassare. Scegli un set e inizia.'; },
        homeTuttoFatto: 'Tutto in ordine per oggi. Le carte torneranno quando sarà il momento giusto.',
        homeVuota: 'Crea una materia, importa le domande e inizia a ripassare. I tuoi dati restano solo su questo dispositivo.',
        comeFunziona: 'Come funziona',
        perIniziare: 'Per iniziare',
        passo1: 'Crea una materia nella pagina <a href="#/materie">Materie</a>.',
        passo2: 'Importa le domande nella pagina <a href="#/importa">Importa</a>.',
        passo3: 'Torna qui e premi «Studia» sul set che vuoi ripassare.',
        haiBackup: 'Hai già un file di backup? Caricalo dalla pagina <a href="#/backup">Backup</a>.',
        importaDomandeLink: 'Importa domande ›',
        materiaVuota: 'Nessuna carta in questa materia.',
        importaLeDomande: 'Importa le domande ›',
        nCarte: function (n) { return plurale(n, 'carta', 'carte'); },
        nNuove: function (n) { return plurale(n, 'nuova', 'nuove'); },
        senzaArgomento: 'Senza argomento',
        daRipassareOggi: 'da ripassare oggi',
        nienteOggi: 'niente da ripassare oggi',
        percAPosto: function (p) { return p + '% a posto per oggi'; },
        studia: 'Studia',
        notaIntervalli: 'Ogni carta che sai torna dopo 1, 3, 7, 14 e poi 30 giorni; quelle che non sai le rivedi subito.',
        giorniDiFila: function (n) { return plurale(n, 'giorno di fila', 'giorni di fila'); },
        percGiuste: function (p) { return p + '% giuste'; },
        linkStatistiche: 'Statistiche ›',

        carteSenzaArgomento: 'Carte senza argomento',
        studiaRiepilogo: function (daFare, tot) { return 'Da ripassare oggi: <strong>' + daFare + '</strong> su ' + plurale(tot, 'carta', 'carte'); },
        sessione: function (n) { return ' · ripassate in questa sessione: ' + n; },
        scatolaN: function (n) { return 'scatola ' + n + ' di 5'; },
        nuovaODaRivedere: 'nuova o da rivedere',
        mostraRisposta: 'Mostra risposta',
        nonSapevo: 'Non sapevo',
        sapevo: 'Sapevo',
        correggiCarta: 'Correggi questa carta ›',
        scorciatoie: 'Scorciatoie: <kbd>Spazio</kbd> gira la carta, <kbd>1</kbd> non sapevo, <kbd>2</kbd> sapevo.',
        finitoTitolo: 'Finito per oggi.',
        finitoTesto: 'Hai ripassato tutte le carte di questo set previste per oggi.',
        prossimeTornano: function (d) { return ' Le prossime tornano il ' + d + '.'; },
        tornaAiSet: 'Torna ai set da ripassare',
        setVuoto: 'Questo set è vuoto.',

        importaEyebrow: 'Nuove carte',
        importaTitolo: 'Importa domande',
        importaSottotitolo: "Un'AI legge il tuo PDF e scrive le flashcard. Tu le incolli qui e sono pronte da studiare.",
        passoAi: "Fai creare le domande a un'AI",
        passoAiTesto: "Copia questo testo, apri un'AI, allega il PDF e incollalo.",
        copiaTesto: 'Copia il testo',
        oppureCopiaApri: 'oppure copia e apri:',
        copiaApri: function (nome) { return 'Copia il testo e apri ' + nome; },
        testoCopiato: 'Testo copiato: incollalo nella chat.',
        controllaAi: "Controlla sempre le risposte dell'AI: dopo l'importazione puoi correggerle dall'Archivio o con «Correggi questa carta» mentre studi.",
        creaPrimaMateria: 'Crea prima una materia nella pagina <a href="#/materie">Materie</a>.',
        passoImporta: 'Importa il risultato',
        materia: 'Materia',
        titoloArgomento: "Titolo dell'argomento",
        esArgomento: 'es. Glitch nei circuiti digitali',
        notaArgomento: "Si riempie da solo con la riga «ARGOMENTO:» dell'AI; puoi correggerlo. Stesso titolo = stesso set.",
        rispostaAi: "Risposta dell'AI (riga <code>ARGOMENTO:</code> e righe <code>domanda;risposta</code>)",
        esRisposta: "Che cos'è un glitch?;Un impulso spurio di breve durata in un circuito digitale.",
        oppureFile: 'oppure scegli un file <code>.csv</code> / <code>.txt</code>:',
        importa: 'Importa',
        notaDoppioni: 'Le domande già presenti nella stessa materia vengono saltate: puoi reimportare senza doppioni.',
        erroreFile: 'Non riesco a leggere il file scelto.',
        selezionaMateria: 'Seleziona una materia.',
        erroreVuoto: 'Scegli un file oppure incolla le domande nel riquadro.',
        erroreIstruzioni: "Hai incollato le istruzioni per l'AI, non le domande. Incolla qui la RISPOSTA che l'AI ti ha dato (le righe domanda;risposta). Non ho salvato niente.",
        importate: function (n, arg) { return 'Importate ' + n + ' carte' + (arg ? " nell'argomento «" + arg + '».' : ' (argomento non indicato).'); },
        giaPresenti: function (n) { return n + ' già presenti, saltate.'; },
        righeNonLette: function (n, elenco) { return n + ' righe non lette (senza «;» tra domanda e risposta): righe ' + elenco + '.'; },
        tipoAria: 'Tipo di domande',
        tipoFlashcard: 'Flashcard',
        tipoQuiz: 'Quiz a scelta multipla',
        rispostaAiQuiz: "Risposta dell'AI (riga <code>ARGOMENTO:</code> e righe <code>domanda;giusta;sbagliata;sbagliata;sbagliata;spiegazione</code>)",
        esRispostaQuiz: "Che cos'è un glitch?;Un impulso spurio di breve durata;Un ritardo costante del segnale;Un errore nel programma;Un guasto permanente della porta;Nasce quando i segnali arrivano alla porta in momenti diversi.",
        conQuiz: function (n) { return n === 1 ? '1 ha il quiz a scelta multipla.' : n + ' hanno il quiz a scelta multipla.'; },
        righeNonLetteQuiz: function (n, elenco) { return n + ' righe non lette (servono domanda, risposta giusta e 3 sbagliate, separate da «;»): righe ' + elenco + '.'; },

        quiz: 'Quiz',
        quizDomandaN: function (i, n) { return 'Domanda ' + i + ' di ' + n; },
        quizGiusta: 'Giusto!',
        quizSbagliata: function (r) { return 'Sbagliato. La risposta giusta è: ' + r; },
        quizAvanti: 'Avanti',
        quizRisultato: 'Vedi il risultato',
        quizFinito: 'Quiz finito.',
        quizPunteggio: function (g, n) { return 'Hai risposto giusto a <strong>' + g + '</strong> ' + (g === 1 ? 'domanda' : 'domande') + ' su ' + n + '.'; },
        quizRifai: 'Rifai il quiz',
        quizRipetiSbagliate: function (n) { return 'Ripeti le sbagliate (' + n + ')'; },
        quizNota: 'Il quiz è solo allenamento: non sposta le carte tra le scatole e non cambia le statistiche.',
        quizScorciatoie: 'Scorciatoie: da <kbd>1</kbd> a <kbd>4</kbd> scegli una risposta, <kbd>Invio</kbd> passa alla domanda dopo.',
        quizVuoto: 'Questo set non ha domande a scelta multipla. Puoi crearle scegliendo «Quiz a scelta multipla» nella pagina Importa.',
        quizImporta: 'Importa un quiz ›',
        sbagliateQuiz: 'Risposte sbagliate del quiz:',
        spiegazione: 'Spiegazione:',

        archivioEyebrow: 'Le tue carte',
        archivioTitolo: 'Archivio',
        tutte: 'Tutte',
        aggiungiAMano: 'Aggiungi una carta a mano',
        argomentoFacoltativo: 'Argomento (facoltativo)',
        domanda: 'Domanda',
        risposta: 'Risposta',
        salvaCarta: 'Salva carta',
        carteInSet: function (n, s) { return plurale(n, 'carta', 'carte') + (s > 1 ? ' in ' + s + ' set' : ''); },
        nessunaCarta: 'Nessuna carta.',
        mostraNascondi: 'Mostra o nascondi le domande',
        rinomina: 'Rinomina',
        assegna: 'Assegna',
        condividi: 'Condividi',
        condividiTitolo: 'Copia il set come testo da incollare in chat',
        eliminaSet: 'Elimina set',
        modifica: 'Modifica',
        elimina: 'Elimina',
        compilaEntrambe: 'Compila sia la domanda sia la risposta.',
        cartaSalvata: 'Carta salvata.',
        cartaEsiste: 'Questa domanda esiste già nella materia.',
        promptRinomina: function (arg, n) { return (arg ? 'Nuovo titolo per «' + arg + '»' : "Titolo dell'argomento") + ' (' + plurale(n, 'carta', 'carte') + '):'; },
        argomentoAggiornato: function (n) { return 'Argomento aggiornato per ' + plurale(n, 'carta', 'carte') + '.'; },
        confermaEliminaSet: function (n) { return 'Eliminare questo set? Verranno tolte ' + plurale(n, 'carta', 'carte') + ' e i loro progressi di ripasso. Non si può annullare.'; },
        setEliminato: function (n) { return 'Set eliminato: ' + plurale(n, 'carta tolta', 'carte tolte') + '.'; },
        confermaEliminaCarta: 'Eliminare questa carta? Non si può annullare.',
        cartaEliminata: 'Carta eliminata.',
        setCopiato: function (n) { return 'Set copiato: ' + plurale(n, 'carta', 'carte') + '. Incollalo in chat: chi lo riceve lo incolla nella sua pagina Importa. I progressi di ripasso non vengono copiati.'; },
        copiaNonRiuscita: 'Il browser non mi ha permesso di copiare il set: seleziona il testo qui sotto e copialo a mano.',

        modificaTitolo: 'Modifica carta',
        argomento: 'Argomento',
        salvaModifiche: 'Salva modifiche',
        annulla: 'Annulla',
        cartaNonEsiste: 'Questa carta non esiste più.',
        modificheSalvate: 'Modifiche salvate.',

        materieEyebrow: 'Organizza',
        materieTitolo: 'Le mie materie',
        nomeMateria: 'Nome della materia',
        esMateria: 'es. Analisi 1',
        aggiungiMateria: 'Aggiungi materia',
        materieSalvate: 'Materie salvate',
        nessunaMateria: 'Non hai ancora aggiunto materie.',
        importaLink: 'Importa ›',
        materiaEsiste: 'Esiste già una materia con questo nome.',
        materiaAggiunta: function (n) { return 'Materia «' + n + '» aggiunta.'; },
        promptRinominaMateria: function (n) { return 'Nuovo nome per «' + n + '»:'; },
        materiaRinominata: 'Materia rinominata.',
        confermaEliminaMateria: function (nome, n) { return 'Eliminare la materia «' + nome + '»' + (n ? ' e le sue ' + plurale(n, 'carta', 'carte') : '') + '? Non si può annullare.'; },
        materiaEliminata: 'Materia eliminata.',

        appInstallata: 'App installata. La trovi tra le app del dispositivo.',
        backupEyebrow: 'I tuoi dati',
        backupTitolo: 'Backup e app',
        backupSottotitolo: 'Materie, carte e progressi restano solo in questo browser. Salva un backup per non perderli o per passarli su un altro dispositivo.',
        salvaBackup: 'Salva un backup',
        oraCi: function (m, c) { return 'Ora ci sono <strong>' + m + '</strong> materie e <strong>' + c + '</strong> carte.'; },
        scaricaBackup: 'Scarica il backup (.json)',
        ripristinaBackup: 'Ripristina un backup',
        ripristinaTesto: 'Sostituisce tutti i dati di questo dispositivo con quelli del file.',
        ripristina: 'Ripristina',
        installaTitolo: "Installa l'app",
        giaInstallata: "Stai già usando l'app installata.",
        installaTesto: 'Aggiungi Recallo alle app del dispositivo: si apre a schermo intero e funziona anche offline.',
        installa: 'Installa Recallo',
        istruzioniInstalla: 'Su <strong>Android</strong> (Chrome): menu ⋮ › «Installa app» o «Aggiungi a schermata Home».<br>'
            + 'Su <strong>iPhone</strong> (Safari): pulsante Condividi › «Aggiungi alla schermata Home».<br>'
            + 'Su <strong>PC</strong> (Chrome o Edge): icona di installazione nella barra degli indirizzi.',
        guidaTitolo: 'Guida',
        guidaTesto: 'Una breve spiegazione di come usare Recallo.',
        rivediGuida: 'Rivedi la guida',
        cancellaTitolo: 'Cancella tutto',
        cancellaTesto: 'Elimina materie, carte e progressi da questo dispositivo. Prima scarica un backup se vuoi tenerli.',
        cancellaPulsante: 'Cancella tutti i dati',
        scegliFile: 'Scegli prima un file di backup .json.',
        backupNonValido: 'Questo file non è un backup di Recallo valido. Non ho cambiato nulla.',
        confermaRipristino: function (a, b) { return 'Sostituire i dati attuali (' + plurale(a, 'carta', 'carte') + ') con quelli del backup (' + plurale(b, 'carta', 'carte') + ')?'; },
        backupRipristinato: function (m, c) { return 'Backup ripristinato: ' + plurale(m, 'materia', 'materie') + ' e ' + plurale(c, 'carta', 'carte') + '.'; },
        confermaCancella: function (c, m) { return 'Cancellare tutte le ' + c + ' carte e le ' + m + ' materie da questo dispositivo? Non si può annullare.'; },
        datiCancellati: 'Tutti i dati sono stati cancellati.',

        statEyebrow: 'I tuoi progressi',
        statTitolo: 'Statistiche',
        statVuote: 'Le statistiche compaiono dopo i primi ripassi. <a href="#/">Inizia a studiare ›</a>',
        tileGiorni: function (n) { return n === 1 ? 'giorno di fila' : 'giorni di fila'; },
        tileGiuste: 'risposte giuste',
        tileOggi: 'ripassi oggi',
        tileImparate: 'carte imparate (scatola 5)',
        graficoTitolo: 'Ripassi degli ultimi 30 giorni',
        suggerimento: function (d, r, g) { return d + ': ' + plurale(r, 'ripasso', 'ripassi') + ', ' + plurale(g, 'giusta', 'giuste'); },
        mostraTabella: 'Mostra i dati in tabella',
        colData: 'Giorno', colRipassi: 'Ripassi', colGiuste: 'Giuste',
        scatoleTitolo: 'Carte per scatola',
        scatola0: 'Scatola 0 · nuove o da rivedere',
        scatolaEtichetta: function (n, g) { return 'Scatola ' + n + ' · torna dopo ' + plurale(g, 'giorno', 'giorni'); },
        notaStorico: "I giorni di fila e il grafico contano i ripassi fatti da quando c'è la pagina Statistiche; la percentuale di risposte giuste conta tutti i ripassi.",

        guidaPassi: [
            ['Benvenuto in Recallo', 'Flashcard che tornano al momento giusto: ripassi solo quello che stai per dimenticare. I tuoi dati restano solo su questo dispositivo.'],
            ['1 · Crea una materia', 'Nella pagina <strong>Materie</strong> aggiungi le materie che studi, per esempio «Analisi 1».'],
            ["2 · Fai scrivere le domande a un'AI", "In <strong>Importa</strong> copia il testo pronto, apri Gemini, Claude o ChatGPT, allega il tuo PDF e incolla nell'app la risposta dell'AI."],
            ["3 · Studia un po' ogni giorno", 'Gira la carta e rispondi con sincerità. Le carte che sai tornano dopo 1, 3, 7, 14 e 30 giorni; le altre le rivedi subito. Hai già un backup? Caricalo da <strong>Backup</strong>.']
        ],
        guidaSalta: 'Salta', guidaIndietro: 'Indietro', guidaAvanti: 'Avanti', guidaInizia: 'Inizia',
        guidaPasso: function (i, n) { return 'Passo ' + i + ' di ' + n; }
    },

    en: {
        navStudia: 'Study', navStatistiche: 'Stats', navImporta: 'Import',
        navArchivio: 'Library', navMaterie: 'Subjects', navBackup: 'Backup',
        temaAria: 'Switch light or dark theme',
        linguaSigla: 'IT', linguaTitolo: "Passa all'italiano",
        salvataggioFallito: "I can't save in the browser (storage full or blocked). Export a backup.",

        testoPerAi: [
            "Read the attached document and create 100 flashcards to review it (fewer if the document is short).",
            "First of all tell me the topic of the questions: on the FIRST line write only",
            "TOPIC: short title of the topic covered (at most 6 words)",
            "Rules:",
            "- Write in the same language as the document, using only information found in it.",
            "- From the second line on, each flashcard on ONE line, in the format: question;answer",
            "- Clear questions about concepts, definitions, causes and effects, formulas. No page or figure numbers.",
            "- Short answers: at most two sentences.",
            "- Do not use semicolons inside the question or the answer.",
            "- No numbering, no headings, no other text: only the TOPIC line and the question;answer lines."
        ].join('\n'),
        testoPerAiQuiz: [
            "Read the attached document and create 50 multiple-choice questions to review it (fewer if the document is short).",
            "First of all tell me the topic of the questions: on the FIRST line write only",
            "TOPIC: short title of the topic covered (at most 6 words)",
            "Rules:",
            "- Write in the same language as the document, using only information found in it.",
            "- From the second line on, each question on ONE line, in the format: question;correct answer;wrong 1;wrong 2;wrong 3;explanation",
            "- The 3 wrong answers must be plausible: use concepts from the same document, not absurd answers.",
            "- Short answers. The explanation is one sentence that adds a useful detail, without repeating the question.",
            "- Mix question types: definitions, causes and effects, comparisons, “which of these is NOT...”, values and dates.",
            "- Do not use semicolons inside the fields.",
            "- No numbering, no headings, no other text: only the TOPIC line and the question lines."
        ].join('\n'),
        prefissoArgomento: 'TOPIC: ',

        homeTitolo: "Today's<br><span class=\"tenue\">review.</span>",
        homeDaRipassare: function (n) { return 'You have <strong>' + n + '</strong> ' + (n === 1 ? 'card' : 'cards') + ' to review. Pick a set and start.'; },
        homeTuttoFatto: 'All done for today. Your cards will come back at the right time.',
        homeVuota: 'Create a subject, import your questions and start reviewing. Your data stays only on this device.',
        comeFunziona: 'How it works',
        perIniziare: 'Getting started',
        passo1: 'Create a subject on the <a href="#/materie">Subjects</a> page.',
        passo2: 'Import questions on the <a href="#/importa">Import</a> page.',
        passo3: 'Come back here and press “Study” on the set you want to review.',
        haiBackup: 'Already have a backup file? Load it from the <a href="#/backup">Backup</a> page.',
        importaDomandeLink: 'Import questions ›',
        materiaVuota: 'No cards in this subject yet.',
        importaLeDomande: 'Import questions ›',
        nCarte: function (n) { return plurale(n, 'card', 'cards'); },
        nNuove: function (n) { return n + ' new'; },
        senzaArgomento: 'No topic',
        daRipassareOggi: 'to review today',
        nienteOggi: 'nothing to review today',
        percAPosto: function (p) { return p + '% done for today'; },
        studia: 'Study',
        notaIntervalli: 'Each card you know comes back after 1, 3, 7, 14 and then 30 days; the ones you miss come back right away.',
        giorniDiFila: function (n) { return n + '-day streak'; },
        percGiuste: function (p) { return p + '% correct'; },
        linkStatistiche: 'Stats ›',

        carteSenzaArgomento: 'Cards without a topic',
        studiaRiepilogo: function (daFare, tot) { return 'To review today: <strong>' + daFare + '</strong> of ' + plurale(tot, 'card', 'cards'); },
        sessione: function (n) { return ' · reviewed this session: ' + n; },
        scatolaN: function (n) { return 'box ' + n + ' of 5'; },
        nuovaODaRivedere: 'new or to review again',
        mostraRisposta: 'Show answer',
        nonSapevo: "Didn't know",
        sapevo: 'Knew it',
        correggiCarta: 'Fix this card ›',
        scorciatoie: "Shortcuts: <kbd>Space</kbd> flips the card, <kbd>1</kbd> didn't know, <kbd>2</kbd> knew it.",
        finitoTitolo: 'Done for today.',
        finitoTesto: 'You reviewed every card due today in this set.',
        prossimeTornano: function (d) { return ' The next ones come back on ' + d + '.'; },
        tornaAiSet: 'Back to your sets',
        setVuoto: 'This set is empty.',

        importaEyebrow: 'New cards',
        importaTitolo: 'Import questions',
        importaSottotitolo: 'An AI reads your PDF and writes the flashcards. You paste them here and they are ready to study.',
        passoAi: 'Have an AI create the questions',
        passoAiTesto: 'Copy this text, open an AI, attach the PDF and paste it.',
        copiaTesto: 'Copy the text',
        oppureCopiaApri: 'or copy and open:',
        copiaApri: function (nome) { return 'Copy the text and open ' + nome; },
        testoCopiato: 'Text copied: paste it into the chat.',
        controllaAi: "Always check the AI's answers: after importing you can fix them from the Library or with “Fix this card” while studying.",
        creaPrimaMateria: 'First create a subject on the <a href="#/materie">Subjects</a> page.',
        passoImporta: 'Import the result',
        materia: 'Subject',
        titoloArgomento: 'Topic title',
        esArgomento: 'e.g. Glitches in digital circuits',
        notaArgomento: "Filled in automatically from the AI's “TOPIC:” line; you can change it. Same title = same set.",
        rispostaAi: "The AI's answer (<code>TOPIC:</code> line and <code>question;answer</code> lines)",
        esRisposta: 'What is a glitch?;A short spurious pulse in a digital circuit.',
        oppureFile: 'or choose a <code>.csv</code> / <code>.txt</code> file:',
        importa: 'Import',
        notaDoppioni: 'Questions already in the same subject are skipped: you can re-import without duplicates.',
        erroreFile: "I can't read the chosen file.",
        selezionaMateria: 'Select a subject.',
        erroreVuoto: 'Choose a file or paste the questions in the box.',
        erroreIstruzioni: 'You pasted the instructions for the AI, not the questions. Paste here the ANSWER the AI gave you (the question;answer lines). Nothing was saved.',
        importate: function (n, arg) { return 'Imported ' + plurale(n, 'card', 'cards') + (arg ? ' into the topic “' + arg + '”.' : ' (no topic given).'); },
        giaPresenti: function (n) { return n + ' already there, skipped.'; },
        righeNonLette: function (n, elenco) { return plurale(n, 'line', 'lines') + ' not read (no “;” between question and answer): lines ' + elenco + '.'; },
        tipoAria: 'Question type',
        tipoFlashcard: 'Flashcards',
        tipoQuiz: 'Multiple-choice quiz',
        rispostaAiQuiz: "The AI's answer (<code>TOPIC:</code> line and <code>question;correct;wrong;wrong;wrong;explanation</code> lines)",
        esRispostaQuiz: 'What is a glitch?;A short spurious pulse;A constant signal delay;A bug in the program;A permanent gate failure;It happens when signals reach the gate at different times.',
        conQuiz: function (n) { return n === 1 ? '1 has a multiple-choice quiz.' : n + ' have a multiple-choice quiz.'; },
        righeNonLetteQuiz: function (n, elenco) { return plurale(n, 'line', 'lines') + ' not read (they need a question, the correct answer and 3 wrong ones, separated by “;”): lines ' + elenco + '.'; },

        quiz: 'Quiz',
        quizDomandaN: function (i, n) { return 'Question ' + i + ' of ' + n; },
        quizGiusta: 'Correct!',
        quizSbagliata: function (r) { return 'Wrong. The correct answer is: ' + r; },
        quizAvanti: 'Next',
        quizRisultato: 'See the result',
        quizFinito: 'Quiz done.',
        quizPunteggio: function (g, n) { return 'You got <strong>' + g + '</strong> of ' + plurale(n, 'question', 'questions') + ' right.'; },
        quizRifai: 'Take the quiz again',
        quizRipetiSbagliate: function (n) { return 'Retry the wrong ones (' + n + ')'; },
        quizNota: "The quiz is just practice: it doesn't move cards between boxes and doesn't change your stats.",
        quizScorciatoie: 'Shortcuts: <kbd>1</kbd> to <kbd>4</kbd> pick an answer, <kbd>Enter</kbd> goes to the next question.',
        quizVuoto: 'This set has no multiple-choice questions. You can create them by choosing “Multiple-choice quiz” on the Import page.',
        quizImporta: 'Import a quiz ›',
        sbagliateQuiz: 'Wrong answers in the quiz:',
        spiegazione: 'Explanation:',

        archivioEyebrow: 'Your cards',
        archivioTitolo: 'Library',
        tutte: 'All',
        aggiungiAMano: 'Add a card by hand',
        argomentoFacoltativo: 'Topic (optional)',
        domanda: 'Question',
        risposta: 'Answer',
        salvaCarta: 'Save card',
        carteInSet: function (n, s) { return plurale(n, 'card', 'cards') + (s > 1 ? ' in ' + s + ' sets' : ''); },
        nessunaCarta: 'No cards.',
        mostraNascondi: 'Show or hide the questions',
        rinomina: 'Rename',
        assegna: 'Set topic',
        condividi: 'Share',
        condividiTitolo: 'Copy the set as text to paste in a chat',
        eliminaSet: 'Delete set',
        modifica: 'Edit',
        elimina: 'Delete',
        compilaEntrambe: 'Fill in both the question and the answer.',
        cartaSalvata: 'Card saved.',
        cartaEsiste: 'This question already exists in the subject.',
        promptRinomina: function (arg, n) { return (arg ? 'New title for “' + arg + '”' : 'Topic title') + ' (' + plurale(n, 'card', 'cards') + '):'; },
        argomentoAggiornato: function (n) { return 'Topic updated for ' + plurale(n, 'card', 'cards') + '.'; },
        confermaEliminaSet: function (n) { return 'Delete this set? ' + plurale(n, 'card', 'cards') + ' and their review progress will be removed. This cannot be undone.'; },
        setEliminato: function (n) { return 'Set deleted: ' + plurale(n, 'card', 'cards') + ' removed.'; },
        confermaEliminaCarta: 'Delete this card? This cannot be undone.',
        cartaEliminata: 'Card deleted.',
        setCopiato: function (n) { return 'Set copied: ' + plurale(n, 'card', 'cards') + '. Paste it into a chat: whoever receives it pastes it on their Import page. Review progress is not copied.'; },
        copiaNonRiuscita: "The browser didn't let me copy the set: select the text below and copy it yourself.",

        modificaTitolo: 'Edit card',
        argomento: 'Topic',
        salvaModifiche: 'Save changes',
        annulla: 'Cancel',
        cartaNonEsiste: 'This card no longer exists.',
        modificheSalvate: 'Changes saved.',

        materieEyebrow: 'Organize',
        materieTitolo: 'My subjects',
        nomeMateria: 'Subject name',
        esMateria: 'e.g. Calculus 1',
        aggiungiMateria: 'Add subject',
        materieSalvate: 'Saved subjects',
        nessunaMateria: "You haven't added any subjects yet.",
        importaLink: 'Import ›',
        materiaEsiste: 'A subject with this name already exists.',
        materiaAggiunta: function (n) { return 'Subject “' + n + '” added.'; },
        promptRinominaMateria: function (n) { return 'New name for “' + n + '”:'; },
        materiaRinominata: 'Subject renamed.',
        confermaEliminaMateria: function (nome, n) { return 'Delete the subject “' + nome + '”' + (n ? ' and its ' + plurale(n, 'card', 'cards') : '') + '? This cannot be undone.'; },
        materiaEliminata: 'Subject deleted.',

        appInstallata: 'App installed. You can find it among your device apps.',
        backupEyebrow: 'Your data',
        backupTitolo: 'Backup & app',
        backupSottotitolo: "Subjects, cards and progress stay only in this browser. Save a backup so you don't lose them, or to move them to another device.",
        salvaBackup: 'Save a backup',
        oraCi: function (m, c) { return 'There are now <strong>' + m + '</strong> subjects and <strong>' + c + '</strong> cards.'; },
        scaricaBackup: 'Download backup (.json)',
        ripristinaBackup: 'Restore a backup',
        ripristinaTesto: 'Replaces all data on this device with the data in the file.',
        ripristina: 'Restore',
        installaTitolo: 'Install the app',
        giaInstallata: "You're already using the installed app.",
        installaTesto: 'Add Recallo to your device apps: it opens full screen and works offline too.',
        installa: 'Install Recallo',
        istruzioniInstalla: 'On <strong>Android</strong> (Chrome): menu ⋮ › “Install app” or “Add to Home screen”.<br>'
            + 'On <strong>iPhone</strong> (Safari): Share button › “Add to Home Screen”.<br>'
            + 'On <strong>PC</strong> (Chrome or Edge): install icon in the address bar.',
        guidaTitolo: 'Guide',
        guidaTesto: 'A short explanation of how to use Recallo.',
        rivediGuida: 'Show the guide again',
        cancellaTitolo: 'Delete everything',
        cancellaTesto: 'Deletes subjects, cards and progress from this device. Download a backup first if you want to keep them.',
        cancellaPulsante: 'Delete all data',
        scegliFile: 'Choose a .json backup file first.',
        backupNonValido: 'This file is not a valid Recallo backup. Nothing was changed.',
        confermaRipristino: function (a, b) { return 'Replace the current data (' + plurale(a, 'card', 'cards') + ') with the backup (' + plurale(b, 'card', 'cards') + ')?'; },
        backupRipristinato: function (m, c) { return 'Backup restored: ' + plurale(m, 'subject', 'subjects') + ' and ' + plurale(c, 'card', 'cards') + '.'; },
        confermaCancella: function (c, m) { return 'Delete all ' + c + ' cards and ' + m + ' subjects from this device? This cannot be undone.'; },
        datiCancellati: 'All data has been deleted.',

        statEyebrow: 'Your progress',
        statTitolo: 'Stats',
        statVuote: 'Stats appear after your first reviews. <a href="#/">Start studying ›</a>',
        tileGiorni: function () { return 'day streak'; },
        tileGiuste: 'correct answers',
        tileOggi: 'reviews today',
        tileImparate: 'mastered cards (box 5)',
        graficoTitolo: 'Reviews in the last 30 days',
        suggerimento: function (d, r, g) { return d + ': ' + plurale(r, 'review', 'reviews') + ', ' + g + ' correct'; },
        mostraTabella: 'Show the data as a table',
        colData: 'Day', colRipassi: 'Reviews', colGiuste: 'Correct',
        scatoleTitolo: 'Cards by box',
        scatola0: 'Box 0 · new or to review again',
        scatolaEtichetta: function (n, g) { return 'Box ' + n + ' · back after ' + plurale(g, 'day', 'days'); },
        notaStorico: 'The streak and the chart count reviews made since the Stats page was added; the correct-answer percentage counts all reviews.',

        guidaPassi: [
            ['Welcome to Recallo', 'Flashcards that come back at the right time: you only review what you are about to forget. Your data stays only on this device.'],
            ['1 · Create a subject', 'On the <strong>Subjects</strong> page add the subjects you study, for example “Calculus 1”.'],
            ['2 · Let an AI write the questions', "On <strong>Import</strong> copy the ready-made text, open Gemini, Claude or ChatGPT, attach your PDF and paste the AI's answer into the app."],
            ['3 · Study a little every day', 'Flip the card and answer honestly. Cards you know come back after 1, 3, 7, 14 and 30 days; the others come back right away. Already have a backup? Load it from <strong>Backup</strong>.']
        ],
        guidaSalta: 'Skip', guidaIndietro: 'Back', guidaAvanti: 'Next', guidaInizia: 'Start',
        guidaPasso: function (i, n) { return 'Step ' + i + ' of ' + n; }
    }
};

function leggiLingua() {
    try {
        var salvata = localStorage.getItem(CHIAVE_LINGUA);
        if (salvata === 'it' || salvata === 'en') { return salvata; }
    } catch (e) { /* memoria non disponibile: decide il browser */ }
    return /^it\b/i.test(navigator.language || '') ? 'it' : 'en';
}

var lingua = leggiLingua();

// Testo nella lingua scelta; se manca, quello italiano. I testi con numeri sono funzioni.
function t(chiave) {
    var valore = TESTI[lingua][chiave];
    if (valore === undefined) { valore = TESTI.it[chiave]; }
    if (typeof valore === 'function') { return valore.apply(null, Array.prototype.slice.call(arguments, 1)); }
    return valore;
}

function localeAttuale() { return lingua === 'it' ? 'it-IT' : 'en-GB'; }

/* --- Dati ---------------------------------------------------------------- */

// storico: { 'AAAA-MM-GG': [ripassi, giuste] } — serve a statistiche e grafico.
function datiVuoti() {
    return { app: 'ripasso', versione: VERSIONE_DATI, materie: [], carte: [], storico: {}, prossimoId: 1 };
}

function datiValidi(d) {
    if (!d || typeof d !== 'object' || !Array.isArray(d.materie) || !Array.isArray(d.carte)) { return false; }
    var idMaterie = {};
    for (var i = 0; i < d.materie.length; i++) {
        var m = d.materie[i];
        if (!m || typeof m.id !== 'number' || typeof m.nome !== 'string' || !m.nome.trim()) { return false; }
        idMaterie[m.id] = true;
    }
    for (var j = 0; j < d.carte.length; j++) {
        var c = d.carte[j];
        if (!c || typeof c.id !== 'number' || !idMaterie[c.materiaId]
            || typeof c.domanda !== 'string' || typeof c.risposta !== 'string') { return false; }
    }
    return true;
}

function interoPositivo(valore) { return Math.max(parseInt(valore, 10) || 0, 0); }

// Completa i campi mancanti (es. file di backup scritti a mano o vecchi).
function normalizzaDati(d) {
    var massimo = 0;
    d.materie.forEach(function (m) { massimo = Math.max(massimo, m.id); m.nome = m.nome.trim(); });
    d.carte.forEach(function (c) {
        massimo = Math.max(massimo, c.id);
        c.argomento = pulisciArgomento(c.argomento || '');
        c.scatola = Math.min(interoPositivo(c.scatola), ULTIMA_SCATOLA);
        // Date scritte male (es. backup modificati a mano) vengono scartate.
        c.prossimo = FORMATO_DATA.test(c.prossimo) ? c.prossimo : null;
        c.ultimo = typeof c.ultimo === 'string' && !isNaN(Date.parse(c.ultimo)) ? c.ultimo : null;
        c.ripassi = interoPositivo(c.ripassi);
        c.errori = interoPositivo(c.errori);
        // Campi facoltativi del quiz: solo testi, al massimo 3 risposte sbagliate.
        var sbagliate = Array.isArray(c.sbagliate) ? c.sbagliate.filter(function (s) {
            return typeof s === 'string' && s.trim();
        }).map(function (s) { return s.trim(); }).slice(0, MAX_SBAGLIATE) : [];
        if (sbagliate.length) {
            c.sbagliate = sbagliate;
            if (typeof c.spiegazione === 'string' && c.spiegazione.trim()) { c.spiegazione = c.spiegazione.trim(); } else { delete c.spiegazione; }
        } else {
            delete c.sbagliate;
            delete c.spiegazione;
        }
    });
    var storico = {};
    if (d.storico && typeof d.storico === 'object') {
        Object.keys(d.storico).forEach(function (giorno) {
            var v = d.storico[giorno];
            if (!FORMATO_DATA.test(giorno) || !Array.isArray(v)) { return; }
            var ripassi = interoPositivo(v[0]);
            if (ripassi) { storico[giorno] = [ripassi, Math.min(interoPositivo(v[1]), ripassi)]; }
        });
    }
    d.storico = storico;
    d.app = 'ripasso';
    d.versione = VERSIONE_DATI;
    d.prossimoId = Math.max(d.prossimoId || 1, massimo + 1);
    return d;
}

function caricaDati() {
    try {
        var testo = localStorage.getItem(CHIAVE_DATI);
        if (testo) {
            var d = JSON.parse(testo);
            if (datiValidi(d)) { return normalizzaDati(d); }
        }
    } catch (e) { /* memoria non disponibile o dati rovinati: si parte vuoti */ }
    return datiVuoti();
}

var dati = caricaDati();

function salvaDati() {
    try {
        localStorage.setItem(CHIAVE_DATI, JSON.stringify(dati));
        return true;
    } catch (e) {
        mostraMessaggio(t('salvataggioFallito'), true);
        return false;
    }
}

function nuovoId() { return dati.prossimoId++; }

function materiaPerId(id) {
    for (var i = 0; i < dati.materie.length; i++) { if (dati.materie[i].id === id) { return dati.materie[i]; } }
    return null;
}

function cartaPerId(id) {
    for (var i = 0; i < dati.carte.length; i++) { if (dati.carte[i].id === id) { return dati.carte[i]; } }
    return null;
}

function confronta(a, b) { return a.localeCompare(b, lingua, { sensitivity: 'base' }); }

function materieOrdinate() {
    return dati.materie.slice().sort(function (a, b) { return confronta(a.nome, b.nome); });
}

/* --- Utilità ------------------------------------------------------------- */

function esc(testo) {
    return String(testo == null ? '' : testo)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function normalizza(testo) {
    return String(testo || '').toLowerCase().normalize('NFKD')
        .replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
}

function pulisciArgomento(testo) {
    return String(testo || '').replace(/\s+/g, ' ').trim().slice(0, LUNGHEZZA_ARGOMENTO);
}

function dataLocale(data) {
    var m = String(data.getMonth() + 1).padStart(2, '0');
    var g = String(data.getDate()).padStart(2, '0');
    return data.getFullYear() + '-' + m + '-' + g;
}

function oggi() { return dataLocale(new Date()); }

function traGiorni(giorni) {
    var d = new Date();
    d.setDate(d.getDate() + giorni);
    return dataLocale(d);
}

function daIso(iso) {
    var p = iso.split('-');
    return new Date(+p[0], +p[1] - 1, +p[2]);
}

// Data nella lingua scelta. Il risultato va comunque passato a esc() prima di metterlo nella pagina.
function dataLeggibile(iso, breve) {
    if (!FORMATO_DATA.test(iso || '')) { return String(iso || ''); }
    var opzioni = breve ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'long', year: 'numeric' };
    return daIso(iso).toLocaleDateString(localeAttuale(), opzioni);
}

function daRipassare(carta) { return !carta.prossimo || carta.prossimo <= oggi(); }

function urlStudia(materiaId, argomento) {
    return '#/studia?m=' + materiaId + '&a=' + encodeURIComponent(argomento || '');
}

// nuovo = true fa ripartire il quiz da capo (link dalla home e dopo l'importazione).
function urlQuiz(materiaId, argomento, nuovo) {
    return '#/quiz?m=' + materiaId + '&a=' + encodeURIComponent(argomento || '') + (nuovo ? '&nuovo=1' : '');
}

function haQuiz(carta) { return Array.isArray(carta.sbagliate) && carta.sbagliate.length > 0; }

// Copia mescolata di un elenco (algoritmo di Fisher-Yates).
function mescola(elenco) {
    var a = elenco.slice();
    for (var i = a.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var x = a[i]; a[i] = a[j]; a[j] = x;
    }
    return a;
}

function iniziaCon(testo, prefissi) {
    return prefissi.some(function (p) { return testo.indexOf(p) === 0; });
}

// Copia un testo negli appunti. Restituisce una promessa: true se è riuscito.
function copiaNegliAppunti(testo) {
    function vecchioMetodo() {
        var campo = document.createElement('textarea');
        campo.value = testo;
        campo.setAttribute('readonly', '');
        campo.style.position = 'fixed';
        campo.style.opacity = '0';
        document.body.appendChild(campo);
        campo.select();
        var ok = false;
        try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
        campo.remove();
        return ok;
    }
    if (navigator.clipboard && window.isSecureContext) {
        return navigator.clipboard.writeText(testo).then(function () { return true; }, vecchioMetodo);
    }
    return Promise.resolve(vecchioMetodo());
}

/* --- Set (materia + argomento) -------------------------------------------- */

function setDellaMateria(materiaId) {
    var mappa = {};
    dati.carte.forEach(function (c) {
        if (c.materiaId !== materiaId) { return; }
        var s = mappa[c.argomento] || (mappa[c.argomento] = { argomento: c.argomento, carte: [] });
        s.carte.push(c);
    });
    return Object.keys(mappa).map(function (k) { return mappa[k]; }).sort(function (a, b) {
        if (!a.argomento !== !b.argomento) { return a.argomento ? -1 : 1; } // "senza argomento" in fondo
        return confronta(a.argomento, b.argomento);
    });
}

function carteDelSet(materiaId, argomento) {
    return dati.carte.filter(function (c) { return c.materiaId === materiaId && c.argomento === argomento; });
}

/* --- Importazione e condivisione ------------------------------------------- */

// Legge testo in stile CSV (virgolette solo a inizio campo, come il modulo csv di Python).
function righeCsv(testo, separatore) {
    var righe = [], campi = [], campo = '', tra = false, iniziato = false;
    for (var i = 0; i < testo.length; i++) {
        var ch = testo[i];
        if (tra) {
            if (ch === '"') {
                if (testo[i + 1] === '"') { campo += '"'; i++; } else { tra = false; }
            } else { campo += ch; }
        } else if (ch === '"' && campo === '') {
            tra = true; iniziato = true;
        } else if (ch === separatore) {
            campi.push(campo); campo = ''; iniziato = true;
        } else if (ch === '\n' || ch === '\r') {
            if (ch === '\r' && testo[i + 1] === '\n') { i++; }
            campi.push(campo); righe.push(campi); campi = []; campo = ''; iniziato = false;
        } else {
            campo += ch; iniziato = true;
        }
    }
    if (iniziato || campo !== '' || campi.length) { campi.push(campo); righe.push(campi); }
    return righe;
}

// Un campo da scrivere in una riga "domanda;risposta": tra virgolette se serve.
function campoCsv(testo) {
    return /[;"\r\n]/.test(testo) ? '"' + testo.replace(/"/g, '""') + '"' : testo;
}

// Restituisce { coppie: [[domanda, risposta, sbagliate?, spiegazione?]], scartate: [numeri di riga], argomento, quiz }.
function leggiTestoImportazione(testo) {
    var righe = testo.split(/\r?\n/);
    var conTab = righe.some(function (r) { return r.indexOf('\t') >= 0; });
    var conPuntoVirgola = righe.some(function (r) { return r.indexOf(';') >= 0; });
    var separatore = conTab && !conPuntoVirgola ? '\t' : ';';
    var risultato = { coppie: [], scartate: [], argomento: '', quiz: false };
    var primaRigaUtile = true; // l'intestazione può venire dopo la riga ARGOMENTO
    var tutte = righeCsv(testo, separatore);

    function rigaVuota(campi) { return !campi.some(function (c) { return c.trim(); }); }
    function rigaArgomento(campi) { return iniziaCon(normalizza(campi.join(separatore).trim()), PREFISSI_ARGOMENTO); }

    // Quiz se la maggior parte delle righe con più di 2 campi ha domanda, giusta e 3 sbagliate.
    // Le righe con 2 campi restano flashcard (es. un set condiviso con carte dei due tipi).
    var conPiuCampi = 0, daQuiz = 0;
    tutte.forEach(function (campi) {
        if (rigaVuota(campi) || rigaArgomento(campi) || campi.length < 3) { return; }
        conPiuCampi++;
        if (campi.length >= CAMPI_QUIZ) { daQuiz++; }
    });
    risultato.quiz = daQuiz > 0 && daQuiz * 2 >= conPiuCampi;

    tutte.forEach(function (campi, indice) {
        var numero = indice + 1;
        if (rigaVuota(campi)) { return; }
        var rigaIntera = campi.join(separatore).trim();
        if (rigaArgomento(campi)) {
            if (!risultato.argomento) { risultato.argomento = pulisciArgomento(rigaIntera.split(':').slice(1).join(':')); }
            return;
        }
        if (risultato.quiz && campi.length > 2) {
            var eraPrimaQuiz = primaRigaUtile;
            primaRigaUtile = false;
            var pulite = campi.map(function (c) { return c.trim(); });
            if (eraPrimaQuiz && INTESTAZIONI.indexOf(normalizza(pulite[0])) >= 0) { return; } // intestazione
            var sbagliate = pulite.slice(2, 2 + MAX_SBAGLIATE);
            // Un separatore in più dentro la spiegazione: rimetto insieme i pezzi.
            var spiegazione = pulite.slice(2 + MAX_SBAGLIATE).join(separatore === ';' ? '; ' : ' ').trim();
            if (campi.length < CAMPI_QUIZ || !pulite[0] || !pulite[1] || sbagliate.some(function (s) { return !s; })) {
                risultato.scartate.push(numero);
                return;
            }
            risultato.coppie.push([pulite[0], pulite[1], sbagliate, spiegazione]);
            return;
        }
        // Un separatore in più dentro la risposta: rimetto insieme i pezzi così come erano.
        var domanda = campi[0].trim();
        var risposta = campi.slice(1).join(separatore).trim();
        var eraPrima = primaRigaUtile;
        primaRigaUtile = false;
        if (!domanda || !risposta) { risultato.scartate.push(numero); return; }
        if (eraPrima && INTESTAZIONI.indexOf(normalizza(domanda)) >= 0) { return; } // intestazione
        risultato.coppie.push([domanda, risposta]);
    });
    return risultato;
}

// Testo del set da incollare in chat: lo stesso formato che la pagina Importa sa leggere.
function testoCondivisione(argomento, carte) {
    var righe = [];
    if (argomento) { righe.push(t('prefissoArgomento') + argomento); }
    carte.forEach(function (c) {
        var campi = [c.domanda, c.risposta];
        if (haQuiz(c)) { campi = campi.concat(c.sbagliate, [c.spiegazione || '']); }
        righe.push(campi.map(campoCsv).join(';'));
    });
    return righe.join('\n');
}

function sembraTestoIstruzioni(testo) {
    var testoNormale = normalizza(testo);
    return FRASI_ISTRUZIONI.filter(function (f) { return testoNormale.indexOf(normalizza(f)) >= 0; }).length >= 2;
}

// Aggiunge le carte alla materia saltando quelle già presenti. Restituisce i conteggi.
function importaCarte(materiaId, argomento, coppie) {
    var esistenti = {};
    dati.carte.forEach(function (c) { if (c.materiaId === materiaId) { esistenti[normalizza(c.domanda)] = true; } });
    var nuove = 0, doppie = 0, conQuiz = 0;
    coppie.forEach(function (coppia) {
        var chiave = normalizza(coppia[0]);
        if (esistenti[chiave]) { doppie++; return; }
        esistenti[chiave] = true;
        var carta = {
            id: nuovoId(), materiaId: materiaId, argomento: argomento,
            domanda: coppia[0], risposta: coppia[1],
            scatola: 0, prossimo: null, ultimo: null, ripassi: 0, errori: 0,
            creata: oggi()
        };
        // Campi facoltativi del quiz: la carta resta anche una flashcard normale.
        if (coppia[2] && coppia[2].length) {
            carta.sbagliate = coppia[2].slice(0, MAX_SBAGLIATE);
            if (coppia[3]) { carta.spiegazione = coppia[3]; }
            conQuiz++;
        }
        dati.carte.push(carta);
        nuove++;
    });
    return { nuove: nuove, doppie: doppie, conQuiz: conQuiz };
}

/* --- Ripasso e statistiche --------------------------------------------------- */

function registraEsito(carta, sapevo) {
    if (sapevo) {
        carta.scatola = Math.min(carta.scatola + 1, ULTIMA_SCATOLA);
        carta.prossimo = traGiorni(GIORNI_PER_SCATOLA[carta.scatola]);
    } else {
        carta.scatola = 0;
        carta.prossimo = oggi(); // la rivedi ancora oggi, dopo le altre
        carta.errori++;
    }
    carta.ripassi++;
    carta.ultimo = new Date().toISOString();
    var giorno = dati.storico[oggi()] || (dati.storico[oggi()] = [0, 0]);
    giorno[0]++;
    if (sapevo) { giorno[1]++; }
}

// Prima le carte mai viste, poi quelle ripassate da più tempo:
// una carta appena sbagliata finisce in fondo e torna più tardi.
function prossimaCarta(carte) {
    return carte.filter(daRipassare).sort(function (a, b) {
        var ua = a.ultimo || '', ub = b.ultimo || '';
        return ua < ub ? -1 : ua > ub ? 1 : a.id - b.id;
    })[0] || null;
}

function statistiche() {
    var ripassi = 0, errori = 0, scatole = [0, 0, 0, 0, 0, 0];
    dati.carte.forEach(function (c) {
        ripassi += c.ripassi;
        errori += Math.min(c.errori, c.ripassi);
        scatole[c.scatola]++;
    });

    // Giorni di fila: se oggi non hai ancora studiato, la serie di ieri vale ancora.
    var giorno = new Date();
    if (!dati.storico[dataLocale(giorno)]) { giorno.setDate(giorno.getDate() - 1); }
    var diFila = 0;
    while (dati.storico[dataLocale(giorno)]) { diFila++; giorno.setDate(giorno.getDate() - 1); }

    var ultimi = [];
    for (var i = GIORNI_GRAFICO - 1; i >= 0; i--) {
        var d = traGiorni(-i);
        var v = dati.storico[d] || [0, 0];
        ultimi.push({ data: d, ripassi: v[0], giuste: v[1] });
    }
    var diOggi = dati.storico[oggi()] || [0, 0];
    return {
        ripassi: ripassi,
        percentuale: ripassi ? Math.round((ripassi - errori) / ripassi * 100) : 0,
        diFila: diFila,
        oggi: diOggi[0],
        scatole: scatole,
        ultimi: ultimi
    };
}

/* --- Navigazione ----------------------------------------------------------- */

var app = document.getElementById('app');
var messaggioInAttesa = null;
var sessione = { chiave: '', fatte: 0 };   // carte ripassate nella sessione di studio attuale
var setAperto = null;                      // set aperto nell'archivio
var testoDaCopiare = null;                 // set da copiare a mano se gli appunti sono bloccati

function rottaAttuale() {
    var hash = location.hash.replace(/^#/, '') || '/';
    var parti = hash.split('?');
    return { nome: parti[0].replace(/^\//, '') || 'home', parametri: new URLSearchParams(parti[1] || '') };
}

function vai(indirizzo) {
    if (location.hash === indirizzo) { disegna(); } else { location.hash = indirizzo; }
}

function mostraMessaggio(testo, errore) {
    messaggioInAttesa = { testo: testo, errore: !!errore };
}

function bloccoMessaggio() {
    if (!messaggioInAttesa) { return ''; }
    var m = messaggioInAttesa;
    messaggioInAttesa = null;
    return '<p class="' + (m.errore ? 'errore' : 'avviso') + '">' + esc(m.testo) + '</p>';
}

var PAGINE = {
    home: paginaHome, studia: paginaStudia, quiz: paginaQuiz, statistiche: paginaStatistiche, importa: paginaImporta,
    archivio: paginaArchivio, modifica: paginaModifica, materie: paginaMaterie, backup: paginaBackup
};

// Testi fissi della pagina (menu, pulsanti in alto) nella lingua scelta.
function traduciInterfaccia() {
    document.documentElement.lang = lingua;
    document.querySelectorAll('[data-t]').forEach(function (el) { el.textContent = t(el.dataset.t); });
    document.querySelectorAll('[data-t-aria]').forEach(function (el) {
        el.setAttribute('aria-label', t(el.dataset.tAria));
        el.title = t(el.dataset.tAria);
    });
    var pulsanteLingua = document.getElementById('lingua');
    pulsanteLingua.textContent = t('linguaSigla');
    pulsanteLingua.title = t('linguaTitolo');
    pulsanteLingua.setAttribute('aria-label', t('linguaTitolo'));
}

function disegna() {
    var rotta = rottaAttuale();
    var pagina = PAGINE[rotta.nome] || paginaHome;
    document.querySelectorAll('.nav-link a').forEach(function (a) {
        var attiva = a.dataset.rotta === rotta.nome || (a.dataset.rotta === 'home' && (rotta.nome === 'studia' || rotta.nome === 'quiz'));
        if (attiva) { a.setAttribute('aria-current', 'page'); } else { a.removeAttribute('aria-current'); }
    });
    nascondiSuggerimento();
    pagina(rotta.parametri);
    app.classList.remove('entra');
    void app.offsetWidth; // fa ripartire l'animazione di entrata
    app.classList.add('entra');
    window.scrollTo(0, 0);
}

window.addEventListener('hashchange', disegna);

/* --- Pagina: Studia (home) ------------------------------------------------- */

function paginaHome() {
    var materie = materieOrdinate();
    var totale = dati.carte.filter(daRipassare).length;
    var html = '<header class="hero"><p class="eyebrow">Recallo</p>'
        + '<h1>' + t('homeTitolo') + '</h1><p class="sottotitolo">';
    if (totale) {
        html += t('homeDaRipassare', totale);
    } else if (dati.carte.length) {
        html += t('homeTuttoFatto');
    } else {
        html += t('homeVuota');
    }
    html += '</p>';
    var s = statistiche();
    if (s.ripassi) {
        html += '<p class="riepilogo"><strong>' + esc(t('giorniDiFila', s.diFila)) + '</strong> · '
            + esc(t('percGiuste', s.percentuale)) + ' · <a href="#/statistiche">' + esc(t('linkStatistiche')) + '</a></p>';
    }
    html += '</header>' + bloccoMessaggio();

    if (!materie.length) {
        html += '<section class="risultato"><h2>' + t('perIniziare') + '</h2><ol>'
            + '<li>' + t('passo1') + '</li><li>' + t('passo2') + '</li><li>' + t('passo3') + '</li></ol>'
            + '<p><small>' + t('haiBackup') + '</small></p>'
            + '<button type="button" class="pulsante-tenue" data-guida>' + esc(t('comeFunziona')) + '</button></section>';
        app.innerHTML = html;
        collegaPulsantiGuida();
        return;
    }

    var indice = 0;
    materie.forEach(function (m) {
        var elenco = setDellaMateria(m.id);
        html += '<section class="materia"><div class="materia-testa"><h2>' + esc(m.nome) + '</h2>'
            + '<a href="#/importa?m=' + m.id + '">' + esc(t('importaDomandeLink')) + '</a></div>';
        if (!elenco.length) {
            html += '<p class="vuota">' + esc(t('materiaVuota')) + ' <a href="#/importa?m=' + m.id + '">' + esc(t('importaLeDomande')) + '</a></p></section>';
            return;
        }
        html += '<div class="bento">';
        elenco.forEach(function (set) {
            var tot = set.carte.length;
            var daFare = set.carte.filter(daRipassare).length;
            var nuove = set.carte.filter(function (c) { return !c.ultimo; }).length;
            var percento = tot ? Math.round((tot - daFare) / tot * 100) : 0;
            var azioni = (daFare ? '<a class="pulsante" href="' + urlStudia(m.id, set.argomento) + '">' + esc(t('studia')) + '</a>' : '')
                + (set.carte.some(haQuiz) ? '<a class="pulsante pulsante-tenue" href="' + urlQuiz(m.id, set.argomento, true) + '">' + esc(t('quiz')) + '</a>' : '');
            html += '<article class="scheda-set' + (daFare ? '' : ' a-posto') + '" style="--i:' + (indice++) + '">'
                + '<span class="tag">' + esc(t('nCarte', tot)) + (nuove ? ' · ' + esc(t('nNuove', nuove)) : '') + '</span>'
                + '<h3>' + esc(set.argomento || t('senzaArgomento')) + '</h3>'
                + '<div class="numero-grande">' + (daFare || '✓') + '</div>'
                + '<small>' + esc(daFare ? t('daRipassareOggi') : t('nienteOggi')) + '</small>'
                + '<div class="barra" title="' + esc(t('percAPosto', percento)) + '"><i style="width:' + percento + '%"></i></div>'
                + '<small>' + esc(t('percAPosto', percento)) + '</small><div class="spazio"></div>'
                + (azioni ? '<div class="azioni-scheda">' + azioni + '</div>' : '')
                + '</article>';
        });
        html += '</div></section>';
    });
    html += '<p class="scorciatoie"><small>' + esc(t('notaIntervalli'))
        + ' <button type="button" class="pulsante-link" data-guida>' + esc(t('comeFunziona')) + '</button></small></p>';
    app.innerHTML = html;
    collegaPulsantiGuida();
}

/* --- Pagina: studio di un set ---------------------------------------------- */

function paginaStudia(p) {
    tastiStudio = null; // le scorciatoie valgono solo per la carta mostrata ora
    var materia = materiaPerId(parseInt(p.get('m'), 10));
    if (!materia) { vai('#/'); return; }
    var argomento = pulisciArgomento(p.get('a') || '');
    var chiave = materia.id + '|' + argomento;
    if (sessione.chiave !== chiave) { sessione = { chiave: chiave, fatte: 0 }; }

    var carte = carteDelSet(materia.id, argomento);
    var daFare = carte.filter(daRipassare).length;
    var carta = prossimaCarta(carte);

    var html = '<p class="eyebrow">' + esc(materia.nome) + '</p>'
        + '<h1>' + esc(argomento || t('carteSenzaArgomento')) + '</h1>'
        + '<p class="sottotitolo">' + t('studiaRiepilogo', daFare, carte.length)
        + (sessione.fatte ? esc(t('sessione', sessione.fatte)) : '') + '</p>' + bloccoMessaggio();

    if (carta) {
        html += '<div class="flip" id="carta"><div class="flip-interno">'
            + '<section class="faccia fronte">'
            + '<p class="etichetta">' + esc(carta.scatola ? t('scatolaN', carta.scatola) : t('nuovaODaRivedere')) + '</p>'
            + '<h2>' + esc(carta.domanda) + '</h2>'
            + '<button type="button" id="mostra">' + esc(t('mostraRisposta')) + '</button></section>'
            + '<section class="faccia retro" id="retro" inert>'
            + '<p class="domanda-ripetuta">' + esc(carta.domanda) + '</p>'
            + '<p class="risposta-carta">' + esc(carta.risposta) + '</p>'
            + '<div class="esiti">'
            + '<button type="button" class="pulsante-no" data-esito="no">' + esc(t('nonSapevo')) + '</button>'
            + '<button type="button" class="pulsante-si" data-esito="si">' + esc(t('sapevo')) + '</button></div>'
            + '<p><small><a href="#/modifica?id=' + carta.id + '&torna=' + encodeURIComponent(urlStudia(materia.id, argomento)) + '">' + esc(t('correggiCarta')) + '</a></small></p>'
            + '</section></div></div>'
            + '<p class="scorciatoie"><small>' + t('scorciatoie') + '</small></p>';
    } else if (carte.length) {
        var future = carte.map(function (c) { return c.prossimo; }).filter(Boolean).sort();
        html += '<section class="risultato"><h2>' + esc(t('finitoTitolo')) + '</h2>'
            + '<p>' + esc(t('finitoTesto'))
            + (future.length ? esc(t('prossimeTornano', dataLeggibile(future[0]))) : '') + '</p>'
            + '<a class="pulsante" href="#/">' + esc(t('tornaAiSet')) + '</a></section>';
    } else {
        html += '<section class="risultato"><p>' + esc(t('setVuoto')) + ' <a href="#/importa?m=' + materia.id + '">' + esc(t('importaLeDomande')) + '</a></p></section>';
    }
    app.innerHTML = html;
    if (!carta) { return; }

    var scheda = document.getElementById('carta');
    var retro = document.getElementById('retro');
    var fronte = scheda.querySelector('.fronte');
    function gira() {
        if (scheda.classList.contains('girata')) { return; }
        scheda.classList.add('girata');
        retro.inert = false;
        fronte.inert = true;
        setTimeout(function () { retro.querySelector('.pulsante-si').focus({ preventScroll: true }); }, 350);
    }
    function rispondi(sapevo) {
        registraEsito(carta, sapevo);
        sessione.fatte++;
        salvaDati();
        disegna();
    }
    document.getElementById('mostra').addEventListener('click', gira);
    retro.querySelector('.pulsante-no').addEventListener('click', function () { rispondi(false); });
    retro.querySelector('.pulsante-si').addEventListener('click', function () { rispondi(true); });
    tastiStudio = function (e) {
        if (e.key === ' ' && !scheda.classList.contains('girata')) { e.preventDefault(); gira(); }
        else if (scheda.classList.contains('girata') && (e.key === '1' || e.key === '2')) { rispondi(e.key === '2'); }
    };
}

var tastiStudio = null;
document.addEventListener('keydown', function (e) {
    var rotta = rottaAttuale().nome;
    if ((rotta !== 'studia' && rotta !== 'quiz') || !tastiStudio || guidaAperta()) { return; }
    var tag = e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.repeat) { return; }
    tastiStudio(e);
});

/* --- Pagina: quiz a scelta multipla ----------------------------------------- */
// Solo allenamento: non tocca scatole, date di ripasso e statistiche.

var quizStato = null; // quiz in corso: ordine delle domande, punteggio, risposta data

function nuovoQuiz(chiave, carte) {
    return {
        chiave: chiave,
        ordine: mescola(carte.map(function (c) { return c.id; })),
        indice: 0, giuste: 0, errori: [],
        scelta: null,        // opzione scelta per la domanda attuale (0 = quella giusta)
        permutazione: null   // ordine in cui sono mostrate le opzioni della domanda attuale
    };
}

function paginaQuiz(p) {
    tastiStudio = null;
    var materia = materiaPerId(parseInt(p.get('m'), 10));
    if (!materia) { vai('#/'); return; }
    var argomento = pulisciArgomento(p.get('a') || '');
    var chiave = materia.id + '|' + argomento;
    var indirizzo = urlQuiz(materia.id, argomento);
    var carte = carteDelSet(materia.id, argomento).filter(haQuiz);
    if (p.get('nuovo') || !quizStato || quizStato.chiave !== chiave) {
        quizStato = nuovoQuiz(chiave, carte);
        // Tolgo "nuovo" dall'indirizzo: tornando da «Correggi» il quiz continua.
        if (p.get('nuovo')) { history.replaceState(null, '', indirizzo); }
    }
    var stato = quizStato;

    // Salto le domande eliminate o cambiate nel frattempo.
    var carta = null;
    while (stato.indice < stato.ordine.length) {
        carta = cartaPerId(stato.ordine[stato.indice]);
        if (carta && haQuiz(carta) && carta.materiaId === materia.id && carta.argomento === argomento) { break; }
        carta = null;
        stato.ordine.splice(stato.indice, 1);
        stato.scelta = null;
        stato.permutazione = null;
    }
    var totale = stato.ordine.length;

    var html = '<p class="eyebrow">' + esc(materia.nome) + ' · ' + esc(t('quiz')) + '</p>'
        + '<h1>' + esc(argomento || t('carteSenzaArgomento')) + '</h1>';

    if (!totale) {
        app.innerHTML = html + bloccoMessaggio() + '<section class="risultato"><p>' + esc(t('quizVuoto'))
            + ' <a href="#/importa?m=' + materia.id + '&tipo=quiz">' + esc(t('quizImporta')) + '</a></p></section>';
        return;
    }

    if (!carta) {
        var percento = Math.round(stato.giuste / totale * 100);
        html += bloccoMessaggio() + '<section class="risultato"><h2>' + esc(t('quizFinito')) + '</h2>'
            + '<div class="numero-grande">' + percento + '%</div>'
            + '<p>' + t('quizPunteggio', stato.giuste, totale) + '</p>'
            + '<div class="azioni-scheda">'
            + (stato.errori.length ? '<button type="button" id="ripeti-sbagliate">' + esc(t('quizRipetiSbagliate', stato.errori.length)) + '</button>' : '')
            + '<button type="button" id="rifai" class="pulsante-tenue">' + esc(t('quizRifai')) + '</button>'
            + '<a class="pulsante pulsante-tenue" href="#/">' + esc(t('tornaAiSet')) + '</a></div></section>'
            + '<p class="scorciatoie"><small>' + esc(t('quizNota')) + '</small></p>';
        app.innerHTML = html;
        var errori = stato.errori;
        var ripeti = document.getElementById('ripeti-sbagliate');
        if (ripeti) {
            ripeti.addEventListener('click', function () {
                quizStato = nuovoQuiz(chiave, carte.filter(function (c) { return errori.indexOf(c.id) >= 0; }));
                disegna();
            });
        }
        document.getElementById('rifai').addEventListener('click', function () {
            quizStato = nuovoQuiz(chiave, carte);
            disegna();
        });
        return;
    }

    // L'opzione 0 è sempre quella giusta; la permutazione decide dove appare.
    var opzioni = [carta.risposta].concat(carta.sbagliate);
    if (!stato.permutazione || stato.permutazione.length !== opzioni.length) {
        stato.permutazione = mescola(opzioni.map(function (o, i) { return i; }));
        stato.scelta = null;
    }
    html += '<p class="sottotitolo">' + esc(t('quizDomandaN', stato.indice + 1, totale)) + '</p>'
        + '<div class="barra"><i style="width:' + (stato.indice / totale * 100) + '%"></i></div>'
        + bloccoMessaggio()
        + '<section class="risultato quiz"><h2>' + esc(carta.domanda) + '</h2><div class="opzioni-quiz">';
    stato.permutazione.forEach(function (n, i) {
        html += '<button type="button" class="opzione-quiz" data-n="' + n + '">'
            + '<span class="lettera" aria-hidden="true">' + (i + 1) + '</span><span>' + esc(opzioni[n]) + '</span></button>';
    });
    html += '</div><p class="esito-quiz" id="esito" aria-live="polite"></p>'
        + '<p class="spiegazione-quiz" id="spiegazione" hidden></p>'
        + '<button type="button" id="avanti" hidden>' + esc(stato.indice + 1 < totale ? t('quizAvanti') : t('quizRisultato')) + '</button>'
        + '<p><small><a href="#/modifica?id=' + carta.id + '&torna=' + encodeURIComponent(indirizzo) + '">' + esc(t('correggiCarta')) + '</a></small></p>'
        + '</section><p class="scorciatoie"><small>' + t('quizScorciatoie') + '<br>' + esc(t('quizNota')) + '</small></p>';
    app.innerHTML = html;

    var pulsanti = app.querySelectorAll('.opzione-quiz');
    function mostraEsito(scelta, conFocus) {
        pulsanti.forEach(function (b) {
            var n = parseInt(b.dataset.n, 10);
            b.disabled = true;
            if (n === 0) { b.classList.add('giusta'); } else if (n === scelta) { b.classList.add('errata'); }
        });
        var esito = document.getElementById('esito');
        esito.textContent = scelta === 0 ? t('quizGiusta') : t('quizSbagliata', carta.risposta);
        esito.classList.add(scelta === 0 ? 'corretta' : 'sbagliata');
        if (carta.spiegazione) {
            var spiegazione = document.getElementById('spiegazione');
            spiegazione.textContent = carta.spiegazione;
            spiegazione.hidden = false;
        }
        var avanti = document.getElementById('avanti');
        avanti.hidden = false;
        if (conFocus) { avanti.focus({ preventScroll: true }); }
    }
    function scegli(scelta) {
        if (stato.scelta !== null) { return; }
        stato.scelta = scelta;
        if (scelta === 0) { stato.giuste++; } else { stato.errori.push(carta.id); }
        mostraEsito(scelta, true);
    }
    pulsanti.forEach(function (b) {
        b.addEventListener('click', function () { scegli(parseInt(b.dataset.n, 10)); });
    });
    document.getElementById('avanti').addEventListener('click', function () {
        stato.indice++;
        stato.scelta = null;
        stato.permutazione = null;
        disegna();
    });
    // Tornando sulla pagina dopo aver già risposto, la risposta resta visibile.
    if (stato.scelta !== null) { mostraEsito(stato.scelta, false); }
    tastiStudio = function (e) {
        var numero = parseInt(e.key, 10);
        if (stato.scelta === null && numero >= 1 && numero <= pulsanti.length) {
            scegli(parseInt(pulsanti[numero - 1].dataset.n, 10));
        }
    };
}

/* --- Pagina: Statistiche ------------------------------------------------------ */

function paginaStatistiche() {
    var s = statistiche();
    var html = '<p class="eyebrow">' + esc(t('statEyebrow')) + '</p><h1>' + esc(t('statTitolo')) + '</h1>' + bloccoMessaggio();
    if (!s.ripassi) {
        app.innerHTML = html + '<p class="vuota">' + t('statVuote') + '</p>';
        return;
    }

    var riquadri = [
        [s.diFila, t('tileGiorni', s.diFila)],
        [s.percentuale + '%', t('tileGiuste')],
        [s.oggi, t('tileOggi')],
        [s.scatole[ULTIMA_SCATOLA], t('tileImparate')]
    ];
    html += '<div class="statistiche">' + riquadri.map(function (r, i) {
        return '<div class="riquadro" style="--i:' + i + '"><div class="numero-grande">' + esc(r[0]) + '</div><small>' + esc(r[1]) + '</small></div>';
    }).join('') + '</div>';

    // Grafico a colonne: una serie sola (ripassi al giorno), quindi niente legenda.
    var massimo = Math.max.apply(null, s.ultimi.map(function (g) { return g.ripassi; })) || 1;
    html += '<section class="risultato"><h2>' + esc(t('graficoTitolo')) + '</h2>'
        + '<div class="grafico"><div class="grafico-asse" aria-hidden="true"><span>' + massimo + '</span><span>0</span></div>'
        + '<div class="grafico-colonne">';
    s.ultimi.forEach(function (g) {
        var testo = t('suggerimento', dataLeggibile(g.data, true), g.ripassi, g.giuste);
        html += '<div class="colonna" tabindex="0" role="img" aria-label="' + esc(testo) + '" data-tip="' + esc(testo) + '">'
            + '<i style="height:' + (g.ripassi / massimo * 100) + '%"></i></div>';
    });
    html += '</div></div><div class="grafico-date" aria-hidden="true"><span>' + esc(dataLeggibile(s.ultimi[0].data, true)) + '</span>'
        + '<span>' + esc(dataLeggibile(s.ultimi[s.ultimi.length - 1].data, true)) + '</span></div>'
        + '<details><summary>' + esc(t('mostraTabella')) + '</summary><table class="tabella"><thead><tr><th>' + esc(t('colData')) + '</th><th>'
        + esc(t('colRipassi')) + '</th><th>' + esc(t('colGiuste')) + '</th></tr></thead><tbody>'
        + s.ultimi.slice().reverse().filter(function (g) { return g.ripassi; }).map(function (g) {
            return '<tr><td>' + esc(dataLeggibile(g.data)) + '</td><td>' + g.ripassi + '</td><td>' + g.giuste + '</td></tr>';
        }).join('')
        + '</tbody></table></details></section>';

    var piuPiena = Math.max.apply(null, s.scatole) || 1;
    html += '<section class="risultato"><h2>' + esc(t('scatoleTitolo')) + '</h2><ul class="scatole">';
    s.scatole.forEach(function (n, scatola) {
        var etichetta = scatola ? t('scatolaEtichetta', scatola, GIORNI_PER_SCATOLA[scatola]) : t('scatola0');
        html += '<li><span>' + esc(etichetta) + '</span><strong>' + n + '</strong>'
            + '<div class="barra"><i style="width:' + (n / piuPiena * 100) + '%"></i></div></li>';
    });
    html += '</ul></section><p class="scorciatoie"><small>' + esc(t('notaStorico')) + '</small></p>';
    app.innerHTML = html;

    app.querySelectorAll('.colonna').forEach(function (colonna) {
        colonna.addEventListener('mouseenter', function () { mostraSuggerimento(colonna); });
        colonna.addEventListener('focus', function () { mostraSuggerimento(colonna); });
        colonna.addEventListener('mouseleave', nascondiSuggerimento);
        colonna.addEventListener('blur', nascondiSuggerimento);
    });
}

var suggerimento = document.createElement('div');
suggerimento.className = 'suggerimento';
suggerimento.hidden = true;
document.body.appendChild(suggerimento);

function mostraSuggerimento(colonna) {
    var r = colonna.getBoundingClientRect();
    suggerimento.textContent = colonna.dataset.tip;
    suggerimento.hidden = false;
    var larghezza = suggerimento.offsetWidth;
    var x = Math.min(Math.max(r.left + r.width / 2, larghezza / 2 + 8), document.documentElement.clientWidth - larghezza / 2 - 8);
    suggerimento.style.left = (x + window.scrollX) + 'px';
    suggerimento.style.top = (r.top + window.scrollY - 8) + 'px';
}

function nascondiSuggerimento() { suggerimento.hidden = true; }

/* --- Pagina: Importa ------------------------------------------------------- */

function opzioniMaterie(selezionata) {
    return materieOrdinate().map(function (m) {
        return '<option value="' + m.id + '"' + (m.id === selezionata ? ' selected' : '') + '>' + esc(m.nome) + '</option>';
    }).join('');
}

function argomentiUsati() {
    var visti = {};
    dati.carte.forEach(function (c) { if (c.argomento) { visti[c.argomento] = true; } });
    return Object.keys(visti).sort(confronta);
}

function paginaImporta(p) {
    var scelta = parseInt(p.get('m'), 10) || null;
    var quiz = p.get('tipo') === 'quiz';
    var testoAi = t(quiz ? 'testoPerAiQuiz' : 'testoPerAi');
    function linkTipo(perQuiz, etichetta) {
        var indirizzo = '#/importa?' + (scelta ? 'm=' + scelta + '&' : '') + (perQuiz ? 'tipo=quiz' : 'tipo=flashcard');
        return '<a href="' + indirizzo + '"' + (perQuiz === quiz ? ' aria-current="true"' : '') + '>' + esc(t(etichetta)) + '</a>';
    }
    var html = '<p class="eyebrow">' + esc(t('importaEyebrow')) + '</p><h1>' + esc(t('importaTitolo')) + '</h1>'
        + '<p class="sottotitolo">' + esc(t('importaSottotitolo')) + '</p>'
        + bloccoMessaggio()
        + '<section class="risultato"><h2><span class="passo">1</span>' + esc(t('passoAi')) + '</h2>'
        + '<div class="scelta-tipo" role="group" aria-label="' + esc(t('tipoAria')) + '">'
        + linkTipo(false, 'tipoFlashcard') + linkTipo(true, 'tipoQuiz') + '</div>'
        + '<p>' + esc(t('passoAiTesto')) + '</p>'
        + '<textarea id="prompt" rows="11" readonly>' + esc(testoAi) + '</textarea>'
        + '<div class="ai-link">'
        + '<button type="button" id="copia" class="pulsante-tenue">' + esc(t('copiaTesto')) + '</button>'
        + '<span class="testo-ai">' + esc(t('oppureCopiaApri')) + '</span>'
        + '<button type="button" class="pulsante-ai" data-ai="gemini" title="' + esc(t('copiaApri', 'Gemini')) + '"><span class="sigla sigla-gemini" aria-hidden="true">G</span>Gemini</button>'
        + '<button type="button" class="pulsante-ai" data-ai="claude" title="' + esc(t('copiaApri', 'Claude')) + '"><span class="sigla sigla-claude" aria-hidden="true">C</span>Claude</button>'
        + '<button type="button" class="pulsante-ai" data-ai="chatgpt" title="' + esc(t('copiaApri', 'ChatGPT')) + '"><span class="sigla sigla-chatgpt" aria-hidden="true">AI</span>ChatGPT</button>'
        + '<span id="copiato" class="copiato" hidden>' + esc(t('testoCopiato')) + '</span></div>'
        + '<p><small>' + esc(t('controllaAi')) + '</small></p></section>';

    if (!dati.materie.length) {
        html += '<p class="vuota">' + t('creaPrimaMateria') + '</p>';
    } else {
        html += '<form id="modulo-importa"><h2><span class="passo">2</span>' + esc(t('passoImporta')) + '</h2>'
            + '<p><label for="materia">' + esc(t('materia')) + '</label><br><select id="materia" required>' + opzioniMaterie(scelta) + '</select></p>'
            + '<p><label for="argomento">' + esc(t('titoloArgomento')) + '</label><br>'
            + '<input type="text" id="argomento" class="opzione" maxlength="100" list="argomenti-usati" placeholder="' + esc(t('esArgomento')) + '">'
            + '<datalist id="argomenti-usati">' + argomentiUsati().map(function (a) { return '<option value="' + esc(a) + '">'; }).join('') + '</datalist>'
            + '<br><small>' + esc(t('notaArgomento')) + '</small></p>'
            + '<p><label for="testo">' + t(quiz ? 'rispostaAiQuiz' : 'rispostaAi') + '</label></p>'
            + '<textarea id="testo" rows="10" placeholder="' + esc(t(quiz ? 'esRispostaQuiz' : 'esRisposta')) + '"></textarea>'
            + '<p><small>' + t('oppureFile') + '</small> <input type="file" id="file" accept=".csv,.txt,text/csv,text/plain"></p>'
            + '<button type="submit">' + esc(t('importa')) + '</button>'
            + '<p><small>' + esc(t('notaDoppioni')) + '</small></p></form>';
    }
    app.innerHTML = html;

    function copia() {
        document.getElementById('prompt').select();
        copiaNegliAppunti(testoAi).then(function () { document.getElementById('copiato').hidden = false; });
    }
    document.getElementById('copia').addEventListener('click', copia);
    app.querySelectorAll('.pulsante-ai').forEach(function (b) {
        b.addEventListener('click', function () { copia(); window.open(URL_AI[b.dataset.ai], '_blank', 'noopener'); });
    });

    var modulo = document.getElementById('modulo-importa');
    if (!modulo) { return; }
    var campoTesto = document.getElementById('testo');
    var campoArgomento = document.getElementById('argomento');
    campoTesto.addEventListener('input', function () {
        if (campoArgomento.value.trim()) { return; }
        var trovato = campoTesto.value.match(/^\s*(?:argomento|topic)\s*:\s*(.+)$/im);
        if (trovato) { campoArgomento.value = trovato[1].trim().slice(0, LUNGHEZZA_ARGOMENTO); }
    });

    modulo.addEventListener('submit', function (e) {
        e.preventDefault();
        var file = document.getElementById('file').files[0];
        if (file) {
            leggiFileTesto(file).then(function (testo) { esegui(testo); }, function () {
                mostraMessaggio(t('erroreFile'), true); disegna();
            });
        } else {
            esegui(campoTesto.value);
        }
    });

    function esegui(testo) {
        var materiaId = parseInt(document.getElementById('materia').value, 10);
        if (!materiaPerId(materiaId)) { mostraMessaggio(t('selezionaMateria'), true); disegna(); return; }
        if (!testo.trim()) { mostraMessaggio(t('erroreVuoto'), true); disegna(); return; }
        if (sembraTestoIstruzioni(testo)) {
            mostraMessaggio(t('erroreIstruzioni'), true);
            disegna();
            return;
        }
        var letto = leggiTestoImportazione(testo);
        // La casella dell'argomento ha la precedenza sulla riga "ARGOMENTO:" dell'AI.
        var argomento = pulisciArgomento(campoArgomento.value) || letto.argomento;
        var conti = importaCarte(materiaId, argomento, letto.coppie);
        salvaDati();
        var parti = [t('importate', conti.nuove, argomento)];
        if (conti.conQuiz) { parti.push(t('conQuiz', conti.conQuiz)); }
        if (conti.doppie) { parti.push(t('giaPresenti', conti.doppie)); }
        if (letto.scartate.length) {
            parti.push(t(letto.quiz ? 'righeNonLetteQuiz' : 'righeNonLette', letto.scartate.length,
                letto.scartate.slice(0, 15).join(', ') + (letto.scartate.length > 15 ? '…' : '')));
        }
        mostraMessaggio(parti.join(' '));
        if (conti.conQuiz) { vai(urlQuiz(materiaId, argomento, true)); }
        else if (conti.nuove) { vai(urlStudia(materiaId, argomento)); } else { disegna(); }
    }
}

function leggiFileTesto(file) {
    return file.arrayBuffer().then(function (buffer) {
        try { return new TextDecoder('utf-8', { fatal: true }).decode(buffer).replace(/^﻿/, ''); }
        catch (e) { return new TextDecoder('windows-1252').decode(buffer); }
    });
}

/* --- Pagina: Archivio ------------------------------------------------------- */

function paginaArchivio(p) {
    var filtro = parseInt(p.get('m'), 10) || null;
    var materie = materieOrdinate().filter(function (m) { return !filtro || m.id === filtro; });
    var gruppi = [];
    materie.forEach(function (m) {
        setDellaMateria(m.id).forEach(function (s) { gruppi.push({ materia: m, argomento: s.argomento, carte: s.carte }); });
    });
    var totaleCarte = gruppi.reduce(function (n, g) { return n + g.carte.length; }, 0);

    var html = '<p class="eyebrow">' + esc(t('archivioEyebrow')) + '</p><h1>' + esc(t('archivioTitolo')) + '</h1>' + bloccoMessaggio();
    if (testoDaCopiare !== null) {
        html += '<textarea id="da-copiare" rows="8" readonly>' + esc(testoDaCopiare) + '</textarea>';
        testoDaCopiare = null;
    }
    if (!dati.materie.length) {
        app.innerHTML = html + '<p class="vuota">' + t('creaPrimaMateria') + '</p>';
        return;
    }
    html += '<div class="filtro risultato"><label for="filtro">' + esc(t('materia')) + '</label>'
        + '<select id="filtro"><option value="">' + esc(t('tutte')) + '</option>' + opzioniMaterie(filtro) + '</select></div>'
        + '<details class="risultato"><summary><strong>' + esc(t('aggiungiAMano')) + '</strong></summary>'
        + '<form id="nuova-carta"><label for="nc-materia">' + esc(t('materia')) + '</label><br><select id="nc-materia" required>' + opzioniMaterie(filtro) + '</select>'
        + '<p><label for="nc-argomento">' + esc(t('argomentoFacoltativo')) + '</label><br><input type="text" id="nc-argomento" class="opzione" maxlength="100" list="argomenti-archivio"></p>'
        + '<p><label for="nc-domanda">' + esc(t('domanda')) + '</label></p><textarea id="nc-domanda" rows="2" required></textarea>'
        + '<p><label for="nc-risposta">' + esc(t('risposta')) + '</label></p><textarea id="nc-risposta" rows="3" required></textarea>'
        + '<button type="submit">' + esc(t('salvaCarta')) + '</button></form></details>'
        + '<h2>' + esc(t('carteInSet', totaleCarte, gruppi.length)) + '</h2>';

    if (!gruppi.length) {
        html += '<p class="vuota">' + esc(t('nessunaCarta')) + ' <a href="#/importa' + (filtro ? '?m=' + filtro : '') + '">' + esc(t('importaLeDomande')) + '</a></p>';
    }
    gruppi.forEach(function (g, i) {
        var chiave = g.materia.id + '|' + g.argomento;
        var aperto = setAperto === chiave;
        html += '<section class="set-carte' + (aperto ? ' aperto' : '') + '" data-chiave="' + esc(chiave) + '">'
            + '<div class="riga-set"><button type="button" class="apri-set" aria-expanded="' + aperto + '" aria-controls="carte-set-' + i + '" title="' + esc(t('mostraNascondi')) + '">'
            + '<span class="freccia" aria-hidden="true">▸</span>'
            + '<span class="titolo-riga-set">' + (g.argomento ? esc(g.argomento) : '<em>' + esc(t('senzaArgomento')) + '</em>') + '</span>'
            + '<small>' + (filtro ? '' : esc(g.materia.nome) + ' · ') + esc(t('nCarte', g.carte.length)) + '</small></button>'
            + '<span class="azioni-set">'
            + '<button type="button" class="pulsante-piccolo pulsante-blu" data-azione="condividi" title="' + esc(t('condividiTitolo')) + '">' + esc(t('condividi')) + '</button>'
            + '<button type="button" class="pulsante-piccolo pulsante-blu" data-azione="rinomina">' + esc(g.argomento ? t('rinomina') : t('assegna')) + '</button>'
            + '<button type="button" class="pulsante-piccolo" data-azione="elimina-set">' + esc(t('eliminaSet')) + '</button></span></div>'
            + '<div class="carte-set" id="carte-set-' + i + '"' + (aperto ? '' : ' inert') + '><div class="contenuto-set">';
        g.carte.forEach(function (c) {
            html += '<article class="voce-archivio"><p><strong>' + esc(c.domanda) + '</strong></p>'
                + '<details><summary>' + esc(t('mostraRisposta')) + '</summary><p>' + esc(c.risposta) + '</p>'
                + (haQuiz(c) ? '<p><small>' + esc(t('sbagliateQuiz')) + ' ' + c.sbagliate.map(esc).join(' · ') + '</small></p>' : '')
                + (c.spiegazione ? '<p><small>' + esc(t('spiegazione')) + ' ' + esc(c.spiegazione) + '</small></p>' : '')
                + '</details>'
                + '<div><a href="#/modifica?id=' + c.id + '&torna=' + encodeURIComponent('#/archivio' + (filtro ? '?m=' + filtro : '')) + '">' + esc(t('modifica')) + '</a>'
                + '<button type="button" class="pulsante-piccolo" data-azione="elimina-carta" data-id="' + c.id + '" style="margin-left:10px">' + esc(t('elimina')) + '</button></div></article>';
        });
        html += '</div></div></section>';
    });
    html += '<datalist id="argomenti-archivio">' + argomentiUsati().map(function (a) { return '<option value="' + esc(a) + '">'; }).join('') + '</datalist>';
    app.innerHTML = html;

    var daCopiare = document.getElementById('da-copiare');
    if (daCopiare) { daCopiare.focus(); daCopiare.select(); }

    document.getElementById('filtro').addEventListener('change', function () {
        vai('#/archivio' + (this.value ? '?m=' + this.value : ''));
    });

    document.getElementById('nuova-carta').addEventListener('submit', function (e) {
        e.preventDefault();
        var materiaId = parseInt(document.getElementById('nc-materia').value, 10);
        var domanda = document.getElementById('nc-domanda').value.trim();
        var risposta = document.getElementById('nc-risposta').value.trim();
        if (!materiaPerId(materiaId) || !domanda || !risposta) { mostraMessaggio(t('compilaEntrambe'), true); disegna(); return; }
        var argomento = pulisciArgomento(document.getElementById('nc-argomento').value);
        var conti = importaCarte(materiaId, argomento, [[domanda, risposta]]);
        salvaDati();
        mostraMessaggio(conti.nuove ? t('cartaSalvata') : t('cartaEsiste'), !conti.nuove);
        setAperto = materiaId + '|' + argomento;
        disegna();
    });

    // Un solo set aperto alla volta: aprirne uno chiude gli altri.
    app.querySelectorAll('.apri-set').forEach(function (pulsante) {
        pulsante.addEventListener('click', function () {
            var sezione = pulsante.closest('.set-carte');
            var apri = !sezione.classList.contains('aperto');
            app.querySelectorAll('.set-carte').forEach(function (s) {
                s.classList.remove('aperto');
                s.querySelector('.apri-set').setAttribute('aria-expanded', 'false');
                s.querySelector('.carte-set').inert = true;
            });
            setAperto = apri ? sezione.dataset.chiave : null;
            if (apri) {
                sezione.classList.add('aperto');
                pulsante.setAttribute('aria-expanded', 'true');
                sezione.querySelector('.carte-set').inert = false;
            }
        });
    });

    app.querySelectorAll('[data-azione]').forEach(function (b) {
        b.addEventListener('click', function () {
            var sezione = b.closest('.set-carte');
            var parti = sezione.dataset.chiave.split('|');
            var materiaId = parseInt(parti[0], 10);
            var argomento = parti.slice(1).join('|');
            var carte = carteDelSet(materiaId, argomento);
            if (b.dataset.azione === 'condividi') {
                var testo = testoCondivisione(argomento, carte);
                copiaNegliAppunti(testo).then(function (ok) {
                    mostraMessaggio(ok ? t('setCopiato', carte.length) : t('copiaNonRiuscita'), !ok);
                    if (!ok) { testoDaCopiare = testo; }
                    disegna();
                });
                return;
            }
            if (b.dataset.azione === 'rinomina') {
                var nuovo = pulisciArgomento(window.prompt(t('promptRinomina', argomento, carte.length), argomento));
                if (!nuovo || nuovo === argomento) { return; }
                carte.forEach(function (c) { c.argomento = nuovo; });
                salvaDati();
                setAperto = materiaId + '|' + nuovo;
                mostraMessaggio(t('argomentoAggiornato', carte.length));
            } else if (b.dataset.azione === 'elimina-set') {
                if (!window.confirm(t('confermaEliminaSet', carte.length))) { return; }
                dati.carte = dati.carte.filter(function (c) { return carte.indexOf(c) < 0; });
                salvaDati();
                setAperto = null;
                mostraMessaggio(t('setEliminato', carte.length));
            } else if (b.dataset.azione === 'elimina-carta') {
                if (!window.confirm(t('confermaEliminaCarta'))) { return; }
                var id = parseInt(b.dataset.id, 10);
                dati.carte = dati.carte.filter(function (c) { return c.id !== id; });
                salvaDati();
                mostraMessaggio(t('cartaEliminata'));
            }
            disegna();
        });
    });
}

/* --- Pagina: modifica di una carta ----------------------------------------- */

function indirizzoSicuro(torna) {
    return /^#\/(studia|quiz|archivio)(\?|$)/.test(torna || '') ? torna : '#/archivio';
}

function paginaModifica(p) {
    var carta = cartaPerId(parseInt(p.get('id'), 10));
    var torna = indirizzoSicuro(p.get('torna'));
    if (!carta) { mostraMessaggio(t('cartaNonEsiste'), true); vai(torna); return; }
    app.innerHTML = '<p class="eyebrow">' + esc(t('archivioTitolo')) + '</p><h1>' + esc(t('modificaTitolo')) + '</h1>' + bloccoMessaggio()
        + '<form id="modifica"><label for="md-materia">' + esc(t('materia')) + '</label><br><select id="md-materia" required>' + opzioniMaterie(carta.materiaId) + '</select>'
        + '<p><label for="md-argomento">' + esc(t('argomento')) + '</label><br><input type="text" id="md-argomento" class="opzione" maxlength="100" value="' + esc(carta.argomento) + '"></p>'
        + '<p><label for="md-domanda">' + esc(t('domanda')) + '</label></p><textarea id="md-domanda" rows="3" required>' + esc(carta.domanda) + '</textarea>'
        + '<p><label for="md-risposta">' + esc(t('risposta')) + '</label></p><textarea id="md-risposta" rows="5" required>' + esc(carta.risposta) + '</textarea>'
        + '<button type="submit">' + esc(t('salvaModifiche')) + '</button> <a href="' + esc(torna) + '" style="margin-left:12px">' + esc(t('annulla')) + '</a></form>';

    document.getElementById('modifica').addEventListener('submit', function (e) {
        e.preventDefault();
        var domanda = document.getElementById('md-domanda').value.trim();
        var risposta = document.getElementById('md-risposta').value.trim();
        var materiaId = parseInt(document.getElementById('md-materia').value, 10);
        if (!domanda || !risposta || !materiaPerId(materiaId)) { mostraMessaggio(t('compilaEntrambe'), true); disegna(); return; }
        carta.domanda = domanda;
        carta.risposta = risposta;
        carta.materiaId = materiaId;
        carta.argomento = pulisciArgomento(document.getElementById('md-argomento').value);
        salvaDati();
        mostraMessaggio(t('modificheSalvate'));
        vai(torna);
    });
}

/* --- Pagina: Materie --------------------------------------------------------- */

function paginaMaterie() {
    var html = '<p class="eyebrow">' + esc(t('materieEyebrow')) + '</p><h1>' + esc(t('materieTitolo')) + '</h1>' + bloccoMessaggio()
        + '<form id="nuova-materia"><label for="nome">' + esc(t('nomeMateria')) + '</label><br>'
        + '<input type="text" id="nome" class="opzione" maxlength="100" required placeholder="' + esc(t('esMateria')) + '"><br>'
        + '<button type="submit">' + esc(t('aggiungiMateria')) + '</button></form>'
        + '<section class="risultato"><h2>' + esc(t('materieSalvate')) + '</h2>';
    var materie = materieOrdinate();
    if (!materie.length) {
        html += '<p>' + esc(t('nessunaMateria')) + '</p>';
    } else {
        html += '<ul class="elenco-materie">';
        materie.forEach(function (m) {
            var n = dati.carte.filter(function (c) { return c.materiaId === m.id; }).length;
            html += '<li><span><strong>' + esc(m.nome) + '</strong> <small>· ' + esc(t('nCarte', n)) + '</small></span>'
                + '<span class="azioni-set"><a href="#/importa?m=' + m.id + '">' + esc(t('importaLink')) + '</a>'
                + '<button type="button" class="pulsante-piccolo pulsante-blu" data-rinomina="' + m.id + '">' + esc(t('rinomina')) + '</button>'
                + '<button type="button" class="pulsante-piccolo" data-elimina="' + m.id + '">' + esc(t('elimina')) + '</button></span></li>';
        });
        html += '</ul>';
    }
    app.innerHTML = html + '</section>';

    document.getElementById('nuova-materia').addEventListener('submit', function (e) {
        e.preventDefault();
        var nome = document.getElementById('nome').value.replace(/\s+/g, ' ').trim().slice(0, 100);
        if (!nome) { return; }
        if (dati.materie.some(function (m) { return normalizza(m.nome) === normalizza(nome); })) {
            mostraMessaggio(t('materiaEsiste'), true);
        } else {
            dati.materie.push({ id: nuovoId(), nome: nome });
            salvaDati();
            mostraMessaggio(t('materiaAggiunta', nome));
        }
        disegna();
    });

    app.querySelectorAll('[data-rinomina]').forEach(function (b) {
        b.addEventListener('click', function () {
            var m = materiaPerId(parseInt(b.dataset.rinomina, 10));
            var nome = (window.prompt(t('promptRinominaMateria', m.nome), m.nome) || '').replace(/\s+/g, ' ').trim().slice(0, 100);
            if (!nome || nome === m.nome) { return; }
            if (dati.materie.some(function (x) { return x !== m && normalizza(x.nome) === normalizza(nome); })) {
                mostraMessaggio(t('materiaEsiste'), true);
            } else {
                m.nome = nome;
                salvaDati();
                mostraMessaggio(t('materiaRinominata'));
            }
            disegna();
        });
    });

    app.querySelectorAll('[data-elimina]').forEach(function (b) {
        b.addEventListener('click', function () {
            var m = materiaPerId(parseInt(b.dataset.elimina, 10));
            var n = dati.carte.filter(function (c) { return c.materiaId === m.id; }).length;
            if (!window.confirm(t('confermaEliminaMateria', m.nome, n))) { return; }
            dati.materie = dati.materie.filter(function (x) { return x !== m; });
            dati.carte = dati.carte.filter(function (c) { return c.materiaId !== m.id; });
            salvaDati();
            mostraMessaggio(t('materiaEliminata'));
            disegna();
        });
    });
}

/* --- Pagina: Backup ---------------------------------------------------------- */

var richiestaInstallazione = null;
window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    richiestaInstallazione = e;
    if (rottaAttuale().nome === 'backup') { disegna(); }
});
window.addEventListener('appinstalled', function () {
    richiestaInstallazione = null;
    mostraMessaggio(t('appInstallata'));
    if (rottaAttuale().nome === 'backup') { disegna(); }
});

function paginaBackup() {
    var installata = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
    var html = '<p class="eyebrow">' + esc(t('backupEyebrow')) + '</p><h1>' + esc(t('backupTitolo')) + '</h1>'
        + '<p class="sottotitolo">' + esc(t('backupSottotitolo')) + '</p>'
        + bloccoMessaggio()
        + '<section class="risultato"><h2>' + esc(t('salvaBackup')) + '</h2>'
        + '<p>' + t('oraCi', dati.materie.length, dati.carte.length) + '</p>'
        + '<button type="button" id="esporta"' + (dati.materie.length ? '' : ' disabled') + '>' + esc(t('scaricaBackup')) + '</button></section>'
        + '<section class="risultato"><h2>' + esc(t('ripristinaBackup')) + '</h2>'
        + '<p>' + esc(t('ripristinaTesto')) + '</p>'
        + '<input type="file" id="file-backup" accept=".json,application/json"> '
        + '<button type="button" id="ripristina" class="pulsante-tenue">' + esc(t('ripristina')) + '</button></section>'
        + '<section class="risultato"><h2>' + esc(t('installaTitolo')) + '</h2>';
    if (installata) {
        html += '<p class="corretta">' + esc(t('giaInstallata')) + '</p>';
    } else if (richiestaInstallazione) {
        html += '<p>' + esc(t('installaTesto')) + '</p>'
            + '<button type="button" id="installa">' + esc(t('installa')) + '</button>';
    } else {
        html += '<p>' + t('istruzioniInstalla') + '</p>';
    }
    html += '</section><section class="risultato"><h2>' + esc(t('guidaTitolo')) + '</h2>'
        + '<p>' + esc(t('guidaTesto')) + '</p>'
        + '<button type="button" class="pulsante-tenue" data-guida>' + esc(t('rivediGuida')) + '</button></section>'
        + '<section class="risultato"><h2>' + esc(t('cancellaTitolo')) + '</h2>'
        + '<p>' + esc(t('cancellaTesto')) + '</p>'
        + '<button type="button" id="cancella" class="pulsante-piccolo">' + esc(t('cancellaPulsante')) + '</button></section>';
    app.innerHTML = html;
    collegaPulsantiGuida();

    document.getElementById('esporta').addEventListener('click', function () {
        var blob = new Blob([JSON.stringify(dati, null, 2)], { type: 'application/json' });
        var link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = 'recallo-backup-' + oggi() + '.json';
        document.body.appendChild(link);
        link.click();
        setTimeout(function () { URL.revokeObjectURL(link.href); link.remove(); }, 1000);
    });

    document.getElementById('ripristina').addEventListener('click', function () {
        var file = document.getElementById('file-backup').files[0];
        if (!file) { mostraMessaggio(t('scegliFile'), true); disegna(); return; }
        leggiFileTesto(file).then(function (testo) {
            var nuovi;
            try { nuovi = JSON.parse(testo); } catch (e) { nuovi = null; }
            if (!datiValidi(nuovi)) { mostraMessaggio(t('backupNonValido'), true); disegna(); return; }
            if (!window.confirm(t('confermaRipristino', dati.carte.length, nuovi.carte.length))) { return; }
            dati = normalizzaDati(nuovi);
            salvaDati();
            mostraMessaggio(t('backupRipristinato', dati.materie.length, dati.carte.length));
            vai('#/');
        });
    });

    var installa = document.getElementById('installa');
    if (installa) {
        installa.addEventListener('click', function () {
            richiestaInstallazione.prompt();
            richiestaInstallazione.userChoice.finally(function () { richiestaInstallazione = null; disegna(); });
        });
    }

    document.getElementById('cancella').addEventListener('click', function () {
        if (!window.confirm(t('confermaCancella', dati.carte.length, dati.materie.length))) { return; }
        dati = datiVuoti();
        salvaDati();
        mostraMessaggio(t('datiCancellati'));
        disegna();
    });
}

/* --- Guida al primo avvio ----------------------------------------------------- */

var guida = document.createElement('dialog');
guida.className = 'guida';
guida.setAttribute('aria-labelledby', 'guida-titolo');
document.body.appendChild(guida);
var passoGuida = 0;

function guidaAperta() { return guida.open; }

function disegnaGuida() {
    var passi = t('guidaPassi');
    var ultimo = passoGuida === passi.length - 1;
    guida.innerHTML = '<p class="eyebrow">' + esc(t('guidaPasso', passoGuida + 1, passi.length)) + '</p>'
        + '<h2 id="guida-titolo">' + esc(passi[passoGuida][0]) + '</h2>'
        + '<p>' + passi[passoGuida][1] + '</p>'
        + '<div class="guida-punti" aria-hidden="true">' + passi.map(function (x, i) { return '<i' + (i === passoGuida ? ' class="attivo"' : '') + '></i>'; }).join('') + '</div>'
        + '<div class="guida-azioni">'
        + '<button type="button" class="pulsante-link" data-passo="salta">' + esc(t('guidaSalta')) + '</button>'
        + '<span>' + (passoGuida ? '<button type="button" class="pulsante-tenue" data-passo="indietro">' + esc(t('guidaIndietro')) + '</button> ' : '')
        + '<button type="button" data-passo="avanti">' + esc(ultimo ? t('guidaInizia') : t('guidaAvanti')) + '</button></span></div>';
    guida.querySelector('[data-passo="avanti"]').focus();
}

guida.addEventListener('click', function (e) {
    var azione = e.target.dataset && e.target.dataset.passo;
    if (!azione) { return; }
    if (azione === 'salta' || (azione === 'avanti' && passoGuida === t('guidaPassi').length - 1)) { chiudiGuida(); return; }
    passoGuida += azione === 'avanti' ? 1 : -1;
    disegnaGuida();
});

// Una volta chiusa (pulsanti o Esc), la guida non si riapre più da sola.
function segnaGuidaVista() {
    try { localStorage.setItem(CHIAVE_GUIDA, '1'); } catch (e) { /* si riaprirà al prossimo avvio */ }
}

function chiudiGuida() {
    segnaGuidaVista();
    guida.close();
}

guida.addEventListener('cancel', segnaGuidaVista);
guida.addEventListener('close', segnaGuidaVista);

function apriGuida() {
    nascondiSuggerimento();
    passoGuida = 0;
    disegnaGuida();
    if (!guida.open) { guida.showModal(); }
    guida.querySelector('[data-passo="avanti"]').focus();
}

function collegaPulsantiGuida() {
    app.querySelectorAll('[data-guida]').forEach(function (b) { b.addEventListener('click', apriGuida); });
}

function guidaGiaVista() {
    try { return localStorage.getItem(CHIAVE_GUIDA) === '1'; } catch (e) { return false; }
}

/* --- Tema chiaro/scuro e lingua ------------------------------------------------ */

document.getElementById('tema').addEventListener('click', function () {
    var radice = document.documentElement;
    var attuale = radice.getAttribute('data-theme')
        || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    var nuovo = attuale === 'dark' ? 'light' : 'dark';
    radice.setAttribute('data-theme', nuovo);
    try { localStorage.setItem('tema', nuovo); } catch (e) { /* vale solo per questa pagina */ }
});

document.getElementById('lingua').addEventListener('click', function () {
    lingua = lingua === 'it' ? 'en' : 'it';
    try { localStorage.setItem(CHIAVE_LINGUA, lingua); } catch (e) { /* vale solo per questa pagina */ }
    traduciInterfaccia();
    if (guida.open) { disegnaGuida(); }
    disegna();
});

/* --- Avvio ------------------------------------------------------------------- */

// Chiede al browser di non cancellare i dati da solo quando lo spazio scarseggia.
if (navigator.storage && navigator.storage.persist) { navigator.storage.persist().catch(function () {}); }

// Funzionamento offline e installazione.
if ('serviceWorker' in navigator && window.isSecureContext) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
}

traduciInterfaccia();
disegna();
// Prima volta, senza dati: mostra la guida.
if (!dati.materie.length && !guidaGiaVista()) { apriGuida(); }
