# Rapportini in economia: da fare una volta sola

Servono circa 10 minuti, dal PC, in una finestra in **incognito** (Ctrl+Maiusc+N) con **solo l'account personale**, quello dove c'è già lo script «Note - copie».

## 1. Aggiorna lo script

1. Su script.google.com apri il progetto **Note - copie**.
2. Cancella tutto il codice, incolla il nuovo `drive/Codice.gs` e salva.
3. Tendina accanto a «Esegui»: `autorizza` → **Esegui**. Se Google chiede permessi nuovi (Documenti Google), concedili come la prima volta: Rivedi autorizzazioni → Avanzate → Vai a Note - copie → Consenti.
4. **Esegui il deployment** → **Gestisci deployment** → matita ✏ → Versione: **Nuova versione** → **Esegui il deployment**.

L'indirizzo resta lo stesso: sul telefono non cambia niente.

## 2. Carica il modello

5. Sul PC il modello pronto è nella cartella dell'app: `modelli/Modello rapportino economia.docx`. È il vostro MOD. 08-9 con le caselle segnate per lo script.
6. Su **drive.google.com** trascina dentro il file: va bene in qualsiasi cartella.
7. Tasto destro sul file → **Apri con** → **Documenti Google**. Si apre, ma è **ancora un file Word**: accanto al titolo c'è la scritta **.DOCX**. Lo script così non lo trova.
8. Nel documento aperto: menu **File** → **Salva come documento Google**. Si apre una scheda nuova: questo è il Documento Google che usa lo script.
   - Controlla il titolo in alto a sinistra: dev'essere esattamente **Modello rapportino economia**, senza «.docx». Se non è così, cliccaci sopra e correggilo.
   - Nelle caselle vedi scritte come `{data}`, `{m1o}`, `{a05}`: è normale, sono i posti dove lo script scrive i dati. Non toccarle.
   - Il file `.docx` caricato al punto 6 adesso puoi cancellarlo.

## 3. Prova

9. Sul telefono chiudi e riapri l'app due volte: in Impostazioni, in fondo, deve comparire **Versione 11** (o più nuova).
10. Scheda con la **cartellina** → **+** → compila → **Crea PDF**.
11. Nel Drive compare la cartella **Rapportini economia** con il PDF `AAAA-MM-GG – Cantiere.pdf`.

**Mandami il primo PDF, o una foto dello schermo:** controllo che sia uguale al modello di carta. Google impagina in modo leggermente diverso da Word, e se serve correggo il modello.

## Quando il modello cambia (per esempio la descrizione con i puntini grigi, 13/12/2026)

Sempre in incognito, con l'account personale:

1. **Script:** incolla il nuovo `drive/Codice.gs` nel progetto «Note - copie», salva, poi **Esegui il deployment** → **Gestisci deployment** → matita ✏ → **Nuova versione** → **Esegui il deployment**.
2. **Modello vecchio:** su Drive, il Documento Google **Modello rapportino economia** va nel cestino.
3. **Modello nuovo:** carica il nuovo `modelli/Modello rapportino economia.docx`, poi **Apri con → Documenti Google** e **File → Salva come documento Google**. Controlla che il titolo sia esattamente «Modello rapportino economia», poi cancella il `.docx`.
4. **Telefono:** chiudi e riapri l'app due volte, finché in Impostazioni compare la versione nuova. Poi rifai «Crea PDF» sul rapportino di prova.

## Come funziona

- **Stati:** ogni rapportino resta sul telefono come bozza. Nell'elenco:
  - **matita** = bozza (anche se l'hai cambiato dopo aver creato il PDF);
  - **nuvoletta** = PDF in attesa della rete;
  - **spunta verde** = PDF su Drive.
- **Senza campo:** «Crea PDF» mette il rapportino in attesa. Il PDF parte da solo quando torna la rete: all'apertura dell'app, tornandoci, o appena il telefono si ricollega.
- **Correggere:** modifichi e premi di nuovo «Crea PDF». Il PDF vecchio va nel cestino di Drive e resta solo quello nuovo.
- **Eliminare:** tieni premuto un rapportino nell'elenco, oppure usa il cestino in alto a destra nel modulo. Si cancella **dal telefono**; il PDF su Drive resta.
- **Copia di sicurezza:** i rapportini, firme comprese, sono anche nella copia giornaliera delle note.
- **Spazio sul foglio:** la descrizione ha le 11 righe del foglio. Se scrivi troppo, il campo diventa arancio scuro e il PDF non parte finché non accorci. Le altre caselle non accettano più lettere di quante ne stanno nel modulo.
