# App Note per il Motorola: piano

Ricreare MIUI Note (Xiaomi) per uso personale sul **Motorola Edge 60 Neo** (senza penna).
Fotomontaggi: `prove/fotomontaggi-1.html`.

## Decisioni (10/12/2026)

| Tema | Decisione |
|---|---|
| Promemoria, widget | Non servono → **PWA** (app web installata da Chrome, come il Diario Cantieri) |
| Note vecchie dello Xiaomi | Non si portano |
| Dati | Solo sul telefono + **copia giornaliera su Google Drive** dell'account personale (serve anche per esportare; dal 13/12/2026, prima settimanale) |
| Box delle note lunghe | **4 colonne**, solo il titolo (fotomontaggio A) |
| Cartelle | **Cassetto laterale** (fotomontaggio D): si apre dalle tre righe in alto a sinistra; ricerca accanto all'ingranaggio. Niente sottocartelle |
| Dentro la nota lunga | Scrivere, **grassetto**, disegnare (dentro la nota, come ora), **foto** |
| Disegno | Penna, 4-5 colori, 2-3 spessori, gomma, annulla |
| Ordine | Nuove note in alto; si possono **fissare in alto** |
| Note rapide | Uguali allo Xiaomi; completate tenute per sempre; togliendo la spunta tornano sopra |
| Ricerca | Sì |
| Cestino, tema scuro, condivisione | No |
| Icona | Testa di quaglia bianca di profilo col ciuffo, su arancione (dal 13/12/2026, v13: sfumatura più scura `#FFB22E` → `#F59200`; la versione più spigolosa è stata provata e scartata) |
| Grafica | Uguale allo Xiaomi (giallo e bianco) |

## Tappe (ognuna si prova sul Motorola e aspetta il tuo «avanti»)

1. **Base e note rapide.** *Pubblicata il 10/12/2026 su https://volcangh.github.io/note/app/ (repo pubblico VolcanGH/note), da provare sul Motorola.* Barra in alto con le due schede, note rapide come sullo Xiaomi (sottoattività, contatore, «Completate» richiudibile), installazione dall'icona, funziona senza rete.
2. **Note lunghe.** *Pubblicata il 10/12/2026 (v4), insieme ai ritocchi delle rapide: Salva a sinistra, Sottoattività a destra, cestino in alto a destra, testo spuntato barrato; le stesse regole valgono per la nota lunga.* Griglia e cartelle scelte, fissare in alto, ricerca, scrittura con grassetto.
3. **Disegno** dentro la nota. *Pubblicata il 10/12/2026 (v5).*
4. **Foto** dentro la nota. *Pubblicata il 10/12/2026 (v6).*
5. **Copia giornaliera su Google Drive** e ripristino da una copia. *Pubblicata l'11/12/2026 (v7, settimanale), rifatta il 13/12/2026 (v8): una copia al giorno, account personale; script pubblicato sull'account personale e prima copia vera riuscita il 13/12/2026.*

## Scelte mie da confermare

- **Pubblicazione:** GitHub Pages, come il Diario. Il piano gratuito vuole il repository pubblico: ci va solo il codice, mai note, screenshot o fotomontaggi (esclusi con `.gitignore`). Ti chiedo l'ok prima del primo caricamento.
- **Copia settimanale:** parte da sola la prima volta che apri l'app dopo 7 giorni (una PWA chiusa non può svegliarsi da sola). Va su Drive tramite un piccolo script Google, come il Diario. L'account Google lo decidiamo alla tappa 5.
- **Foto:** le rimpicciolisco (lato lungo 1600 px), così non appesantiscono né il telefono né la copia.
- **Ricerca:** lente in alto a sinistra; cerca sia nelle note lunghe sia nelle rapide.
- **Eliminare:** senza cestino, quindi chiede sempre conferma.
- **Titolo della box:** se la nota non ha titolo, mostra le prime parole del testo.
- **Fissare in alto:** tieni premuto sulla box → «Fissa in alto». Le fissate hanno un pallino giallo.
- **Note rapide:** niente riordino trascinando; le nuove vanno in alto. Si aggiunge dopo, se ti serve.
- **Note rapide, tappa 1:** Invio nel testo salva e chiude; se cancelli tutto il testo la nota resta com'era (per eliminarla c'è il cestino nella scheda); togliendo la spunta la nota torna al suo posto fra le aperte (ordinate per data di creazione), non per forza in cima.
- **Gesti non ancora fatti:** scorrere di lato per passare da una scheda all'altra, tenere premuto per selezionare più note. Si aggiungono se ti mancano.
- **Note lunghe, tappa 2:** ordine per data di modifica (come lo Xiaomi): una nota appena modificata torna in alto; spostarla di cartella o fissarla non la fa salire. Tocco lungo per il menu di note e cartelle. Una nota vecchia si apre senza tastiera (si apre toccando il testo). Il campo del titolo mostra «Titolo» in grigio quando è vuoto.
- **Disegno, tappa 3:** un foglio grande quanto lo schermo (non si allunga scorrendo); il disegno va sotto la riga del cursore; nella box della griglia una nota con solo un disegno si chiama «Disegno»; svuotando il foglio e salvando, il disegno sparisce dalla nota.
- **Foto, tappa 4:** 1600 px sul lato lungo, qualità JPEG 0,82; toccando la foto si vede grande (niente zoom con due dita per ora); le foto si possono scegliere anche più di una alla volta.
- **Copia, tappa 5 (rifatta il 13/12/2026):** account Google personale (lo stesso di Claude; l'email non si scrive nei file del repository, che è pubblico); script pubblicato a mano in incognito come app web «Esegui come: Me, Chi ha accesso: Chiunque» senza codice segreto in più (la protezione è l'indirizzo, che sta solo sul telefono, e lo script sa solo aggiungere copie); **una copia al giorno** (giorno di calendario, alla prima apertura); **ultime 14 copie** tenute su Drive; pallino arancio scuro sull'ingranaggio dopo **3 giorni** senza copia; il ripristino sostituisce tutto (niente unione fra note del telefono e della copia).

