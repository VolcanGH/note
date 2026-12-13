// Prepara il modello del rapportino per lo script Google, partendo dal Word dell'impresa.
// Avvio: node prove/prepara-modello.js
// Legge  modelli/MOD. 08-9 Scheda economia REV_02.docx
// Scrive modelli/Modello rapportino economia.docx   (da caricare su Drive e aprire con Documenti Google)
//        modelli/prova-compilato.docx                (lo stesso, già compilato con dati finti: per controllare)
// La cartella modelli/ non va mai nel repository pubblico (.gitignore).
//
// Cosa cambia rispetto al Word: titolo e logo erano oggetti "flottanti", che la conversione in Google Doc
// sposta; qui diventano parte delle tabelle. Ogni casella da compilare riceve un segnaposto tra graffe
// ({data}, {m1o}, …) che lo script sostituisce. Le firme vanno in una tabella senza bordi.

const fs = require('fs');
const path = require('path');
const JSZip = require(path.join(__dirname, '..', '..', 'Studio-Marketing-Immobiliare-Daiano', 'node_modules', 'jszip'));
const C = require('../app/logica.js').MODULO_ECONOMIA;

const CARTELLA = path.join(__dirname, '..', 'modelli');
const ORIGINALE = path.join(CARTELLA, 'MOD. 08-9 Scheda economia REV_02.docx');

// Dall'apertura di un elemento (in posizione da) alla sua chiusura, contando quelli annidati.
function fineElemento(s, da, tag) {
  const re = new RegExp('<' + tag + '[ >/]|</' + tag + '>', 'g');
  re.lastIndex = da;
  let livello = 0, m;
  while ((m = re.exec(s))) {
    if (m[0].startsWith('</')) { if (--livello === 0) return re.lastIndex; }
    else if (!/\/>$/.test(s.slice(m.index, s.indexOf('>', m.index) + 1))) livello++;
  }
  throw new Error('Elemento non chiuso: ' + tag);
}

// L'elemento <tag> più vicino che si apre prima del testo indicato e lo contiene.
function elementoCon(s, segno, tag) {
  const i = s.indexOf(segno);
  if (i < 0) throw new Error('Non trovo: ' + segno);
  const re = new RegExp('<' + tag + '[ >]', 'g');
  let inizio = -1, m;
  while ((m = re.exec(s)) && m.index < i) inizio = m.index;
  return s.slice(inizio, fineElemento(s, inizio, tag));
}

function trova(re, s, cosa) { const m = re.exec(s); if (!m) throw new Error('Non trovo: ' + cosa); return m; }

// Le tabelle del documento (non ce ne sono una dentro l'altra).
function tabelle(doc) { return [...doc.matchAll(/<w:tbl>[\s\S]*?<\/w:tbl>/g)].map(m => ({ i: m.index, xml: m[0] })); }
function righe(tbl) { return tbl.match(/<w:tr[ >][\s\S]*?<\/w:tr>/g); }
function celle(tr) { return tr.match(/<w:tc>[\s\S]*?<\/w:tc>/g); }

// Mette il segnaposto nel primo paragrafo della cella, con il carattere del paragrafo.
function segnaposto(tc, nome) {
  if (tc.includes('{' + nome + '}')) throw new Error('Doppio ' + nome);
  const rpr = (/<w:pPr>[\s\S]*?<w:rPr>([\s\S]*?)<\/w:rPr>[\s\S]*?<\/w:pPr>/.exec(tc) || [])[1] || '';
  const run = '<w:r><w:rPr>' + rpr + '</w:rPr><w:t>{' + nome + '}</w:t></w:r>';
  if (/<\/w:pPr>/.test(tc)) return tc.replace('</w:pPr>', '</w:pPr>' + run);
  return tc.replace(/<w:p( [^>]*)?>/, m => m + run);
}

// Sostituisce le celle di una riga applicando f(indiceCella, xmlCella).
function cambiaCelle(tr, f) { let k = -1; return tr.replace(/<w:tc>[\s\S]*?<\/w:tc>/g, tc => f(++k, tc)); }
function cambiaRighe(tbl, f) { let k = -1; return tbl.replace(/<w:tr[ >][\s\S]*?<\/w:tr>/g, tr => f(++k, tr)); }

