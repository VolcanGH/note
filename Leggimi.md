# Note

App per le note sul telefono (Motorola), rifatta sul modello di MIUI Note dello Xiaomi.
È una PWA: una pagina web che si installa da Chrome e si apre dall'icona, anche senza rete.
Le note stanno sul telefono (archivio IndexedDB di Chrome); una **copia al giorno** va sul Google Drive personale tramite uno script Google (vedi `Copia-su-Drive.md`).

Piano e decisioni: `Piano.md`.

## Com'è fatta

| File | A cosa serve |
|---|---|
| `app/index.html` | La pagina: barra con le due schede, elenchi, scheda di scrittura, domanda sì/no |
| `app/stile.css` | Lo stile (ripreso da MIUI: grigio chiaro, schede bianche, giallo) |
| `app/logica.js` | Le regole delle note, senza schermo: ordine, spunte, sottoattività |
| `app/db.js` | L'archivio sul telefono |
| `app/app.js` | Disegno a schermo e azioni |
| `app/disegno.js` | Disegna i tratti sul foglio e prepara l'immagine del disegno |
| `app/sw.js` | Fa aprire l'app senza rete (tiene i file in cache) |
| `app/versione.js` | Numero di versione: **va alzato a ogni pubblicazione**, altrimenti i telefoni tengono i file vecchi |
| `app/icons/icona.svg` | Il disegno dell'icona; i PNG a 192 e 512 px si ricavano da lì |
| `drive/Codice.gs` | Lo script Google: salva le copie e le «Note leggibili», e crea i PDF dei rapportini (da incollare su script.google.com) |
| `Rapportini-su-Drive.md` | Come mettere su Drive il modello del rapportino e provarlo |
| `prove/prepara-modello.js` | Rifà `modelli/Modello rapportino economia.docx` dal Word dell'impresa (`node prove/prepara-modello.js`) |
| `modelli/` | Il Word dell'impresa e il modello pronto: **solo sul PC**, esclusi dal repository |
| `Copia-su-Drive.md` | Come pubblicare lo script e collegarlo al telefono, e come ripristinare |
| `prove/prova-logica.js` | Prove della logica: `node prove/prova-logica.js` |
| `prove/prova-script.js` | Prove dello script Google con un Drive finto: `node prove/prova-script.js` |
| `prove/server-statico.js` | Server per le prove sul PC: `http://localhost:8767/app/` (con il cookie `vuoti=stile.css,app.js` quei file arrivano vuoti, per provare il guasto) |
| `prove/controlla-online.js` | **Dopo ogni pubblicazione:** confronta i file online con quelli del repository (`node prove/controlla-online.js`) |

## Note rapide: come funzionano

