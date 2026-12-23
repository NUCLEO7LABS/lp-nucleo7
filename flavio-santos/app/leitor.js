/* Lê uma frase comum ("tenho 2 atendentes, 1 caixa e abro das 8 às 18") e tira dela os dados do negócio.
   São só regras de texto, sem inteligência artificial e sem internet. O que não reconhece fica null, e o app pergunta. */
const Leitor = (() => {
  const NUM = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19, vinte: 20 };
  const SEG = [['shopping', /shopping/], ['farmacia', /farmacia|drogaria/], ['construcao', /construcao|madeireira|ferragem|ferragens/], ['clinica', /clinica|consultorio|dentista|odonto|laboratorio/], ['mercado', /mercado|mercadinho|mercearia|hortifruti|sacolao/], ['restaurante', /restaurante|lanchonete|pizzaria|hamburgueria|churrascaria|cafeteria|\bbar\b/], ['rua', /\bloj|bijuteria|roupa|boutique|calcado|sapataria|papelaria|perfumaria|cosmetico|presente|variedades|otica|relojoaria|armarinho/]];
  const FUN = [['Farmacêutico', /^farmaceutic/, 1], ['Caixa', /^caixas?$/], ['Atendimento', /^(atendente|atendimento|balconista|balcao)/], ['Vendas', /^(vendedor|vendas?$)/], ['Cozinha', /^(cozinh|chapeir|pizzaiol|confeiteir)/], ['Salão', /^(garcom|garcon|salao)/], ['Limpeza', /^(limpeza|faxin|zelador)/], ['Estoque e expedição', /^(estoqu|expedicao|deposito)/], ['Recepção', /^(recepc)/], ['Reposição', /^(repositor|reposicao)/], ['Assistência', /^(assistente|assistencia|enfermeir|tecnic)/, 1], ['Administração', /^(administrativ|administracao|gerente)/], ['Entrega', /^(entregador|motoboy|motoqueir|entregas?$)/]];
  const GENTE = /^(pessoas?|funcionari[oa]s?|empregad[oa]s?|colaborador(es|as?)?|menin[oa]s?|moc[oa]s?|rapaz(es)?|ajudantes?|auxiliar(es)?)$/;
  const D = { segunda: 0, terca: 1, quarta: 2, quinta: 3, sexta: 4, sabado: 5, domingo: 6 }, DN = '(segunda|terca|quarta|quinta|sexta|sabado|domingo)s?(?:[ -]feiras?)?';
  const T = '(meio dia|meia noite|\\d{1,2})(?: ?(?:horas?|hs|h|:) ?(\\d{2})?(?!\\d))?( e meia)?(?: (?:da|de) (manha|tarde|noite))?';
  function limpa(s) { return (' ' + s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') + ' ').replace(/meio[ -]dia/g, 'meio dia').replace(/meia[ -]noite/g, 'meia noite').replace(/[–—]/g, '-').replace(/\b([a-z]+)\b/g, w => NUM[w] ?? w).replace(/ +|\n/g, ' ').replace(/  +/g, ' '); }
  const hora = (a, b, meia, per) => { if (a === 'meio dia') return 720 + (meia ? 30 : 0); if (a === 'meia noite') return 1440; let h = +a; if (h > 24) return null; if ((per === 'tarde' || per === 'noite') && h < 12) h += 12; return h * 60 + (b ? +b : meia ? 30 : 0); };
  function dias(tx) { // devolve o conjunto de dias citados
    const r = new Set(); let t = tx;
    if (/todos? os dias|7 dias/.test(t)) return new Set([0, 1, 2, 3, 4, 5, 6]);
    t = t.replace(new RegExp(DN + ' (?:a|ate|ate a|ate o|ao) ' + DN, 'g'), (_, a, b) => { for (let i = D[a]; ; i = (i + 1) % 7) { r.add(i); if (i === D[b]) break; } return ' '; });
    if (/dias? (de semana|uteis)|durante a semana/.test(t)) [0, 1, 2, 3, 4].forEach(x => r.add(x)); if (/(fim|final|finais|fins) de semana/.test(t)) { r.add(5); r.add(6); }
    for (const m of t.matchAll(new RegExp('\\b' + DN, 'g'))) r.add(D[m[1]]);
    return r;
  }
  function ler(frase) {
    let s = limpa(frase); const r = { seg: null, horas: {}, almoco: null, eq: [], total: null, dono: null, ajuda: null, picos: [], picoIgual: false, avisos: [] };
    r.seg = SEG.find(x => x[1].test(s))?.[0] || null;
    // jornada de cada pessoa, antes de olhar o horário da loja
    s = s.replace(/\b\d{2} ?(horas?|h|hs) ?(por|na|de|\/)? ?(semana|semanais)/g, ' ').replace(/\b(\d{1,2}) ?(?:horas?|hs|h) ?(?:por|ao|de|\/|cada) ?(?:dia|1|diarias?)?\b/g, (m, n) => +n <= 9 && /dia|cada|diari/.test(m) ? ` hd${n} ` : m).replace(/meio[ -](periodo|expediente|turno)/g, ' hd5 ').replace(/\b24 ?(horas?|h)\b/g, m => { r.avisos.push('Casa aberta 24 horas precisa do modo de detalhes.'); return ' '; });
    // horário de pico: lê e tira do texto, para não confundir com o horário de abrir e fechar
    const PI = /\bpicos?\b|\bmovimentos?\b|\bmovimentad[oa]|\bmais (cheio|cheia|gente|cliente|clientes)\b|\blota\b|\blotad[oa]/, FX = new RegExp('(?:\\b(?:das?|de|as|entre) )?\\b' + T + ' ?(?:-|\\b(?:ate as|ate a|ate o|ate|as|a|ao|e) ) ?' + T, 'g');
    s = s.replace(/[^.;!?]+/g, fr => { const p = fr.search(PI); if (p < 0) return fr; if (/movimento (e )?(igual|o mesmo)|sem (horario de )?pico|nao (tem|tenho) (horario de )?pico/.test(fr)) { r.picoIgual = true; return fr; }
      const tira = t => t.replace(FX, (m, a, b, c, d, e, f, g2, h) => { let x = hora(a, b, c, d), y = hora(e, f, g2, h); if (x == null || y == null) return m; if (x < 360) x += 720; if (y <= x) y += 720; if (y <= x || y > 1440 || y - x > 480) return m; r.picos.push([x, y]); return ' , '; });
      const abre = /\b(abr\w+|fech\w+|funcion\w+|abert[oa]|trabalh\w+)\b/, fim = fr.slice(p).search(abre), k = fim < 0 ? fr.length : p + fim, n = r.picos.length, dep = tira(fr.slice(p, k));
      if (r.picos.length > n) return fr.slice(0, p) + dep + fr.slice(k); return abre.test(fr.slice(0, p)) ? fr : tira(fr.slice(0, p)) + fr.slice(p); });
    // horário da loja
    const re = new RegExp('(?:\\b(?:das?|de|as|desde as?|entre) )?\\b' + T + ' ?(?:-|\\b(?:ate as|ate a|ate o|ate|as|a|ao|e) ) ?' + T + '(?! ?(?:pessoas?|funcion|atendent|vendedor|dias))', 'g');
    const ach = [...s.matchAll(re)].filter(m => /\b(das?|as|ate)\b|h|:|meio dia|-|entre/.test(m[0])).map(m => { const a = hora(m[1], m[2], m[3], m[4]); let b = hora(m[5], m[6], m[7], m[8]); if (a != null && b != null && b <= a && b <= 720) b += 720; return { i: m.index, f: m.index + m[0].length, a, b }; }).filter(x => x.a != null && x.b != null && x.b > x.a && x.b <= 1440);
    let fim = 0, usado = 0, ult = null;
    ach.forEach((x, k) => { const antes = s.slice(Math.max(fim, usado), x.i), dep = s.slice(x.f, ach[k + 1]?.i ?? s.length); fim = x.f;
      if (/almoco/.test(antes.slice(-45))) { if (/fech|para|pra/.test(antes.slice(-45))) r.almoco = [x.a, x.b]; return; }
      let d = dias(antes);
      if (!d.size) { const m = dep.match(new RegExp('^ ?,? ?(?:de|no|na|nos|nas|aos|as|em|todos? os?|todas? as?|durante) (?:' + DN + '|dias|semana)[^,.;]*|^ ?,? ?' + DN + ' (?:a|ate) ' + DN)); if (m) { const c = m[0].split(/ e (?=(?:das|de|as|no|na|nos|aos) )/)[0]; d = dias(c); usado = x.f + c.length; } }
      if (!d.size && ult && x.a >= ult.b) { r.almoco = [ult.b, x.a]; ult.d.forEach(q => r.horas[q] = [ult.a, x.b]); return; }
      if (!d.size) d = new Set([0, 1, 2, 3, 4]); d.forEach(q => { r.horas[q] = [x.a, x.b]; }); ult = { ...x, d }; });
    if (!ach.length) { const a = s.match(new RegExp('\\babr\\w+ (?:sempre )?(?:as|a) ' + T)), b = s.match(new RegExp('\\bfech\\w+ (?:sempre )?(?:as|a|ao) ' + T)); if (a && b) { const x = hora(a[1], a[2], a[3], a[4]); let y = hora(b[1], b[2], b[3], b[4]); if (y <= x && y <= 720) y += 720; if (y > x) { const d = dias(s); (d.size ? d : new Set([0, 1, 2, 3, 4])).forEach(q => r.horas[q] = [x, y]); s = s.replace(a[0], ' ').replace(b[0], ' '); } } }
    for (const m of s.matchAll(new RegExp('(?:nao (?:abr\\w+|funcion\\w+|trabalh\\w+)|fechad[oa]|fecho|fecha|fechamos) (?:de |no |na |aos |nos |as |em )?' + DN, 'g'))) delete r.horas[D[m[1]]];
    // equipe: número perto da função
    const txt = ach.reduceRight((t, x) => t.slice(0, x.i) + ' , ' + t.slice(x.f), s), tk = txt.replace(/([,.;:!?()])/g, ' $1 ').split(/ +/).filter(Boolean);
    let n = null, eu = false, hd = null, g = null, ger = 0;
    const poe = (f, q) => { let e = r.eq.find(x => x.area === f[0]); if (!e) r.eq.push(e = { area: f[0], critica: !!f[2], n: 0, eu: false, h: [] }); return e; };
    tk.forEach((w, i) => { const v = tk[i + 1] || '';
      if (/^\d+$/.test(w)) { if (+w <= 60) { n = +w; eu = false; } return; }
      if (/^hd\d$/.test(w)) { const q = +w[2]; if (q <= 6) { if (n != null) hd = q; else if (g) g.h = g.h.map((x, k) => k >= g.ini ? q * 5 : x); } return; }
      if (w === 'eu') { eu = true; n = null; return; } if (/^(tenho|temos|coloquei|contratei|preciso)$/.test(w)) { eu = false; return; }
      if (/^[.;!?]$/.test(w)) { eu = false; n = null; hd = null; return; }
      if (GENTE.test(w) && n != null) { ger = Math.max(ger, n); if (/^auxiliar/.test(w) && v === 'de') return; return; }
      const f = FUN.find(x => x[1].test(w)); if (!f) return;
      if (w === 'caixa' && /^operador/.test(tk[i - 2] || '') && n == null) n = 1;
      if (eu && n == null) { poe(f).eu = true; eu = false; return; }
      const ja = r.eq.find(x => x.area === f[0]); if (n == null && ja) return;
      const q = n ?? (/s$/.test(w) && w !== 'vendas' ? null : 1); if (q == null) { r.avisos.push(`Quantas pessoas em ${f[0].toLowerCase()}?`); return; }
      g = poe(f); const meio = g.n && g.h.some(x => x < 42), novoMeio = hd || /hd\d/.test(tk.slice(i + 1, i + 3).join(' '));
      if (g.n && !!meio !== !!novoMeio) { g.ini = g.n; g.n += q; g.h.push(...Array(q).fill(hd ? hd * 5 : 42)); } else if (q > g.n) { g.ini = 0; g.n = q; g.h = Array(q).fill(hd ? hd * 5 : 42); } n = null; hd = null; eu = false; });
    const soma = r.eq.reduce((a, e) => a + e.n, 0);
    if (!soma && ger) { r.eq.unshift({ area: 'Equipe', critica: false, n: ger, eu: false, h: Array(ger).fill(hd ? hd * 5 : 42) }); r.ajuda = true; } else if (ger > soma && soma) r.avisos.push(`Você falou em ${ger} pessoas, mas só entendi a função de ${soma}. Confira a equipe.`);
    // dono e revezamento
    if (/\beu nao (posso|consigo|fico|trabalho|quero)|nao (posso|consigo) (ficar|cobrir|ajudar|trabalhar)/.test(s)) r.dono = false;
    else if (r.eq.some(e => e.eu) || /\b(e|mais|com) eu\b|\beu (tambem|mesmo|que sou|sou|como|ajudo|cubro|entro|fico|trabalho|atendo|faco|posso)\b|\b(cubro|ajudo|dono|dona)\b/.test(s)) r.dono = true;
    if (/(faz|fazem|fazemos) (de )?tudo|se (revezam|ajudam|cobrem)|(1|uma) (cobre|ajuda) (a|o) outr/.test(s)) r.ajuda = true;
    if (/cada (1|um|uma) (so )?(na|no) sua/.test(s)) r.ajuda = false;
    return r;
  }
  return { ler };
})();
if (typeof module !== 'undefined') module.exports = Leitor;