const nn = n => String(n).padStart(2, '0');

// Lo stacco fra una tabella e l'altra: una riga vuota alta esattamente 5 punti.
// Google impagina più largo di Word e di LibreOffice: sulla pagina 1 serve tenere margine (vedi sotto).
const SPAZIATORE = '<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="100" w:lineRule="exact"/><w:rPr><w:sz w:val="2"/><w:szCs w:val="2"/></w:rPr></w:pPr></w:p>';
// Il carattere della descrizione: 12 punti, e detto chiaro niente grassetto, corsivo o sottolineato
// (la riga sopra, «DESCRIZIONE LAVORAZIONE», è in grassetto sottolineato e Google lo trascinava sulla prima riga).
const NORMALE_12 = '<w:b w:val="0"/><w:bCs w:val="0"/><w:i w:val="0"/><w:iCs w:val="0"/>' +
  `<w:sz w:val="${C.puntiDescrizione * 2}"/><w:szCs w:val="${C.puntiDescrizione * 2}"/><w:u w:val="none"/>`;
// Altezza delle righe delle tabelle della pagina 1 (sul foglio di Word erano 425 = 0,75 cm).
const RIGA_P1 = 400;

async function main() {
  const zip = await JSZip.loadAsync(fs.readFileSync(ORIGINALE));
  let doc = await zip.file('word/document.xml').async('string');

  // ---- 1. Logo: dall'immagine flottante nella descrizione a un'immagine in linea accanto ai dati.
  const runLogo = elementoCon(doc, 'name="Immagine 1"', 'w:r');
  const pic = trova(/<pic:pic[\s\S]*?<\/pic:pic>/, runLogo, 'immagine del logo')[0];
  const [cx0, cy0] = trova(/<wp:extent cx="(\d+)" cy="(\d+)"/, runLogo, 'misure logo').slice(1).map(Number);
  const cy = 960000, cx = Math.round(cx0 * cy / cy0); // un filo meno alto delle 4 righe dei dati (2,7 cm)
  const picIn = pic.replace(/<a:ext cx="\d+" cy="\d+"\/>/, `<a:ext cx="${cx}" cy="${cy}"/>`);
  const logoInLinea = `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/>` +
    `<wp:effectExtent l="0" t="0" r="0" b="0"/><wp:docPr id="101" name="Logo"/><wp:cNvGraphicFramePr>` +
    `<a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr>` +
    `<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">` +
    picIn + `</a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
  doc = doc.replace(runLogo, '');

  // ---- 2. Titolo: dalla casella di testo flottante a una tabella di una cella sopra i dati.
  // Il paragrafo esterno che porta la casella di testo (dentro la casella ci sono altri paragrafi).
  const parTitolo = (function () {
    const i = doc.indexOf('Casella di testo 2');
    if (i < 0) throw new Error('Non trovo il titolo');
    const inizio = doc.lastIndexOf('<w:p ', doc.lastIndexOf('<wp:anchor', i));
    return doc.slice(inizio, fineElemento(doc, inizio, 'w:p'));
  })();
  doc = doc.replace(parTitolo, '<w:p><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:p>');
  const bordo = 'w:val="single" w:sz="12" w:space="0" w:color="000000"';
  const titolo = `<w:tbl><w:tblPr><w:tblW w:w="10915" w:type="dxa"/><w:tblInd w:w="-577" w:type="dxa"/>` +
    `<w:tblBorders><w:top ${bordo}/><w:left ${bordo}/><w:bottom ${bordo}/><w:right ${bordo}/></w:tblBorders>` +
    `<w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="70" w:type="dxa"/><w:right w:w="70" w:type="dxa"/></w:tblCellMar></w:tblPr>` +
    `<w:tblGrid><w:gridCol w:w="10915"/></w:tblGrid><w:tr><w:trPr><w:trHeight w:val="480" w:hRule="exact"/></w:trPr>` +
    `<w:tc><w:tcPr><w:tcW w:w="10915" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr><w:p><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/><w:jc w:val="center"/></w:pPr>` +
    `<w:r><w:rPr><w:b/><w:color w:val="0070C0"/><w:sz w:val="32"/><w:szCs w:val="32"/></w:rPr><w:t>RAPPORTINO LAVORAZIONE IN ECONOMIA</w:t></w:r></w:p></w:tc></w:tr></w:tbl>` +
    SPAZIATORE;

  let T = tabelle(doc);
  if (T.length !== 8) throw new Error('Mi aspettavo 8 tabelle, ne trovo ' + T.length);
  const nuove = [];

  // ---- 3. Dati e descrizione (tabella 0), con il logo nella terza colonna delle prime 4 righe.
  nuove[0] = cambiaRighe(T[0].xml, (r, tr) => {
    if (r <= 3) {
      tr = tr.replace(/<w:gridAfter w:val="1"\/><w:wAfter w:w="2835" w:type="dxa"\/>/, '').replace(/w:trHeight w:val="425"/, 'w:trHeight w:val="' + RIGA_P1 + '"');
      tr = cambiaCelle(tr, (k, tc) => k === 1 ? segnaposto(tc, ['data', 'cant', 'via', 'comp'][r]) : tc);
      const nil = '<w:tcBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/></w:tcBorders>';
      const cella = `<w:tc><w:tcPr><w:tcW w:w="2835" w:type="dxa"/><w:vMerge${r === 0 ? ' w:val="restart"' : ''}/>${nil}<w:vAlign w:val="center"/></w:tcPr>` +
        `<w:p><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/><w:jc w:val="right"/></w:pPr>${r === 0 ? logoInLinea : ''}</w:p></w:tc>`;
      return tr.replace(/<\/w:tr>$/, cella + '</w:tr>');
    }
    if (r === 4) {
      // Descrizione: una riga di tabella per ogni riga del foglio (11), con i puntini grigi sotto tutta la riga
      // e il testo a 12 punti appoggiato sopra, come scritto a mano. Al posto della cella unica con le tabulazioni.
      // l'intestazione senza la spaziatura larga del Word (interlinea 1,75), che in Google allarga la riga
      const intest = elementoCon(tr, 'DESCRIZIONE LAVORAZIONE', 'w:p')
        .replace(/<w:spacing [^>]*\/>/, '<w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/>');
      const nero = 'w:val="single" w:sz="8" w:space="0" w:color="000000"';
      const cella = (bordi, alto, contenuto) => `<w:tr><w:trPr><w:trHeight w:val="${alto}" w:hRule="exact"/></w:trPr>` +
        `<w:tc><w:tcPr><w:tcW w:w="10915" w:type="dxa"/><w:gridSpan w:val="3"/><w:tcBorders>${bordi}</w:tcBorders><w:vAlign w:val="bottom"/></w:tcPr>${contenuto}</w:tc></w:tr>`;
      const lati = `<w:left ${nero}/><w:right ${nero}/>`;
      let righe = cella(`<w:top ${nero}/>${lati}<w:bottom w:val="nil"/>`, 360, intest);
      // I puntini sono il bordo in fondo alla casella (non del paragrafo, che Google disegna attaccato
      // alle lettere come una sottolineatura); il testo sta un po' più su, come su un foglio a righe.
      for (let k = 1; k <= C.righeDescrizione; k++) {
        righe += cella(`<w:top w:val="nil"/>${lati}<w:bottom w:val="dotted" w:sz="6" w:space="0" w:color="A6A6A6"/>`, 390,
          `<w:p><w:pPr>` +
          `<w:spacing w:before="0" w:after="70" w:line="240" w:lineRule="auto"/><w:ind w:left="57" w:right="57"/>` +
          `<w:rPr>${NORMALE_12}</w:rPr></w:pPr>` +
          `<w:r><w:rPr>${NORMALE_12}</w:rPr><w:t>{d${nn(k)}}</w:t></w:r></w:p>`);
      }
      // una striscia bassa che chiude il riquadro sotto l'ultima riga a puntini
      righe += cella(`<w:top w:val="nil"/>${lati}<w:bottom ${nero}/>`, 80,
        '<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/><w:rPr><w:sz w:val="4"/></w:rPr></w:pPr></w:p>');
      return righe;
    }
    if (r > 4) return ''; // le righe vecchie della cella unita non servono più
    return tr;
  });
  if (!/\{d11\}/.test(nuove[0]) || /\{d12\}/.test(nuove[0])) throw new Error('Le righe della descrizione non sono 11');

  // ---- 4. Manodopera: 4 posti, prima la colonna di sinistra.
  nuove[1] = cambiaRighe(T[1].xml, (r, tr) => r < 2 ? tr : cambiaCelle(tr, (k, tc) => {
    const posto = (k < 3 ? 0 : 2) + (r - 1);
    return segnaposto(tc, 'm' + posto + 'onx'[k % 3]);
  }));

  // ---- 5. Attrezzatura senza operatore: le ore accanto a ciascuna delle 17 voci, colonna per colonna.
  nuove[2] = cambiaRighe(T[2].xml, (r, tr) => r < 2 ? tr : cambiaCelle(tr, (k, tc) => {
    if (k % 2 === 0) return tc;
    const voce = Math.floor(k / 2) * 6 + (r - 1);
    return voce <= C.attrezzature.length ? segnaposto(tc, 'a' + nn(voce)) : tc;
  }));

  // ---- 6. Mezzi con operatore: ore e note.
  nuove[3] = cambiaRighe(T[3].xml, (r, tr) => r < 2 ? tr : cambiaCelle(tr, (k, tc) => k === 0 ? tc : segnaposto(tc, 'z' + (r - 1) + (k === 1 ? 'o' : 'x'))));

  // ---- 7. Carotatrice: 4 righe.
  nuove[4] = cambiaRighe(T[4].xml, (r, tr) => r < 2 ? tr : cambiaCelle(tr, (k, tc) => segnaposto(tc, 'c' + (r - 1) + 'abcd'[k])));

  // ---- 8. Materiale da magazzino: 28 posti, prima la colonna di sinistra (1-14) poi la destra (15-28).
  nuove[5] = cambiaRighe(T[5].xml, (r, tr) => r < 2 ? tr : cambiaCelle(tr, (k, tc) => {
    const posto = (k < 3 ? 0 : 14) + (r - 1);
    return segnaposto(tc, 'g' + nn(posto) + 'duq'[k % 3]);
  }));

  // ---- 9. Materiale da fornitore con DDT: 2 posti.
  nuove[6] = cambiaRighe(T[6].xml, (r, tr) => r < 2 ? tr : cambiaCelle(tr, (k, tc) => segnaposto(tc, 'f' + (k < 2 ? 1 : 2) + 'fd'[k % 2])));

  // ---- 10. Discarica: 2 righe.
  nuove[7] = cambiaRighe(T[7].xml, (r, tr) => r < 2 ? tr : cambiaCelle(tr, (k, tc) => segnaposto(tc, 'r' + (r - 1) + 'tpq'[k])));

  // Pagina 1: manodopera, attrezzatura e mezzi con le righe un po' più basse del Word.
  [1, 2, 3].forEach(t => { nuove[t] = nuove[t].replace(/w:trHeight w:val="425"/g, 'w:trHeight w:val="' + RIGA_P1 + '"'); });

  // Le tabelle nuove al posto delle vecchie (dall'ultima, così le posizioni restano giuste).
  for (let t = T.length - 1; t >= 0; t--) doc = doc.slice(0, T[t].i) + nuove[t] + doc.slice(T[t].i + T[t].xml.length);
  doc = doc.replace('<w:body>', '<w:body>' + titolo);

  // ---- 11. Firme: tre righe (scritta, spazio per la firma, linea) in una tabella senza bordi.
  // Tutto quello che c'è fra l'ultima tabella (discarica) e le impostazioni di pagina: righe vuote, scritte, linee.
  const fineUltima = doc.lastIndexOf('</w:tbl>') + '</w:tbl>'.length;
  const coda = doc.slice(fineUltima, doc.indexOf('<w:sectPr', fineUltima));
  if (!/FIRMA COMPILATORE/.test(coda) || /<w:tbl>/.test(coda)) throw new Error('La parte delle firme non è come mi aspetto');
  const nil = 'w:val="nil"';
  const cellaF = (testo, ph) => `<w:tc><w:tcPr><w:tcW w:w="4819" w:type="dxa"/><w:vAlign w:val="${ph ? 'bottom' : 'center'}"/></w:tcPr>` +
    `<w:p><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/><w:jc w:val="center"/></w:pPr><w:r><w:t>${testo}</w:t></w:r></w:p></w:tc>`;
  const firme = `<w:p><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:p>` +
    `<w:tbl><w:tblPr><w:tblW w:w="9638" w:type="dxa"/><w:tblBorders><w:top ${nil}/><w:left ${nil}/><w:bottom ${nil}/><w:right ${nil}/><w:insideH ${nil}/><w:insideV ${nil}/></w:tblBorders>` +
    `<w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid><w:gridCol w:w="4819"/><w:gridCol w:w="4819"/></w:tblGrid>` +
    `<w:tr>${cellaF('FIRMA COMPILATORE')}${cellaF('FIRMA CLIENTE')}</w:tr>` +
    `<w:tr><w:trPr><w:trHeight w:val="1000"/></w:trPr>${cellaF('{firmaC}', true)}${cellaF('{firmaK}', true)}</w:tr>` +
    `<w:tr>${cellaF('_______________________________')}${cellaF('_______________________________')}</w:tr></w:tbl>`;
  doc = doc.slice(0, fineUltima) + firme + doc.slice(fineUltima + coda.length);

  // Le righe vuote fra una tabella e l'altra diventano più basse (carattere da 6): pagina 1 deve tenere
  // tutto fino a «segue…», anche se Google impagina un po' più largo di Word.
  doc = doc.replace(/(<\/w:tbl>)<w:p(?: [^>]*)?><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"\/><\/w:pPr><\/w:p>(?=<w:tbl>)/g,
    '$1' + SPAZIATORE);

  // ---- 12. Pagina: margine alto più piccolo (prima il titolo stava nel margine) e pagina 2 sempre dalla carotatrice.
  // Google impagina la pagina 1 circa 2 cm più lunga di LibreOffice: con le misure qui sopra resta margine.
  doc = doc.replace(/<w:pgMar w:top="1135"/, '<w:pgMar w:top="454"');
  doc = doc.replace(/(<w:pPr><w:spacing )w:before="60" (w:after="0" w:line="240" w:lineRule="auto"\/><w:jc w:val="right"\/>)/, '$1w:before="0" $2');
  doc = doc.replace(/(<w:t>segue…<\/w:t><\/w:r>)/, '$1<w:r><w:br w:type="page"/></w:r>');

  // Controllo: tutti i segnaposto che lo script si aspetta ci sono, una volta sola.
  const trovati = [...doc.matchAll(/\{([a-zA-Z0-9]+)\}/g)].map(m => m[1]);
  const attesi = C.segnaposto;
  const mancano = attesi.filter(p => !trovati.includes(p));
  const inPiu = trovati.filter(p => !attesi.includes(p));
  const doppi = trovati.filter((p, i) => trovati.indexOf(p) !== i);
  if (mancano.length || inPiu.length || doppi.length) throw new Error('Segnaposto: mancano ' + mancano + ' · in più ' + inPiu + ' · doppi ' + doppi);

  zip.file('word/document.xml', doc);
  const fuori = path.join(CARTELLA, 'Modello rapportino economia.docx');
  fs.writeFileSync(fuori, await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }));
  console.log('Scritto', fuori, '·', trovati.length, 'segnaposto');

  // Copia compilata con dati finti, per controllare a occhio come esce (anche le caselle piene al massimo).
  const finti = C.esempio();
  let comp = doc.replace(/\{([a-zA-Z0-9]+)\}/g, (m, p) => (finti[p] || '').replace(/&/g, '&amp;').replace(/</g, '&lt;'));
  zip.file('word/document.xml', comp);
  const prova = path.join(CARTELLA, 'prova-compilato.docx');
  fs.writeFileSync(prova, await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }));
  console.log('Scritto', prova);
}

main().catch(e => { console.error('ERRORE:', e.message); process.exit(1); });
