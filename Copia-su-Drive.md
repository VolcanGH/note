# Copia delle note su Google Drive: da fare una volta sola

Ci vogliono circa 10 minuti, dal PC.
Si usa l'**account Google personale**, lo stesso di Claude. L'indirizzo esatto è nella *Mappa app e account* sul PC: qui non lo scrivo, perché questo file è pubblico.

## 1. Lo script sul tuo Google

1. Apri Chrome in **incognito** (Ctrl+Maiusc+N), vai su **script.google.com** ed entra **solo** con l'account personale.
   - L'incognito serve perché, se nel browser ci sono più account Google aperti (ufficio, magazzino…), lo script può nascere sull'account sbagliato o dare errori al momento del permesso.
   - Prima di andare avanti, controlla l'icona in alto a destra.
2. Clicca **Nuovo progetto**. In alto clicca su «Progetto senza titolo» e chiamalo **Note - copie**.
3. Nell'editor cancella tutto quello che c'è e incolla il contenuto del file `drive/Codice.gs`, che trovi nella cartella dell'app. Poi salva con il dischetto o con Ctrl+S.
4. **Dai il permesso di usare Drive.** In alto, nella tendina accanto a «Esegui», scegli `autorizza` e clicca **Esegui**.
   - Google chiede l'autorizzazione: clicca **Rivedi autorizzazioni** e scegli l'account personale.
   - Compare «Google non ha verificato questa app». Clicca **Avanzate**, poi **Vai a Note - copie (non sicuro)**, poi **Consenti**.
   - «Non verificata» vuol dire solo che lo script l'hai messo tu, non un'azienda.
   - Nel Drive dell'account personale compare la cartella **Note - copie**.
5. In alto a destra clicca **Esegui il deployment**, poi **Nuovo deployment**.
   - Clicca l'ingranaggio accanto a «Seleziona tipo» e scegli **App web**.
   - **Esegui come:** Me (deve comparire l'indirizzo dell'account personale). **Chi ha accesso:** Chiunque.
   - Clicca **Esegui il deployment**.
6. Copia l'**URL dell'app web**: finisce con `/exec`.

## 2. L'indirizzo sul telefono

7. Manda l'indirizzo al telefono, per esempio su WhatsApp a te stesso o per mail.
8. Sul Motorola apri l'app Note, tocca l'**ingranaggio**, incolla l'indirizzo e tocca **Fai una copia adesso**.
   - Deve comparire «Copia salvata su Drive».
   - Nel Drive dell'account personale, cartella «Note - copie», c'è il file della copia.
   - Il pallino sull'ingranaggio si spegne.

Da qui in poi la copia si fa **da sola, una al giorno**: la prima volta che apri l'app ogni giorno. Se quel giorno non apri l'app, la copia non serve, perché non hai cambiato niente.

Lo script tiene **una copia per giorno, per gli ultimi 14 giorni** (la più recente di ogni giorno) e manda le altre nel cestino di Drive: anche tante copie nello stesso giorno non cancellano quelle dei giorni prima. Ogni volta aggiorna anche il documento **Note leggibili**, da aprire dal PC per leggere le note.

Se per 3 giorni non riesce nessuna copia, ad esempio perché sei senza rete o lo script è stato tolto, l'ingranaggio si accende con il **pallino arancio scuro**. Dentro le Impostazioni trovi il motivo.

## Se l'avevi già pubblicato con un altro account

1. In quell'account apri script.google.com → progetto «Note - copie» → nella lista dei progetti, i tre puntini → **Rimuovi**. Così il vecchio indirizzo smette di funzionare.
2. Nel Drive di quell'account puoi cancellare la cartella «Note - copie».
3. Rifai i passi 1-8 qui sopra con l'account personale. Al passo 8 **sostituisci** il vecchio indirizzo con quello nuovo.

## Perché «Chiunque»

L'app non fa il login a Google: è più semplice e funziona anche dopo mesi senza chiederti niente. La protezione sta in due cose:
- L'indirizzo è lungo e casuale, e lo conosci solo tu. Sta sul telefono e mai nel codice pubblico.
- Lo script sa solo **aggiungere** copie: non legge e non restituisce mai le note.

Chi scoprisse l'indirizzo potrebbe aggiungere copie inutili: al massimo sostituirebbe la copia di quel giorno, non quelle dei giorni prima (che restano anche nel cestino di Drive per 30 giorni). **Non condividere l'indirizzo.**

## Telefono nuovo, o note perse

1. Installa l'app da Chrome come la prima volta.
2. Ingranaggio → **Ripristina** → scegli da Drive il file più recente della cartella «Note - copie».
3. Rimetti l'indirizzo dello script, così le copie ripartono.

Il ripristino **sostituisce** tutte le note che ci sono sul telefono in quel momento. I **rapportini** invece restano: si uniscono a quelli della copia e di ognuno si tiene la versione modificata per ultima.

## Quando lo script cambia (per esempio per le «Note leggibili»)

Sempre in incognito, con l'account personale:

1. Apri il progetto **Note - copie** su script.google.com.
2. Cancella tutto il codice e incolla il nuovo `drive/Codice.gs`. Salva.
3. Tendina accanto a «Esegui»: `autorizza` → **Esegui**. Se Google chiede un permesso nuovo (per le «Note leggibili» serve anche **Documenti Google**), concedilo come la prima volta: Rivedi autorizzazioni → Avanzate → Vai a Note - copie → Consenti.
4. **Esegui il deployment** → **Gestisci deployment** → matita ✏ → Versione: **Nuova versione** → **Esegui il deployment**.

L'indirizzo resta lo stesso: sul telefono non cambia niente. Il giorno dopo (o con «Fai una copia adesso») nella cartella «Note - copie» compare il documento **Note leggibili**: le note da leggere dal PC, con disegni e foto, riscritto a ogni copia.