- **+ giallo** → scrivi; **Invio** salva (o **Salva**, in basso a sinistra). «Sottoattività» aggiunge una riga; Invio in una sottoattività ne apre un'altra sotto; cancellando una sottoattività vuota si toglie.
- Le nuove note vanno **in alto**.
- **Spunta** → la nota scende in «Completate» (richiudibile). Togliendo la spunta torna sopra. Le completate restano per sempre.
- Titolo e sottoattività si spuntano **ognuno per conto suo**: anche con tutte le sottoattività fatte la nota resta sopra finché non spunti il titolo; spuntare il titolo non tocca le sottoattività.
- Tocco sul testo → modifica. Il cestino **in alto a destra** nella scheda elimina (chiede conferma; non c'è un cestino da cui recuperare).
- Il testo con la casella spuntata è grigio e **barrato**.
- Il tasto **Indietro** di Android chiude la scheda e salva.
- Nella scheda: **Sottoattività a sinistra, Salva a destra** (solo nelle note rapide; scelta del 13/12/2026).

## Swipe

Scorrendo il dito di lato (deciso, più in orizzontale che in verticale) si passa da una scheda all'altra. Non vale con una scheda o un menu aperti, né partendo da un campo dove si scrive.

## Note lunghe: come funzionano

- Griglia a **4 colonne**, nella box solo il titolo (o la prima riga del testo). Prima le fissate (pallino giallo), poi dalla modificata più di recente.
- **Cartelle** nel cassetto: tre righe in alto a sinistra. «Tutte», le cartelle in ordine alfabetico, «Senza categoria», «Nuova cartella». Tenendo premuta una cartella: Rinomina / Elimina (le note restano, senza cartella).
- **+ giallo** → nota nuova nella cartella in cui sei. In alto: indietro, cartella della nota (toccandola si cambia), cestino a destra. In basso: **Salva** a sinistra, **B** (grassetto) a destra.
- Tenendo premuta una box: Fissa in alto / Sposta in… / Elimina.
- Incollando un testo entra senza formattazione; resta solo il grassetto.

## Disegno

- Nella nota, la **matita** in basso apre il foglio a pagina intera. Strumenti: 5 colori, 3 spessori, gomma; in basso **Salva** a sinistra e **annulla l'ultimo tratto** a destra. Anche la freccia indietro salva.
- Il disegno entra nella nota **sotto la riga dove c'era il cursore**, alto solo quanto serve. Toccandolo si riapre per correggerlo; il **cestino in alto a destra** del foglio lo elimina.
- Colore e spessore restano quelli dell'ultima volta; la gomma riparte spenta.
- Nella nota il disegno è un'immagine; i tratti sono salvati a parte (`nota.disegni`) per poterlo riaprire.

## Foto

- Nella nota, l'icona **foto** in basso apre la scelta del telefono (fotocamera o galleria); se ne possono scegliere più di una.
- Ogni foto viene **rimpicciolita** (lato lungo 1600 px, JPEG): da qualche MB a poche centinaia di KB.
- Entra sotto la riga dove c'era il cursore; più foto vanno una sotto l'altra.
- Toccandola si vede **a schermo intero**; il cestino in alto a destra la toglie dalla nota.
- Le foto stanno in un archivio a parte (deposito `foto`, archivio versione 2): nel testo della nota c'è solo il loro id. Si scrivono quando si salva la nota; quelle tolte dalla nota, o di una nota eliminata, si buttano alla chiusura. Se una foto non entra (memoria piena) la nota si salva lo stesso e compare un avviso.

## Ricerca

La lente in alto a destra cerca in tutte le note (lunghe e rapide), senza badare a maiuscole e accenti. Tocchi un risultato e si apre la nota.

## Copia su Drive e ripristino

- **Ingranaggio** in alto a destra → Impostazioni: indirizzo dello script, «Fai una copia adesso», «Ripristina». In fondo il numero di versione dell'app (serve a capire se il telefono è aggiornato).
- La copia parte **da sola una volta al giorno**: alla prima apertura dell'app (o al ritorno sull'app) in un giorno di calendario in cui non ne è ancora riuscita una; se non riesce, riprova al massimo una volta all'ora. Lo script tiene una copia per giorno degli ultimi 14 giorni.
- **Pallino arancio scuro** sull'ingranaggio: copia non impostata, o ultima copia riuscita più vecchia di 3 giorni.
- La copia è un file JSON con note rapide, note lunghe (disegni compresi), cartelle e foto (in base64). Limite di Google: circa 50 MB per copia; l'app si ferma a 45 MB e lo dice.
- **Note leggibili**: a ogni copia lo script riscrive il Google Doc «Note leggibili» nella cartella delle copie (note lunghe con grassetto, disegni e foto; note rapide con ☐/☑). Se non riesce, la copia è salvata lo stesso e le Impostazioni mostrano l'avviso. Con tante foto, dopo 2 minuti e mezzo smette di metterle (al loro posto «[immagine: si vede nell'app]») e lo dice nell'avviso.
- **Ripristina**: si sceglie il file (anche da Drive); sostituisce tutte le note del telefono in un colpo solo, e se qualcosa va storto non cambia niente. Un file di un'altra app viene rifiutato.
- L'indirizzo dello script **non va mai nel codice** (il repository è pubblico): sta solo nelle impostazioni del telefono.