## Ritocchi del 13/12/2026 (v9)

- Note rapide: Sottoattività a sinistra, Salva a destra (solo lì).
- Swipe fra le schede.
- Apertura più veloce: la copia giornaliera parte a app aperta e telefono libero. La schermata con la quaglia è di Android e non si può togliere.
- Google Doc «Note leggibili» aggiornato a ogni copia (serve aggiornare lo script: vedi `Copia-su-Drive.md`).

## Rapportini in economia (v10, 13/12/2026)

Decisioni (13/12/2026): li compila solo Mirko; PDF identico al modello `MOD. 08-9 Scheda economia REV_02`, compilato da una copia Google Doc del modello che sta solo nel Drive personale (cartella apposta per le economie); nome `AAAA-MM-GG – Cantiere.pdf`, sostituito se si rimanda; firme col dito sul telefono; tutti i campi liberi, senza elenchi né dati già scritti; righe fisse come nel modello; ore con la virgola; si compila anche senza rete e parte quando torna; terza scheda in alto con swipe. Prima del codice, fotomontaggio da approvare.

Fatto: modulo unico (fotomontaggio A), terza scheda con swipe, firme col dito, PDF dallo script con il modello Google Doc, invio senza rete. Modello preparato da `prove/prepara-modello.js`: titolo e logo non più flottanti, segnaposto nelle caselle, firme in tabella senza bordi, margine alto 1 cm, pagina 2 sempre dalla carotatrice; controllato con LibreOffice e caselle piene al massimo (2 pagine come l'originale). **Chiuso il 13/12/2026:** script aggiornato, modello salvato come Documento Google sul Drive personale, primo PDF vero fatto da Google identico al modello di carta (verificato da Mirko). Ritocco del 13/12 (v12): sul telefono 1 riga di carotatrice e 6 di materiali; il PDF resta con le righe del foglio.

## Ritocco della descrizione (13/12/2026, chiuso)

Chiesto da Mirko: puntini grigi su tutta l'area da compilare e testo un po' più grande. Risultato approvato («Sì, perfetto»):
- puntini grigio chiaro come riga in fondo a ogni casella (non come bordo del paragrafo, che Google disegna attaccato alle lettere e sembra una sottolineatura);
- testo a 12 punti, a capo calcolato sulla larghezza vera delle lettere;
- descrizione sempre senza grassetto né sottolineato (la prima riga prendeva lo stile dell'intestazione);
- pagina 1 più compatta, perché Google la impagina circa 2 cm più lunga di LibreOffice.

## Guasto e revisione completa (15/12/2026)

L'app restava bianca: GitHub Pages serviva vuoti lo stile, il service worker e le icone. Sito ripubblicato, poi:
- **v14:** avvio protetto. Una versione si installa solo con tutti i file interi; se manca qualcosa l'app lo riprende dalla copia sul telefono o mostra un avviso con Riprova. Dopo ogni pubblicazione si lancia `prove/controlla-online.js`.
- **v15:** revisione completa con revisori indipendenti, poi una seconda revisione delle correzioni.
  - Si salva anche quando l'app va in sottofondo; foto e salvataggi rifiutati si riprovano da soli.
  - La firma non si cancella con Salva a vuoto; il ripristino tiene i rapportini.
  - Lo script tiene una copia al giorno per 14 giorni e segnala i segnaposto mancanti.
- Script nuovo ripubblicato da Mirko lo stesso giorno.
