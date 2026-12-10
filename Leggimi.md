# Note

App per le note sul telefono (Motorola), rifatta sul modello di MIUI Note dello Xiaomi.
È una PWA: una pagina web che si installa da Chrome e si apre dall'icona, anche senza rete.
Le note restano **solo sul telefono** (archivio IndexedDB di Chrome). La copia di sicurezza settimanale su Google Drive arriva con la tappa 5.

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
| `prove/prova-logica.js` | Prove della logica: `node prove/prova-logica.js` |
| `prove/server-statico.js` | Server per le prove sul PC: `http://localhost:8767/app/` |

## Note rapide: come funzionano

- **+ giallo** → scrivi; **Invio** salva (o **Salva**, in basso a sinistra). «Sottoattività» aggiunge una riga; Invio in una sottoattività ne apre un'altra sotto; cancellando una sottoattività vuota si toglie.
- Le nuove note vanno **in alto**.
- **Spunta** → la nota scende in «Completate» (richiudibile). Togliendo la spunta torna sopra. Le completate restano per sempre.
- Titolo e sottoattività si spuntano **ognuno per conto suo**: anche con tutte le sottoattività fatte la nota resta sopra finché non spunti il titolo; spuntare il titolo non tocca le sottoattività.
- Tocco sul testo → modifica. Il cestino **in alto a destra** nella scheda elimina (chiede conferma; non c'è un cestino da cui recuperare).
- Il testo con la casella spuntata è grigio e **barrato**.
- Il tasto **Indietro** di Android chiude la scheda e salva.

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
- Le foto stanno in un archivio a parte (deposito `foto`, archivio versione 2): nel testo della nota c'è solo il loro id. Si scrivono quando si salva la nota; quelle tolte dalla nota, o di una nota eliminata, si buttano.

## Ricerca

La lente in alto a destra cerca in tutte le note (lunghe e rapide), senza badare a maiuscole e accenti. Tocchi un risultato e si apre la nota.

## Icona

I PNG si rifanno con Edge senza finestra (dal PC), partendo da `app/icons/icona.svg`:
una pagina con l'immagine a 192 o 512 px e `msedge --headless=new --screenshot=... --window-size=N,N`.