## Rapportini in economia

- Terza scheda (cartellina): l'elenco dei rapportini, il più recente in alto. A destra lo stato: matita = bozza, nuvoletta = PDF in attesa della rete, spunta verde = PDF su Drive.
- **+** → il modulo MOD. 08-9 intero in una pagina che scorre, sezioni nell'ordine del foglio, righe fisse come sul foglio, tranne carotatrice (1 riga sul telefono, 4 sul foglio) e materiale da magazzino (6 sul telefono, 28 sul foglio): le altre restano vuote nel PDF. Campi tutti liberi, solo la data parte da oggi. Si salva da solo mentre si scrive.
- Firme: si tocca il riquadro e si firma col dito; la firma viene ritagliata e messa sopra la sua linea nel PDF. La tela si apre sempre bianca: **Salva** senza aver firmato lascia la firma di prima; per toglierla, **Cancella** e poi **Salva**.
- **Crea PDF** (in basso a destra): lo script copia il Documento Google «Modello rapportino economia», scrive i dati al posto dei segnaposto, mette le firme e salva `AAAA-MM-GG – Cantiere.pdf` nella cartella «Rapportini economia». Rimandando, il PDF vecchio va nel cestino (dopo che il nuovo è salvato).
- Senza rete, o se Google ha un problema passeggero, il rapportino resta «in attesa» e parte da solo. Se lo script dice che manca qualcosa (il modello, un segnaposto) torna bozza con il motivo scritto sotto.
- Modificato mentre il PDF parte: riparte da solo con i dati nuovi.
- Le parentesi graffe scritte nei campi diventano tonde (nel modello le graffe segnano i segnaposto).
- La struttura del modulo (voci, righe, segnaposto, caratteri che stanno in ogni casella) è in un posto solo: `Logica.MODULO_ECONOMIA` in `app/logica.js`, usata da app, modello e prove.

## Avvio protetto

Il 15/12/2026 GitHub Pages ha servito vuoti `stile.css`, `sw.js` e le icone (nel repository erano integri): sul telefono l'app restava bianca o senza grafica. Da allora (v14):

- `sw.js` scarica e controlla tutti i file prima di salvarli: se uno arriva vuoto o manca, la versione nuova non si installa e resta quella di prima.
- `index.html` ha dentro un controllo d'avvio: se lo stile o il programma non sono arrivati li riprende dalla copia sul telefono; se non basta mostra «L'app non si è aperta bene», il motivo e **Riprova**. Le note non vengono mai toccate.
- Se l'archivio delle note non si apre, compare lo stesso avviso a tutto schermo.
- Dopo ogni pubblicazione: `node prove/controlla-online.js` (tutti «ok»). Se un file online è diverso: `gh api -X POST repos/VolcanGH/note/pages/builds` per ripubblicare, poi di nuovo il controllo.

## Niente si perde

Revisione completa del 15/12/2026 (v15), con tre revisori indipendenti:
- **Uscendo dall'app** (Home, un'altra app, la fotocamera) si salva quello che è aperto: nota rapida, nota lunga con foto, disegno, rapportino. Se Android chiude Chrome in sottofondo, al ritorno non manca niente. Alla chiusura la nota resta una sola (niente doppioni); una nota nuova salvata così e poi svuotata si toglie.
- Le note lunghe si salvano **in fila**: un salvataggio vecchio non può arrivare dopo uno nuovo.
- Se l'archivio del telefono rifiuta un salvataggio (memoria piena) la versione resta da parte e **si riprova da soli** tornando sull'app; l'avviso compare al massimo una volta al minuto.
- Dopo una ricarica con qualcosa aperto, Indietro e Salva funzionano al primo tocco.
- Un disegno cancellato tutto con la gomma conta come vuoto.
- Il ripristino tiene i rapportini del telefono.

## Icona

I PNG si rifanno con Edge senza finestra (dal PC), partendo da `app/icons/icona.svg`:
una pagina con l'immagine a 192 o 512 px e `msedge --headless=new --screenshot=... --window-size=N,N`.
