/* Ápice Equipes: motor de cálculo. Não depende da tela; funciona no navegador e no Node.
   Horários em minutos a partir de 00h do dia em que o turno começa (22h = 1320; 1h da manhã seguinte = 1500).
   Turno: {in, out, bs, be}. bs/be = saída e volta do intervalo, ou null se não houver. Dias: 0 = segunda ... 6 = domingo. */
const Motor = (() => {
  const EIXO = 1800, PASSO = 5, N = EIXO / PASSO, DOM = 6;

  /* ---------- contas de um turno ---------- */
  const segs = t => t.bs == null ? [[t.in, t.out]] : [[t.in, t.bs], [t.be, t.out]];
  const NOITES = [[0, 300], [1320, 1740], [2760, 3180]];
  const noite = (a, b) => NOITES.reduce((s, [x, y]) => s + Math.max(0, Math.min(b, y) - Math.max(a, x)), 0);
  function conta(t) {
    let relogio = 0, not = 0;
    for (const [a, b] of segs(t)) { relogio += b - a; not += noite(a, b); }
    // hora noturna: 52min30s valem 1h, ou seja, minutos x 8/7
    return { relogio, noturno: not, computado: relogio + not / 7, pausa: t.bs == null ? 0 : t.be - t.bs };
  }
  const pausaLegal = trab => trab > 360 ? 60 : trab > 240 ? 15 : 0;

  // monta um turno que entrega "alvo" minutos computados, a partir da entrada ou da saída
  function turnoDaEntrada(ini, alvo, pausa, depois) {
    const t = { in: ini, out: ini + alvo + pausa, bs: pausa ? ini + depois : null, be: pausa ? ini + depois + pausa : null };
    while (conta(t).computado > alvo + 1e-6) t.out--;
    return t;
  }
  function turnoDaSaida(fim, alvo, pausa, depois) {
    let ini = fim - alvo - pausa, t;
    do {
      t = { in: ini, out: fim, bs: pausa ? ini + depois : null, be: pausa ? ini + depois + pausa : null };
      ini++;
    } while (conta(t).computado > alvo + 1e-6);
    return t;
  }

  /* ---------- necessidade por setor ---------- */
  const fimFaixa = f => f.ate <= f.de ? f.ate + 1440 : f.ate;
  // área por horário de pico: px = picos do negócio; cheio = pessoas no pico; fora = mínimo no resto do horário (as faixas dizem só quando a área funciona)
  function necessidade(area, aberto) { // [dia] -> lista de {a,b,q}
    if (area.px?.length && area.fora != null) return Array.from({ length: 7 }, (_, d) => { if (!aberto[d]) return [];
      const b = area.faixas.filter(f => f.dias.includes(d)).map(f => ({ a: f.de, b: fimFaixa(f), q: Math.min(area.fora, area.cheio) })), r = [...b];
      for (const p of area.px) if (p.dias.includes(d)) for (const x of b) { const i = Math.max(x.a, p.de), f = Math.min(x.b, fimFaixa(p)); if (f > i) r.push({ a: i, b: f, q: area.cheio }); }
      return r; });
    return Array.from({ length: 7 }, (_, d) => aberto[d]
      ? area.faixas.filter(f => f.dias.includes(d) && f.qtd > 0).map(f => ({ a: f.de, b: fimFaixa(f), q: f.qtd })) : []);
  }
  function vetor(lista, passo = PASSO) {
    const v = new Int16Array(EIXO / passo);
    for (const { a, b, q } of lista)
      for (let i = Math.floor(a / passo); i < Math.min(v.length, Math.ceil(b / passo)); i++) v[i] = Math.max(v[i], q);
    return v;
  }
  const emPico = (area, d, a, b) => area.fora != null && (area.px || []).some(p => p.dias.includes(d) && a < fimFaixa(p) && b > p.de);
  const janela = lista => lista.length ? [Math.min(...lista.map(x => x.a)), Math.max(...lista.map(x => x.b))] : null;
  function demanda(area, aberto) {
    const nec = necessidade(area, aberto), dias = nec.map(l => {
      const v = vetor(l, 1); let h = 0, pico = 0;
      for (const q of v) { h += q; if (q > pico) pico = q; }
      return { min: h, pico, janela: janela(l) };
    });
    return { dias, semana: dias.reduce((s, d) => s + d.min, 0) };
  }

  /* ---------- opções de turno ---------- */
  function opcoes(lo, hi, alvo) {
    const pausa = pausaLegal(alvo), vao = alvo + pausa, out = [], vistos = new Set();
    if (hi - lo < vao - 1) return out;
    const dep = [];
    if (pausa === 60) for (let x = 150; x <= 330 && alvo - x >= 90; x += 30) dep.push(x);
    else if (pausa === 15) for (let x = 90; x <= alvo - 60; x += 30) dep.push(x);
    else dep.push(0);
    const add = t => {
      const k = t.in + '-' + t.out + '-' + t.bs;
      if (t.in >= lo && t.out <= hi && !vistos.has(k)) { vistos.add(k); out.push(t); }
    };
    const passo = hi - lo > 960 ? 60 : 30;
    for (const d of dep) {
      for (let s = lo; s + vao - 60 <= hi; s += passo) add(turnoDaEntrada(s, alvo, pausa, d));
      for (let e = hi; e - vao >= lo - 60; e -= passo) add(turnoDaSaida(e, alvo, pausa, d));
    }
    return out;
  }
  // adapta o turno-base à janela de um dia (dia mais curto encurta a jornada; não inventa hora)
  function turnoNoDia(base, jan, alvo, sb, fixo) {
    if (!jan) return null;
    const [lo, hi] = jan;
    if (fixo && base.in < hi && base.out > lo) { if (base.out - base.in <= hi - lo || (base.in >= lo && base.out <= hi)) return base; }
    if (base.in >= lo && base.out <= hi) return base;
    const vao = base.out - base.in, pausa = base.bs == null ? 0 : base.be - base.bs, dep = base.bs == null ? 0 : base.bs - base.in;
    if (hi - lo >= vao) {
      const t = base.out > hi ? turnoDaSaida(hi, alvo, pausa, dep) : turnoDaEntrada(lo, alvo, pausa, dep);
      if (t.in >= lo && t.out <= hi) return t;
    }
    let len = hi - lo, p = len <= 240 ? 0 : len - 15 <= 360 ? 15 : 60;
    if (len - p > alvo) len = alvo + p;
    let ini = sb % 2 ? hi - len : lo;
    const pos = p ? Math.round(len * (0.3 + 0.1 * sb) / 15) * 15 : 0, t = { in: ini, out: ini + len, bs: p ? ini + pos : null, be: p ? ini + pos + p : null };
    while (conta(t).computado > alvo + 1e-6) { if (sb % 2) t.in++; else t.out--; }
    return t;
  }

  /* ---------- quais dias cada pessoa trabalha ---------- */
  function combinacoes(dias, k) {
    if (dias.length <= k) return [dias.reduce((m, d) => m | 1 << d, 0)];
    const r = [];
    (function vai(i, m, n) {
      if (n === k) { r.push(m); return; }
      for (let j = i; j < dias.length; j++) vai(j + 1, m | 1 << dias[j], n + 1);
    })(0, 0, 0);
    return r;
  }
  function maiorSequencia(ms) { // ciclo repetido
    let s = 0, max = 0; const n = ms.length * 7;
    for (let i = 0; i < n * 2; i++) { if (ms[Math.floor(i / 7) % ms.length] >> (i % 7) & 1) { s++; if (s > max) max = s; } else s = 0; }
    return Math.min(max, n);
  }
  // sócio não segue a regra 5x2: trabalha em todos os dias abertos, menos nos que ele marcou, e o horário só é cortado no dia mais curto
  const cicloDe = (p, dias, W) => p.tipo === 'socio' ? [Array(W).fill(dias.reduce((m, d) => m | 1 << d, 0))] : ciclosValidos(dias, p.dias, W);
  // sem horário definido, o sócio fica o tempo todo em que o posto abre, sem intervalo obrigatório
  const doSocio = (p, jan) => !jan ? null : p.modo === 'fixo' && p.turno ? recorta(p.turno, jan) : { in: jan[0], out: jan[1], bs: null, be: null };
  function recorta(t, jan) { if (!jan) return null; const a = Math.max(t.in, jan[0]), b = Math.min(t.out, jan[1]); if (b <= a) return null; const ps = t.bs != null && t.bs > a && t.be < b; return { in: a, out: b, bs: ps ? t.bs : null, be: ps ? t.be : null }; }
  const cacheCiclo = new Map();
  function ciclosValidos(dias, k, semanas) {
    const key = dias.join() + '|' + k + '|' + semanas;
    if (cacheCiclo.has(key)) return cacheCiclo.get(key);
    const c = combinacoes(dias, k); let r = [];
    if (semanas === 1) r = c.map(m => [m]);
    else for (const a of c) for (const b of c) if (!((a & b) >> DOM & 1)) r.push([a, b]);
    // só trabalha domingo quem tem o outro domingo livre; se os dias disponíveis obrigarem, tira o domingo de uma semana
    if (!r.length) for (const a of c) r.push([a, a & ~(1 << DOM)], [a & ~(1 << DOM), a]);
    const curto = r.filter(x => maiorSequencia(x) <= 6);
    if (curto.length) r = curto;
    cacheCiclo.set(key, r);
    return r;
  }

  /* ---------- busca da escala de um setor ---------- */
  function sorteador(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const custo = (q, h) => {
    if (h < q) { const d = q - h; return 10 * d + 4 * d * d + (h === 0 ? 25 : 0); }
    return q === 0 ? 2.5 * h : 0.12 * (h - q) * (h - q);
  };
  const QH = 128, SOBE = new Float64Array(64 * QH), DESCE = new Float64Array(64 * QH);
  for (let q = 0; q < 64; q++) for (let h = 0; h < QH; h++) { SOBE[q * QH + h] = custo(q, h + 1) - custo(q, h); DESCE[q * QH + h] = h ? custo(q, h - 1) - custo(q, h) : 0; }
  const alvoDia = p => Math.round(p.horas * 60 / p.dias);

  function montarSetor(area, equipe, cfg, op = {}) {
    const nec = necessidade(area, cfg.aberto), W = cfg.semanas;
    const jan = nec.map(janela), uteis = [0, 1, 2, 3, 4, 5, 6].filter(d => jan[d]);
    const res = { escala: {}, falta: 0 };
    if (!equipe.length || !uteis.length) { equipe.forEach(p => res.escala[p.id] = vazia(W)); return res; }
    const need = nec.map(l => vetor(l));
    const larg = uteis.map(d => jan[d][1] - jan[d][0]), maxL = Math.max(...larg);
    const ref = uteis.filter(d => jan[d][1] - jan[d][0] >= maxL - 60);
    const LO = Math.min(...ref.map(d => jan[d][0])), HI = Math.max(...ref.map(d => jan[d][1]));
    const memoOp = new Map();
    const pes = equipe.map(p => {
      const alvo = alvoDia(p), livres = uteis.filter(d => !(p.naoTrabalha || []).includes(d));
      const fixo = p.modo === 'fixo' && p.turno;
      if (!memoOp.has(alvo)) { let o = opcoes(LO, HI, alvo); if (!o.length) o = [{ in: LO, out: LO + alvo + pausaLegal(alvo), bs: null, be: null, base: 1 }]; memoOp.set(alvo, o); }
      return { p, alvo, fixo, livres, ops: fixo ? [p.turno] : p.tipo === 'socio' ? [{ in: LO, out: HI, bs: null, be: null }] : memoOp.get(alvo), cic: cicloDe(p, livres, W) };
    });
    const memo = pes.map(() => []), memoPen = pes.map(() => new Map());
    const turno = (i, c, sb, d) => { const k = c * 40 + sb * 8 + d; let t = memo[i][k]; if (t === undefined) { t = pes[i].p.tipo === 'socio' ? doSocio(pes[i].p, jan[d]) : turnoNoDia(pes[i].ops[c], jan[d], pes[i].alvo, sb, !!pes[i].fixo); if (t) t = { ...t, fx: segs(t).map(([a, b]) => [Math.ceil(a / PASSO), Math.min(N, Math.floor(b / PASSO))]) }; memo[i][k] = t; } return t; };
    const qual = (g, d) => g.x >> d & 1 ? g.c2 : g.c; // alguns dias podem usar um segundo horário
    const penal = (i, g) => { // descanso entre jornadas
      if (pes[i].p.tipo === 'socio') return 0;
      const ch = ((g.m * 1000 + g.c) * 1000 + (g.x ? g.c2 : 0)) * 640 + g.x * 5 + g.sb, ja = memoPen[i].get(ch); if (ja !== undefined) return ja;
      let ult = null, prim = null, pen = 0;
      if (g.x) { let usa = 0; for (let w = 0; w < W; w++) usa |= pes[i].cic[g.m][w]; if (usa & g.x && usa & ~g.x) pen += 14; }
      for (let k = 0; k < W * 7; k++) if (pes[i].cic[g.m][Math.floor(k / 7)] >> (k % 7) & 1) {
        const t = turno(i, qual(g, k % 7), g.sb, k % 7); if (!t) continue;
        if (ult) { const folg = k - ult.k - 1; if (t.in + (k - ult.k) * 1440 - ult.t.out < 660 + folg * 1440) pen += 6000; }
        if (!prim) prim = { k, t }; ult = { k, t };
      }
      if (prim && ult) { const g2 = prim.k + W * 7 - ult.k; if (prim.t.in + g2 * 1440 - ult.t.out < 660 + (g2 - 1) * 1440) pen += 6000; }
      memoPen[i].set(ch, pen); return pen;
    };
    let melhor = null;
    const voltas = op.voltas || 3, iter = op.iter || Math.min(26000, 5000 + 1500 * pes.length);
    for (let v = 0; v < voltas; v++) {
      const rnd = sorteador((op.semente || 7) * 101 + v * 977 + pes.length);
      const cov = Array.from({ length: W * 7 }, () => new Int16Array(N));
      let total = 0;
      for (let w = 0; w < W; w++) for (const d of uteis) for (let s = 0; s < N; s++) total += custo(need[d][s], 0);
      const poe = (i, g, sinal) => {
        let dif = 0;
        for (let w = 0; w < W; w++) { const m = pes[i].cic[g.m][w];
          for (const d of uteis) if (m >> d & 1) { const t = turno(i, qual(g, d), g.sb, d); if (!t) continue;
            const c = cov[w * 7 + d], q = need[d];
            const tab = sinal > 0 ? SOBE : DESCE;
            for (let f = 0; f < t.fx.length; f++) for (let s = t.fx[f][0], e = t.fx[f][1]; s < e; s++) { dif += tab[q[s] * QH + c[s]]; c[s] += sinal; }
          } }
        return dif;
      };
      const novo = i => ({ x: 0, c2: rnd() * pes[i].ops.length | 0, c: rnd() * pes[i].ops.length | 0, sb: rnd() * 5 | 0, m: rnd() * pes[i].cic.length | 0 });
      const gen = pes.map((_, i) => novo(i));
      gen.forEach((g, i) => { g.pen = penal(i, g); total += poe(i, g, 1) + g.pen; });
      const foto = () => gen.map(g => ({ ...g }));
      let best = total, bestG = foto(), T = 400;
      const esfria = Math.pow(0.4 / T, 1 / iter);
      for (let k = 0; k < iter; k++, T *= esfria) {
        const i = rnd() * pes.length | 0, velho = gen[i], g = { ...velho }, r = rnd();
        if (r < 0.1 && pes[i].ops.length > 1) { if (rnd() < .4) g.x = 0; else { g.x ^= 1 << uteis[rnd() * uteis.length | 0]; if (rnd() < .5) g.c2 = rnd() * pes[i].ops.length | 0; } }
        else if (r < 0.5 && pes[i].cic.length > 1) g.m = rnd() * pes[i].cic.length | 0;
        else if (r < 0.9 && pes[i].ops.length > 1) g.c = rnd() < .5 ? rnd() * pes[i].ops.length | 0 : Math.max(0, Math.min(pes[i].ops.length - 1, g.c + (rnd() * 7 | 0) - 3));
        else g.sb = rnd() * 5 | 0;
        let d = poe(i, velho, -1) + poe(i, g, 1); g.pen = penal(i, g); d += g.pen - velho.pen;
        if (d <= 0 || rnd() < Math.exp(-d / T)) { gen[i] = g; total += d; if (total < best - 1e-6) { best = total; bestG = foto(); } }
        else { poe(i, g, -1); poe(i, velho, 1); }
      }
      if (!melhor || best < melhor.best) melhor = { best, g: bestG };
    }
    pes.forEach((x, i) => {
      const g = melhor.g[i];
      let sem = Array.from({ length: W }, (_, w) => Array.from({ length: 7 }, (_, d) => { const t = x.cic[g.m][w] >> d & 1 ? turno(i, qual(g, d), g.sb, d) : null; return t ? { in: t.in, out: t.out, bs: t.bs, be: t.be } : null; }));
      if (cfg.cct && x.p.tipo === 'clt' && !x.fixo) sem = sem.map(s => redistribui(s, x.p, jan));
      res.escala[x.p.id] = sem;
    });
    res.falta = lacunas(area, cfg, res.escala).total;
    return res;
  }
  /* ---------- busca com a loja inteira junta, quando o dono cobre as falhas ---------- */
  // op.almoco = [ini, fim] se a loja fecha no almoço; op.pico = {dias, de, ate} é só preferência
  function montarJunto(areas, equipe, cfg, dono, op = {}) {
    const W = cfg.semanas, nec = areas.map(a => necessidade(a, cfg.aberto)), idx = Object.fromEntries(areas.map((a, i) => [a.id, i]));
    const need = nec.map(n => n.map(l => vetor(l))), jan = nec.map(n => n.map(janela)), pode = areas.map(a => dono.areas.includes(a.id)), ajd = areas.map(a => (dono.ajuda || []).includes(a.id));
    const alm = op.almoco, corta = j => alm && j && j[0] < alm[0] && j[1] > alm[1];
    const lim = [0, 1, 2, 3, 4, 5, 6].map(d => { const j = jan.map(x => x[d]).filter(Boolean); return j.length ? [Math.floor(Math.min(...j.map(x => x[0])) / PASSO), Math.min(N, Math.ceil(Math.max(...j.map(x => x[1])) / PASSO))] : null; });
    const pes = equipe.filter(p => idx[p.area] != null).map(p => { const k = idx[p.area], J = jan[k], ut = [0, 1, 2, 3, 4, 5, 6].filter(d => J[d]), alvo = alvoDia(p), fixo = p.modo === 'fixo' && p.turno;
      if (!ut.length) return null;
      const mx = Math.max(...ut.map(d => J[d][1] - J[d][0])), rf = ut.filter(d => J[d][1] - J[d][0] >= mx - 60), LO = Math.min(...rf.map(d => J[d][0])), HI = Math.max(...rf.map(d => J[d][1]));
      let ops = fixo ? [p.turno] : p.tipo === 'socio' ? [{ in: LO, out: HI, bs: null, be: null }] : null;
      if (!ops && corta([LO, HI])) { // o almoço da loja é o intervalo; meio período também pode ficar só de manhã ou só à tarde
        const pa = alm[1] - alm[0], m = Math.min(alvo, HI - LO - pa), l = []; const add = t => { if (t.in >= LO && t.out <= HI && t.in <= alm[0] - 30 && t.out >= alm[1] + 30 && !l.some(o => o.in === t.in)) l.push(t); };
        for (let q = LO; q < alm[0]; q += 30) add({ in: q, bs: alm[0], be: alm[1], out: q + m + pa }); for (let q = HI; q > alm[1]; q -= 30) add({ in: q - m - pa, bs: alm[0], be: alm[1], out: q });
        for (const t of l) while (conta(t).computado > alvo + 1e-6) t.out--;
        const bom = l.filter(t => t.bs - t.in <= 360 && t.out - t.be <= 360); ops = [...(bom.length ? bom : l), ...opcoes(LO, alm[0], alvo), ...opcoes(alm[1], HI, alvo)];
        if (!ops.length) ops = [turnoNoDia({ in: LO, out: LO + alvo + pausaLegal(alvo), bs: null, be: null }, [LO, alm[0]], alvo, 1), turnoNoDia({ in: LO, out: LO + alvo + pausaLegal(alvo), bs: null, be: null }, [alm[1], HI], alvo, 1)]; }
      if (!ops) ops = opcoes(LO, HI, alvo);
      if (!ops.length) ops = [{ in: LO, out: LO + alvo + pausaLegal(alvo), bs: null, be: null }];
      return { p, k, alvo, fixo, J, ops, cic: cicloDe(p, ut.filter(d => !(p.naoTrabalha || []).includes(d)), W), memo: [], pen: new Map() }; }).filter(Boolean);
    const turno = (x, c, sb, d) => { const q = c * 40 + sb * 8 + d; let t = x.memo[q]; if (t === undefined) { t = x.p.tipo === 'socio' ? doSocio(x.p, x.J[d]) : turnoNoDia(x.ops[c], x.J[d], x.alvo, sb, !!x.fixo); if (t) t = { ...t, fx: segs(t).map(([a, b]) => [Math.ceil(a / PASSO), Math.min(N, Math.floor(b / PASSO))]) }; x.memo[q] = t; } return t; };
    const qual = (g, d) => g.x >> d & 1 ? g.c2 : g.c;
    const penal = (x, g) => { const ch = [g.m, g.c, g.sb, g.x, g.x && g.c2].join(); let v = x.pen.get(ch); if (v !== undefined) return v; v = 0; if (x.p.tipo === 'socio') return 0;
      const ms = x.cic[g.m], tr = [], n = W * 7; for (let q = 0; q < n; q++) if (ms[q / 7 | 0] >> (q % 7) & 1) { const t = turno(x, qual(g, q % 7), g.sb, q % 7); if (t) { tr.push([q, t]); if (!x.fixo && t.in <= 600 && t.bs != null && t.be - t.bs >= 60 && (t.bs < 660 || t.bs > 840)) v += 5; } }
      tr.forEach(([q, t], i) => { const [q2, t2] = i + 1 < tr.length ? tr[i + 1] : [tr[0][0] + n, tr[0][1]]; if (t2.in + (q2 - q) * 1440 - t.out < 660 + (q2 - q - 1) * 1440) v += 6000; });
      if (g.x) { const usa = ms.reduce((a, b) => a | b, 0); if (usa & g.x && usa & ~g.x) v += 25; }
      if (W > 1 && ms[0] !== ms[1]) v += 6; x.pen.set(ch, v); return v; };
    const justo = gen => { if (W < 2) return 0; let v = 0; for (let k = 0; k < areas.length; k++) { let a = 9, b = -1; pes.forEach((x, i) => { if (x.k !== k || x.p.tipo === 'socio' || x.fixo) return; const n = x.cic[gen[i].m].reduce((s, m) => s + (m >> 5 & 1) + (m >> 6 & 1), 0); a = Math.min(a, n); b = Math.max(b, n); }); if (b > a) v += 40 * (b - a); } return v; };
    const pico = op.pico && [Math.floor(op.pico.de / PASSO), Math.ceil(op.pico.ate / PASSO)];
    let melhor = null; const iter = op.iter || Math.min(30000, 9000 + 2200 * pes.length);
    for (let v = 0; v < (op.voltas || 4); v++) {
      const rnd = sorteador(431 + v * 977), cov = areas.map(() => Array.from({ length: W * 7 }, () => new Int16Array(N)));
      const custoDia = q => { const d = q % 7; if (!lim[d]) return 0; const od = dono.dias.includes(d), pc = pico && op.pico.dias.includes(d); let c = 0, ant = false, antD = false;
        for (let s = lim[d][0]; s < lim[d][1]; s++) { let fl = 0, du = 0, sb = 0, af = 0, afd = 0, vz = 0, pa = 0, ph = 0;
          for (let k = 0; k < areas.length; k++) { const n = need[k][d][s], h = cov[k][q][s]; if (ajd[k] && n) { pa++; ph += h; } if (h < n) { if (!ajd[k]) { if (!h) vz++; if (n - h > 1) c += 4 * (n - h) * (n - h); } if (ajd[k]) { af += n - h; if (pode[k] && od) afd += n - h; } else if (pode[k] && od) fl += n - h; else du += n - h; } else if (!n) c += 2.5 * h; else { c += .12 * (h - n) * (h - n); if (pc && s >= pico[0] && s < pico[1] && h > n) c -= 1.2; if (ajd[k]) sb += h - n; } }
          if (af) { const u = Math.min(af, sb), resta = af - u, dn = Math.min(resta, afd); c += u * .5; fl += dn; du += resta - dn; if (resta > 1) c += 2 * resta * resta; if (ph < pa) vz += pa - ph; }
          if (vz > (fl ? 1 : 0)) c += 30 * (vz - (fl ? 1 : 0)); if (fl) { c += 3 + (fl - 1) * 40; if (!ant) c += 18; } ant = !!fl; if (du && !antD) c += 18; antD = !!du; c += du * 40; }
        return c; };
      const poe = (x, g, si, toca) => { for (let w = 0; w < W; w++) for (let d = 0; d < 7; d++) if (x.cic[g.m][w] >> d & 1) { const t = turno(x, qual(g, d), g.sb, d); if (!t) continue; const c = cov[x.k][w * 7 + d]; toca?.add(w * 7 + d); for (const [a, b] of t.fx) for (let s = a; s < b; s++) c[s] += si; } };
      const gen = pes.map(x => ({ x: 0, c2: 0, sb: rnd() * 5 | 0, c: rnd() * x.ops.length | 0, m: rnd() * x.cic.length | 0 }));
      pes.forEach((x, i) => poe(x, gen[i], 1)); const dia = Array.from({ length: W * 7 }, (_, q) => custoDia(q));
      let J = justo(gen), tot = dia.reduce((a, b) => a + b, 0) + J + pes.reduce((s, x, i) => s + penal(x, gen[i]), 0), best = tot, bG = gen.map(g => ({ ...g })), T = 400; const esf = Math.pow(.4 / T, 1 / iter);
      for (let n = 0; n < iter && pes.length; n++, T *= esf) { const i = rnd() * pes.length | 0, x = pes[i], vel = gen[i], g = { ...vel }, r = rnd();
        if (r < .08) { if (rnd() < .5) g.x = 0; else { g.x ^= 1 << (rnd() * 7 | 0); if (rnd() < .5) g.c2 = rnd() * x.ops.length | 0; } }
        else if (r < .45) g.m = rnd() * x.cic.length | 0; else if (r < .85) g.c = rnd() * x.ops.length | 0; else g.sb = rnd() * 5 | 0;
        const toca = new Set(); poe(x, vel, -1, toca); poe(x, g, 1, toca); gen[i] = g; const nv = new Map(); let df = penal(x, g) - penal(x, vel); for (const q of toca) { const c = custoDia(q); nv.set(q, c); df += c - dia[q]; } const J2 = justo(gen); df += J2 - J;
        if (df <= 0 || rnd() < Math.exp(-df / T)) { tot += df; J = J2; for (const [q, c] of nv) dia[q] = c; if (tot < best - 1e-6) { best = tot; bG = gen.map(y => ({ ...y })); } } else { gen[i] = vel; poe(x, g, -1); poe(x, vel, 1); } }
      if (!melhor || best < melhor.best) melhor = { best, g: bG };
    }
    const escala = Object.fromEntries(equipe.map(p => [p.id, vazia(W)]));
    pes.forEach((x, i) => { const g = melhor.g[i]; let sem = Array.from({ length: W }, (_, w) => Array.from({ length: 7 }, (_, d) => { const t = x.cic[g.m][w] >> d & 1 ? turno(x, qual(g, d), g.sb, d) : null; return t ? { in: t.in, out: t.out, bs: t.bs, be: t.be } : null; }));
      if (cfg.cct && x.p.tipo === 'clt' && !x.fixo) sem = sem.map(s => redistribui(s, x.p, x.J)); escala[x.p.id] = sem; });
    return { escala };
  }
  /* ---------- remonta um período com alguém fora ---------- */
  // Semanas de calendário (sem ciclo). base/trava: {pessoa: [semana][dia]}; fechado: [semana][dia]; ref: turnos normais de quem saiu.
  // Só troca folga por trabalho dentro da mesma semana ou muda o horário; nunca aumenta dias nem passa das horas do contrato.
  function remontar(o) {
    const { areas, W, base, trava, fechado, cfg, almoco: alm } = o, dono = o.dono || { dias: [], areas: [], ajuda: [] }, Q = W * 7, idx = Object.fromEntries(areas.map((a, i) => [a.id, i]));
    const nec = areas.map(a => necessidade(a, cfg.aberto)), need = nec.map(n => n.map(l => vetor(l))), jan = nec.map(n => n.map(janela)), pode = areas.map(a => dono.areas.includes(a.id)), ajd = areas.map(a => dono.ajuda.includes(a.id));
    const lim = Array.from({ length: 7 }, (_, d) => { const j = jan.map(x => x[d]).filter(Boolean); return j.length ? [Math.floor(Math.min(...j.map(x => x[0])) / PASSO), Math.min(N, Math.ceil(Math.max(...j.map(x => x[1])) / PASSO))] : null; });
    const fx = new WeakMap(), faixas = t => { let f = fx.get(t); if (!f) fx.set(t, f = segs(t).map(([a, b]) => [Math.ceil(a / PASSO), Math.min(N, Math.floor(b / PASSO))])); return f; };
    const comp = new WeakMap(), hs = t => { let c = comp.get(t); if (c === undefined) comp.set(t, c = conta(t).computado); return c; }, igual = (a, b) => a === b || !!a && !!b && a.in === b.in && a.out === b.out && a.bs === b.bs && a.be === b.be;
    const cov = areas.map(() => Array.from({ length: Q }, () => new Int16Array(N))), poe = (k, q, t, si) => { if (t) for (const [a, b] of faixas(t)) for (let s = Math.max(0, a); s < b; s++) cov[k][q][s] += si; };
    const chao = Object.fromEntries(o.equipe.map(p => [p.id, base[p.id].flat()]));
    o.equipe.forEach(p => { if (idx[p.area] != null) chao[p.id].forEach((t, q) => poe(idx[p.area], q, t, 1)); });
    const custoDia = q => { const d = q % 7; if (!lim[d] || fechado[q / 7 | 0][d]) return 0; const od = dono.dias.includes(d) && !dono.fora?.[q / 7 | 0]?.[d]; let c = 0, ant = false, antD = false;
      for (let s = lim[d][0]; s < lim[d][1]; s++) { let fl = 0, du = 0, sb = 0, af = 0, afd = 0;
        for (let k = 0; k < areas.length; k++) { const n = need[k][d][s], h = cov[k][q][s]; if (h < n) { if (!h && !(pode[k] && od)) c += 12; if (ajd[k]) { af += n - h; if (pode[k] && od) afd += n - h; } else if (pode[k] && od) fl += n - h; else du += n - h; } else if (!n) c += 2.5 * h; else { c += .12 * (h - n) * (h - n); if (ajd[k]) sb += h - n; } }
        if (af) { const u = Math.min(af, sb), r = af - u, dn = Math.min(r, afd); c += u * .5; fl += dn; du += r - dn; }
        if (fl) { c += 8 + (fl - 1) * 40; if (!ant) c += 18; } ant = !!fl; if (du && !antD) c += 18; antD = !!du; c += du * 40; }
      return c; };
    const erro = (p, l) => { const max = (p.tipo === 'parcial' ? Math.min(p.horas, 30) : Math.min(p.horas, cfg.limite)) * 60; let e = 0, ult = -1, seq = 0;
      for (let q = 0; q < Q; q++) { if (q % 7 === 0) { let h = 0; for (let d = 0; d < 7; d++) if (l[q + d]) h += hs(l[q + d]); if (h > max + .5) e++; } const t = l[q]; if (!t) { seq = 0; continue; }
        if (++seq > 6) e++; if (q % 7 === DOM && q >= 7 && l[q - 7]) e++; if (ult >= 0 && t.in + (q - ult) * 1440 - l[ult].out < 660 + (q - ult - 1) * 1440) e++; ult = q; } return e; };
    const memo = new Map(), refs = o.ref || {};
    const turnos = (p, d, alvo) => { const k = idx[p.area], j = jan[k][d], ch = [p.area, d, alvo].join(); let r = memo.get(ch); if (r) return r; r = { v: [], o: [] }; if (j && alvo >= 120) {
      const vis = new Set(), quer = (l, t) => { const c = t.in + '-' + t.bs + '-' + t.out; if (!vis.has(c) && segs(t).every(([a, b]) => b - a <= 360) && t.in >= j[0] && t.out <= j[1] && conta(t).computado <= alvo + .5 && conta(t).computado >= Math.min(alvo, j[1] - j[0] - 90) - 60) { vis.add(c); l.push({ in: t.in, out: t.out, bs: t.bs, be: t.be }); } };
      for (const q of o.equipe) if (q.area === p.area) for (const s of [...(refs[q.id] || []), ...base[q.id]]) if (s[d]) quer(r.v, s[d]);
      const corta = alm && j[0] < alm[0] && j[1] > alm[1];
      if (corta) { opcoes(j[0], alm[0], alvo).concat(opcoes(alm[1], j[1], alvo)).forEach(t => quer(r.o, t)); const pa = alm[1] - alm[0], m = Math.min(alvo, j[1] - j[0] - pa); for (const t of [{ in: j[0], bs: alm[0], be: alm[1], out: j[0] + m + pa }, { in: j[1] - m - pa, bs: alm[0], be: alm[1], out: j[1] }]) if (t.bs - t.in >= 30 && t.out - t.be >= 30) quer(r.o, t); }
      else { opcoes(j[0], j[1], alvo).forEach(t => { if (!(t.in <= 600 && t.bs != null && t.be - t.bs >= 60 && (t.bs < 660 || t.bs > 840))) quer(r.o, t); }); if (!r.o.length) for (let sb = 0; sb < 5; sb++) { const t = turnoNoDia({ in: j[0], out: j[0] + alvo + pausaLegal(alvo), bs: null, be: null }, j, alvo, sb); if (t && segs(t).every(([a, b]) => b - a <= 360)) quer(r.o, t); } } }
      memo.set(ch, r); return r; };
    const pes = o.equipe.filter(p => o.move.includes(p.id) && p.tipo !== 'socio' && idx[p.area] != null).map(p => { const k = idx[p.area], tv = trava[p.id].flat(), sem = [];
      for (let w = 0; w < W; w++) if ([0, 1, 2, 3, 4, 5, 6].some(d => !tv[w * 7 + d] && chao[p.id][w * 7 + d])) sem.push(w);
      return { p, k, tv, sem, fixo: p.modo === 'fixo' && !!p.turno, b: chao[p.id], max: (p.tipo === 'parcial' ? Math.min(p.horas, 30) : Math.min(p.horas, cfg.limite)) * 60 }; }).filter(x => x.sem.length);
    const difere = (x, l, w) => { let c = 0; for (let q = w * 7; q < w * 7 + 7; q++) if (!igual(l[q], x.b[q])) c += !l[q] !== !x.b[q] ? 110 : 60; return c; };
    let melhor = null; const inicial = cov.map(c => c.map(v => v.slice())), carga = pes.reduce((s, x) => s + x.sem.length, 0), iter = Math.min(60000, 4000 + 900 * carga);
    for (let v = 0; v < (o.voltas || 3) && pes.length; v++) { const rnd = sorteador(911 + v * 577), um = l => l[rnd() * l.length | 0];
      cov.forEach((c, k) => c.forEach((y, q) => y.set(inicial[k][q])));
      const at = pes.map(x => x.b.slice()), er = pes.map((x, i) => erro(x.p, at[i])), dia = Array.from({ length: Q }, (_, q) => custoDia(q)); let tot = 0, best = 0, bA = at.map(l => l.slice()), T = 350; const esf = Math.pow(.5 / T, 1 / iter);
      for (let n = 0; n < iter; n++, T *= esf) { const i = rnd() * pes.length | 0, x = pes[i], w = um(x.sem), l = at[i], r = rnd(), nv = []; // nv = [[q, turno novo]]
        const horas = fora => { let h = 0; for (let q = w * 7; q < w * 7 + 7; q++) if (l[q] && q !== fora) h += hs(l[q]); return h; };
        const acha = (d, tirado) => { const alvo = Math.floor(Math.min(Math.max(alvoDia(x.p), hs(l[tirado])), x.max - horas(tirado)) + 1e-6), z = turnos(x.p, d, alvo); if (x.fixo) { const j = jan[x.k][d]; return x.p.turno.in >= j[0] && x.p.turno.out <= j[1] && hs(x.p.turno) <= alvo + .5 ? x.p.turno : null; } const c = z.v.length && (rnd() < .45 || !z.o.length) ? z.v : z.o; return c.length ? um(c) : null; };
        if (r < .15) { for (let q = w * 7; q < w * 7 + 7; q++) if (!igual(l[q], x.b[q])) nv.push([q, x.b[q]]); }
        else { const tr = [], fo = []; for (let d = 0; d < 7; d++) { const q = w * 7 + d; if (x.tv[q] || !jan[x.k][d] || fechado[w][d]) continue; if (l[q]) tr.push(q); else if (!(x.p.naoTrabalha || []).includes(d)) fo.push(q); }
          if (!tr.length) continue; const q = um(tr);
          if (r < .6 && fo.length) { const q2 = um(fo), t = acha(q2 % 7, q); if (t) nv.push([q, null], [q2, t]); } else if (!x.fixo) { const t = acha(q % 7, q); if (t && !igual(t, l[q])) nv.push([q, t]); } }
        if (!nv.length) continue;
        const velho = nv.map(([q]) => l[q]), d0 = difere(x, l, w); let df = 0; nv.forEach(([q, t]) => { poe(x.k, q, l[q], -1); poe(x.k, q, t, 1); l[q] = t; });
        const cd = nv.map(([q]) => custoDia(q)); nv.forEach(([q], y) => { df += cd[y] - dia[q]; }); const e2 = erro(x.p, l); df += difere(x, l, w) - d0 + 3000 * (e2 - er[i]);
        if (df <= 0 || rnd() < Math.exp(-df / T)) { tot += df; er[i] = e2; nv.forEach(([q], y) => { dia[q] = cd[y]; }); if (tot < best - 1e-6) { best = tot; bA = at.map(y => y.slice()); } }
        else nv.forEach(([q, t], y) => { poe(x.k, q, t, -1); poe(x.k, q, velho[y], 1); l[q] = velho[y]; }); }
      if (!melhor || best < melhor.best) melhor = { best, a: bA }; }
    const c2 = { ...cfg, semanas: W, linear: true }, nErro = (p, l) => regras(p, Array.from({ length: W }, (_, w) => l.slice(w * 7, w * 7 + 7)), c2).itens.filter(i => i.nivel === 'erro').length, mud = [];
    pes.forEach((x, i) => { const l = melhor.a[i]; if (l.every((t, q) => igual(t, x.b[q])) || nErro(x.p, l) > nErro(x.p, x.b)) return; l.forEach((t, q) => { if (!igual(t, x.b[q])) mud.push({ id: x.p.id, w: q / 7 | 0, d: q % 7, t }); }); });
    return { mud };
  }
  const vazia = W => Array.from({ length: W }, () => Array(7).fill(null));

  // com acordo coletivo: passa o saldo do dia curto para os dias longos
  function redistribui(sem, p, jan) {
    const alvo = alvoDia(p), tot = sem.reduce((s, t) => s + (t ? conta(t).computado : 0), 0), falta = Math.floor(p.horas * 60 - tot + 1e-6);
    const longos = sem.map((t, d) => t && conta(t).computado >= alvo - 2 ? d : -1).filter(d => d >= 0);
    if (falta < 10 || !longos.length || longos.length === sem.filter(Boolean).length) return sem;
    const base = Math.floor(falta / longos.length); let sobra = falta - base * longos.length;
    const r = sem.slice();
    for (const d of longos) {
      const a = Math.min(600, alvo + base + (sobra-- > 0 ? 1 : 0)), t = sem[d], ps = t.bs == null ? 0 : t.be - t.bs, dep = t.bs == null ? 0 : t.bs - t.in;
      const x = turnoDaEntrada(t.in, a, ps, dep), y = turnoDaSaida(t.out, a, ps, dep);
      if (t.bs != null) { y.bs = t.bs; y.be = t.be; }
      const ok = [x, y].filter(z => z.in >= jan[d][0] && z.out <= jan[d][1]); r[d] = ok.find(z => segs(z).every(([p1, p2]) => p2 - p1 <= 360)) || (t.bs == null ? ok[0] : null) || t;
    }
    return r;
  }

  /* ---------- conferência ---------- */
  function lacunas(area, cfg, escala, ids) {
    const nec = necessidade(area, cfg.aberto), cob = [], quem = ids || Object.keys(escala);
    for (let w = 0; w < cfg.semanas; w++) { cob.push([]);
      for (let d = 0; d < 7; d++) {
        const h = new Int16Array(EIXO);
        for (const id of quem) { const t = escala[id]?.[w]?.[d]; if (t) for (const [a, b] of segs(t)) for (let m = Math.max(0, a); m < Math.min(EIXO, b); m++) h[m]++; }
        cob[w].push({ need: vetor(nec[d], 1), tem: h });
      } }
    return listar(area, cfg, cob);
  }
  function listar(area, cfg, cob) {
    const lista = []; let total = 0;
    cob.forEach((sem, w) => sem.forEach(({ need: q, tem: h }, d) => { let ini = -1, val = 0;
      for (let m = 0; m <= EIXO; m++) { const f = m < EIXO ? Math.max(0, q[m] - h[m]) : 0; total += f;
        if (f !== val || val > 0 && area.px && q[m] !== q[m - 1]) { if (val > 0) lista.push({ area: area.id, w, d, a: ini, b: m, q: val, zero: Math.min(...h.slice(ini, m)) === 0 }); ini = m; val = f; } } }));
    return { lista, total: total / cfg.semanas, cob };
  }
  // quem está sobrando em outra área ajuda primeiro (dono.ajuda = áreas que se revezam); depois entra o dono, em um posto de cada vez
  function cobrir(L, cfg, dono, escala, equipe) {
    const blocos = [], M2 = L.map(x => ({ a: x.a, cob: x.cob.map(s => s.map(c => ({ need: c.need, tem: c.tem.slice() }))) })), aj = dono.ajuda || [];
    const ajudam = M2.filter(x => aj.includes(x.a.id)), pode = M2.filter(x => dono.areas.includes(x.a.id));
    for (let w = 0; w < cfg.semanas; w++) for (let d = 0; d < 7; d++) { let emp = [], cur = null, ini = 0; const noDia = dono.dias.includes(d) && !dono.fora?.[w]?.[d];
      const f = (x, m) => m < EIXO && x.cob[w][d].need[m] > x.cob[w][d].tem[m], sobra = (x, m) => m < EIXO && x.cob[w][d].tem[m] > x.cob[w][d].need[m];
      const ativo = (id, m) => { const t = escala[id]?.[w]?.[d]; return t && segs(t).some(([a, b]) => m >= a && m < b); };
      for (let m = 0; m <= EIXO; m++) {
        const novos = [], troca = e => { e.de.cob[w][d].tem[m]--; e.para.cob[w][d].tem[m]++; };
        for (const e of emp) if (f(e.para, m) && sobra(e.de, m) && ativo(e.id, m)) { troca(e); novos.push(e); } else blocos.push({ w, d, a: e.ini, b: m, area: e.para.a.id, id: e.id });
        for (const para of ajudam) while (f(para, m)) { let achou = null;
          for (const de of ajudam) if (de !== para && sobra(de, m)) { const c = equipe.filter(p => p.area === de.a.id && ativo(p.id, m) && !novos.some(e => e.id === p.id)).map(p => { let k = m; while (k < EIXO && ativo(p.id, k)) k++; return [k, p]; }).sort((a, b) => b[0] - a[0])[0]; if (c) { achou = { de, para, id: c[1].id, ini: m }; break; } }
          if (!achou) break; troca(achou); novos.push(achou); }
        emp = novos;
        let nx = cur && f(cur, m) ? cur : null; const vz = noDia && nx && nx.cob[w][d].tem[m] ? pode.find(x => f(x, m) && !x.cob[w][d].tem[m]) : null; if (vz) nx = vz; // posto vazio vem antes de posto que só está com menos gente
        if (!nx && noDia) { const c = pode.filter(x => f(x, m)); nx = c.find(x => x.a.critica) || c.find(x => !x.cob[w][d].tem[m]) || c[0] || null; }
        if (nx !== cur) { if (cur) blocos.push({ w, d, a: ini, b: m, area: cur.a.id, dono: true }); cur = nx; ini = m; }
        if (nx) nx.cob[w][d].tem[m]++;
      } }
    blocos.sort((a, b) => a.w - b.w || a.d - b.d || a.a - b.a);
    return { L: M2.map(x => ({ a: x.a, ...listar(x.a, cfg, x.cob) })), blocos, total: blocos.reduce((s, b) => s + (b.dono ? b.b - b.a : 0), 0) / cfg.semanas };
  }

  function regras(p, sem, cfg) {
    const r = [], W = cfg.semanas, add = (nivel, msg, w, d) => r.push({ nivel, msg, w, d, id: p.id });
    const lim = cfg.limite * 60, diaMax = lim / 5, semTot = [];
    if (p.tipo === 'socio') return { itens: r, totais: sem.map(s => s.reduce((x, t) => x + (t ? conta(t).computado : 0), 0)) };
    for (let w = 0; w < W; w++) {
      let tot = 0, folgas = 0;
      for (let d = 0; d < 7; d++) { const t = sem[w][d]; if (!t) { folgas++; continue; }
        const c = conta(t); tot += c.computado;
        if (c.computado > 600.5) add('erro', `${hm(c.computado)} no dia: passa de 10 horas`, w, d);
        else if (c.computado > diaMax + 0.5) add(cfg.cct ? 'info' : 'erro', cfg.cct ? `${hm(c.computado)} no dia: vale com o acordo coletivo que você indicou` : `${hm(c.computado)} no dia: passar de ${hm(diaMax)} exige acordo coletivo`, w, d);
        if (c.relogio > 360 && c.pausa < 60) add(cfg.cct && c.pausa >= 30 ? 'aviso' : 'erro', c.pausa >= 30 ? `Intervalo de ${c.pausa} min: abaixo de 1 hora só com acordo coletivo` : 'Falta o intervalo de pelo menos 1 hora', w, d);
        else if (c.relogio > 240 && c.relogio <= 360 && c.pausa < 15) add('erro', 'Falta o intervalo de 15 minutos', w, d);
        if (c.pausa > 120) add('aviso', `Intervalo de ${hm(c.pausa)}: mais de 2 horas exige acordo escrito ou norma coletiva`, w, d);
        for (const [a, b] of segs(t)) if (b - a > 360) { add('aviso', 'Mais de 6 horas seguidas sem parar', w, d); break; }
        if (t.out > 1740 && t.in < 1740) add('aviso', 'Trabalho passa das 5h da manhã: confira o adicional noturno na prorrogação', w, d);
      }
      semTot.push(tot);
      const max = p.tipo === 'parcial' ? Math.min(p.horas, 30) * 60 : Math.min(p.horas * 60, lim);
      if (folgas < 2) add('erro', `Só ${folgas} folga na semana: são 2`, w);
      if (tot > max + 0.5) add('erro', `${hm(tot)} na semana: o limite desta pessoa é ${hm(max)}`, w);
      else if (tot > 0 && tot < max - 9) add('info', `${hm(tot)} na semana: ${hm(max - tot)} de saldo, com salário mantido`, w);
    }
    if (p.tipo === 'parcial' && p.horas > 30) add('erro', 'Tempo parcial vai até 30 horas por semana');
    const lin = sem.flat(), n = lin.length, tr = lin.map((t, k) => t ? k : -1).filter(k => k >= 0);
    tr.forEach((k, i) => { if (cfg.linear && i + 1 === tr.length) return; const x = i + 1 < tr.length ? tr[i + 1] : tr[0] + n, dif = x - k, desc = lin[x % n].in + dif * 1440 - lin[k].out, min = 660 + (dif - 1) * 1440;
      if (desc < min) add('erro', `Descanso de ${hm(desc)} até o próximo turno: o mínimo é ${hm(min)}`, Math.floor(k / 7), k % 7); });
    const ms = sem.map(s => s.reduce((m, t, d) => t ? m | 1 << d : m, 0)), seq = maiorSequencia(cfg.linear ? [...ms, 0] : ms); // linear: calendário real, sem emendar o fim no começo
    if (seq > 6) add('erro', seq >= n ? 'Trabalha sem folga' : `${seq} dias seguidos sem folga: o máximo é 6`);
    if (sem.every(s => s[DOM])) add(W === 1 ? 'erro' : 'aviso', 'Trabalha todos os domingos: precisa de rodízio');
    const nt = lin.reduce((s, t) => s + (t ? conta(t).noturno : 0), 0) / W;
    if (nt > 0) add('info', `${hm(nt)} de relógio depois das 22h por semana: adicional noturno na folha`);
    return { itens: r, totais: semTot, noturno: nt };
  }

  /* ---------- dimensionamento ---------- */
  function pisoEquipe(area, cfg) {
    const dm = demanda(area, cfg.aberto), dia = cfg.limite * 12; // minutos por pessoa/dia
    const pess = dm.dias.map(d => Math.max(d.pico, Math.ceil(d.min / dia - 1e-9)));
    const conta = Math.ceil(dm.semana / (cfg.limite * 60) - 1e-9), presencas = Math.ceil(pess.reduce((a, b) => a + b, 0) / 5), dom = 2 * pess[DOM], pico = Math.max(...pess);
    return { dm, conta, pess, piso: Math.max(conta, presencas, dom, pico, dm.semana ? 1 : 0), dom };
  }
  const virtual = (n, cfg) => Array.from({ length: n }, (_, i) => ({ id: 'v' + i, tipo: 'clt', horas: cfg.limite, dias: 5, modo: 'auto' }));
  async function tenta(area, eq, cfg) { // até 3 buscas diferentes; para na primeira que fecha
    let f = Infinity;
    for (let k = 1; k <= 3 && f >= 1; k++) f = Math.min(f, montarSetor(area, eq, cfg, { voltas: 1, semente: k * 7 }).falta);
    return f;
  }
  async function dimensionar(area, cfg, respira = () => 0) {
    const pi = pisoEquipe(area, cfg); if (!pi.dm.semana) return { ...pi, n: 0, falta: 0 };
    let ult;
    for (let n = pi.piso; n <= pi.piso + 10; n++) {
      ult = await tenta(area, virtual(n, cfg), cfg); await respira();
      if (ult < 1) return { ...pi, n, falta: 0 };
    }
    return { ...pi, n: null, falta: ult };
  }

  // troca o máximo de contratos cheios por parciais de 25h (5h por dia) sem abrir lacuna
  async function misturar(area, cfg, n, respira = () => 0) {
    let bom = null, erros = 0;
    for (let k = 1; k <= n; k++) {
      const eq = virtual(n, cfg).map((p, i) => i < k ? { ...p, tipo: 'parcial', horas: 25 } : p);
      const f = await tenta(area, eq, cfg); await respira();
      if (f < 1) { bom = { cheios: n - k, parciais: k, horas: (n - k) * cfg.limite + k * 25 }; erros = 0; } else if (++erros > 1) break;
    }
    return bom && bom.horas <= n * cfg.limite * 0.9 ? bom : null;
  }

  // melhor reforço de tempo parcial para o que ainda falta
  function reforco(area, cfg, lac) {
    if (lac.total < 60) return null;
    const jan = necessidade(area, cfg.aberto).map(janela).filter(Boolean), lo = Math.min(...jan.map(j => j[0])), hi = Math.max(...jan.map(j => j[1]));
    let m = null;
    for (const dur of [240, 300, 360]) { const ps = dur > 240 ? 15 : 0;
      for (let s = lo; s + dur + ps <= hi; s += 30) { const t = turnoDaEntrada(s, dur, ps, 120); if (t.out > hi) continue;
        const g = Array.from({ length: 7 }, (_, d) => Array.from({ length: cfg.semanas }, (_, w) => { const c = lac.cob[w][d]; let x = 0; for (const [a, b] of segs(t)) for (let i = a; i < b; i++) if (c.need[i] > c.tem[i]) x++; return x; }));
        const val = g.map((x, d) => d === DOM ? Math.max(...x) / cfg.semanas : x.reduce((a, b) => a + b, 0) / cfg.semanas);
        const dias = [0, 1, 2, 3, 4, 5, 6].filter(d => val[d] >= dur * (d === DOM ? .1 : .2)).sort((a, b) => val[b] - val[a]).slice(0, 5).sort();
        const ganho = dias.reduce((a, d) => a + val[d], 0);
        const nota = ganho - .2 * dur * dias.length;
        if (dias.length && (!m || nota > m.nota + 5)) m = { nota, t, dur, dias, ganho, domW: g[DOM].indexOf(Math.max(...g[DOM])) };
      } }
    return m && { ...m, horas: m.dur / 60 * m.dias.length, resolve: m.ganho / lac.total };
  }

  const hm = m => { m = Math.round(m); const h = Math.floor(m / 60), r = m % 60; return !h && r ? r + ' min' : h + 'h' + (r ? String(r).padStart(2, '0') : ''); };
  const relogio = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  return { EIXO, segs, conta, pausaLegal, turnoDaEntrada, turnoDaSaida, demanda, necessidade, emPico, janela, montarSetor, montarJunto, remontar, misturar, lacunas, cobrir, regras, dimensionar, pisoEquipe, reforco, alvoDia, vazia, hm, relogio };
})();
// dentro de um Web Worker o mesmo arquivo atende os pedidos da tela
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) onmessage = async e => {
  const { id, fn, args } = e.data;
  try { postMessage({ id, ok: await Motor[fn](...args) }); } catch (x) { postMessage({ id, erro: String(x) }); }
};
if (typeof module !== 'undefined') module.exports = Motor;
