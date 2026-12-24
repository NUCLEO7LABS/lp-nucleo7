/* Relatório em PDF (A4 deitado) e texto para WhatsApp. Usa jsPDF, carregado no fim da página. */
const Relatorio = (() => {
  const D = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'], DL = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
  const { hm, relogio, conta } = Motor, NAVY = [23, 50, 59], OURO = [201, 166, 107], CREME = [243, 240, 232], CINZA = [86, 102, 108];
  const dec = x => x.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  const total = s => s.reduce((x, t) => x + (t ? conta(t).computado : 0), 0);
  function dataDe(inicio, w, d) { if (!inicio) return ''; const [a, m, g] = inicio.split('-').map(Number), x = new Date(a, m - 1, g + w * 7 + d); return String(x.getDate()).padStart(2, '0') + '/' + String(x.getMonth() + 1).padStart(2, '0'); }
  function texto(S, p, sem, cfg) {
    const l = [`Escala de ${p.nome}` + (S.neg.nome ? ` | ${S.neg.nome}` : '')];
    sem.forEach((s, w) => { l.push('', cfg.semanas > 1 ? `Semana ${w + 1}` : 'Toda semana'); s.forEach((t, d) => l.push(`${DL[d]}${S.inicio ? ' ' + dataDe(S.inicio, w, d) : ''}: ${t ? `${relogio(t.in)} às ${relogio(t.out)}${t.bs != null ? ` (intervalo ${relogio(t.bs)} às ${relogio(t.be)})` : ''}` : 'folga'}`)); l.push(`Total: ${hm(total(s))}`); });
    if (cfg.semanas > 1) l.push('', 'As duas semanas se alternam.');
    return l.join('\n');
  }
  const imagem = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => { const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; c.getContext('2d').drawImage(i, 0, 0); ok({ d: c.toDataURL('image/png'), r: i.width / i.height }); }; i.onerror = no; i.src = src; });
  async function biblioteca() { for (let k = 0; k < 100; k++) { if (window.jspdf) return window.jspdf.jsPDF; await new Promise(r => setTimeout(r, 100)); } throw new Error('jsPDF não carregou'); }

  async function pdf({ S, C, pausa, pico, dono, apoio, cfg, L, frases, R, semanas, segmento }) {
    const JS = await biblioteca(), doc = new JS({ orientation: 'landscape', unit: 'mm', format: 'a4' }), W = 297, H = 210, M = 14, nome = S.neg.nome || 'Meu negócio';
    const [logo, simb] = await Promise.all(['../img/apice-logo.png', '../img/apice-marca.png'].map(x => imagem(x).catch(() => null)));
    let y = 0;
    const cor = c => doc.setTextColor(...c), f = (fam, est, t) => { doc.setFont(fam, est); doc.setFontSize(t); };
    const cabec = () => { doc.addPage(); if (simb) doc.addImage(simb.d, 'PNG', M, 9, 7 * simb.r, 7, 'simb'); f('helvetica', 'normal', 9); cor(CINZA); doc.text(nome, W - M, 14, { align: 'right', maxWidth: 180 }); doc.setDrawColor(...OURO); doc.setLineWidth(.4); doc.line(M, 19, W - M, 19); y = 30; };
    const espaco = h => { if (y + h > H - 16) cabec(); };
    const titulo = t => { if (y > 40) y += 6; espaco(26); f('helvetica', 'bold', 20); cor(NAVY); doc.text(t, M, y); y += 8; };
    const par = (t, tam = 10.5, c = [30, 40, 52], larg = W - 2 * M) => { f('helvetica', 'normal', tam); const ls = doc.splitTextToSize(t, larg), a = tam * .5; for (const x of ls) { espaco(a); f('helvetica', 'normal', tam); cor(c); doc.text(x, M, y); y += a; } y += 2; };
    function tabela(cab, lin, larg, op = {}) {
      const hL = op.alt || 11, topo = () => { doc.setFillColor(...NAVY); doc.rect(M, y, larg.reduce((a, b) => a + b), 8, 'F'); f('helvetica', 'bold', 9); cor([255, 255, 255]); let x = M; cab.forEach((c, i) => { doc.text(c, i ? x + larg[i] / 2 : x + 3, y + 5.4, { align: i ? 'center' : 'left' }); x += larg[i]; }); y += 8; };
      espaco(8 + hL * Math.min(lin.length, 3)); topo();
      lin.forEach((l, r) => { if (y + hL > H - 16) { cabec(); topo(); } if (r % 2) { doc.setFillColor(...CREME); doc.rect(M, y, larg.reduce((a, b) => a + b), hL, 'F'); }
        let x = M; l.forEach((c, i) => { const o = typeof c === 'object' ? c : { t: c };
          if (o.bg) { doc.setFillColor(...o.bg); doc.roundedRect(x + 1, y + 1, larg[i] - 2, hL - 2, 1, 1, 'F'); }
          cor(o.c || NAVY); const ls = String(o.t).split('\n'); f('helvetica', i && !o.b ? 'normal' : 'bold', i ? 9 : 9.5);
          if (!i) ls[0] = doc.splitTextToSize(ls[0], larg[0] - 5)[0];
          const b = y + hL / 2 + (ls.length > 1 ? -.4 : 1.2); doc.text(ls[0], i ? x + larg[i] / 2 : x + 3, b, { align: i ? 'center' : 'left' });
          if (ls[1]) { f('helvetica', 'normal', 7.2); doc.text(ls[1], x + larg[i] / 2, b + 3.4, { align: 'center' }); } x += larg[i]; }); y += hL; });
      y += 7;
    }
    // capa
    doc.setFillColor(...NAVY); doc.rect(0, 0, W, H, 'F'); doc.setDrawColor(...OURO); doc.setLineWidth(.3); doc.rect(9, 9, W - 18, H - 18);
    if (logo) doc.addImage(logo.d, 'PNG', 24, 24, 34 * logo.r, 34, 'logo');
    f('helvetica', 'bold', 34); cor([255, 255, 255]); const nl = doc.splitTextToSize(nome, 240).slice(0, 2); doc.text(nl, 24, 100); let cy = 100 + nl.length * 13;
    f('helvetica', 'normal', 22); cor(OURO); doc.text(`Escala de trabalho 5x2, ${cfg.limite} horas semanais`, 24, cy); cy += 11;
    f('helvetica', 'normal', 12); cor([216, 226, 228]); doc.text(segmento + (S.neg.resp ? `  |  Responsável: ${S.neg.resp}` : ''), 24, cy); doc.text(`Gerado em ${new Date().toLocaleDateString('pt-BR')}`, 24, H - 24); doc.text('www.apice.adm.br', W - 24, H - 24, { align: 'right' });

    // resumo
    cabec(); const falta = L.reduce((s, x) => s + x.total, 0), erros = R.flatMap(r => r.itens.filter(i => i.nivel === 'erro').map(i => ({ ...i, p: r.p }))), avis = R.flatMap(r => r.itens.filter(i => i.nivel === 'aviso').map(i => ({ ...i, p: r.p })));
    const contr = S.pess.filter(p => p.tipo !== 'socio').reduce((s, p) => s + p.horas, 0);
    titulo(falta < 1 && !erros.length ? 'A escala cobre todos os horários pedidos' : falta >= 1 ? `Faltam ${hm(falta)} de cobertura por semana` : 'Todos os horários cobertos, com regra a corrigir');
    const nums = [[S.pess.length, 'pessoas'], [dec(contr) + 'h', 'contratadas por semana'], [dec(contr * 5) + 'h', 'por mês, base da folha'], [hm(falta), 'sem cobertura por semana'], [erros.length, 'pontos fora da regra']];
    y += 8; nums.forEach(([n, t], i) => { f('helvetica', 'bold', 24); cor(NAVY); doc.text(String(n), M + i * 54, y); f('helvetica', 'normal', 9); cor(CINZA); doc.text(t, M + i * 54, y + 6); }); y += 18;
    par(`Cada contrato de ${cfg.limite}h por semana corresponde a ${cfg.limite * 5}h por mês na folha (${cfg.limite} x 5), porque essa base já inclui os descansos pagos. As horas de trabalho no relógio são menores: cerca de ${dec(cfg.limite * 52 / 12)}h por mês.`);
    y += 3; titulo('Equipe e demanda por área');
    tabela(['Área', 'Trabalho por semana', `Divisão por ${cfg.limite}h`, 'Pessoas na escala', 'Sem cobertura'], L.map(x => { const h = Motor.demanda(x.a, cfg.aberto).semana / 60; return [x.a.nome, dec(h) + 'h', dec(h / cfg.limite) + ' pessoas', String(S.pess.filter(p => p.area === x.a.id).length), { t: x.total >= 1 ? hm(x.total) : 'nenhuma', c: x.total >= 1 ? [176, 65, 42] : NAVY, b: x.total >= 1 }]; }), [77, 48, 48, 48, 48], { alt: 9 });
    if (pico) { y += 3; par(pico); } if (pausa) { y += 3; par(pausa); }

    // escala por área
    const L7 = [44, 28, 28, 28, 28, 28, 28, 28, 29];
    for (const x of L) { const eq = S.pess.filter(p => p.area === x.a.id); if (!eq.length) continue;
      for (let w = 0; w < cfg.semanas; w++) { espaco(20 + 11 * Math.min(eq.length, 6)); titulo(x.a.nome + (cfg.semanas > 1 ? `, semana ${w + 1}` : ''));
        tabela(['Pessoa', ...D.map((d, i) => d + (S.inicio ? ' ' + dataDe(S.inicio, w, i) : '')), 'Semana'], eq.map(p => { const s = semanas[p.id][w];
          return [p.nome, ...s.map((t, d) => t ? { t: `${relogio(t.in)} - ${relogio(t.out)}` + (t.bs != null ? `\nint. ${relogio(t.bs)} - ${relogio(t.be)}` : ''), bg: t.in >= 720 ? [230, 210, 166] : [223, 240, 239] } : { t: S.horas[d].ab ? 'Folga' : 'Fechado', c: CINZA }), { t: hm(total(s)), b: 1 }]; }), L7); } }
    // menor cobertura simultânea, como nos e-books
    for (let w = 0; w < cfg.semanas; w++) { espaco(22 + 9 * L.length); titulo('Menor cobertura simultânea' + (cfg.semanas > 1 ? `, semana ${w + 1}` : '')); if (!w) par('O menor número de pessoas trabalhando em qualquer minuto do horário pedido, já sem quem está no intervalo.', 9.5, CINZA);
      tabela(['Área', ...D], L.map(x => [x.a.nome, ...x.cob[w].map(c => { let m = 99, ok = true; for (let i = 0; i < c.need.length; i++) if (c.need[i]) { m = Math.min(m, c.tem[i]); if (c.tem[i] < c.need[i]) ok = false; } return m === 99 ? { t: '-', c: CINZA } : { t: String(m), b: !ok, c: ok ? NAVY : [176, 65, 42] }; })]), [59, 30, 30, 30, 30, 30, 30, 30], { alt: 9 }); }
    if (C.blocos.length) { titulo('Quem cobre intervalos e folgas'); if (C.total) par(`O dono cobre ${hm(C.total)} por semana.`);
      for (const [q, n] of [[true, dono ? `${dono.nome} (dono)` : S.neg.resp ? `Dono (${S.neg.resp})` : 'Dono'], ...S.pess.map(p => [p.id, p.nome])]) for (const x of apoio(q)) { par(`${n}, ${x.dias.toLowerCase()}${cfg.semanas > 1 ? ` (semana ${x.w + 1})` : ''}: ${x.itens.join('; ')}.`); } y += 4; }
    if (frases.length) { titulo('Onde falta gente'); frases.slice(0, 20).forEach(g => par('•  ' + g.txt)); if (frases.length > 20) par(`E mais ${frases.length - 20} horários.`); y += 4; }
    const lista = (t, l) => { if (!l.length) return; titulo(t); l.slice(0, 30).forEach(i => par(`•  ${i.p.nome}${i.w != null ? ` (${i.d != null ? DL[i.d].toLowerCase() : 'semana toda'}${cfg.semanas > 1 ? `, semana ${i.w + 1}` : ''})` : ''}: ${i.msg}.`)); y += 4; };
    lista('Fora da regra', erros); lista('Para conferir', avis);
    espaco(70); titulo('Antes de colocar em prática');
    ['Leia a convenção coletiva da categoria: ela pode mudar limite de horas, domingos, feriados, intervalos e adicionais.', 'Simule férias e faltas. Esta escala considera uma semana comum, com todos presentes.', 'Entregue a escala por escrito e ajuste contrato, ponto, folha e eSocial.', 'Confira limites próprios de cada profissão, insalubridade e habilitação exigida.'].forEach(t => par('•  ' + t));
    par('Esta escala é uma simulação de gestão feita com os dados informados pelo usuário. Não substitui a análise do responsável trabalhista.', 9, CINZA);
    // folhas individuais
    if (S.indiv) for (const p of S.pess) { cabec(); titulo(p.nome); par((S.areas.find(a => a.id === p.area)?.nome || '') + (p.tipo === 'socio' ? '' : `, ${dec(p.horas)}h por semana`)); y += 2;
      semanas[p.id].forEach((s, w) => tabela([cfg.semanas > 1 ? `Semana ${w + 1}` : 'Toda semana', ...D.map((d, i) => d + (S.inicio ? ' ' + dataDe(S.inicio, w, i) : '')), 'Total'], [['Entrada', 'in'], ['Intervalo', 'i'], ['Saída', 'out']].map(([r, k]) => [r, ...s.map(t => !t ? { t: k === 'in' ? 'Folga' : '', c: CINZA } : k === 'i' ? (t.bs != null ? `${relogio(t.bs)} - ${relogio(t.be)}` : 'sem') : relogio(t[k])), { t: k === 'in' ? hm(total(s)) : '', b: 1 }]), L7, { alt: 9 }));
      y = Math.max(y + 14, 165); doc.setDrawColor(...CINZA); doc.setLineWidth(.2); doc.line(M, y, 120, y); doc.line(170, y, W - M, y); f('helvetica', 'normal', 9); cor(CINZA); doc.text(p.nome, M, y + 5); doc.text('Data', 170, y + 5); }
    const n = doc.getNumberOfPages(); for (let i = 2; i <= n; i++) { doc.setPage(i); f('helvetica', 'normal', 8.5); cor(CINZA); doc.text('Ápice Consultoria  |  www.apice.adm.br', M, H - 8); doc.text(`${i} de ${n}`, W - M, H - 8, { align: 'right' }); }
    doc.setProperties({ title: `Escala ${nome}`, author: 'Ápice Consultoria' });
    return doc.output('blob');
  }
  // quadro para a parede: duas metades do mês em A4 deitado, com horário legível a distância
  async function pdfMes({ S, meses, ind }) {
    const JS = await biblioteca(), doc = new JS({ orientation: 'landscape', unit: 'mm', format: 'a4' }), W = 297, H = 210, M = 10, simb = await imagem('../img/apice-marca.png').catch(() => null), VERM = [176, 65, 42]; let pri = true, y = 0;
    const f = (fam, est, t, c) => { doc.setFont(fam, est); doc.setFontSize(t); doc.setTextColor(...c); }, D = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
    const cabe = (t, larg) => { let s = t; while (s.length > 1 && doc.getTextWidth(s) > larg) s = s.slice(0, -1); return s === t ? t : s.trim() + '.'; };
    const pagina = (tit, sub) => { if (!pri) doc.addPage(); pri = false; doc.setFillColor(...NAVY); doc.rect(0, 0, W, 21, 'F'); if (simb) doc.addImage(simb.d, 'PNG', M, 6, 9 * simb.r, 9, 'simb'); f('helvetica', 'bold', 22, [255, 255, 255]); doc.text(tit, M + 14, 14); f('helvetica', 'normal', 11, [230, 210, 166]); doc.text(cabe(sub, 120), W - M, 13.5, { align: 'right' }); y = 25; };
    const nota = x => { const fr = x.dias.filter(d => d.fer && !d.fora); f('helvetica', 'normal', 8, CINZA); const t = [fr.length ? '* Feriado: ' + fr.map(d => `${String(d.n).padStart(2, '0')}, ${d.fer}${d.fechado ? ' (fechado)' : ''}`).join('; ') + '.' : '', 'O intervalo aparece embaixo de cada horário.'].filter(Boolean).join('  '); doc.text(doc.splitTextToSize(t, 190).slice(0, 2), M, H - 8); doc.text('Ápice Consultoria  |  www.apice.adm.br', W - M, H - 8, { align: 'right' }); };
    for (const x of meses) {
      const vis = x.dias.filter(d => !d.fora), partes = vis.length > 16 ? [x.dias.slice(0, 15), x.dias.slice(15)].map(p => p.filter(d => !d.fora)).filter(p => p.length) : [vis], topo = 9, CN = 40, nl = Math.max(1, x.linhas.length), livre = H - 25 - 14, juntas = partes.length * (topo + 11.5 * nl) + 5 <= livre, alt = Math.max(11.5, Math.min(21, juntas ? ((livre - 5) / partes.length - topo) / nl : (livre - topo) / nl)), k = alt / 11.5, ft = Math.min(k, 1.55), cw = (W - 2 * M - CN) / 16, sub = S.neg.nome || 'Escala de trabalho';
      const cab = p => { doc.setFillColor(...NAVY); doc.rect(M, y, CN + cw * p.length, topo, 'F'); f('helvetica', 'bold', 9, [255, 255, 255]); doc.text('Pessoa', M + 2, y + 5.8); p.forEach((d, i) => { const cx = M + CN + cw * (i + .5); if (d.fechado) { doc.setFillColor(83, 96, 110); doc.rect(M + CN + cw * i, y, cw, topo, 'F'); } f('helvetica', 'bold', 11, [255, 255, 255]); doc.text(d.n + (d.fer ? '*' : ''), cx, y + 4.4, { align: 'center' }); f('helvetica', 'normal', 7.5, [230, 210, 166]); doc.text(D[d.w], cx, y + 7.7, { align: 'center' }); }); y += topo; };
      if (juntas) pagina(`Escala de ${x.nome.toLowerCase()}`, sub);
      partes.forEach((p, q) => { if (!juntas) { if (q) nota(x); pagina(`Escala de ${x.nome.toLowerCase()}`, sub); } else if (q) y += 5; cab(p);
        for (const l of x.linhas) { if (y + alt > H - 14) { nota(x); pagina(`Escala de ${x.nome.toLowerCase()}`, sub); cab(p); }
          f('helvetica', 'bold', 10 * Math.min(k, 1.2), NAVY); doc.text(cabe(l.p.nome, CN - 3), M + 2, y + 5 * k); f('helvetica', 'normal', 7.5 * Math.min(k, 1.2), CINZA); doc.text(cabe(l.area, CN - 3), M + 2, y + 5 * k + 4.2);
          p.forEach((d, i) => { const c = l.cel[d.n - 1], X = M + CN + cw * i, cx = X + cw / 2; doc.setFillColor(...(c.t ? c.t.in >= 720 ? [230, 210, 166] : [223, 240, 239] : c.x === 'Férias' || c.x === 'Ausente' ? [253, 240, 207] : c.x === 'Fechado' ? [235, 236, 238] : [255, 255, 255])); doc.rect(X + .4, y + .4, cw - .8, alt - .8, 'F');
            if (c.t) { f('helvetica', 'bold', 8.6 * ft, NAVY); doc.text(relogio(c.t.in), cx, y + 3.9 * k, { align: 'center' }); doc.text(relogio(c.t.out), cx, y + 3.9 * k + 3.4 * ft, { align: 'center' }); if (c.t.bs != null) { const g = k > 1.35; f('helvetica', 'normal', g ? 7.2 : 5.6, NAVY); if (g) doc.text('intervalo', cx, y + alt - 4.6, { align: 'center' }); doc.text(`${g ? '' : 'int. '}${relogio(c.t.bs)}-${relogio(c.t.be)}`, cx, y + alt - 1.6, { align: 'center' }); } }
            else { f('helvetica', c.x === 'Folga' ? 'bold' : 'normal', (c.x === 'Folga' ? 9 : 7.5) * Math.min(k, 1.3), c.x === 'Folga' ? VERM : CINZA); doc.text(c.x, cx, y + alt / 2 + 1.2, { align: 'center' }); } });
          doc.setDrawColor(210, 204, 192); doc.setLineWidth(.2); doc.line(M, y + alt, M + CN + cw * p.length, y + alt); y += alt; } });
      nota(x);
    }
    if (ind) { // um calendário por pessoa em cada mês
      for (const x of meses) for (const l of [...x.linhas, ...(x.dono.some(b => b.length) ? [{ p: { nome: 'Dono' }, area: 'Coberturas', dono: 1 }] : [])]) {
        pagina(l.p.nome, `${x.nome}${S.neg.nome ? '  |  ' + S.neg.nome : ''}`); const cw = (W - 2 * M) / 7, sem = Math.ceil((x.dias[0].w + x.dias.length) / 7), ch = (H - 25 - 9 - 15) / sem;
        doc.setFillColor(...CREME); doc.rect(M, y, W - 2 * M, 8, 'F'); f('helvetica', 'bold', 10, NAVY); D.forEach((d, i) => doc.text(d, M + cw * (i + .5), y + 5.5, { align: 'center' })); y += 8;
        x.dias.forEach((d, k) => { const pos = x.dias[0].w + k, X = M + cw * (pos % 7), Y = y + ch * Math.floor(pos / 7), c = l.dono ? null : l.cel[k]; doc.setDrawColor(210, 204, 192); doc.setFillColor(...(c?.t ? c.t.in >= 720 ? [247, 239, 223] : [232, 244, 243] : d.fechado ? [235, 236, 238] : [255, 255, 255])); doc.rect(X, Y, cw, ch, 'FD');
          f('helvetica', 'bold', 11, NAVY); doc.text(d.n + (d.fer ? '*' : ''), X + 2, Y + 5); if (d.fora) return;
          if (l.dono) { const bs = x.dono[k], max = Math.floor((ch - 7) / 4); f('helvetica', 'normal', 8, NAVY); bs.slice(0, bs.length > max ? max - 1 : max).forEach((b, i) => doc.text(cabe(`${relogio(b.a)}-${relogio(b.b)} ${b.area}`, cw - 4), X + 2, Y + 9.5 + i * 4)); if (bs.length > max) doc.text(`e mais ${bs.length - max + 1}`, X + 2, Y + 9.5 + (max - 1) * 4); }
          else if (c.t) { f('helvetica', 'bold', 13, NAVY); doc.text(`${relogio(c.t.in)} - ${relogio(c.t.out)}`, X + cw / 2, Y + ch / 2 + 2, { align: 'center' }); if (c.t.bs != null) { f('helvetica', 'normal', 8.5, CINZA); doc.text(`intervalo ${relogio(c.t.bs)} - ${relogio(c.t.be)}`, X + cw / 2, Y + ch / 2 + 7, { align: 'center' }); } }
          else { f('helvetica', c.x === 'Folga' ? 'bold' : 'normal', 13, c.x === 'Folga' ? VERM : CINZA); doc.text(c.x, X + cw / 2, Y + ch / 2 + 2, { align: 'center' }); } });
        nota(x); } }
    doc.setProperties({ title: `Quadro de escala ${S.neg.nome || ''}`.trim(), author: 'Ápice Consultoria' }); return doc.output('blob');
  }
  return { pdf, pdfMes, texto };
})();
