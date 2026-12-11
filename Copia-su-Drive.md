# Copia delle note su Google Drive: da fare una volta sola

Ci vogliono circa 10 minuti, dal PC. Si usa l'**account Google personale**: le note sono tue, non dell'ufficio.

## 1. Lo script sul tuo Google

1. Apri **script.google.com** ed entra con l'account personale. Controlla l'icona in alto a destra: dev'essere quello giusto.
2. Clicca **Nuovo progetto**. In alto clicca su «Progetto senza titolo» e chiamalo **Note - copie**.
3. Nell'editor cancella tutto quello che c'è e incolla il contenuto del file `drive/Codice.gs`, che trovi nella cartella dell'app. Poi salva con il dischetto o con Ctrl+S.
4. **Dai il permesso di usare Drive.** In alto, nella tendina accanto a «Esegui», scegli `autorizza` e clicca **Esegui**.
   - Google chiede l'autorizzazione: clicca **Rivedi autorizzazioni** e scegli il tuo account.
   - Compare «Google non ha verificato questa app». Clicca **Avanzate**, poi **Vai a Note - copie (non sicuro)**, poi **Consenti**.
   - «Non verificata» vuol dire solo che lo script l'hai messo tu, non un'azienda.
   - In Drive compare la cartella **Note - copie**.
5. In alto a destra clicca **Esegui il deployment**, poi **Nuovo deployment**.
   - Clicca l'ingranaggio accanto a «Seleziona tipo» e scegli **App web**.
   - **Esegui come:** Me. **Chi ha accesso:** Chiunque.
   - Clicca **Esegui il deployment**.
6. Copia l'**URL dell'app web**: finisce con `/exec`.

## 2. L'indirizzo sul telefono

7. Manda l'indirizzo al telefono, per esempio su WhatsApp a te stesso o per mail.
8. Sul Motorola apri l'app Note, tocca l'**ingranaggio**, incolla l'indirizzo e tocca **Fai una copia adesso**.
   - Deve comparire «Copia salvata su Drive».
   - In Drive, nella cartella «Note - copie», c'è il file della copia.
   - Il pallino sull'ingranaggio si spegne.

Da qui in poi la copia si fa **da sola**: la prima volta che apri l'app dopo 7 giorni dall'ultima copia. Lo script tiene le ultime 8 copie (circa due mesi) e manda le più vecchie nel cestino di Drive.

## Perché «Chiunque»

L'app non fa il login a Google: è più semplice e funziona anche dopo mesi senza chiederti niente. La protezione sta in due cose:
- L'indirizzo è lungo e casuale, e lo conosci solo tu. Sta sul telefono e mai nel codice pubblico.
- Lo script sa solo **aggiungere** copie: non legge e non restituisce mai le note.

Chi scoprisse l'indirizzo potrebbe al massimo aggiungere file inutili nella cartella. **Non condividere l'indirizzo.**

## Telefono nuovo, o note perse

1. Installa l'app da Chrome come la prima volta.
2. Ingranaggio → **Ripristina** → scegli da Drive il file più recente della cartella «Note - copie».
3. Rimetti l'indirizzo dello script, così le copie ripartono.

Il ripristino **sostituisce** tutte le note che ci sono sul telefono in quel momento.

## Se un giorno cambio lo script

Nell'editor clicca **Esegui il deployment** → **Gestisci deployment** → matita → Versione: **Nuova versione** → **Esegui il deployment**. Così l'indirizzo resta lo stesso e sul telefono non cambia niente.
