// Note — disegno dei tratti su una tela (canvas). Niente stato dell'app: riceve tratti, disegna.
// Un tratto: { colore, spessore, gomma, punti: [[x, y], …] } in pixel del foglio.
(function (radice) {
  'use strict';

  // Un tratto, con le curve morbide fra un punto e l'altro. dy sposta tutto in su (per il ritaglio).
  function disegnaTratto(ctx, t, dy) {
    var p = t.punti;
    if (!p || !p.length) return;
    dy = dy || 0;
    ctx.save();
    // La gomma toglie quello che c'è sotto invece di colorare.
    ctx.globalCompositeOperation = t.gomma ? 'destination-out' : 'source-over';
    ctx.strokeStyle = t.colore;
    ctx.fillStyle = t.colore;
    ctx.lineWidth = t.spessore;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (p.length === 1) {
      ctx.beginPath();
      ctx.arc(p[0][0], p[0][1] - dy, t.spessore / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(p[0][0], p[0][1] - dy);
      for (var i = 1; i < p.length - 1; i++) {
        var mx = (p[i][0] + p[i + 1][0]) / 2, my = (p[i][1] + p[i + 1][1]) / 2;
        ctx.quadraticCurveTo(p[i][0], p[i][1] - dy, mx, my - dy);
      }
      var u = p[p.length - 1];
      ctx.lineTo(u[0], u[1] - dy);
      ctx.stroke();
    }
    ctx.restore();
  }

  function disegnaTratti(ctx, tratti, dy) {
    (tratti || []).forEach(function (t) { disegnaTratto(ctx, t, dy); });
  }

  // L'immagine da mettere nella nota: larga quanto il foglio, alta solo la fascia disegnata (da y0 a y1).
  // scala = quanti pixel veri per pixel del foglio (2 = nitida senza pesare troppo).
  function esporta(tratti, larghezza, y0, y1, scala) {
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(larghezza * scala));
    c.height = Math.max(1, Math.round((y1 - y0) * scala));
    var ctx = c.getContext('2d');
    ctx.scale(scala, scala);
    disegnaTratti(ctx, tratti, y0);
    if (trasparente(ctx, c)) return ''; // tutto cancellato con la gomma: niente immagine
    return c.toDataURL('image/png');
  }

  function trasparente(ctx, c) {
    var px = ctx.getImageData(0, 0, c.width, c.height).data;
    for (var i = 3; i < px.length; i += 4) if (px[i]) return false;
    return true;
  }

  radice.Tela = { disegnaTratto: disegnaTratto, disegnaTratti: disegnaTratti, esporta: esporta };
})(self);
