/* Escala do mês: projeta a escala semanal nas datas reais, com feriados, dias fechados, férias, ausências e trocas em um dia só.
   S.cal = { exc: {data: {pessoa: {t: turno|null}}}, fecha: {data: true|false}, aus: [{id, pid, de, ate, tipo}], fech: {"2027-01": foto do mês fechado} } */
const Mes = ctx => {
  const { esc, hm, relogio, uid, pl, DIAL } = ctx, D1 = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'], D3 = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
  const NM = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'], maiu = s => s[0].toUpperCase() + s.slice(1);
  const z = n => String(n).padStart(2, '0'), iso = d => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`, de = s => { const [a, m, g] = s.split('-').map(Number); return new Date(a, m - 1, g); };
  const dow = d => (d.getDay() + 6) % 7, soma = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n), segunda = d => soma(d, -dow(d)), dias = (a, b) => Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5);
  const br = s => s.slice(8) + '/' + s.slice(5, 7), ym = d => iso(d).slice(0, 7), nomeMes = d => `${NM[d.getMonth()]} de ${d.getFullYear()}`;
  const hoje = new Date(), v = { m: new Date(hoje.getFullYear(), hoje.getMonth() + (hoje.getDate() > 15 ? 1 : 0), 1), modo: 'quadro', quem: null, per: 'mes' };
  const cal = () => { const S = ctx.S(); S.cal = S.cal || {}; for (const [k, x] of [['exc', {}], ['fecha', {}], ['aus', []], ['fech', {}]]) S.cal[k] = S.cal[k] || x; return S.cal; };

  /* ---------- feriados nacionais ---------- */
  const memoF = {};
  function feriado(s) {
    const a = +s.slice(0, 4); if (!memoF[a]) { const g = a % 19, c = Math.floor(a / 100), h = (c - Math.floor(c / 4) - Math.floor((8 * c + 13) / 25) + 19 * g + 15) % 30, i = h - Math.floor(h / 28) * (1 - Math.floor(29 / (h + 1)) * Math.floor((21 - g) / 11)), j = (a + Math.floor(a / 4) + i + 2 - c + Math.floor(c / 4)) % 7, l = i - j, mm = 3 + Math.floor((l + 40) / 44), dd = l + 28 - 31 * Math.floor(mm / 4), pas = new Date(a, mm - 1, dd);
      memoF[a] = { [`${a}-01-01`]: 'Confraternização Universal', [iso(soma(pas, -2))]: 'Sexta-feira Santa', [`${a}-04-21`]: 'Tiradentes', [`${a}-05-01`]: 'Dia do Trabalho', [`${a}-09-07`]: 'Independência', [`${a}-10-12`]: 'Nossa Senhora Aparecida', [`${a}-11-02`]: 'Finados', [`${a}-11-15`]: 'Proclamação da República', [`${a}-11-20`]: 'Consciência Negra', [`${a}-12-25`]: 'Natal' }; }
    return memoF[a][s] || '';
  }

  /* ---------- quem trabalha em cada data ---------- */
  function ancora() { const S = ctx.S(); if (!S.inicio) S.inicio = iso(segunda(hoje)); return segunda(de(S.inicio)); }
  const fechado = d => !ctx.S().horas[dow(d)].ab || cal().fecha[iso(d)] === true;
  function normal(p, d) { const s = ctx.semanas(p), w = Math.floor(dias(ancora(), segunda(d)) / 7), n = s.length; return s[((w % n) + n) % n][dow(d)]; }
  // devolve {t} se trabalha, ou {x: 'Folga' | 'Fechado' | 'Férias' | 'Ausente'}
  function celula(p, d, vivo) {
    const s = iso(d), f = !vivo && cal().fech[s.slice(0, 7)]; if (f) return f.d[p.id]?.[+s.slice(8) - 1] || { x: 'Folga' };
    const a = cal().aus.find(y => y.pid === p.id && y.de <= s && s <= y.ate); if (a) return { x: a.tipo };
    if (cal().fecha[s] === true) return { x: 'Fechado' };
    const e = cal().exc[s]?.[p.id]; if (e) return e.t ? { t: e.t, e: 1 } : { x: 'Folga', e: 1 };
    const t = normal(p, d); return t ? { t } : { x: fechado(d) ? 'Fechado' : 'Folga' };
  }
  const gente = m => { const f = cal().fech[ym(m)]; return f ? f.pess : ctx.S().pess; };
  function dados(m, ini, fim) { // ini e fim opcionais, para recortar um período
    const n = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate(), S = ctx.S(), f = cal().fech[ym(m)];
    const ds = Array.from({ length: n }, (_, i) => { const d = new Date(m.getFullYear(), m.getMonth(), i + 1), s = iso(d); return { d, s, n: i + 1, w: dow(d), fora: !!(ini && s < ini || fim && s > fim), fechado: f ? f.fecha.includes(s) : fechado(d), fer: feriado(s) }; });
    const linhas = S.areas.flatMap(a => gente(m).filter(p => p.area === a.id).map(p => ({ p, area: a.nome }))).concat(gente(m).filter(p => !S.areas.some(a => a.id === p.area)).map(p => ({ p, area: '' })));
    return { m, nome: maiu(nomeMes(m)), fech: f, dias: ds, linhas: linhas.map(l => { const cel = ds.map(x => x.fora ? { x: '' } : celula(l.p, x.d)), tr = cel.filter(c => c.t); return { ...l, cel, trab: tr.length, min: tr.reduce((s, c) => s + Motor.conta(c.t).computado, 0) }; }), dono: ds.map(() => []) };
  }

  /* ---------- conferência de um período de semanas inteiras ---------- */
  const grade = (ini, W, ps) => Object.fromEntries(ps.map(p => [p.id, Array.from({ length: W }, (_, w) => Array.from({ length: 7 }, (_, d) => celula(p, soma(ini, w * 7 + d)).t || null))]));
  // dono que está na equipe não cobre nos dias em que ele mesmo está de folga, férias ou ausente
  const apoioEm = (ini, W) => { const a = ctx.apoio(), dn = ctx.donoP(); return a && dn ? { ...a, fora: Array.from({ length: W }, (_, w) => Array.from({ length: 7 }, (_, d) => !celula(dn, soma(ini, w * 7 + d)).t)) } : a; };
  function cobre(ini, W, ps, e, no) {
    const dn = ctx.donoP(), c = { ...ctx.cfg(), semanas: W, linear: true }, data = (w, d) => soma(ini, w * 7 + d); if (dn) ps = ps.filter(p => p.id !== dn.id);
    const zero = new Int16Array(Motor.EIXO), bruto = ctx.areasOp().map(a => { const l = Motor.lacunas(a, c, e, ps.filter(p => p.area === a.id).map(p => p.id)); l.cob.forEach((s, w) => s.forEach((x, d) => { if (fechado(data(w, d))) x.need = zero; })); return { a, ...l }; });
    const C = Motor.cobrir(bruto, c, apoioEm(ini, W) || { dias: [], areas: [], ajuda: [] }, e, ps), g = new Map(); let total = 0;
    for (const x of C.L) for (const q of x.lista) if (no(q.w, q.d)) { total += (q.b - q.a) * q.q; const k = `${x.a.nome}: ${q.zero ? 'ninguém no posto' : `falta${q.q > 1 ? 'm' : ''} ${pl(q.q, 'pessoa', 'pessoas')}`} das ${relogio(q.a)} às ${relogio(q.b)}${Motor.emPico(x.a, q.d, q.a, q.b) ? ', no pico' : ''}`; if (!g.has(k)) g.set(k, []); g.get(k).push(data(q.w, q.d)); }
    return { c, C, g, total, dono: C.blocos.filter(b => b.dono && no(b.w, b.d)).reduce((s, b) => s + b.b - b.a, 0) };
  }

  /* ---------- remontar a escala com alguém fora ---------- */
  // as trocas ficam em S.cal.exc com r = ausências que as causaram; saem junto com elas
  const marca = () => { const S = ctx.S(), t = JSON.stringify([S.escala, S.inicio, S.horas, S.pess.map(p => [p.id, p.area]), S.areas.map(a => [a.faixas, a.cheio, a.fora, a.px]), cal().fecha]); let h = 7; for (let i = 0; i < t.length; i++) h = Math.imul(h, 31) + t.charCodeAt(i) | 0; return h; };
  const limpa = ids => { const x = cal().exc; for (const s of Object.keys(x)) { for (const p of Object.keys(x[s])) if (x[s][p].r?.some(i => ids.includes(i))) delete x[s][p]; if (!Object.keys(x[s]).length) delete x[s]; } };
  function grupo(a) { const g = new Set([a]), L = cal().aus, i = y => iso(segunda(de(y.de))), f = y => iso(soma(segunda(de(y.ate)), 6)); let n = 0; while (n !== g.size) { n = g.size; for (const y of L) for (const k of [...g]) if (i(y) <= f(k) && i(k) <= f(y)) g.add(y); } return [...g]; }
  function proposta(a) { // monta o pedido para o motor; não altera nada
    const S = ctx.S(), G = grupo(a), ids = G.map(y => y.id), guardado = JSON.stringify(cal().exc); 
    const pri = de(G.map(y => y.de).sort()[0]), fim = de(G.map(y => y.ate).sort().at(-1)), ini = soma(segunda(pri), -7), W = Math.round((dias(ini, segunda(fim)) + 14) / 7), ps = S.pess, h = iso(new Date()), a1 = iso(soma(ini, 7)), b1 = iso(soma(ini, W * 7 - 8));
    limpa(ids); const base = grade(ini, W, ps), feitas = cal().exc; const de7 = f => Array.from({ length: W }, (_, w) => Array.from({ length: 7 }, (_, d) => f(soma(ini, w * 7 + d))));
    const trava = Object.fromEntries(ps.map(p => [p.id, de7(d => { const s = iso(d); return s < a1 || s > b1 || s <= h || !!cal().fech[s.slice(0, 7)] || fechado(d) || !!feitas[s]?.[p.id] || G.some(y => y.pid === p.id && y.de <= s && s <= y.ate); })]));
    const fora = new Set(G.map(y => S.pess.find(p => p.id === y.pid)?.area)), ap = apoioEm(ini, W), dn = ctx.donoP(), op = ctx.pessOp(), setores = new Set([...fora, ...(dn && G.some(y => y.pid === dn.id) ? ap.areas : []), ...(ap?.ajuda.some(x => fora.has(x)) ? ap.ajuda : [])]);
    const ref = Object.fromEntries(G.map(y => S.pess.find(p => p.id === y.pid)).filter(Boolean).map(p => [p.id, ctx.semanas(p)])), no = (w, d) => { const s = iso(soma(ini, w * 7 + d)); return s >= a1 && s <= b1 && s > h; };
    const ant = cobre(ini, W, ps, base, no); cal().exc = JSON.parse(guardado);
    return { G, ids, ini, W, ps, base, no, ant, ped: { areas: ctx.areasOp(), equipe: op, W, base, trava, ref, fechado: de7(fechado), move: op.filter(p => setores.has(p.area) && !(p.tipo === 'socio')).map(p => p.id), dono: ap, cfg: ctx.cfg(), almoco: S.almoco } };
  }
  async function remonta(id) {
    const a = cal().aus.find(y => y.id === id); if (!a) return; let P, R;
    await ctx.ocupa('Remontando a escala do período: testando trocas de folga e de horário…', async () => { P = proposta(a); R = P.ant.total + P.ant.dono < 1 ? { mud: [] } : await ctx.calc('remontar', P.ped); }); if (!R) return;
    const e = JSON.parse(JSON.stringify(P.base)); R.mud.forEach(m => { e[m.id][m.w][m.d] = m.t; }); const dep = cobre(P.ini, P.W, P.ps, e, P.no), dt = m => soma(P.ini, m.w * 7 + m.d);
    if (R.mud.length && dep.total >= P.ant.total - 1 && dep.dono >= P.ant.dono - 1) R.mud = [];
    const nomes = [...new Set(P.G.map(y => P.ps.find(p => p.id === y.pid)?.nome).filter(Boolean))].join(', '), tinha = Object.values(cal().exc).some(x => Object.values(x).some(c => c.r?.some(i => P.ids.includes(i))));
    if (!R.mud.length) { if (tinha) muda(() => { limpa(P.ids); P.G.forEach(y => delete y.ok); }); return ctx.diz(P.ant.total < 1 ? 'A equipe já dá conta deste período sem mudar nada.' : `Não achei troca que melhore o período dentro da regra. Faltam ${hm(P.ant.total)} no período. Para fechar, só com o dono ou um reforço temporário.`); }
    const por = P.ps.map(p => ({ p, l: R.mud.filter(m => m.id === p.id).sort((x, y) => x.w - y.w || x.d - y.d) })).filter(x => x.l.length), un = m => { const t = m.t; return `${br(iso(dt(m)))} ${D3[m.d].toLowerCase()}: ${t ? `${relogio(t.in)} às ${relogio(t.out)}${P.base[m.id][m.w][m.d] ? '' : ' (era folga)'}` : 'folga'}`; };
    const lado = (t, x, y) => `<tr><td>${t}</td><td>${hm(x)}</td><td><b>${hm(y)}</b></td></tr>`;
    janela(`Escala sem ${esc(nomes)}`, `<table class="cmp"><thead><tr><th>No período</th><th>Sem mexer</th><th>Remontada</th></tr></thead><tbody>${lado('Falta de cobertura', P.ant.total, dep.total)}${P.ant.dono || dep.dono ? lado('Dono cobrindo', P.ant.dono, dep.dono) : ''}</tbody></table>
${dep.total >= 1 ? '<p class="nota olho">Ainda falta gente em alguns horários. Não achei arranjo que feche tudo dentro das horas do contrato. Avalie o dono ou um reforço temporário.</p>' : '<p class="nota bem">Todos os horários ficam cobertos.</p>'}
<p class="sub">Ninguém passa das horas do contrato nem perde folga: ela só muda de dia na mesma semana.</p>${por.map(x => `<details class="muds"><summary><b>${esc(x.p.nome)}</b>: ${pl(x.l.length, 'dia muda', 'dias mudam')}</summary><ul>${x.l.map(m => `<li>${un(m)}</li>`).join('')}</ul></details>`).join('')}`, 'Usar esta escala', () => muda(() => {
      limpa(P.ids); const x = cal().exc, ids = P.G.map(y => y.id); R.mud.forEach(m => { const s = iso(dt(m)); (x[s] = x[s] || {})[m.id] = { t: m.t, r: ids }; }); const k = marca(); P.G.forEach(y => { const r = cal().aus.find(z => z.id === y.id); if (r) r.ok = k; }); }));
  }

  /* ---------- conferência do mês inteiro ---------- */
  function confere(m) {
    const ini = segunda(m), n = new Date(m.getFullYear(), m.getMonth() + 1, 0), W = Math.ceil((dias(ini, n) + 1) / 7), ps = gente(m), data = (w, d) => soma(ini, w * 7 + d), no = (w, d) => data(w, d).getMonth() === m.getMonth();
    const e = grade(ini, W, ps), { c, C, total, g } = cobre(ini, W, ps, e, no);
    const regra = ps.flatMap(p => Motor.regras(p, e[p.id], c).itens.filter(i => i.nivel === 'erro').filter(i => i.w == null || Array.from({ length: 7 }, (_, d) => d).some(d => no(i.w, d))).map(i => ({ p, msg: i.msg, quando: i.w == null ? '' : i.d != null ? `dia ${br(iso(data(i.w, i.d)))}` : `semana de ${br(iso(data(i.w, 0)))}` })));
    return { total, faltas: [...g].map(([k, l]) => ({ txt: k, l })).sort((a, b) => b.l.length - a.l.length), regra, blocos: C.blocos.map(b => ({ ...b, data: data(b.w, b.d) })).filter(b => b.data.getMonth() === m.getMonth()) };
  }
  function comDono(x, C) { C.blocos.filter(b => b.dono).forEach(b => { const i = b.data.getDate() - 1; if (!x.dias[i].fora) x.dono[i].push({ a: b.a, b: b.b, area: ctx.S().areas.find(y => y.id === b.area)?.nome || '' }); }); return x; }

  /* ---------- tela ---------- */
  const curto = { Férias: 'Fér.', Ausente: 'Aus.', Fechado: '–', Folga: 'Folga' };
  const bot = (l, x, i, trava, cls = '') => { const c = l.cel[i], rot = `${esc(l.p.nome)}, dia ${x.n}: ${c.t ? `${relogio(c.t.in)} às ${relogio(c.t.out)}` : c.x}`; return `<button class="t ${c.t ? (c.t.in >= 720 ? 'n' : 'm') : 'f'} ${c.x === 'Férias' || c.x === 'Ausente' ? 'au' : ''} ${c.e ? 'mx' : ''} ${cls}" ${trava ? 'disabled' : ''} data-a="mCel" data-i="${l.p.id}" data-v="${x.s}" aria-label="${rot}">${c.t ? `${relogio(c.t.in)}<br>${relogio(c.t.out)}` : curto[c.x] || ''}</button>`; };
  function tela() {
    const S = ctx.S(); if (!Object.keys(S.escala).length) return `<section><h1>O mês sai da escala</h1><p class="sub">Primeiro monte a escala da semana. Depois o app projeta nas datas do mês.</p><div class="lin"><a class="b p" href="#escala" style="text-decoration:none">Ir para a escala</a></div></section>`;
    const C = confere(v.m), x = comDono(dados(v.m), C), trava = !!x.fech, ant = new Date(v.m.getFullYear(), v.m.getMonth() - 1, 1), pro = new Date(v.m.getFullYear(), v.m.getMonth() + 1, 1), fer = x.dias.filter(d => d.fer && S.horas[d.w].ab);
    const quem = v.quem === 'dono' && x.dono.some(l => l.length) ? 'dono' : x.linhas.some(l => l.p.id === v.quem) ? v.quem : x.linhas[0]?.p.id, L = x.linhas.find(l => l.p.id === quem), aus = cal().aus.filter(a => a.de <= x.dias.at(-1).s && a.ate >= x.dias[0].s);
    const mk = aus.some(a => a.ok) ? marca() : 0, pers = [['mes', `Só ${NM[v.m.getMonth()]}`], ['tri', '3 meses'], ['90', 'Próximos 90 dias']];
    return `<section><div class="gr"><h1>${esc(x.nome)}</h1><p class="sub">${trava ? `Mês fechado em ${br(x.fech.em)}. Mudanças na escala da semana não alteram este mês.` : 'A escala da semana projetada nas datas. Toque em um dia para mudar só aquela data.'}</p></div>
<div class="nav-per"><button class="np" data-a="mVai" data-v="-1" aria-label="${maiu(NM[ant.getMonth()])}">‹</button><b>${maiu(NM[v.m.getMonth()])} de ${v.m.getFullYear()}</b><button class="np" data-a="mVai" data-v="1" aria-label="${maiu(NM[pro.getMonth()])}">›</button></div>
${C.total >= 1 || C.regra.length ? `<p class="nota olho">${[C.total >= 1 && `Faltam ${hm(C.total)} de cobertura neste mês`, C.regra.length && `${pl(C.regra.length, 'ponto', 'pontos')} fora da regra`].filter(Boolean).join(' e ')}. Veja a lista mais abaixo.</p>` : '<p class="nota bem">Todos os horários cobertos e todas as folgas certas neste mês.</p>'}${ctx.aviso()}
<div class="gr"><div class="seg" role="group" aria-label="Ver o mês"><button aria-pressed="${v.modo === 'quadro'}" data-a="mModo" data-v="quadro">Quadro da equipe</button><button aria-pressed="${v.modo === 'pessoa'}" data-a="mModo" data-v="pessoa">Por pessoa</button></div>
${v.modo === 'quadro' ? `${ctx.legenda('mes')}<div class="scroll" tabindex="0" role="region" aria-label="Quadro do mês"><table class="gd qm" style="min-width:${150 + x.dias.length * 54}px"><thead><tr><th>Pessoa</th>${x.dias.map(d => `<th class="${d.fechado ? 'fx' : ''}"><button data-a="mDia" data-v="${d.s}" ${trava ? 'disabled' : ''} aria-label="${DIAL[d.w]}, dia ${d.n}${d.fer ? ', feriado' : ''}">${d.n}${d.fer ? '*' : ''}<br>${D3[d.w]}</button></th>`).join('')}<th class="tt">Mês</th></tr></thead><tbody>${x.linhas.map((l, i) => `${i && x.linhas[i - 1].area === l.area ? '' : `<tr class="set"><td colspan="${x.dias.length + 2}">${ctx.icA(l.area)}${esc(l.area)}</td></tr>`}<tr><td>${esc(l.p.nome)}</td>${x.dias.map((d, k) => `<td>${bot(l, d, k, trava)}</td>`).join('')}<td class="tt">${pl(l.trab, 'dia', 'dias')}<br>${hm(l.min)}</td></tr>`).join('')}</tbody></table></div><p class="sub">Toque no número do dia para marcar que a casa fecha ou abre. O asterisco indica feriado nacional.</p>`
    : `<label style="max-width:360px">Pessoa<select id="mquem" data-m="quem">${x.linhas.map(l => `<option value="${l.p.id}" ${l.p.id === quem ? 'selected' : ''}>${esc(l.p.nome)}</option>`).join('')}${x.dono.some(l => l.length) ? `<option value="dono" ${quem === 'dono' ? 'selected' : ''}>${esc(ctx.donoP()?.nome || 'Dono')} (coberturas)</option>` : ''}</select></label>
<div class="calm">${D3.map(d => `<b>${d}</b>`).join('')}${'<i></i>'.repeat(x.dias[0].w)}${x.dias.map((d, k) => `<div class="${d.fechado ? 'fx' : ''}"><span>${d.n}${d.fer ? '*' : ''}</span>${quem === 'dono' ? x.dono[k].map(b => `<small>${relogio(b.a)}<br>${relogio(b.b)}</small>`).join('') : L ? bot(L, d, k, trava) : ''}</div>`).join('')}</div>
${L && quem !== 'dono' ? `<div class="lin"><span class="sub">${pl(L.trab, 'dia', 'dias')} de trabalho, ${hm(L.min)} no mês.</span><button class="b" data-a="mCopia" data-i="${quem}">Copiar para o WhatsApp</button></div>` : ''}`}</div>
<div class="gr"><h2>Imprimir ou fechar</h2><div class="seg" role="group" aria-label="Período">${pers.map(([k, t]) => `<button aria-pressed="${v.per === k}" data-a="mPer" data-v="${k}">${t}</button>`).join('')}</div><label class="ck"><input type="checkbox" id="mind" data-m="ind" ${v.ind ? 'checked' : ''}><span>Incluir um calendário para cada pessoa</span></label>
<div class="lin"><button class="b p" data-a="mPdf" ${ctx.ocupado() ? 'disabled' : ''}>Baixar o quadro para a parede (PDF)</button>${v.per === '90' ? '' : `<button class="b" data-a="mFecha">${v.per === 'mes' ? (trava ? 'Reabrir ' : 'Fechar ') + NM[v.m.getMonth()] : 'Fechar os 3 meses'}</button>`}</div><p class="sub">Fechar guarda o mês como está. Se você mudar a escala da semana depois, o mês fechado continua igual ao que foi para a parede.</p></div>
${fer.length ? `<div class="gr"><h2>Feriados nacionais</h2><ul class="lst">${fer.map(d => `<li><span><b>${br(d.s)}, ${DIAL[d.w].toLowerCase()}</b><br>${d.fer}: ${d.fechado ? 'a casa fecha' : cal().fecha[d.s] === false ? 'a casa abre' : 'por enquanto, contado como dia normal'}</span>${trava ? '' : `<button class="b" data-a="mFer" data-v="${d.s}">${d.fechado ? 'Vai abrir' : 'Vai fechar'}</button>`}</li>`).join('')}</ul><p class="sub">Feriados do estado e do município, Carnaval e Corpus Christi: marque tocando no dia. Para abrir em feriado, confira a convenção coletiva.</p></div>` : ''}
<div class="gr"><h2>Férias e ausências</h2>${aus.length ? `<ul class="lst">${aus.map(a => `<li><span><b>${esc(S.pess.find(p => p.id === a.pid)?.nome || 'Pessoa removida')}</b><br>${a.tipo}, de ${br(a.de)} a ${br(a.ate)}${a.ok ? `<br><span class="sub">${a.ok === mk ? 'Escala remontada para este período.' : 'O negócio, a escala ou os dias fechados mudaram depois. Remonte de novo.'}</span>` : ''}</span><span class="lin">${a.ate > iso(new Date()) ? `<button class="b ${a.ok === mk ? '' : 'p'}" data-a="mRemonta" data-v="${a.id}" ${ctx.ocupado() ? 'disabled' : ''}>${a.ok ? 'Remontar de novo' : 'Remontar a escala'}${ctx.selo()}</button>` : ''}<button class="b" data-a="mAusX" data-v="${a.id}">Remover</button></span></li>`).join('')}</ul>` : '<p class="sub">Nenhuma neste mês.</p>'}<div class="lin"><button class="b" data-a="mAus">Adicionar férias ou ausência</button></div></div>
${C.faltas.length ? `<div class="gr"><h2>Onde falta gente</h2><ul class="lst">${C.faltas.slice(0, 12).map(f => `<li><span>${esc(f.txt)}<br><span class="sub">${f.l.length > 8 ? `${f.l.length} dias, a partir de ${br(iso(f.l[0]))}` : f.l.map(d => br(iso(d))).join(', ')}</span></span></li>`).join('')}</ul>${C.faltas.length > 12 ? `<p class="sub">E mais ${C.faltas.length - 12} situações.</p>` : ''}</div>` : ''}
${C.regra.length ? `<div class="gr"><h2>Fora da regra</h2><ul class="lst">${C.regra.slice(0, 15).map(r => `<li><span><b>${esc(r.p.nome)}</b>${r.quando ? `, ${r.quando}` : ''}: ${esc(r.msg)}.</span></li>`).join('')}</ul></div>` : ''}</section>`;
  }

  /* ---------- ações ---------- */
  const muda = f => ctx.muda(f), el = i => document.getElementById(i), hv = (id, k, r) => `<label>${r}<input type="time" id="${id}" value="${k == null ? '' : relogio(k)}"></label>`;
  const janela = (tit, corpo, sim, fn) => ctx.dialogo(`<form method="dialog"><h2>${tit}</h2>${corpo}<div class="lin"><button class="b p" value="sim">${sim}</button><button class="b" value="nao">Cancelar</button></div></form>`, fn);
  function periodo() { if (v.per === '90') { const a = iso(hoje), b = iso(soma(hoje, 89)), r = []; for (let m = new Date(hoje.getFullYear(), hoje.getMonth(), 1); iso(m) <= b; m = new Date(m.getFullYear(), m.getMonth() + 1, 1)) r.push([m, a, b]); return r; } return Array.from({ length: v.per === 'tri' ? 3 : 1 }, (_, i) => [new Date(v.m.getFullYear(), v.m.getMonth() + i, 1)]); }
  function foto(m) { const x = dados(m), S = ctx.S(); return { em: iso(new Date()), pess: x.linhas.map(l => ({ ...l.p })), fecha: x.dias.filter(d => d.fechado).map(d => d.s), d: Object.fromEntries(x.linhas.map(l => [l.p.id, l.cel])) }; }
  const acao = {
    mVai(b) { v.m = new Date(v.m.getFullYear(), v.m.getMonth() + +b.dataset.v, 1); ctx.render(); }, mModo(b) { v.modo = b.dataset.v; ctx.render(); }, mPer(b) { v.per = b.dataset.v; ctx.render(); },
    mCel(b) { const p = ctx.S().pess.find(y => y.id === b.dataset.i), s = b.dataset.v, d = de(s), c = celula(p, d); if (c.x === 'Férias' || c.x === 'Ausente') return ctx.diz(`${p.nome} está em ${c.x === 'Férias' ? 'férias' : 'ausência'} neste dia. Para mudar, remova o período na lista de férias e ausências.`); if (cal().fecha[s] === true) return ctx.diz('A casa está fechada neste dia. Para abrir, toque no número do dia no quadro da equipe.');
      const t = c.t || p.turno || ctx.semanas(p).flat().find(Boolean) || { in: 480, bs: 720, be: 780, out: 1044 };
      janela(esc(p.nome), `<p class="sub">${DIAL[dow(d)]}, ${br(s)}. Vale só para esta data.</p><label>Neste dia<select id="msit"><option value="t" ${c.t ? 'selected' : ''}>Trabalha</option><option value="f" ${c.t ? '' : 'selected'}>Folga</option>${c.e ? '<option value="n">Voltar à escala normal</option>' : ''}</select></label><div class="h4">${hv('min_', t.in, 'Entrada')}${hv('mbs', t.bs, 'Sai para o intervalo')}${hv('mbe', t.be, 'Volta do intervalo')}${hv('mout', t.out, 'Saída')}</div>`, 'Salvar', () => {
        const sit = el('msit').value, n = ctx.depois({ in: ctx.min(el('min_').value), bs: ctx.min(el('mbs').value), be: ctx.min(el('mbe').value), out: ctx.min(el('mout').value) }); if (sit === 't' && !ctx.valido(n)) return ctx.diz('Horário não salvo: a saída vem depois da entrada, e o intervalo fica entre os dois.');
        muda(() => { const x = cal().exc, base = normal(p, d), igual = sit === 'n' || (sit === 'f' ? !base : base && ['in', 'bs', 'be', 'out'].every(k => base[k] === n[k])); x[s] = x[s] || {}; if (igual) delete x[s][p.id]; else x[s][p.id] = { t: sit === 'f' ? null : n }; if (!Object.keys(x[s]).length) delete x[s]; }); }); },
    mDia(b) { const s = b.dataset.v, d = de(s); if (!ctx.S().horas[dow(d)].ab) return ctx.diz(`A casa não abre ${dow(d) > 4 ? 'aos' : 'às'} ${DIAL[dow(d)].toLowerCase()}s. Para mudar, ajuste a etapa Negócio.`.replace(/-feiras/, '')); const f = cal().fecha[s] === true; janela(`${DIAL[dow(d)]}, ${br(s)}`, `<p>${feriado(s) ? `${feriado(s)}. ` : ''}${f ? 'A casa está marcada como fechada neste dia.' : 'A casa abre normalmente neste dia.'}</p>`, f ? 'Abrir neste dia' : 'Fechar neste dia', () => muda(() => { cal().fecha[s] = !f; })); },
    mFer(b) { const s = b.dataset.v; muda(() => { cal().fecha[s] = cal().fecha[s] !== true; }); },
    mAus() { const S = ctx.S(), a = iso(v.m), f = iso(soma(v.m, 29)); janela('Férias ou ausência', `<label>Pessoa<select id="apq">${S.pess.map(p => `<option value="${p.id}">${esc(p.nome)}</option>`).join('')}</select></label><label>Tipo<select id="apt"><option>Férias</option><option value="Ausente">Outra ausência</option></select></label><div class="h4"><label>Primeiro dia<input type="date" id="apa" value="${a}"></label><label>Último dia<input type="date" id="apb" value="${f}"></label></div><p class="sub">O quadro mostra só "Férias" ou "Ausente". Não registre motivo de saúde.</p>`, 'Adicionar', () => { const r = { id: uid(), pid: el('apq').value, tipo: el('apt').value, de: el('apa').value, ate: el('apb').value }; if (!r.de || !r.ate || r.ate < r.de) return ctx.diz('Período não salvo: o último dia vem depois do primeiro.'); const fe = [...new Set([r.de.slice(0, 7), r.ate.slice(0, 7)])].some(k => cal().fech[k]); muda(() => cal().aus.push(r)); if (fe) return ctx.diz('Este período pega um mês já fechado, que não muda. Para incluir a ausência nele, reabra o mês.'); if (ctx.completo()) remonta(r.id); }); },
    mRemonta(b) { remonta(b.dataset.v); },
    mAusX(b) { muda(() => { const id = b.dataset.v; limpa([id]); cal().aus = cal().aus.filter(a => a.id !== id); cal().aus.forEach(a => { if (a.ok && !Object.values(cal().exc).some(x => Object.values(x).some(c => c.r?.includes(a.id)))) delete a.ok; }); }); },
    mFecha() { const ms = periodo().map(x => x[0]); muda(() => { if (v.per === 'mes' && cal().fech[ym(v.m)]) delete cal().fech[ym(v.m)]; else ms.forEach(m => { if (!cal().fech[ym(m)]) cal().fech[ym(m)] = foto(m); }); }); },
    mCopia(b) { const x = dados(v.m), l = x.linhas.find(y => y.p.id === b.dataset.i), S = ctx.S(); ctx.copia(b, l.p.nome, [`Escala de ${l.p.nome}, ${nomeMes(v.m)}${S.neg.nome ? ` | ${S.neg.nome}` : ''}`, '', ...x.dias.map((d, i) => { const c = l.cel[i]; return `${br(d.s)} ${D3[d.w]}: ${c.t ? `${relogio(c.t.in)} às ${relogio(c.t.out)}${c.t.bs != null ? ` (intervalo ${relogio(c.t.bs)} às ${relogio(c.t.be)})` : ''}` : c.x.toLowerCase()}`; }), '', `${pl(l.trab, 'dia', 'dias')} de trabalho, ${hm(l.min)}.`].join('\n')); },
    mPdf() { ctx.gera(`quadro-${v.per === '90' ? '90-dias' : NM[v.m.getMonth()].replace('ç', 'c') + (v.per === 'tri' ? '-3-meses' : '')}`, () => Relatorio.pdfMes({ S: ctx.S(), meses: periodo().map(([m, a, b]) => comDono(dados(m, a, b), confere(m))), ind: !!v.ind })); }
  };
  for (const k of ['mCel', 'mDia', 'mFer', 'mAus', 'mAusX', 'mFecha', 'mRemonta']) { const f = acao[k]; acao[k] = b => { if (!ctx.ocupado()) f(b); }; } // nada muda enquanto o app calcula
  return { tela, acao, mudou(e) { const k = e.dataset.m; v[k] = e.type === 'checkbox' ? e.checked : e.value; ctx.render(); }, teste: { dados, confere, feriado, v, iso, proposta, cal } };
};
