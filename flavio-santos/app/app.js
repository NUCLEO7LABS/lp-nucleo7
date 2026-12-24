/* Ponte entre o gerador de escalas (esta pasta) e o site que cuida de login, planos e banco de dados.
   O site abre index.html em um iframe e conversa por postMessage, sempre na mesma origem.
   Do gerador para o site: pronto | mudou {dados} | ler {id, corpo} | quero-completo | sair
   Do site para o gerador: abrir {dados, plano, demo, voz} | estado {texto} | plano {plano} | lido {id, ok, r, erro} */
/* Escala 5×2 (Ápice · Flávio Santos): esta Ponte substitui a do site do Ápice Equipes.
   O app roda sozinho (PWA): os dados ficam no localStorage deste aparelho e a versão vem do ACESSO. O único servidor é o que confere o código de acesso da versão Completo. */
/* ACESSO: o app é vendido na página ../comprar/, pagamento único: Essencial R$ 27, Completo R$ 47, ou da Essencial
   para a Completo por R$ 20. Quem paga recebe um código (plano.id do pagamento + assinatura). O app recebe o código por
   ?acesso= ou por "Já comprei", confere com o servidor (validar) e só então libera o plano. Depois de conferido uma vez,
   vale offline neste aparelho. Sem código válido o app mostra a tela de compra. */
const ACESSO = {
  CH: 'escala5x2-plano', CA: 'escala5x2-acesso', COMPRA: '../comprar/',
  FN: 'https://tlhdqizuvjvqtbsflmmr.supabase.co/functions/v1/flavio-app-checkout',
  demo: new URLSearchParams(location.search).has('demo'),
  le() { try { return JSON.parse(localStorage.getItem(this.CA)) || null; } catch { return null; } },
  // plano comprado neste aparelho: 'essencial' | 'completo' | null. ?demo: teste com dados de exemplo (nada é salvo) — mostra a Completo inteira.
  comprado() { if (this.demo) return 'completo'; const a = this.le(); return a && a.ok && a.codigo ? (a.plano === 'essencial' ? 'essencial' : 'completo') : null; },
  tem() { return !!this.comprado(); },
  plano() { if (this.demo) return 'completo'; let p = null; try { p = localStorage.getItem(this.CH); } catch {} return this.comprado() === 'completo' && p !== 'essencial' ? 'completo' : 'essencial'; },
  mudar(p) { p = p === 'completo' && this.comprado() === 'completo' ? 'completo' : 'essencial'; if (!this.demo) try { localStorage.setItem(this.CH, p); } catch {} Ponte.mudaPlano(p); },
  querCompleto() { const c = this.comprado(); if (c === 'completo') this.mudar('completo'); else location.href = this.COMPRA + '?plano=' + (c === 'essencial' ? 'upgrade' : 'completo'); },
  liberado() { return Ponte.plano === 'completo'; },
  // confere o código no servidor; só um "ok" do servidor libera. Sem internet, o código fica guardado para conferir depois.
  // Um acesso já conferido neste aparelho nunca é apagado por um código errado colado depois.
  async usar(codigo) {
    codigo = String(codigo || '').trim();
    if (!codigo) return;
    const antes = this.le(), valido = antes && antes.ok && antes.codigo ? antes : null;
    if (!valido) try { localStorage.setItem(this.CA, JSON.stringify({ codigo, ok: false })); } catch {}
    let r;
    try { const res = await fetch(this.FN, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao: 'validar', codigo }) }); r = await res.json(); }
    catch (e) { console.error('acesso: validar', e); return Ponte.avisa(valido ? 'Não deu para conferir o código agora (sem internet?). Tente de novo com internet.' : 'Não deu para conferir o código agora (sem internet?). Ele ficou guardado e será conferido quando a internet voltar.'); }
    if (r?.ok && (r.plano === 'essencial' || r.plano === 'completo')) {
      if (valido && this.comprado() === 'completo' && r.plano === 'essencial') return Ponte.avisa('Este aparelho já tem a versão Completo.', true);
      try { localStorage.setItem(this.CA, JSON.stringify({ codigo, ok: true, plano: r.plano })); } catch {}
      this.mudar(r.plano); return Ponte.avisa(`Versão ${r.plano === 'completo' ? 'Completo' : 'Essencial'} liberada neste aparelho.`, true);
    }
    if (!valido) try { localStorage.removeItem(this.CA); } catch {}
    Ponte.avisa('Este código de acesso não é válido. Confira se copiou o código inteiro.');
  },
  // ?acesso= na URL (link da página de compra): guarda, tira da URL e confere; código guardado e ainda não conferido: confere de novo
  inicio() {
    const q = new URLSearchParams(location.search), c = q.get('acesso');
    if (c) { q.delete('acesso'); history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash); return this.usar(c); }
    const a = this.le(); if (a && a.codigo && !a.ok) this.usar(a.codigo);
  },
};
const Ponte = (() => {
  const CH = 'escala5x2-v4', ouve = {}, demo = new URLSearchParams(location.search).has('demo');
  const P = { plano: ACESSO.plano(), demo, voz: false, aberta: true };
  // dados salvos por esta versão; o formato antigo (chave "escala5x2", v3) fica intocado e o app começa do zero
  const le = () => { if (demo) return null; try { const d = JSON.parse(localStorage.getItem(CH)), n = d?.S; return n && n.v === 1 && Array.isArray(n.areas) && Array.isArray(n.pess) && n.neg && Modelos[n.neg.seg] && Array.isArray(n.horas) && n.horas.length === 7 ? d : null; } catch { return null; } };
  return Object.assign(P, {
    em(tipo, fn) { ouve[tipo] = fn; },
    manda(tipo) { if (tipo === 'quero-completo') ACESSO.querCompleto(); },
    mudaPlano(p) { P.plano = p; ouve.plano?.(); },
    avisa(t, bom) { ouve.aviso?.(t, bom); },
    pronto() { ouve.abrir?.(le()); },
    salva(dados) { if (P.demo) return; try { localStorage.setItem(CH, JSON.stringify(dados)); } catch {} },
    ler() { return Promise.resolve({ ok: false, erro: 'local' }); }
  });
})();

/* Ápice Equipes: telas. Os cálculos ficam em motor.js, os modelos por segmento em modelos.js e o PDF em relatorio.js. */
{
const $ = id => document.getElementById(id), DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'], DIAL = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
const { hm, relogio } = Motor;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const uid = () => 'i' + Math.random().toString(36).slice(2, 9), clone = x => JSON.parse(JSON.stringify(x));
const min = v => { const [a, b] = String(v).split(':').map(Number); return isNaN(a) ? null : a * 60 + (b || 0); };
const pl = (n, s, p) => `${n} ${n === 1 ? s : p}`, dec = x => x.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const TIPOS = { clt: 'Jornada cheia', parcial: 'Tempo parcial', especial: 'Jornada especial', socio: 'Sócio ou dono' };

/* ---------- versões ----------
   Essencial: a pessoa lança tudo um a um e o app confere. Completo: o app calcula, monta e sugere. O plano vem do site (Ponte, acima). */
const PAGO = ['testarTudo', 'testar', 'criar', 'montar', 'montarIr', 'reforco', 'gNovo', 'gMudar', 'mRemonta'], TELAS_PAGAS = ['conta', 'entendi', 'guia', 'pronta'];
const completo = () => Ponte.plano === 'completo', selo = () => completo() ? '' : '<span class="selo">Completo</span>';
function convite() { const c = ACESSO.comprado(); ed = { fn: () => Ponte.manda('quero-completo') }; $('dlg').innerHTML = `<form method="dialog"><h2>Este recurso é da versão Completo</h2><p>Nela, você conta como é o seu negócio e o app:</p><ul style="margin:0;padding-left:20px"><li>calcula quantas pessoas você precisa;</li><li>monta os turnos e as folgas;</li><li>sugere reforço onde falta gente;</li><li>remonta a escala quando alguém sai de férias.</li></ul>${c === 'completo' ? '' : c === 'essencial' ? '<p>Você já tem a Essencial: pague só a diferença, <b>R$ 20</b>, pagamento único. Pix, cartão ou boleto.</p>' : '<p><b>R$ 47</b>, pagamento único. Pix, cartão ou boleto.</p>'}<div class="lin"><button class="b p" value="sim">${c === 'completo' ? 'Usar a versão Completo' : c === 'essencial' ? 'Liberar a Completo por + R$ 20' : 'Comprar a versão Completo · R$ 47'}</button>${c === 'completo' ? '' : '<button class="b" type="button" id="jaComprei">Já comprei</button>'}<button class="b" value="nao">Agora não</button></div></form>`; $('dlg').showModal(); const j = $('jaComprei'); if (j) j.onclick = jaComprei; }
function jaComprei() { ed = { fn: () => ACESSO.usar($('dcod')?.value) }; $('dlg').innerHTML = `<form method="dialog"><h2>Já comprei o app</h2><p class="sub">Cole o código de acesso que apareceu depois do pagamento.</p><input id="dcod" aria-label="Código de acesso" maxlength="200" autocomplete="off" spellcheck="false"><div class="lin"><button class="b p" value="sim">Liberar</button><button class="b" value="nao">Cancelar</button></div></form>`; if (!$('dlg').open) $('dlg').showModal(); $('dcod').focus(); }
// sem código válido (e sem ?demo) o app não abre o uso: mostra as duas versões e "Já comprei"
const telaCompra = () => `<section class="guia"><div class="boas"><div class="selo-logo"><img src="../img/apice-marca.png" alt="Ápice Consultoria"></div><span class="eyebrow">Acabou a 6×1. E agora?</span></div><div class="gr"><h1>Escolha a sua versão do app</h1><p>Pagamento único, sem mensalidade. Pix, cartão ou boleto. Seus dados ficam só neste aparelho.</p></div>
<div class="ops um"><a class="op" href="${ACESSO.COMPRA}?plano=completo" style="text-decoration:none"><b>Completo · R$ 47</b><span>O app calcula a equipe, monta os turnos e as folgas, sugere reforço e remonta a escala nas férias. Inclui tudo da Essencial.</span></a><a class="op" href="${ACESSO.COMPRA}?plano=essencial" style="text-decoration:none;color:inherit"><b>Essencial · R$ 27</b><span>Você lança áreas, pessoas e horários, e o app confere as regras, mostra onde falta gente, monta o mês e o PDF.</span></a></div>
<div class="lin"><button class="b" data-a="jaComprei">Já comprei</button></div>
<div class="autor"><img src="../img/flavio.jpg" alt=""><span><b>Método Flávio Santos</b>Ápice Consultoria</span></div></section>`;
function mudouPlano() { ui.msg = ''; if (!completo() && TELAS_PAGAS.includes(location.hash.slice(1))) ir('inicio'); else render(); }

/* ---------- estado ---------- */
let S, hist = [], ui = { sem: 0, dia: 4, area: 'todas', pes: null, ocup: '', msg: '', aba: null, q: 1 }, pintou = 0;
const cfg = () => ({ aberto: S.horas.map(h => h.ab), semanas: S.horas[6].ab || S.rodizio ? 2 : 1, limite: S.limite, cct: S.cct });
const daArea = id => S.pess.filter(p => p.area === id);
const segNome = () => S.neg.seg === 'outro' && S.neg.outro ? S.neg.outro : Modelos[S.neg.seg].nome; // "Outro segmento": vale o que a pessoa digitou em Informe:
function novo(seg) {
  const m = Modelos[seg];
  return { v: 1, neg: { nome: '', seg, resp: '' }, limite: 42, cct: false, horas: clone(m.horas), inicio: '',
    areas: m.areas.map(a => ({ ...clone(a), id: uid(), faixas: a.faixas.map(f => ({ ...clone(f), id: uid() })) })), pess: [], escala: {}, dim: {} };
}
const pessoa = (area, nome, mais = {}) => ({ id: uid(), nome, area, tipo: 'clt', horas: S.limite, dias: 5, modo: 'auto', turno: null, naoTrabalha: [], ...mais });
// horário de pico: com picos no negócio, cada área passa a pedir o quadro completo no pico e um mínimo no resto do dia (a.det = continua hora a hora)
function porPico() { const pk = S.picos || [];
  for (const a of S.areas) {
    if (pk.length && !a.det && a.fora == null) { const q = a.faixas.map(f => f.qtd).filter(x => x > 0), mx = Math.max(1, ...q), mn = q.length ? Math.min(...q) : 1; a.cheio = mx; a.fora = mn < mx ? mn : Math.ceil(mx / 2); a.detF = clone(a.faixas); a.faixas = juntaFaixas(a.faixas, mx); }
    else if ((!pk.length || a.det) && a.fora != null) { if (a.detF) a.faixas = a.detF; delete a.detF; delete a.fora; delete a.cheio; }
    if (pk.length && a.fora != null) { a.px = pk; a.faixas.forEach(f => f.qtd = a.cheio); } else delete a.px; } }
function juntaFaixas(fs, qtd) { const m = new Map(); for (let d = 0; d < 7; d++) { const l = fs.filter(f => f.qtd > 0 && f.dias.includes(d)).map(f => [f.de, f.ate <= f.de ? f.ate + 1440 : f.ate]).sort((x, y) => x[0] - y[0]), r = []; for (const x of l) if (r.length && x[0] <= r.at(-1)[1]) r.at(-1)[1] = Math.max(r.at(-1)[1], x[1]); else r.push([...x]); for (const [a, b] of r) { const k = a + '-' + b; if (!m.has(k)) m.set(k, { id: uid(), dias: [], de: a, ate: b % 1440, qtd }); m.get(k).dias.push(d); } } return [...m.values()]; }
function guarda() { S.soc = 1; porPico(); Ponte.salva({ S, g: guia.foto() }); salvo(); if (carregou) atualizaBarra(); }
function muda(fn, { velha = false, desenha = true } = {}) { hist.push(JSON.stringify(S)); if (hist.length > 60) hist.shift(); fn(); if (velha) S.velha = true; guarda(); if (desenha) render(); }
// dono cadastrado como pessoa da equipe: é ele mesmo quem cobre, não um segundo dono. S.apoio.pid: id da pessoa; '' = é outra pessoa; sem valor = usa quem estiver como sócio
const semAc = t => (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(), deGestao = id => /\b(gestao|gerencia|administracao|administrativo|direcao|diretoria|dono|dona|proprietari[oa]|socio)\b/.test(semAc(S.areas.find(a => a.id === id)?.nome));
const donoP = () => { if (!S.apoio?.dono) return null; if (S.apoio.pid != null) return S.pess.find(p => p.id === S.apoio.pid) || null; const l = S.pess.filter(p => p.tipo === 'socio'), g = l.filter(p => deGestao(p.area)); return g.length === 1 ? g[0] : l.length === 1 ? l[0] : null; };
const pessOp = () => { const d = donoP(); return d ? S.pess.filter(p => p !== d) : S.pess; };
const areasOp = () => { const d = donoP(); return d ? S.areas.filter(a => a.id !== d.area || daArea(a.id).length > 1 || !deGestao(a.id)) : S.areas; }; // gestão feita só pelo dono não é posto a cobrir
const nomeDono = () => donoP()?.nome || 'Dono';
function presenca() { const j = areasOp().map(a => Motor.necessidade(a, cfg().aberto).map(Motor.janela)); return Array.from({ length: 7 }, (_, d) => { const l = j.map(x => x[d]).filter(Boolean); return l.length && S.apoio.dias.includes(d) ? { in: Math.min(...l.map(x => x[0])), out: Math.max(...l.map(x => x[1])), bs: null, be: null } : null; }); }
function semanasDe(p) { const W = cfg().semanas, e = S.escala[p.id]; if (p === donoP() && Object.keys(S.escala).length) return Array.from({ length: W }, presenca); if (!e) return Motor.vazia(W); return Array.from({ length: W }, (_, w) => (e[w] || e[0]).map((t, d) => S.horas[d].ab || p.tipo === 'socio' ? t : null)); }
const escalaAtual = () => Object.fromEntries(S.pess.map(p => [p.id, semanasDe(p)]));

/* ---------- cálculo fora da tela ---------- */
let wk, fila = new Map(), seq = 0;
try { wk = new Worker('motor.js'); wk.onmessage = e => { const f = fila.get(e.data.id); fila.delete(e.data.id); e.data.erro ? f.no(new Error(e.data.erro)) : f.ok(e.data.ok); }; wk.onerror = () => { wk = null; for (const f of fila.values()) f.aqui(); fila.clear(); }; } catch { wk = null; }
const respira = () => new Promise(r => setTimeout(r));
function calc(fn, ...args) {
  const aqui = async () => { await respira(); return Motor[fn](...args); };
  if (!wk) return aqui();
  return new Promise((ok, no) => { const id = ++seq; fila.set(id, { ok, no, aqui: () => aqui().then(ok, no) }); wk.postMessage({ id, fn, args: clone(args) }); });
}
async function ocupado(txt, fn) { if (ui.ocup) return; ui.ocup = txt; render(); try { await fn(t => { ui.ocup = t; const b = $('ocup'); if (b) b.textContent = t; }); } catch (e) { console.error(e); ui.msg = 'O cálculo não terminou. Tente de novo.'; } ui.ocup = ''; render(); }
const aviso = () => (ui.ocup ? `<p class="nota" role="status" id="ocup">${esc(ui.ocup)}</p>` : '') + (ui.msg ? `<p class="nota olho" role="status">${esc(ui.msg)}</p>` : '');
const chaveDim = a => JSON.stringify([a.cheio, a.fora, a.px,a.faixas.map(f => [f.dias, f.de, f.ate, f.qtd]), S.horas.map(h => h.ab), S.limite, S.cct]);
async function testar(ids) {
  await ocupado('Testando a equipe…', async diz => {
    const res = {}, c = cfg();
    for (const id of ids) { const a = S.areas.find(x => x.id === id); if (!a) continue;
      diz(`Testando ${a.nome}: experimentando equipes horário a horário…`);
      const r = await calc('dimensionar', a, c), o = { chave: chaveDim(a), n: r.n, conta: r.conta, piso: r.piso };
      if (r.n > 1) o.mix = await calc('misturar', a, c, r.n);
      if (r.n && c.aberto[6] && r.n > r.conta + 1 && r.dm.dias[6].min) o.semDom = (await calc('dimensionar', a, { ...c, semanas: 1, aberto: c.aberto.map((x, d) => d < 6 && x) })).n;
      res[id] = o; }
    muda(() => Object.assign(S.dim, res), { desenha: false });
  });
}
async function montar() {
  if (!S.pess.length) { ui.msg = 'Cadastre a equipe primeiro.'; return render(); }
  await ocupado('Montando a escala…', async diz => {
    const ap = apoio(), junto = ap && pessOp().length <= 20, c = cfg(), esc2 = {};
    if (junto) { // loja inteira de uma vez; duas semanas só se ajudarem a dividir o sábado
      if (S.horas[5].ab && areasOp().some(a => pessOp().filter(p => p.area === a.id).length > 1)) c.semanas = 2;
      diz('Testando milhares de combinações de turnos e folgas…');
      const e = (await calc('montarJunto', areasOp(), pessOp(), c, ap, { almoco: S.almoco, pico: S.pico })).escala, igual = Object.values(e).every(s => s.length < 2 || JSON.stringify(s[0]) === JSON.stringify(s[1]));
      return muda(() => { S.rodizio = c.semanas > 1 && !igual; S.escala = igual && !S.horas[6].ab ? Object.fromEntries(Object.entries(e).map(([k, s]) => [k, [s[0]]])) : e; S.velha = false; }, { desenha: false });
    }
    for (const a of areasOp()) { const eq = pessOp().filter(p => p.area === a.id); if (!eq.length) continue; diz(`Montando ${a.nome}: distribuindo turnos e folgas…`); Object.assign(esc2, (await calc('montarSetor', a, eq, c)).escala); }
    muda(() => { S.escala = esc2; S.velha = false; }, { desenha: false }); ui.msg = '';
  });
}
// cobertura com quem ajuda: dono e revezamento entre áreas (S.apoio)
const apoio = () => S.apoio && (S.apoio.dono || S.apoio.ajuda.length) ? { dias: S.apoio.dono ? S.apoio.dias : [], areas: S.apoio.dono ? [...new Set([...S.apoio.areas, donoP()?.area].filter(Boolean))] : [], ajuda: S.apoio.ajuda } : null;
function cobertura(semDono) { const c = cfg(), e = escalaAtual(), L = areasOp().map(a => ({ a, ...Motor.lacunas(a, c, e, pessOp().filter(p => p.area === a.id).map(p => p.id)) })), ap = apoio(); if (!ap) return { L, blocos: [], total: 0 }; return Motor.cobrir(L, c, semDono ? { ...ap, dias: [], areas: [] } : ap, e, pessOp()); }
const lacunas = () => cobertura().L;
function conferencia() { const c = cfg(); return S.pess.map(p => ({ p, ...Motor.regras(p, semanasDe(p), c) })); }
// junta a mesma lacuna em dias diferentes numa frase só
function frases(L) {
  const W = cfg().semanas, m = new Map();
  for (const x of L) for (const g of x.lista) { const k = [x.a.id, g.a, g.b, g.q, g.zero, Motor.emPico(x.a, g.d, g.a, g.b)].join(); if (!m.has(k)) m.set(k, { area: x.a, g, em: [] }); m.get(k).em.push(g); }
  return [...m.values()].sort((a, b) => b.em.length * (b.g.b - b.g.a) * b.g.q - a.em.length * (a.g.b - a.g.a) * a.g.q).map(o => {
    const s = [0, 1].map(w => o.em.filter(g => g.w === w).map(g => DIAS[g.d].toLowerCase()).join(', '));
    const quando = W === 1 || s[0] === s[1] ? s[0] : [s[0] && `${s[0]} da semana 1`, s[1] && `${s[1]} da semana 2`].filter(Boolean).join('; ');
    return { ...o, txt: `${o.area.nome}: ${o.g.zero ? 'ninguém no posto' : `falta${o.g.q > 1 ? 'm' : ''} ${pl(o.g.q, 'pessoa', 'pessoas')}`} das ${relogio(o.g.a)} às ${relogio(o.g.b)} (${quando})${Motor.emPico(o.area, o.g.d, o.g.a, o.g.b) ? ', no horário de pico' : ''}` };
  });
}

const minPico = L => L.reduce((s, x) => s + x.lista.reduce((t, g) => t + (Motor.emPico(x.a, g.d, g.a, g.b) ? (g.b - g.a) * g.q : 0), 0), 0) / cfg().semanas;
const picoTxt = () => { const m = new Map(); for (const p of [...(S.picos || [])].sort((a, b) => a.de - b.de)) { const k = [...p.dias].sort().map(d => DIAS[d].toLowerCase()).join(', '); if (k) m.set(k, [...(m.get(k) || []), `das ${relogio(p.de)} às ${relogio(p.ate)}`]); } return [...m].map(([k, l]) => `${l.join(' e ')} (${k})`).join('; '); };
const avisoPico = p => { const f = p.ate <= p.de ? p.ate + 1440 : p.ate, fe = h => h.ate <= h.de ? h.ate + 1440 : h.ate; return p.ate <= p.de && !S.horas.some(h => h.ab && h.ate <= h.de) ? 'O fim precisa ser depois do começo.' : !p.dias.length ? 'Marque pelo menos um dia.' : p.dias.some(d => S.horas[d].ab && !(p.de < fe(S.horas[d]) && f > S.horas[d].de)) ? 'Em algum dos dias marcados, a casa não abre neste horário. Nesse dia, o pico não conta.' : ''; };
// convite para informar o pico quando o app exige a mesma equipe da abertura ao fechamento
const pedePico = () => S.picos?.length || S.exemplo ? '' : (a => a ? `<div class="nota olho gr"><p><b>Qual é o seu horário de pico?</b> Hoje o app exige ${pl(Math.max(...a.faixas.map(f => f.qtd)), 'pessoa', 'pessoas')} em ${esc(a.nome)} da abertura ao fechamento. Com o horário de pico, ele pede o quadro completo só nessas horas.</p><div class="lin"><a class="b p" href="#negocio" style="text-decoration:none">Informar o horário de pico</a></div></div>` : '')(S.areas.find(a => a.faixas.length && a.faixas.every(f => f.qtd === a.faixas[0].qtd) && a.faixas[0].qtd > 1));

/* ---------- peças ---------- */
const hora = (id, v, rot, attr) => `<label>${rot}<input type="time" id="${id}" value="${v == null ? '' : relogio(v)}" ${attr}></label>`;
const chipsDias = (sel, attr, so) => `<div class="chips">${DIAS.map((d, i) => so && !so[i] ? '' : `<button class="chip" aria-pressed="${sel.includes(i)}" ${attr} data-d="${i}">${d}</button>`).join('')}</div>`;
const proximo = (h, t) => `<div class="lin"><a class="b p" href="#${h}" style="text-decoration:none">${t}</a></div>`;
const faixaTxt = t => `${relogio(t.in)} às ${relogio(t.out)}` + (t.bs != null ? `, intervalo ${relogio(t.bs)} às ${relogio(t.be)}` : '');

/* ---------- telas do passo a passo: cabeçalho, seletores e a grade da demanda (edita as mesmas faixas: de/ate/qtd/dias) ---------- */
const cabTela = (t, s, ic) => `<header class="cab-tela"><div><h1>${t}</h1><p class="ajuda">${s}</p></div>${ic ? `<span class="ilus" aria-hidden="true"><svg class="i"><use href="#${ic}"/></svg></span>` : ''}</header>`;
// filtro/escolha de área: lista suspensa com rótulo (não chips)
const seletorArea = (k, v, todas) => `<label class="sel"><span>Área</span><select id="sel-${k}" data-c="${k}" data-ic="area" data-ui="${k === 'aba' ? 'abas' : 'lista'}">${todas ? `<option value="todas" ${v === 'todas' ? 'selected' : ''}>Todas</option>` : ''}${S.areas.map(a => `<option value="${a.id}" ${v === a.id ? 'selected' : ''}>${esc(a.nome)}${k === 'aba' && !dmA(a) ? ' (falta)' : ''}</option>`).join('')}</select></label>`;
// navegação de período: ‹ rótulo ›
const navPer = (a, ant, rot, prox, nomeA, nomeP) => `<div class="nav-per"><button class="np" data-a="${a}" data-v="${ant}" ${ant == null ? 'disabled' : ''} aria-label="${nomeA}">‹</button><b>${rot}</b><button class="np" data-a="${a}" data-v="${prox}" ${prox == null ? 'disabled' : ''} aria-label="${nomeP}">›</button></div>`;
const areaSel = () => S.areas.find(a => a.id === ui.aba) || S.areas[0];
const linhas = a => [...new Set(a.faixas.map(f => f.de + '-' + f.ate))].map(k => k.split('-').map(Number)).sort((x, y) => x[0] - y[0] || x[1] - y[1]);
const celula = (a, de, ate, d) => Math.max(0, ...a.faixas.filter(f => f.de === de && f.ate === ate && f.dias.includes(d)).map(f => f.qtd));
function pintaCel(a, de, ate, d, q) { // mesma estrutura de antes: cada faixa = horário + quantidade + dias
  const L = a.faixas.filter(f => f.de === de && f.ate === ate);
  L.forEach(f => { f.dias = f.dias.filter(x => x !== d); });
  if (q > 0) { let f = L.find(x => x.qtd === q); if (!f) { f = { id: uid(), dias: [], de, ate, qtd: q }; a.faixas.push(f); L.push(f); } f.dias.push(d); f.dias.sort((x, y) => x - y); }
  const vaz = L.filter(f => !f.dias.length); if (vaz.length === L.length) vaz.shift(); // a linha continua na grade
  a.faixas = a.faixas.filter(f => !vaz.includes(f));
}
const durF = (de, ate) => (ate <= de ? ate + 1440 : ate) - de;
const tom = q => q <= 0 ? 0 : Math.min(5, q);
function gradeDem(a) { const ab = cfg().aberto, L = linhas(a);
  if (!L.length) return '<div class="vazio"><b>Ainda não tem nenhum horário nesta área.</b><span>Toque em + Adicionar horário.</span></div>';
  return `<div class="scroll grade-wrap" tabindex="0" role="region" aria-label="Pessoas por horário e dia em ${esc(a.nome)}"><table class="grade"><thead><tr><th>Horário</th>${DIAS.map(d => `<th>${d}</th>`).join('')}</tr></thead><tbody>${L.map(([de, ate]) => { const k = de + '-' + ate;
    return `<tr><th><b>${relogio(de)} – ${relogio(ate)}</b><span>${hm(durF(de, ate))}</span></th>${DIAS.map((n, d) => { const q = celula(a, de, ate, d);
      return ab[d] ? `<td><button class="cel t${tom(q)}" data-a="pinta" data-i="${a.id}" data-r="${k}" data-d="${d}" aria-label="${DIAL[d]}, ${relogio(de)} às ${relogio(ate)}: ${q ? pl(q, 'pessoa', 'pessoas') : 'ninguém'}">${q || '–'}</button></td>` : `<td><span class="cel fechado" title="Fechado">–</span></td>`; }).join('')}</tr>`; }).join('')}</tbody></table></div>`; }
const diasTxt = l => { if (!l.length) return 'Nenhum'; if (l.length === 7) return 'Todos os dias'; const seq = l.every((d, i) => !i || d === l[i - 1] + 1); return seq && l.length > 2 ? `${DIAS[l[0]]} a ${DIAS[l.at(-1)]}` : l.map(d => DIAS[d]).join(', '); };
function resumoDem(a, dm, r) { const ab = cfg().aberto, pico = Math.max(0, ...dm.dias.map(d => d.pico)), dias = dm.dias.map((d, i) => d.min > 0 ? i : -1).filter(i => i >= 0);
  const B = a.fora == null ? linhas(a).map(([de, ate]) => ({ de, ate, q: Math.max(0, ...DIAS.map((x, d) => ab[d] ? celula(a, de, ate, d) : 0)) })) : [], mx = Math.max(1, ...B.map(b => b.q));
  return `<aside class="resumo-lat" id="resumoDem" aria-label="Resumo da demanda"><h2>Resumo da demanda</h2>
<ul class="kpis"><li><svg class="i"><use href="#i-equipe"/></svg><span>Pico de demanda<b id="rPico">${pl(pico, 'pessoa', 'pessoas')}</b></span></li><li><svg class="i"><use href="#i-relogio"/></svg><span>Carga semanal estimada<b id="rCarga">${dec(dm.semana / 60)} horas</b></span></li><li><svg class="i"><use href="#i-escala"/></svg><span>Dias de funcionamento<b id="rDias">${diasTxt(dias)}</b></span></li>${r ? `<li><svg class="i"><use href="#i-equipe"/></svg><span>Pessoas para cobrir<b>${r.n ?? '+' + (r.piso + 10)}</b></span></li>` : ''}</ul>
${B.length ? `<h3>Demanda por horário</h3><div class="dem-barras" role="img" aria-label="${B.map(b => `${relogio(b.de)} às ${relogio(b.ate)}: ${b.q}`).join('; ')}">${B.map(b => `<div class="dem-bar"><b>${b.q}</b><i class="t${tom(b.q)}" style="height:${Math.max(6, b.q / mx * 100)}%"></i><span>${relogio(b.de)}<br>${relogio(b.ate)}</span></div>`).join('')}</div>` : ''}
<p class="sub">${dec(dm.semana / 60 / S.limite)} pessoas na divisão simples por ${S.limite}h.</p></aside>`; }
const menuReplicar = a => { const ab = cfg().aberto, src = ab.findIndex(Boolean), outras = S.areas.filter(x => x !== a);
  return `<details class="menu"><summary class="b">Replicar configuração</summary><div class="menu-lista" role="menu">${src >= 0 ? `<button role="menuitem" data-a="replicar" data-i="${a.id}" data-v="todos">Repetir ${DIAL[src].toLowerCase()} em todos os dias abertos</button><button role="menuitem" data-a="replicar" data-i="${a.id}" data-v="uteis">Repetir ${DIAL[src].toLowerCase()} de segunda a sexta</button>` : ''}${outras.map(x => `<button role="menuitem" data-a="replicar" data-i="${a.id}" data-v="area:${x.id}">Copiar estes horários para ${esc(x.nome)}</button>`).join('')}</div></details>`; };
function resumoNeg() { const ab = S.horas.map((h, i) => h.ab ? i : -1).filter(i => i >= 0), hs = ab.reduce((t, d) => t + durF(S.horas[d].de, S.horas[d].ate), 0);
  return `<aside class="resumo-lat" aria-label="Resumo do negócio"><h2>Resumo do negócio</h2><ul class="kpis"><li><svg class="i"><use href="#i-escala"/></svg><span>Dias de funcionamento<b>${diasTxt(ab)}</b></span></li><li><svg class="i"><use href="#i-relogio"/></svg><span>Aberto por semana<b>${hm(hs)}</b></span></li><li><svg class="i"><use href="#i-pico"/></svg><span>Horário de pico<b>${S.picos?.length ? picoTxt() : 'Nenhum'}</b></span></li><li><svg class="i"><use href="#i-equipe"/></svg><span>Jornada<b>${S.limite}h por semana</b></span></li></ul></aside>`; }
function resumoEq() { const F = faltas()[2], contr = S.pess.filter(p => p.tipo !== 'socio').reduce((t, p) => t + p.horas, 0);
  return `<aside class="resumo-lat" aria-label="Resumo da equipe"><h2>Resumo da equipe</h2><ul class="kpis"><li><svg class="i"><use href="#i-equipe"/></svg><span>Pessoas<b>${F.txt.split(' · ')[0]}</b></span></li><li><svg class="i"><use href="#i-relogio"/></svg><span>Horas contratadas<b>${contr}h por semana</b></span></li></ul>
<ul class="por-area">${S.areas.map(a => { const n = daArea(a.id).length; return `<li><span>${esc(a.nome)}</span><b class="${n ? 'ok' : 'falta'}">${n ? pl(n, 'pessoa', 'pessoas') : 'ninguém'}</b></li>`; }).join('')}</ul></aside>`; }
const telas = {
negocio: () => `<section>${cabTela('Como é o seu negócio e quando ele abre?', 'Marque os dias e o horário em que a casa atende o público. Exemplo: segunda a sábado, das 8h às 18h.', 'i-empresa')}<div class="dois"><div class="principal">
${S.exemplo ? `<div class="nota lin"><span style="flex:1 1 260px">Você está vendo um exemplo pronto, com nomes fictícios.</span><button class="b p" data-a="zerar">Começar com o meu negócio</button></div>` : ''}
<div class="gr c2"><label><span>Nome do negócio <span class="opc">opcional</span></span><input id="nome" value="${esc(S.neg.nome)}" placeholder="Ex.: Padaria Pão Quente" data-c="neg.nome"></label>
<label><span>Segmento <span class="obr">Obrigatório</span></span><select id="seg" data-c="seg">${Object.entries(Modelos).map(([k, m]) => `<option value="${k}" ${S.neg.seg === k ? 'selected' : ''}>${m.nome}</option>`).join('')}</select></label>${S.neg.seg === 'outro' ? `<label>Informe:<input id="segOutro" value="${esc(S.neg.outro || '')}" placeholder="Ex.: pet shop, academia, oficina" maxlength="60" data-c="neg.outro"></label>` : ''}
 <label><span>Responsável pela escala <span class="opc">opcional</span></span><input id="resp" value="${esc(S.neg.resp)}" data-c="neg.resp"></label></div>
<div class="gr" id="dias"><h2>Quando a casa abre para o público <span class="obr">Obrigatório</span></h2>${S.horas.some(h => h.ab) ? '' : '<p class="campo-msg falta">Marque pelo menos um dia em que a casa abre.</p>'}<div>${S.horas.map((h, d) => `<div class="dia"><label class="ck"><input type="checkbox" id="ab${d}" data-c="ab" data-d="${d}" ${h.ab ? 'checked' : ''}>${DIAL[d]}</label>${h.ab ? `<input type="time" id="hd${d}" aria-label="${DIAL[d]}, abre" value="${relogio(h.de)}" data-c="h.de" data-d="${d}"><input type="time" id="ha${d}" aria-label="${DIAL[d]}, fecha" value="${relogio(h.ate)}" data-c="h.ate" data-d="${d}">` : '<span class="sub">Fechado</span>'}${h.ab && h.de === h.ate ? '<p class="campo-msg erro">Fecha na mesma hora em que abre. Confira os horários.</p>' : ''}</div>`).join('')}</div>
<p class="sub">Preparação antes de abrir e limpeza depois de fechar entram na próxima etapa, área por área.</p></div>
<div class="gr"><h2>Horários de pico</h2><p class="sub">São as horas de mais movimento, em que o quadro precisa estar completo. No resto do dia, a casa funciona com menos gente.</p>
${(S.picos || []).map(p => `<div class="faixa">${hora('kd' + p.id, p.de, 'Das', `data-c="k.de" data-f="${p.id}"`)}${hora('ka' + p.id, p.ate, 'Até', `data-c="k.ate" data-f="${p.id}"`)}<button class="x" aria-label="Remover horário de pico" data-a="apagarPico" data-f="${p.id}">×</button>${chipsDias(p.dias, `data-a="picoDia" data-f="${p.id}"`, cfg().aberto)}${avisoPico(p) ? `<p class="nota olho" style="grid-column:1/-1">${avisoPico(p)}</p>` : ''}</div>`).join('')}
<div class="lin">${S.picos?.length ? '' : '<button class="b" data-a="novoPico" data-v="540-660">Pico da manhã</button><button class="b" data-a="novoPico" data-v="840-960">Pico da tarde</button>'}${S.picos?.length === 1 ? S.picos[0].de < 720 ? '<button class="b" data-a="novoPico" data-v="840-960">Pico da tarde</button>' : '<button class="b" data-a="novoPico" data-v="540-660">Pico da manhã</button>' : ''}<button class="b" data-a="novoPico" data-v="1080-1200">Outro horário</button></div>
<p class="sub">${S.picos?.length ? 'Os horários sugeridos são só um ponto de partida: troque pelos seus. Na etapa Áreas, diga quantas pessoas ficam no pico e fora dele.' : 'Sem horário de pico, o app segue só as quantidades da etapa Áreas, hora a hora.'}</p></div>
<div class="gr"><h2>Regra da jornada</h2><div class="seg" role="group" aria-label="Regra da jornada"><button aria-pressed="${S.limite === 42}" data-a="limite" data-v="42">42h por semana (agora)</button><button aria-pressed="${S.limite === 40}" data-a="limite" data-v="40">40h (a partir de 16/12/2027)</button></div>
<p>${S.limite}h por semana em 5 dias dá ${hm(S.limite * 12)} por dia. Na folha, isso corresponde a <b>${S.limite * 5} horas por mês</b>, já com os descansos pagos.</p>
<label class="ck"><input type="checkbox" id="cct" data-c="cct" ${S.cct ? 'checked' : ''}><span>Tenho convenção ou acordo coletivo que autoriza dias com horas diferentes. <span class="sub">Sem isso, o app não passa de ${hm(S.limite * 12)} por dia.</span></span></label></div>
</div>${resumoNeg()}</div></section>`,

areas: () => { const sel = areaSel(), a = sel, dm = Motor.demanda(a, cfg().aberto), r = S.dim[a.id], vale = r && r.chave === chaveDim(a), tem = daArea(a.id).length, hh = a.fora == null;
  return `<section>${cabTela('Demanda de funcionários', 'Defina os horários de funcionamento e quantas pessoas são necessárias em cada período. Não é o total de contratados. Exemplo: no caixa, 1 pessoa das 8h às 18h.', 'i-setores')}${S.picos?.length ? `<p class="sub"><b>Pico:</b> ${picoTxt()}. <a href="#negocio" style="color:inherit">Mudar</a></p>` : ''}${pedePico()}
<div class="ferr">${seletorArea('aba', a.id)}<button class="b" data-a="novaArea">+ Adicionar área</button></div>
<div class="dois"><article class="area cartao-dem${dm.semana ? '' : ' tem-falta'}" id="ar${a.id}">
${hh ? `<div class="cab-card"><h2>Configure a demanda</h2><div class="acoes-card">${menuReplicar(a)}<button class="b" data-a="novaFaixa" data-i="${a.id}">+ Adicionar horário</button></div></div>
<p class="sub">Selecione a quantidade de pessoas e clique nos dias da semana para preencher. Dá para arrastar.</p>
<div class="qtd"><span>Quantidade de pessoas</span><div class="seg" role="group" aria-label="Quantidade de pessoas">${[[0, '–'], [1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5+']].map(([v, t]) => `<button aria-pressed="${v === 5 ? ui.q >= 5 : ui.q === v}" data-a="qtd" data-v="${v}" aria-label="${v ? t + (v === 1 ? ' pessoa' : ' pessoas') : 'Apagar'}">${t}</button>`).join('')}</div>${ui.q >= 5 ? `<label class="qmais">Quantas?<input type="number" min="5" max="40" inputmode="numeric" id="qmais" value="${ui.q}" data-c="q"></label>` : ''}</div>
${gradeDem(a)}
<details class="linhas-h"><summary>Mudar ou remover horários das linhas</summary>${linhas(a).map(([de, ate]) => { const k = de + '-' + ate; return `<div class="linha-h">${hora('rd' + a.id + k, de, 'Das', `data-c="r.de" data-i="${a.id}" data-r="${k}"`)}${hora('ra' + a.id + k, ate, 'Até', `data-c="r.ate" data-i="${a.id}" data-r="${k}"`)}<button class="x" aria-label="Remover o horário ${relogio(de)} – ${relogio(ate)}" data-a="apagarLinha" data-i="${a.id}" data-r="${k}">×</button></div>`; }).join('') || '<p class="sub">Nenhum horário ainda. Toque em + Adicionar horário.</p>'}</details>`
  : `<div class="cab-card"><h2>Horário em que a área funciona</h2></div><div class="gr c2"><label>Pessoas no pico (quadro completo)<input type="number" min="1" max="40" inputmode="numeric" id="ac${a.id}" value="${a.cheio}" data-c="a.cheio" data-i="${a.id}"></label><label>Mínimo fora do pico<input type="number" min="0" max="40" inputmode="numeric" id="af${a.id}" value="${a.fora}" data-c="a.fora" data-i="${a.id}"></label></div><p class="sub">${tem ? `${pl(tem, 'pessoa cadastrada', 'pessoas cadastradas')} nesta área. ` : ''}Horário em que a área funciona:</p>
${a.faixas.map(f => `<div class="faixa">${hora('fd' + f.id, f.de, 'Das', `data-c="f.de" data-i="${a.id}" data-f="${f.id}"`)}${hora('fa' + f.id, f.ate, 'Até', `data-c="f.ate" data-i="${a.id}" data-f="${f.id}"`)}<button class="x" aria-label="Remover horário" data-a="apagarFaixa" data-i="${a.id}" data-f="${f.id}">×</button>${chipsDias(f.dias, `data-a="faixaDia" data-i="${a.id}" data-f="${f.id}"`, cfg().aberto)}</div>`).join('')}<div class="lin"><button class="b" data-a="novaFaixa" data-i="${a.id}">+ Adicionar horário</button></div>`}
${dm.semana ? '' : '<p class="campo-msg falta">Falta dizer quantas pessoas trabalham ao mesmo tempo nesta área. Coloque pelo menos 1 em um horário.</p>'}
<details class="sobre"><summary>Nome, regra e modo desta área</summary><div class="lin"><label style="flex:1 1 200px">Nome da área<input id="an${a.id}" value="${esc(a.nome)}" data-c="a.nome" data-i="${a.id}"></label><button class="b l" data-a="apagarArea" data-i="${a.id}">Remover área</button></div>
<label class="ck"><input type="checkbox" id="cr${a.id}" data-c="a.critica" data-i="${a.id}" ${a.critica ? 'checked' : ''}><span>Este posto não pode ficar vazio <span class="sub">(farmacêutico, assistência, caixa)</span></span></label>
${S.picos?.length ? `<div class="campo-seg"><span>Como contar</span><div class="seg" role="group" aria-label="Como contar as pessoas"><button aria-pressed="${a.fora != null}" data-a="modoArea" data-v="pico" data-i="${a.id}">Pelo horário de pico</button><button aria-pressed="${a.fora == null}" data-a="modoArea" data-v="det" data-i="${a.id}">Hora a hora</button></div></div>` : ''}</details>
${vale && completo() ? resultado(a, r, tem) : `<div class="lin"><button class="b" data-a="testar" data-i="${a.id}" ${ui.ocup || !dm.semana ? 'disabled' : ''}>Calcular quantas pessoas preciso${selo()}</button></div>`}</article>
${resumoDem(a, dm, vale && completo() ? r : null)}</div>
<div class="lin"><button class="b" data-a="testarTudo" ${ui.ocup ? 'disabled' : ''}>Calcular a equipe de todas as áreas${selo()}</button></div>${aviso()}</section>`; },

equipe: () => `<section>${cabTela('Quem trabalha em cada área?', `Cadastre cada pessoa na área em que ela trabalha. ${completo() ? 'Você pode definir o horário ou deixar o app sugerir.' : 'Depois informe o horário e as folgas e toque em Lançar na escala.'} Exemplo: Ana e Beto no atendimento, Carla no caixa.`, 'i-equipe')}<div class="dois"><div class="principal">
${S.areas.map(a => { const eq = daArea(a.id); return `<div id="eq${a.id}"><div class="lin" style="justify-content:space-between"><h2 class="com-ic">${icA(a)}${esc(a.nome)} <span class="conta-p ${eq.length ? 'ok' : 'falta'}">${eq.length ? pl(eq.length, 'pessoa', 'pessoas') : 'ninguém ainda'}</span></h2><button class="b" id="np${a.id}" data-a="novaPes" data-i="${a.id}" aria-haspopup="dialog">+ Adicionar pessoa</button></div><div class="lista-pes">${eq.map(cartao).join('') || `<div class="vazio"><b>Ainda não tem ninguém em ${esc(a.nome)}.</b><span>Toque em + Adicionar pessoa.</span></div>`}</div></div>`; }).join('')}
<div class="area"><h2>Quem cobre intervalos e folgas?</h2>${completo() ? '' : '<p class="sub">O app não muda o horário de ninguém: ele usa esta regra para mostrar, na Escala, quem cobre cada falta.</p>'}<label class="ck"><input type="checkbox" id="apd" data-c="apoio" ${S.apoio?.dono ? 'checked' : ''}><span>O dono cobre quando falta alguém</span></label>
${S.apoio?.dono ? `<label style="max-width:360px">O dono está na lista da equipe?<select id="dpid" data-c="donoPid"><option value="">Não, a lista só tem funcionários</option>${S.pess.map(p => `<option value="${p.id}" ${p === donoP() ? 'selected' : ''}>Sim, é ${esc(p.nome)}</option>`).join('')}</select></label>${donoP() ? `<p class="sub">${esc(donoP().nome)} fica disponível o dia todo e cobre um posto de cada vez.${areasOp().length < S.areas.length ? ` A área ${esc(S.areas.find(a => a.id === donoP().area).nome)} não conta como posto a cobrir.` : ''}</p>` : ''}<div><p class="sub">Dias em que ele pode</p>${chipsDias(S.apoio.dias, 'data-a="apDia"', cfg().aberto)}</div><div><p class="sub">Áreas em que ele pode ficar</p><div class="chips">${S.areas.map(a => `<button class="chip" aria-pressed="${S.apoio.areas.includes(a.id)}" data-a="apArea" data-i="${a.id}">${esc(a.nome)}</button>`).join('')}</div></div>` : ''}
${S.areas.length > 1 ? `<div><p class="sub">Áreas em que os funcionários podem se revezar. Exige treino e função compatível.</p><div class="chips">${S.areas.map(a => `<button class="chip" aria-pressed="${!!S.apoio?.ajuda.includes(a.id)}" data-a="apAjuda" data-i="${a.id}">${esc(a.nome)}</button>`).join('')}</div></div>` : ''}</div>
${completo() ? aviso() : `<div class="lin"><button class="b" data-a="montarIr">Montar turnos e folgas sozinho${selo()}</button></div>`}</div>${resumoEq()}</div>${(p => p ? janelaPes(p) : '')(S.pess.find(x => x.id === ui.pes))}</section>`,

escala: () => {
  if (!S.pess.length) return `<section><h1>A escala aparece aqui</h1><div class="vazio"><b>Ainda não tem ninguém na equipe.</b><span>Volte ao passo Equipe e toque em + Adicionar pessoa.</span></div>${proximo('equipe', 'Cadastrar a equipe')}</section>`;
  const c = cfg(), C = cobertura(), L = C.L, R = conferencia(), F = frases(L), erros = R.flatMap(r => r.itens.filter(i => i.nivel === 'erro').map(i => ({ ...i, p: r.p }))), avisos = R.flatMap(r => r.itens.filter(i => i.nivel === 'aviso').map(i => ({ ...i, p: r.p })));
  const tot = L.reduce((s, x) => s + x.total, 0), pronta = Object.keys(S.escala).length > 0; ui.sem = Math.min(ui.sem, c.semanas - 1); if (!S.horas[ui.dia].ab) ui.dia = S.horas.findIndex(h => h.ab); if (ui.dia < 0) ui.dia = 0;
  const areas = S.areas.filter(a => ui.area === 'todas' || a.id === ui.area);
  const marca = new Set(erros.filter(e => e.d != null).map(e => [e.id, e.w, e.d].join()));
  return `<section><div class="gr"><h1>${!pronta ? completo() ? 'Escala ainda não montada' : 'Escala vazia' : tot >= 1 ? `Faltam ${hm(tot)} de cobertura por semana` : erros.length ? 'Todos os horários cobertos, mas há regra a corrigir' : 'Escala fechada: todos os horários cobertos'}</h1>
${pronta ? `<p class="sub">${erros.length ? `${pl(erros.length, 'ponto fere', 'pontos ferem')} a regra da jornada.` : 'Folgas, limite de horas, intervalos e descanso entre turnos conferidos.'}${S.picos?.length && tot >= 1 ? ` <b>${(m => m >= 1 ? `${hm(m)} dessa falta ${m >= 120 ? 'são' : 'é'} no horário de pico.` : 'No horário de pico, não falta ninguém.')(minPico(L))}</b>` : ''} Toque em um horário para mudar só aquela pessoa, naquele dia.</p>${notaPausa()}<p class="sub">${S.exemplo ? ' Os nomes deste exemplo são fictícios.' : ''}</p>` : ''}</div>
${!completo() ? `<div class="nota lin"><span style="flex:1 1 260px">${pronta && (tot >= 1 || erros.length) ? 'Quer que o app resolva para você?' : pronta ? 'Toque em um dia para mudar o horário ou a folga.' : 'Toque em um dia da tabela para lançar o horário da pessoa, ou lance a semana toda na etapa Equipe.'}</span>${!pronta || tot >= 1 || erros.length ? `<button class="b" data-a="montar">Montar sozinho${selo()}</button>` : ''}</div>` : ''}${ehDono()}${pronta && tot >= 1 ? pedePico() : ''}
${S.horas[6].ab ? '' : `<label class="ck"><input type="checkbox" id="rod" data-c="rodizio" ${S.rodizio ? 'checked' : ''}><span>Alternar duas semanas diferentes, por exemplo para dividir o sábado</span></label>`}
<div class="lin"${completo() ? '' : ' style="display:none"'}><button class="b p" data-a="montar" ${ui.ocup ? 'disabled' : ''}>${pronta ? 'Montar de novo' : 'Montar a escala'}</button>${S.velha && pronta ? '<span class="sub">Você mudou áreas ou equipe depois da última montagem.</span>' : ''}</div>${aviso()}
<div class="gr"><div class="ferr">${c.semanas > 1 ? navPer('sem', ui.sem ? 0 : null, `Semana ${ui.sem + 1} de 2`, ui.sem ? null : 1, 'Semana anterior', 'Próxima semana') : ''}${seletorArea('fa', ui.area, true)}</div>
${legenda('semana')}<div class="scroll" tabindex="0" role="region" aria-label="Escala da semana"><table class="gd"><thead><tr><th>Pessoa</th>${DIAS.map(d => `<th>${d}</th>`).join('')}<th>Semana</th><th>Folha</th></tr></thead><tbody>${areas.map(a => `<tr class="set"><td colspan="10">${icA(a)}${esc(a.nome)}</td></tr>` + daArea(a.id).map(p => { const s = semanasDe(p)[ui.sem], t = s.reduce((x, y) => x + (y ? Motor.conta(y).computado : 0), 0);
    return `<tr><td>${esc(p.nome)}</td>${s.map((x, d) => `<td><button class="t ${x ? (x.in >= 720 ? 'n' : 'm') : 'f'} ${marca.has([p.id, ui.sem, d].join()) ? 'e' : ''}" data-a="cel" data-i="${p.id}" data-d="${d}" aria-label="${esc(p.nome)}, ${DIAL[d]}: ${x ? faixaTxt(x) : 'folga'}">${x ? `${relogio(x.in)}<br>${relogio(x.out)}` : S.horas[d].ab ? 'Folga' : '–'}</button></td>`).join('')}<td>${hm(t)}</td><td>${p.tipo === 'socio' ? '' : dec(p.horas * 5) + 'h'}</td></tr>`; }).join('')).join('')}</tbody></table></div></div>
${linhaDoDia(areas, L, C.blocos)}
${listaApoio(C)}${F.length ? `<div class="gr"><h2>Onde falta gente</h2><ul class="lst">${F.slice(0, 12).map(f => `<li><span>${f.area.critica && f.g.zero ? '<b>Posto obrigatório.</b> ' : ''}${esc(f.txt)}</span><button class="b" data-a="verDia" data-v="${f.g.w}" data-d="${f.g.d}">Ver o dia</button></li>`).join('')}</ul>${F.length > 12 ? `<p class="sub">E mais ${F.length - 12} horários menores.</p>` : ''}
${!completo() ? `<div class="nota lin"><span style="flex:1 1 260px">O app pode calcular o melhor reforço para estes horários.</span><button class="b" data-a="reforco">Ver sugestão${selo()}</button></div>` : L.map(x => { const r = Motor.reforco(x.a, c, x); if (!r) return ''; return `<div class="nota lin"><span style="flex:1 1 280px"><b>Reforço para ${esc(x.a.nome)}:</b> uma pessoa das ${relogio(r.t.in)} às ${relogio(r.t.out)}, ${r.dias.map(d => DIAS[d].toLowerCase() + (d === 6 ? ` da semana ${r.domW + 1}` : '')).join(', ')} (${dec(r.horas)}h${r.dias.includes(6) ? ' na semana cheia' : ' por semana'}), cobre ${Math.round(r.resolve * 100)}% do que falta.</span><button class="b" data-a="reforco" data-i="${x.a.id}">Adicionar na escala</button></div>`; }).join('')}</div>` : ''}
${erros.length ? `<div class="gr"><h2>Fora da regra</h2><ul class="lst">${erros.map(problema).join('')}</ul></div>` : ''}${avisos.length ? `<div class="gr"><h2>Para conferir</h2><ul class="lst">${avisos.map(problema).join('')}</ul></div>` : ''}
</section>`;
},

relatorio: () => { const L = lacunas(), R = conferencia(), F = frases(L), tot = L.reduce((s, x) => s + x.total, 0), er = R.flatMap(r => r.itens.filter(i => i.nivel === 'erro').map(i => ({ ...i, p: r.p })));
  if (!Object.keys(S.escala).length) return `<section><h1>O relatório sai da escala</h1><p class="sub">Monte a escala para gerar o PDF com o nome do seu negócio.</p>${proximo('escala', 'Ir para a escala')}</section>`;
  const contr = S.pess.filter(p => p.tipo !== 'socio').reduce((s, p) => s + p.horas, 0);
  return `<section><div class="gr"><h1>${esc(S.neg.nome || 'Relatório da escala')}</h1><p class="sub">${esc(segNome())}. Escala ${cfg().semanas > 1 ? 'de duas semanas, com domingo de folga alternado' : 'semanal'}.</p></div>
${resumoCad()}
<div class="resumo nums">${[['', 'i-equipe', S.pess.length, 'pessoas'], ['', 'i-relogio', dec(contr) + 'h', 'contratadas por semana'], ['', 'i-mes', dec(contr * 5) + 'h', 'por mês, na base da folha'],
  [tot >= 1 ? 'atencao' : 'bom', tot >= 1 ? 'i-alerta' : 'i-ok', tot >= 1 ? hm(tot) : '0h', tot >= 1 ? 'sem cobertura por semana' : 'todos os horários cobertos'], [er.length ? 'ruim' : 'bom', er.length ? 'i-alerta' : 'i-ok', er.length, er.length ? 'pontos fora da regra' : 'nada fora da regra']].map(([c, i, v, t]) => `<div class="${c}"><span class="num-ic">${ic(i)}</span><strong>${v}</strong><span>${t}</span></div>`).join('')}</div>
<div class="gr c2"><label>Primeira segunda-feira da escala<input type="date" id="inicio" value="${S.inicio || ''}" data-c="inicio"></label></div>
<label class="opcao${S.indiv ? ' ligada' : ''}"><span class="op-ic">${ic('i-assina')}</span><span class="op-tx"><b>Folha individual para assinatura</b><span class="sub">Incluir no PDF uma folha por funcionário, com o horário dele e espaço para assinar.</span></span><input type="checkbox" class="chave" role="switch" id="indiv" data-c="indiv" ${S.indiv ? 'checked' : ''} aria-label="Incluir uma folha por funcionário, com espaço para assinatura"></label>
${aviso()}
<div class="gr"><h2>Horário de cada pessoa</h2><p class="sub">Copie e envie pelo WhatsApp.</p><ul class="lst cart-hor">${S.pess.map(p => { const a = S.areas.find(x => x.id === p.area);
  return `<li>${av(p.nome)}<div class="ch-info"><b>${esc(p.nome)}</b> <span class="chip-area">${icA(a)}${esc(a?.nome || '')}</span><div class="folgas">${semanasDe(p).map((s, w) => `<span class="fl-sem">${cfg().semanas > 1 ? `<span class="fl-rot">Semana ${w + 1}</span>` : '<span class="fl-rot">Folga</span>'}${s.map((t, d) => t ? '' : `<span class="dchip">${DIAS[d]}</span>`).join('')}<span class="vh">: folga ${s.map((t, d) => t ? '' : DIAS[d].toLowerCase()).filter(Boolean).join(', ')}.</span></span>`).join('')}</div></div><button class="b" data-a="copiar" data-i="${p.id}">Copiar</button></li>`; }).join('')}</ul></div>
${F.length ? `<div class="gr"><h2>O que ainda precisa de solução</h2><ul class="lst alertas">${F.slice(0, 8).map(f => `<li><span class="al-ic">${ic('i-alerta')}</span><span>${esc(f.txt)}</span></li>`).join('')}</ul></div>` : ''}
${CTA()}</section>`; }
};

// a pessoa parece ser o dono, mas está contada como funcionário
const ehDono = () => { if (!S.apoio?.dono || S.apoio.pid != null || donoP()) return ''; const lim = t => (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(), p = S.pess.find(p => /\b(dono|dona|socio|socia|proprietari[oa])\b/.test(lim(p.nome)) || S.neg.resp && lim(p.nome) === lim(S.neg.resp) || daArea(p.area).length === 1 && deGestao(p.area));
  return p ? `<div class="nota olho gr"><p><b>${esc(p.nome)} é o dono?</b> Hoje o app conta duas pessoas: ${esc(p.nome)}, na escala, e o dono, que cobre as faltas. Se for a mesma pessoa, a conta muda.</p><div class="lin"><button class="b p" data-a="donoSim" data-i="${p.id}" ${ui.ocup ? 'disabled' : ''}>Sim, é a mesma pessoa</button><button class="b" data-a="donoNao">Não, são duas pessoas</button></div></div>` : ''; };
function ligaDono(id) { const a = apBase(), p = S.pess.find(x => x.id === id); a.pid = p ? id : ''; if (!p) return; p.tipo = 'socio'; p.horas = S.limite; p.dias = 5; p.modo = 'auto'; p.turno = null; }
const problema = i => `<li><span><b>${esc(i.p.nome)}</b>${i.w != null ? `, ${i.d != null ? DIAL[i.d].toLowerCase() : 'semana inteira'}${cfg().semanas > 1 ? ` (semana ${i.w + 1})` : ''}` : ''}: ${esc(i.msg)}.</span>${i.d != null ? `<button class="b" data-a="cel" data-i="${i.id}" data-d="${i.d}" data-w="${i.w}">Ajustar</button>` : ''}</li>`;

function resultado(a, r, tem) {
  if (r.n == null) return `<p class="nota olho">Nem com ${r.piso + 10} pessoas em jornada cheia o app cobriu tudo. Confira se os horários estão certos ou divida esta área em duas.</p>`;
  const bt = (n, k, t) => `<button class="b" data-a="criar" data-i="${a.id}" data-n="${n}" data-k="${k}">${t}</button>`;
  return `<div class="nota gr"><p><b>${pl(r.n, 'pessoa', 'pessoas')} em jornada de ${S.limite}h</b> ${r.n > 1 ? 'cobrem' : 'cobre'} todos os horários, com intervalos e folgas.${r.n > r.conta ? ` A divisão simples daria ${r.conta}, mas deixaria buracos no intervalo, na abertura, no fechamento ou nas folgas.` : ''}</p>
${r.semDom && r.semDom < r.n ? `<p><b>O domingo pesa:</b> como cada pessoa trabalha um domingo e folga no outro, a equipe do domingo conta em dobro. Fechando aos domingos, seriam ${r.semDom}.</p>` : ''}
${r.mix ? `<p><b>Outra opção:</b> ${r.mix.cheios ? pl(r.mix.cheios, 'pessoa', 'pessoas') + ` de ${S.limite}h mais ` : ''}${pl(r.mix.parciais, 'pessoa', 'pessoas')} em tempo parcial de 25h. São ${r.mix.horas}h contratadas por semana, contra ${r.n * S.limite}h. Vale para contratos novos; não converta quem já trabalha em jornada cheia.</p>` : ''}
<p class="sub">${tem ? `Você já tem ${pl(tem, 'pessoa cadastrada', 'pessoas cadastradas')} aqui.` : 'Ninguém cadastrado ainda.'} É o menor número que o app conseguiu fechar nos testes, sem contar férias e faltas.</p>
<div class="lin">${bt(r.n, 0, `Completar com ${r.n} de ${S.limite}h`)}${r.mix ? bt(r.mix.cheios, r.mix.parciais, `Completar com ${r.mix.cheios} + ${r.mix.parciais} parciais`) : ''}</div></div>`;
}
function cartao(p) {
  const at = `data-i="${p.id}"`, semH = !completo() && p.tipo !== 'socio' && !S.escala[p.id], ruim = p.turno && !valido(p.turno) && (p.modo === 'fixo' || !completo()), t = p.modo === 'fixo' && p.turno;
  const ch = (i, x, c = '') => `<span class="pchip${c ? ' ' + c : ''}">${ic(i)}${x}</span>`;
  const chips = [ch('i-contrato', TIPOS[p.tipo]), p.tipo === 'socio' ? '' : ch('i-relogio', `${dec(p.horas)}h por semana <span class="sub">(${dec(p.horas * 5)}h na folha)</span>`),
    t ? ch('i-escala', `${relogio(t.in)} às ${relogio(t.out)}`) : ch('i-escala', p.tipo === 'socio' ? 'O tempo todo em que a casa abre' : completo() ? 'O app sugere o horário' : 'Horário ainda não informado', p.tipo !== 'socio' && !completo() ? 'falta' : ''),
    t && t.bs != null ? ch('i-pausa', `Intervalo ${relogio(t.bs)} às ${relogio(t.be)}`) : '', p.naoTrabalha.length ? ch('i-folga', (completo() ? 'Não pode: ' : 'Folga: ') + p.naoTrabalha.map(d => DIAS[d]).join(', ')) : ''].join('');
  return `<div class="pes" id="pc${p.id}">${av(p.nome)}<div class="pes-info"><span class="pes-tit"><b class="pes-nome">${esc(p.nome) || '<span class="sub">Sem nome</span>'}</b>${ruim ? ` <span class="tag erro">${ic('i-alerta')}Horário com erro</span>` : semH ? ` <span class="tag falta">${ic('i-alerta')}Falta lançar o horário</span>` : ''}</span><div class="pchips">${chips}</div></div><button class="b" id="ed${p.id}" data-a="abrePes" ${at} aria-haspopup="dialog">Editar</button></div>`;
}
// edição da pessoa numa janela (no celular, folha que sobe de baixo); os campos e as regras são os mesmos de antes
function janelaPes(p) {
  const alvo = Motor.alvoDia(p), c = p.turno && Motor.conta(p.turno), at = `data-i="${p.id}"`, ruim = p.turno && !valido(p.turno) && (p.modo === 'fixo' || !completo()), a = S.areas.find(x => x.id === p.area);
  const sec = (i, t, h) => `<section class="sec-pes"><h3>${ic(i)}${t}</h3>${h}</section>`;
  return `<dialog id="dlgPes" class="folha" aria-labelledby="dlgPesT"><div class="folha-cab">${av(p.nome, 'g')}<div><h2 id="dlgPesT">${esc(p.nome) || 'Nova pessoa'}</h2><span class="sub">${icA(a)}${p.nome ? esc(a?.nome || '') : `Nova pessoa em ${esc(a?.nome || '')}: digite o nome`}</span></div><button class="fecha-x" data-a="pesCancela" ${at} aria-label="Fechar sem salvar">${ic('i-x')}</button></div><div class="folha-corpo">
${sec('i-pessoa', 'Dados', `<div class="gr c2"><label>Nome<input id="pn${p.id}" value="${esc(p.nome)}" placeholder="Ex.: Ana" data-c="p.nome" ${at} ${ui.pesNova ? 'autofocus' : ''}></label><label>Área<select id="pa${p.id}" data-c="p.area" data-ic="area" data-ui="lista" ${at}>${S.areas.map(x => `<option value="${x.id}" ${x.id === p.area ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select></label></div>`)}
${sec('i-contrato', 'Contrato e horas', `<div class="gr c2"><label>Contrato<select id="pt${p.id}" data-c="p.tipo" data-ui="lista" ${at}>${Object.entries(TIPOS).map(([k, v]) => `<option value="${k}" ${k === p.tipo ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
${p.tipo === 'parcial' || p.tipo === 'especial' ? `<label>Horas por semana<input type="number" min="4" max="${p.tipo === 'parcial' ? 30 : S.limite}" id="ph${p.id}" value="${p.horas}" data-c="p.horas" ${at}></label><label>Dias por semana<input type="number" min="1" max="5" id="pd${p.id}" value="${p.dias}" data-c="p.dias" ${at}></label>` : ''}</div>
${p.tipo === 'parcial' ? '<p class="sub">Tempo parcial vai até 30h por semana, sem hora suplementar.</p>' : p.tipo === 'especial' ? '<p class="sub">Para categorias com limite próprio: fisioterapeuta, 30h; técnico em radiologia, 24h; ou o que a convenção definir.</p>' : p.tipo === 'socio' ? '<p class="sub">Sócio não tem limite de horas, folga nem intervalo obrigatórios. O app só tira dele o que você marcar aqui.</p>' : `<p class="sub">${dec(p.horas)}h por semana (${dec(p.horas * 5)}h na folha).</p>`}`)}
${sec('i-relogio', 'Horário', `<div class="seg" role="group" aria-label="Horário de trabalho"${completo() || p.tipo === 'socio' ? '' : ' hidden style="display:none"'}><button aria-pressed="${p.modo === 'auto'}" data-a="modo" data-v="auto" ${at}>${p.tipo === 'socio' ? 'O tempo todo em que abre' : 'O app sugere o horário'}</button><button aria-pressed="${p.modo === 'fixo'}" data-a="modo" data-v="fixo" ${at}>Eu defino o horário</button></div>
${p.modo === 'fixo' || !completo() && p.tipo !== 'socio' ? `<div class="gr c2">${[['in', 'Entrada'], ['bs', p.tipo === 'socio' ? 'Sai para o intervalo (opcional)' : 'Sai para o intervalo'], ['be', p.tipo === 'socio' ? 'Volta do intervalo (opcional)' : 'Volta do intervalo'], ['out', 'Saída']].map(([k, r]) => hora('t' + k + p.id, p.turno?.[k], r, `data-c="t.${k}" ${at}`)).join('')}</div>
${ruim ? '<p class="campo-msg erro">A saída precisa ser depois da entrada, e o intervalo fica entre as duas.</p>' : ''}<div class="lin">${p.tipo === 'socio' ? '' : `<button class="b" data-a="fecha" ${at}>Ajustar a saída para ${hm(alvo)}</button>`}${c ? `<span class="sub">${hm(c.computado)} por dia${c.noturno ? `, com hora noturna reduzida (${hm(c.relogio)} no relógio)` : ''}</span>` : ''}</div>` : `<p class="sub">${p.tipo === 'socio' ? 'Fica o tempo todo em que a casa abre.' : 'O app escolhe a entrada, a saída e o intervalo quando montar a escala.'}</p>`}`)}
${sec('i-folga', p.tipo === 'socio' ? 'Dias em que não trabalha' : completo() ? 'Dias em que não pode trabalhar' : 'Dias de folga', `<p class="sub">${p.tipo === 'socio' ? 'Sem marcar nada, o app conta com o dono em todos os dias abertos.' : completo() ? 'Marque só se a pessoa não puder mesmo trabalhar nesses dias.' : 'Marque pelo menos dois, contando os dias em que a casa fecha.'}</p>${chipsDias(p.naoTrabalha, `data-a="nao" ${at}`, cfg().aberto)}`)}
${completo() ? '' : `<div class="lin"><button class="b p" data-a="lancar" ${at} ${p.turno ? valido(p.turno) ? '' : 'disabled' : p.tipo === 'socio' ? '' : 'disabled'}>Lançar na escala</button></div>${aviso()}`}</div>
<div class="folha-pe"><button class="b l rem" data-a="apagarPes" ${at}>Remover</button><span class="esp"></span><button class="b" data-a="pesCancela" ${at}>Cancelar</button><button class="b p" data-a="pesSalva" ${at}>Salvar</button></div></dialog>`;
}
function listaApoio(C) {
  if (!C.blocos.length) return ''; const W = cfg().semanas, l = [[true, nomeDono()], ...S.pess.map(p => [p.id, p.nome])].map(([q, n]) => [n, guia.linhasApoio(S, C.blocos, W, q)]).filter(x => x[1].length);
  return `<div class="gr"><h2>Quem cobre intervalos e folgas</h2>${C.total ? `<p class="sub">${esc(donoP()?.nome || 'O dono')} cobre ${hm(C.total)} por semana.</p>` : ''}<ul class="lst">${l.map(([n, x]) => x.map(i => `<li><span><b>${esc(n)}, ${esc(i.dias.toLowerCase())}${W > 1 ? ` (semana ${i.w + 1})` : ''}</b><br>${i.itens.map(esc).join('<br>')}</span></li>`).join('')).join('')}</ul></div>`;
}
function linhaDoDia(areas, L, blocos) {
  const w = ui.sem, d = ui.dia, esc1 = escalaAtual(), ts = S.pess.map(p => esc1[p.id][w][d]).filter(Boolean), jan = S.areas.map(a => Motor.janela(Motor.necessidade(a, cfg().aberto)[d])).filter(Boolean);
  if (!jan.length) return '';
  const lo = Math.floor(Math.min(...ts.map(t => t.in), ...jan.map(j => j[0])) / 60) * 60, hi = Math.ceil(Math.max(...ts.map(t => t.out), ...jan.map(j => j[1])) / 60) * 60, X = m => ((m - lo) / (hi - lo) * 100).toFixed(2), passo = hi - lo > 840 ? 180 : 120;
  const marcas = []; for (let m = lo; m < hi; m += passo) marcas.push(`<i style="left:${X(m)}%">${Math.floor(m / 60) % 24}h</i>`);
  const eixo = `<div class="ln" aria-hidden="true"><span></span><div class="tr eixo">${marcas.join('')}</div></div>`;
  return `<div class="gr" id="dia"><h2>${DIAL[d]}, hora a hora</h2>${(() => { const ab = S.horas.map((h, i) => h.ab ? i : -1).filter(i => i >= 0), k = ab.indexOf(d), a = ab[k - 1], b = ab[k + 1]; return navPer('dia', a, DIAL[d], b, a == null ? 'Dia anterior' : DIAL[a], b == null ? 'Próximo dia' : DIAL[b]); })()}
<p class="sub">Os números mostram quantas pessoas estão trabalhando, já sem quem está no intervalo. Em vermelho, menos do que você pediu.</p>
${areas.filter(a => L.some(x => x.a.id === a.id)).map(a => { const cb = L.find(x => x.a.id === a.id).cob[w][d], bl = []; let i0 = lo;
    for (let m = lo + 1; m <= hi; m++) if (m === hi || cb.tem[m] !== cb.tem[m - 1] || cb.need[m] !== cb.need[m - 1]) { bl.push([i0, m, cb.tem[i0], cb.need[i0]]); i0 = m; }
    return `<div class="gt"><h3>${esc(a.nome)}</h3>${eixo}${a.px?.some(p => p.dias.includes(d)) ? `<div class="ln"><span>Pico</span><div class="tr" style="height:12px">${a.px.filter(p => p.dias.includes(d)).map(p => { const x = Math.max(lo, p.de), y = Math.min(hi, p.ate <= p.de ? p.ate + 1440 : p.ate); return y > x ? `<i style="left:${X(x)}%;width:${X(lo + y - x)}%;background:var(--ouro);border-radius:3px" title="Pico das ${relogio(p.de)} às ${relogio(p.ate)}"></i>` : ''; }).join('')}</div></div>` : ''}<div class="ln"><span>No posto</span><div class="tr cb">${bl.map(([x, y, t, n]) => `<i class="${t < n ? 'k' : !n && !t ? 'z' : ''}" style="left:${X(x)}%;width:${X(lo + y - x)}%" title="${relogio(x)} às ${relogio(y)}: ${t} de ${n}">${(n || t) && (y - x) / (hi - lo) > .035 ? t : ''}</i>`).join('')}</div></div>
${daArea(a.id).map(p => { const t = esc1[p.id][w][d]; return t ? `<div class="ln"><span>${esc(p.nome)}</span><div class="tr">${Motor.segs(t).map(([x, y]) => `<button class="bar ${t.in >= 720 ? 'n' : ''}" style="left:${X(x)}%;width:${X(lo + y - x)}%" data-a="cel" data-i="${p.id}" data-d="${d}" aria-label="${esc(p.nome)}: ${faixaTxt(t)}"></button>`).join('')}</div></div>` : ''; }).join('')}${[...new Set(blocos.filter(b => b.w === w && b.d === d && b.area === a.id).map(b => b.dono ? '' : b.id))].map(q => `<div class="ln"><span>${q ? esc(S.pess.find(p => p.id === q).nome) : esc(nomeDono())} cobre</span><div class="tr">${blocos.filter(b => b.w === w && b.d === d && b.area === a.id && (b.dono ? '' : b.id) === q).map(b => `<i class="bar d" style="left:${X(b.a)}%;width:${X(lo + b.b - b.a)}%"></i>`).join('')}</div></div>`).join('')}</div>`; }).join('')}</div>`;
}

/* ---------- janela de edição de um dia ---------- */
let ed = null;
function abreCel(id, d, w) {
  const p = S.pess.find(x => x.id === id); if (p === donoP()) { ui.msg = `${p.nome} é o dono: fica disponível o dia todo e cobre onde falta. Para mudar os dias, vá à etapa Equipe.`; return render(); } ed = { p, d, w, t: semanasDe(p)[w][d] };
  const base = ed.t || p.turno || semanasDe(p).flat().find(Boolean) || Motor.turnoDaEntrada(S.horas[d].ab ? S.horas[d].de : 480, Motor.alvoDia(p), Motor.pausaLegal(Motor.alvoDia(p)), 240);
  ed.x = { ...base }; ed.trab = !!ed.t; desenhaCel(); $('dlg').showModal();
}
function desenhaCel() {
  const { p, d, w, x, trab } = ed, W = cfg().semanas;
  $('dlg').innerHTML = `<form method="dialog"><h2>${esc(p.nome)}</h2><p class="sub">${DIAL[d]}${W > 1 ? `, semana ${w + 1}` : ''}</p><div class="seg" role="group" aria-label="Neste dia"><button type="button" aria-pressed="${trab}" data-e="t">Trabalha</button><button type="button" aria-pressed="${!trab}" data-e="f">Folga</button></div>
${trab ? `<div class="h4">${[['in', 'Entrada'], ['bs', 'Sai para o intervalo'], ['be', 'Volta do intervalo'], ['out', 'Saída']].map(([k, r]) => hora('e' + k, x[k], r, `data-t="${k}"`)).join('')}</div>${p.tipo === 'socio' ? '' : `<button type="button" class="b" data-e="fechar">Ajustar a saída para ${hm(Motor.alvoDia(p))}</button>`}` : ''}<div id="vivo" class="gr"></div>
<label>Aplicar em<select id="onde"><option value="1">Só neste dia</option>${W > 1 ? `<option value="2">${DIAL[d]} das duas semanas</option>` : ''}${trab ? '<option value="3">Todos os dias em que trabalha</option>' : ''}</select></label>
<div class="lin"><button class="b p" value="ok">Salvar</button><button class="b" value="nao">Cancelar</button></div></form>`; vivo();
}
const valido = t => t.in != null && t.out != null && t.out > t.in && (t.bs == null && t.be == null || t.bs > t.in && t.be > t.bs && t.out > t.be);
function depois(t) { // horários que viram a noite
  for (const [a, b] of [['in', 'bs'], ['bs', 'be'], ['be', 'out'], ['in', 'out']]) if (t[a] != null && t[b] != null) { t[b] %= 1440; while (t[b] <= t[a]) t[b] += 1440; } return t; }
function aplica(onde) { const s = clone(semanasDe(ed.p)), v = ed.trab ? { in: ed.x.in, out: ed.x.out, bs: ed.x.bs ?? null, be: ed.x.be ?? null } : null;
  if (onde === '2') s.forEach(k => k[ed.d] = clone(v)); else { if (onde === '3') s.forEach(k => k.forEach((t, i) => { if (t) k[i] = clone(v); })); s[ed.w][ed.d] = v; } return s; }
function vivo() { const el = $('vivo'); if (!el) return; if (ed.trab && !valido(ed.x)) { el.innerHTML = '<p class="nota olho">Confira os horários: a saída vem depois da entrada, e o intervalo fica entre os dois.</p>'; return; }
  const s = aplica($('onde')?.value || '1'), r = Motor.regras(ed.p, s, cfg()), n = r.itens.filter(i => i.nivel !== 'info' && (i.w == null || i.w === ed.w) && (i.d == null || i.d === ed.d)), c = ed.trab && Motor.conta(ed.x);
  el.innerHTML = `<p>${c ? `<b>${hm(c.computado)}</b> neste dia. ` : ''}<b>${hm(r.totais[ed.w])}</b> na semana.</p>` + n.map(i => `<p class="nota ${i.nivel === 'erro' ? 'mal' : 'olho'}">${esc(i.msg)}.</p>`).join(''); }
$('dlg').addEventListener('click', e => { const b = e.target.closest('[data-e]'); if (!b || !ed) return; const k = b.dataset.e;
  if (k === 't') ed.trab = true; if (k === 'f') ed.trab = false; if (k === 'fechar') ed.x = fechar(ed.x, ed.p); desenhaCel(); });
$('dlg').addEventListener('input', e => { if (!ed) return; const k = e.target.dataset.t; if (k) { ed.x[k] = min(e.target.value); depois(ed.x); } vivo(); });
$('dlg').addEventListener('submit', e => { if (e.submitter?.value === 'sim') { const f = ed; ed = null; $('dlg').close(); e.preventDefault(); return f.fn(); }
  if (!ed?.p) return; if (e.submitter?.value === 'ok') { if (ed.trab && !valido(ed.x)) { e.preventDefault(); return vivo(); } const s = aplica($('onde').value), id = ed.p.id; muda(() => { S.escala[id] = s; }); } ed = null; });
function pergunta(tit, txt, sim, fn) { ed = { fn }; $('dlg').innerHTML = `<form method="dialog"><h2>${tit}</h2><p>${txt}</p><div class="lin"><button class="b p" value="sim">${sim}</button><button class="b" value="nao">Cancelar</button></div></form>`; $('dlg').showModal(); }
// de onde vêm as pausas que o app põe sozinho (só empregado; sócio não tem pausa obrigatória)
function pausas() { let c = false, l = false; for (const p of S.pess) if (p.tipo !== 'socio' && p !== donoP()) for (const s of semanasDe(p)) for (const t of s) if (t?.bs != null) { const h = Motor.conta(t).real ?? (t.out - t.in - (t.be - t.bs)); if (h > 360) l = true; else if (h > 240) c = true; } return { c, l }; }
const textoPausa = () => { const { c, l } = pausas(), x = [c && '15 minutos em jornada acima de 4 e até 6 horas', l && '1 hora em jornada acima de 6 horas'].filter(Boolean); return x.length ? `Pausas obrigatórias dos empregados: ${x.join(' e ')} (CLT, art. 71). A pausa não conta como hora trabalhada.` : ''; };
const notaPausa = () => { const t = textoPausa(); return t ? `<p class="sub">${t}</p>` : ''; };
function fechar(t, p) { const alvo = Motor.alvoDia(p), ini = t?.in ?? 480, tem = t?.bs != null && t?.be != null, ps = tem ? t.be - t.bs : Motor.pausaLegal(alvo); return Motor.turnoDaEntrada(ini, alvo, ps, tem ? t.bs - ini : alvo > 360 ? 240 : 120); }

/* ---------- caminho guiado ---------- */
const guia = Guia({ esc, hm, DIAS, DIAL, uid, min, relogio, pl, novo, pessoa, frases, S: () => S, cfg, semanas: semanasDe, donoP, cobertura, selo, completo, semDono: () => cobertura(true).L, aviso, ocupado: () => !!ui.ocup, render: () => render(), ir: h => ir(h), foto: () => guarda(),
  pergunta: (...a) => pergunta(...a), diz(t) { ui.msg = t; render(); }, texto(tit, sim, fn) { ed = { fn: () => fn(($('dv')?.value || '').trim()) }; $('dlg').innerHTML = `<form method="dialog"><h2>${tit}</h2><input id="dv" aria-label="${tit}" maxlength="40"><div class="lin"><button class="b p" value="sim">${sim}</button><button class="b" value="nao">Cancelar</button></div></form>`; $('dlg').showModal(); },
  aplicar(n) { const vai = async () => { muda(() => { S = n; }, { desenha: false }); await montar(); ir('pronta'); scrollTo(0, 0); }; S.exemplo || S.guia || !S.pess.length ? vai() : pergunta('Trocar a escala atual?', 'A escala que você montou nos detalhes sai da tela. Dá para voltar em Desfazer.', 'Trocar', vai); } });
Object.assign(telas, guia.telas);
{ const ini = telas.inicio; telas.inicio = () => `<div class="boas"><div class="selo-logo"><img src="../img/apice-marca.png" alt="Ápice Consultoria"></div><span class="eyebrow">Acabou a 6×1. E agora?</span></div>${ini()}<div class="autor"><img src="../img/flavio.jpg" alt=""><span><b>Método Flávio Santos</b>Ápice Consultoria · seus dados ficam só neste aparelho</span></div>`; }
const mes = Mes({ legenda: o => legenda(o), icA: n => ic(icArea(n), 'ia'), calc, completo, selo, ocupa: (t, f) => ocupado(t, f),  esc, hm, relogio, uid, pl, DIAL, min, S: () => S, cfg, semanas: semanasDe, apoio, donoP, pessOp, areasOp, aviso, ocupado: () => !!ui.ocup, muda: f => muda(f), render: () => render(), depois: t => depois(t), valido: t => valido(t), diz(t) { ui.msg = t; render(); }, dialogo(html, fn) { ed = { fn }; $('dlg').innerHTML = html; $('dlg').showModal(); }, copia: (b, n, t) => copia(b, n, t),
  gera(nome, fn) { ocupado('Gerando o PDF…', async () => { const blob = await fn(); await baixar(`${nome}-${arqNome()}.pdf`, blob); }); } });
telas.mes = mes.tela;
const apBase = () => S.apoio || (S.apoio = { dono: false, dias: [], areas: [], ajuda: [] });

/* ---------- ações ---------- */
const acao = { ...guia.acao, ...mes.acao,
  irEscala() { ir('escala'); }, sair() { Ponte.manda('sair'); },
  seguir(b) { const m = motivoP(rota()); if (m) { atualizaBarra(); return; } ir(b.dataset.v); },
  vaiFalta(b) { const h = b.dataset.v; ui.alvo = b.dataset.alvo || (b.dataset.i ? 'pc' + b.dataset.i : null); if (/^ar/.test(ui.alvo || '')) ui.aba = ui.alvo.slice(2); if (b.dataset.i) ui.pes = b.dataset.i; if (rota() === h) { render(); vaiAlvo(); } else location.hash = h; },
  lancar(b) { const p = pes(b), W = cfg().semanas, jd = Motor.necessidade(S.areas.find(a => a.id === p.area), cfg().aberto).map(Motor.janela), so = p.tipo === 'socio' && !(p.modo === 'fixo' && p.turno); muda(() => { if (!so) p.modo = 'fixo'; S.escala[p.id] = Array.from({ length: W }, () => S.horas.map((h, d) => !h.ab || p.naoTrabalha.includes(d) ? null : so ? jd[d] && { in: jd[d][0], out: jd[d][1], bs: null, be: null } : clone(p.turno))); }, { desenha: false }); const e = Motor.regras(p, semanasDe(p), cfg()).itens.filter(i => i.nivel === 'erro').map(i => i.msg); ui.msg = `${p.nome}: horário lançado na escala.` + (e.length ? ` Atenção: ${[...new Set(e)].join('; ')}.` : ''); render(); },
  apDia(b) { muda(() => liga(apBase().dias, +b.dataset.d), { velha: true }); }, apArea(b) { muda(() => liga(apBase().areas, b.dataset.i), { velha: true }); }, apAjuda(b) { muda(() => liga(apBase().ajuda, b.dataset.i), { velha: true }); },
  desfazer() { if (hist.length) { S = JSON.parse(hist.pop()); guarda(); render(); } },
  zerar() { pergunta('Começar do zero?', 'Os dados que estão na tela saem. Dá para voltar em Desfazer.', 'Começar', () => { muda(() => { S = novo('restaurante'); }, { desenha: false }); ir('negocio'); }); },
  exemplo() { pergunta('Abrir o exemplo?', 'Ele entra no lugar dos dados que estão na tela. Dá para voltar em Desfazer.', 'Abrir', () => { muda(() => { S = clone(Exemplo); }, { desenha: false }); ir('negocio'); }); },
  salvarArq() { baixar(`escala-${arqNome()}.json`, new Blob([JSON.stringify(S)], { type: 'application/json' })); }, abrirArq() { $('arq').click(); },
  limite(b) { const v = +b.dataset.v; muda(() => { S.pess.forEach(p => { if (p.tipo === 'clt') p.horas = v; else if (p.tipo === 'especial') p.horas = Math.min(p.horas, v); }); S.limite = v; }, { velha: true }); },
  testarTudo() { testar(S.areas.map(a => a.id)); }, testar(b) { testar([b.dataset.i]); }, montar, async montarIr() { ir('escala'); await montar(); },
  novoPico(b) { const [de, ate] = b.dataset.v.split('-').map(Number); muda(() => { const fe = h => h.ate <= h.de ? h.ate + 1440 : h.ate; (S.picos = S.picos || []).push({ id: uid(), de, ate, dias: S.horas.map((h, d) => h.ab && Math.min(ate, fe(h)) - Math.max(de, h.de) >= 30 ? d : -1).filter(d => d >= 0) }); }, { velha: true }); },
  apagarPico(b) { muda(() => { S.picos = S.picos.filter(p => p.id !== b.dataset.f); }, { velha: true }); }, picoDia(b) { muda(() => liga(S.picos.find(p => p.id === b.dataset.f).dias, +b.dataset.d), { velha: true }); },
  modoArea(b) { muda(() => { const a = area(b); if (b.dataset.v === 'det') a.det = true; else delete a.det; }, { velha: true }); },
  novaArea() { muda(() => { const d = S.horas.findIndex(h => h.ab), h = S.horas[Math.max(0, d)]; S.areas.push({ id: ui.aba = uid(), nome: 'Nova área', faixas: [{ id: uid(), dias: S.horas.map((x, i) => x.ab ? i : -1).filter(i => i >= 0), de: h.de, ate: h.ate, qtd: 1 }] }); }, { velha: true }); },
  apagarArea(b) { const a = S.areas.find(x => x.id === b.dataset.i), n = daArea(a.id).length; if (S.areas.length < 2) { ui.msg = 'A escala precisa de pelo menos uma área.'; return render(); } const f = () => muda(() => { S.areas = S.areas.filter(x => x !== a); S.pess = S.pess.filter(p => p.area !== a.id); if (S.apoio) for (const k of ['areas', 'ajuda']) S.apoio[k] = S.apoio[k].filter(x => x !== a.id); if (ui.area === a.id) ui.area = 'todas'; if (ui.aba === a.id) ui.aba = null; }, { velha: true }); n ? pergunta(`Remover ${esc(a.nome)}?`, `${pl(n, 'pessoa sai', 'pessoas saem')} da escala junto com a área.`, 'Remover', f) : f(); },
  novaFaixa(b) { muda(() => { const a = area(b), f = a.faixas, u = f.at(-1);
    if (a.fora != null) return f.push({ id: uid(), dias: u ? [...u.dias] : S.horas.map((x, i) => x.ab ? i : -1).filter(i => i >= 0), de: u ? u.ate : 480, ate: u ? (u.ate + 120) % 1440 : 1080, qtd: 1 });
    // grade: nova linha depois da última, nos dias abertos, com a quantidade escolhida
    const fim = Math.max(0, ...f.map(x => x.de + durF(x.de, x.ate))); let de = f.length && fim <= 1320 ? fim : 480; while (f.some(x => x.de === de)) de += 30;
    f.push({ id: uid(), dias: S.horas.map((x, i) => x.ab ? i : -1).filter(i => i >= 0), de: de % 1440, ate: (de + 120) % 1440, qtd: ui.q > 0 ? ui.q : 1 }); }, { velha: true }); },
  pinta(b) { if (Date.now() - pintou < 500) return; const a = area(b), [de, ate] = b.dataset.r.split('-').map(Number); muda(() => pintaCel(a, de, ate, +b.dataset.d, ui.q), { velha: true }); },
  qtd(b) { ui.q = +b.dataset.v; render(); if (ui.q >= 5) $('qmais')?.focus(); },
  apagarLinha(b) { const [de, ate] = b.dataset.r.split('-').map(Number); muda(() => { const a = area(b); a.faixas = a.faixas.filter(f => !(f.de === de && f.ate === ate)); }, { velha: true }); },
  replicar(b) { const a = area(b), v = b.dataset.v, ab = cfg().aberto, src = ab.findIndex(Boolean);
    muda(() => { if (v.startsWith('area:')) { const t = S.areas.find(x => x.id === v.slice(5)); t.faixas = a.faixas.map(f => ({ ...clone(f), id: uid() })); if (a.fora == null) delete t.fora; ui.msg = `Horários copiados para ${t.nome}.`; return; }
      const alvo = [0, 1, 2, 3, 4, 5, 6].filter(d => d !== src && ab[d] && (v === 'todos' || d <= 4));
      for (const [de, ate] of linhas(a)) { const q = celula(a, de, ate, src); for (const d of alvo) pintaCel(a, de, ate, d, q); } }, { velha: true }); },
  apagarFaixa(b) { muda(() => { const a = area(b); a.faixas = a.faixas.filter(f => f.id !== b.dataset.f); }, { velha: true }); },
  faixaDia(b) { muda(() => liga(faixa(b).dias, +b.dataset.d), { velha: true }); },
  criar(b) { const a = area(b), n = +b.dataset.n, k = +b.dataset.k, eq = daArea(a.id), ch = eq.filter(p => p.tipo !== 'parcial').length, pa = eq.length - ch; const f1 = Math.max(0, n - ch), f2 = Math.max(0, k - pa);
    muda(() => { let i = eq.length; for (let x = 0; x < f1; x++) S.pess.push(pessoa(a.id, `${a.nome} ${++i}`)); for (let x = 0; x < f2; x++) S.pess.push(pessoa(a.id, `${a.nome} ${++i}`, { tipo: 'parcial', horas: 25 })); }, { velha: true, desenha: false });
    ui.msg = f1 + f2 ? `${a.nome}: ${pl(f1 + f2, 'pessoa adicionada', 'pessoas adicionadas')}. Troque os nomes na etapa Equipe.` : `${a.nome} já tem gente suficiente cadastrada.`; render(); },
  novaPes(b) { const p = pessoa(b.dataset.i, ''); ui.pesSnap = { S: JSON.stringify(S), h: hist.length }; ui.pesNome = `${area(b).nome} ${daArea(b.dataset.i).length + 1}`; ui.pes = p.id; ui.pesNova = true; ui.foco = 'np' + b.dataset.i; muda(() => S.pess.push(p), { velha: true }); },
  abrePes(b) { ui.pesSnap = { S: JSON.stringify(S), h: hist.length }; ui.pes = b.dataset.i; ui.pesNova = false; ui.foco = 'ed' + b.dataset.i; render(); },
  pesSalva(b) { const p = pes(b); ui.foco = 'ed' + p.id; ui.pes = ui.pesSnap = null; ui.pesNova = false; if (!p.nome.trim()) muda(() => { p.nome = ui.pesNome || 'Funcionário'; }); else render(); },
  pesCancela() { document.activeElement?.blur(); const sn = ui.pesSnap; ui.pes = ui.pesSnap = null; ui.pesNova = false; if (sn) { S = JSON.parse(sn.S); hist.length = sn.h; guarda(); } if (ui.foco && !$(ui.foco)) ui.foco = null; render(); },
  async donoSim(b) { muda(() => ligaDono(b.dataset.i), { velha: true, desenha: !completo() }); if (completo()) await montar(); }, donoNao() { muda(() => ligaDono('')); },
  apagarPes(b) { const pa = pes(b)?.area; if (ui.pes === b.dataset.i) { ui.pes = ui.pesSnap = null; ui.foco = 'np' + pa; } muda(() => { if (S.apoio?.pid === b.dataset.i) delete S.apoio.pid; S.pess = S.pess.filter(p => p.id !== b.dataset.i); delete S.escala[b.dataset.i]; }, { velha: true }); },
  modo(b) { muda(() => { const p = pes(b); p.modo = b.dataset.v; if (p.modo === 'fixo' && !p.turno && p.tipo === 'socio') { const j = Motor.necessidade(S.areas.find(a => a.id === p.area), cfg().aberto).map(Motor.janela).filter(Boolean); p.turno = { in: j.length ? Math.min(...j.map(x => x[0])) : 480, out: j.length ? Math.max(...j.map(x => x[1])) : 1080, bs: null, be: null }; } if (p.modo === 'fixo' && !p.turno) p.turno = clone(semanasDe(p).flat().find(Boolean) || fechar({ in: Math.min(...(area({ dataset: { i: p.area } })?.faixas.map(f => f.de) || [480])) }, p)); }, { velha: true }); },
  fecha(b) { muda(() => { const p = pes(b); p.turno = fechar(p.turno, p); }, { velha: true }); }, nao(b) { muda(() => liga(pes(b).naoTrabalha, +b.dataset.d), { velha: true }); },
  sem(b) { ui.sem = +b.dataset.v; render(); }, fa(b) { ui.area = b.dataset.v; render(); }, dia(b) { ui.dia = +b.dataset.v; render(); },
  verDia(b) { ui.sem = +b.dataset.v; ui.dia = +b.dataset.d; render(); $('dia')?.scrollIntoView(); }, cel(b) { abreCel(b.dataset.i, +b.dataset.d, b.dataset.w != null ? +b.dataset.w : ui.sem); },
  reforco(b) { const c = cfg(), x = lacunas().find(l => l.a.id === b.dataset.i), r = Motor.reforco(x.a, c, x); if (!r) return;
    const p = pessoa(x.a.id, `Reforço ${x.a.nome}`, { tipo: 'parcial', horas: Math.round(r.horas * 10) / 10, dias: r.dias.length, modo: 'fixo', turno: r.t, naoTrabalha: [0, 1, 2, 3, 4, 5, 6].filter(d => !r.dias.includes(d)) });
    muda(() => { S.pess.push(p); S.escala[p.id] = Array.from({ length: c.semanas }, (_, w) => Array.from({ length: 7 }, (_, d) => r.dias.includes(d) && (d < 6 || w === r.domW) ? clone(r.t) : null)); }); },
  copiar(b) { const p = pes(b); copia(b, p.nome, Relatorio.texto(S, p, semanasDe(p), cfg())); },
  pdf() { ocupado('Gerando o PDF…', async () => { const C = cobertura(), L = C.L; const blob = await Relatorio.pdf({ S, C, pausa: textoPausa(), pico: S.picos?.length ? `Horário de pico: ${picoTxt()}. ${S.areas.filter(a => a.fora != null && L.some(x => x.a.id === a.id)).map(a => `${a.nome}: ${pl(a.cheio, 'pessoa', 'pessoas')} no pico e pelo menos ${a.fora} no resto do dia`).join('. ')}.` : '', dono: donoP(), apoio: q => guia.linhasApoio(S, C.blocos, cfg().semanas, q), cfg: cfg(), L, frases: frases(L), R: conferencia(), semanas: Object.fromEntries(S.pess.map(p => [p.id, semanasDe(p)])), segmento: segNome() }); await baixar(`escala-${arqNome()}.pdf`, blob); }); }
};
function copia(b, nome, txt) { navigator.clipboard.writeText(txt).then(() => { const t = b.innerHTML; b.innerHTML = ic('i-ok', 'ib') + 'Copiado'; b.classList.add('feito'); setTimeout(() => { b.innerHTML = t; b.classList.remove('feito'); }, 1800); }, () => { ed = { fn() {} }; $('dlg').innerHTML = `<form method="dialog"><h2>${esc(nome)}</h2><p style="white-space:pre-wrap;user-select:all">${esc(txt)}</p><button class="b p">Fechar</button></form>`; $('dlg').showModal(); }); }
const area = b => S.areas.find(a => a.id === b.dataset.i), faixa = b => area(b).faixas.find(f => f.id === b.dataset.f), pes = b => S.pess.find(p => p.id === b.dataset.i);
const liga = (l, d) => { const i = l.indexOf(d); i < 0 ? l.push(d) : l.splice(i, 1); l.sort(); };
const arqNome = () => (S.neg.nome || 'negocio').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'negocio';
async function baixar(filename, data) { const a = document.createElement('a'), u = URL.createObjectURL(data); a.href = u; a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }

/* ---------- eventos ---------- */
let tR;
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; clearTimeout(tR); if (b.dataset.a === 'jaComprei') return jaComprei(); if (b.dataset.a === 'plano') return b.dataset.v === 'completo' && ACESSO.comprado() !== 'completo' ? convite() : ACESSO.mudar(b.dataset.v); if (!completo() && PAGO.includes(b.dataset.a)) { $('menu').hidePopover?.(); return convite(); } if (b.closest('#menu')) $('menu').hidePopover?.(); if (!['testarTudo', 'testar', 'criar', 'pdf', 'lancar'].includes(b.dataset.a)) ui.msg = ''; acao[b.dataset.a]?.(b); });
$('tela').addEventListener('change', e => { const el = e.target; if (el.dataset.m) return mes.mudou(el); if (el.dataset.g) { ui.msg = ''; return guia.mudou(el); } const c = el.dataset.c, v = el.type === 'checkbox' ? el.checked : el.value; if (!c) return;
  if (c === 'aba') { ui.aba = v; return render(); } if (c === 'fa') { ui.area = v; return render(); } if (c === 'q') { ui.q = Math.max(5, Math.min(40, Math.round(+v) || 5)); return; }
  if (c === 'seg') { const vai = () => muda(() => { const n = S.neg.nome, r = S.neg.resp, l = S.limite, pk = S.picos; S = novo(v); if (pk?.length) S.picos = pk; S.neg.nome = n; S.neg.resp = r; S.limite = l; }); if (S.pess.length || S.areas.length) { el.value = S.neg.seg; pergunta('Trocar o segmento?', 'As áreas, a equipe e a escala voltam para o modelo do novo segmento.', 'Trocar', vai); } else vai(); return; }
  const txt = /^(neg|a\.nome|p\.nome|inicio|indiv|rodizio)/.test(c), imediato = el.type === 'checkbox' || el.tagName === 'SELECT';
  muda(() => { const [o, k] = c.split('.'), t = min(v);
    if (o === 'neg') S.neg[k] = v.trim(); else if (c === 'cct') S.cct = v; else if (c === 'apoio') { const a = apBase(); a.dono = v; if (v && !a.dias.length) a.dias = S.horas.map((h, i) => h.ab ? i : -1).filter(i => i >= 0); if (v && !a.areas.length) a.areas = S.areas.filter(x => !x.critica).map(x => x.id); } else if (c === 'donoPid') ligaDono(v); else if (c === 'indiv') S.indiv = v; else if (c === 'rodizio') { S.rodizio = v; if (v) S.pess.forEach(p => { const e = S.escala[p.id]; if (e && e.length < 2) e.push(clone(e[0])); }); else ui.sem = 0; } else if (c === 'inicio') { if (v) { const [y, m, d] = v.split('-').map(Number), x = new Date(y, m - 1, d); x.setDate(d - (x.getDay() + 6) % 7); S.inicio = `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; } else S.inicio = ''; }
    else if (c === 'ab') { const d = +el.dataset.d; S.horas[d].ab = v; if (v) S.areas.forEach(a => { if (!a.faixas.some(f => f.dias.includes(d))) a.faixas.forEach(f => { f.dias.push(d); f.dias.sort(); }); }); }
    else if (o === 'h') { if (t != null) S.horas[+el.dataset.d][k] = t; }
    else if (o === 'k') { if (t != null) S.picos.find(p => p.id === el.dataset.f)[k] = t; }
    else if (o === 'a' && (k === 'cheio' || k === 'fora')) { const a = area(el), n = Math.max(k === 'cheio' ? 1 : 0, Math.min(40, Math.round(+v) || 0)); a[k] = n; if (k === 'cheio') a.fora = Math.min(a.fora, n); else a.cheio = Math.max(a.cheio, n); }
    else if (o === 'a') area(el)[k] = k === 'nome' ? v.trim() || 'Área' : v;
    else if (o === 'r') { const a = area(el), [de, ate] = el.dataset.r.split('-').map(Number); if (t != null) { a.faixas.forEach(f => { if (f.de === de && f.ate === ate) f[k] = t; }); const nk = (k === 'de' ? t : de) + '-' + (k === 'ate' ? t : ate); el.closest('.linha-h')?.querySelectorAll('[data-r]').forEach(x => { x.dataset.r = nk; }); } }
    else if (o === 'f') { if (k === 'qtd') faixa(el).qtd = Math.max(0, Math.min(40, Math.round(+v) || 0)); else if (t != null) faixa(el)[k] = t; }
    else if (o === 't') { const p = pes(el); p.turno = p.turno || { in: null, out: null, bs: null, be: null }; p.turno[k] = t; depois(p.turno); if (!completo()) p.modo = 'fixo'; }
    else if (o === 'p') { const p = pes(el);
      if (k === 'nome') p.nome = v.trim() || 'Sem nome'; else if (k === 'area') p.area = v;
      else if (k === 'tipo') { p.tipo = v; p.dias = 5; p.horas = v === 'parcial' ? 25 : v === 'especial' ? 30 : S.limite; if (v === 'socio') { p.modo = 'auto'; p.turno = null; } }
      else if (k === 'horas') p.horas = Math.max(4, Math.min(p.tipo === 'parcial' ? 30 : S.limite, +v || 4)); else if (k === 'dias') p.dias = Math.max(1, Math.min(5, Math.round(+v) || 5)); }
  }, { velha: !txt, desenha: imediato }); if (!imediato) el.dataset.sujo = 1; });
// grade da demanda: tocar ou arrastar pinta as células com a quantidade escolhida; grava tudo de uma vez ao soltar
let arrasto = null;
const marcaCel = c => { const k = c.dataset.r + '|' + c.dataset.d; if (arrasto.cel.has(k)) return; arrasto.cel.set(k, c); c.className = 'cel t' + tom(ui.q) + ' pintando'; c.textContent = ui.q || '–'; };
$('tela').addEventListener('pointerdown', e => { const c = e.target.closest('.cel[data-a=pinta]'); if (!c || e.button > 0) return; e.preventDefault(); arrasto = { a: c.dataset.i, cel: new Map() }; marcaCel(c); });
document.addEventListener('pointermove', e => { if (!arrasto) return; const c = document.elementFromPoint(e.clientX, e.clientY)?.closest('.cel[data-a=pinta]'); if (c && c.dataset.i === arrasto.a) marcaCel(c); });
const soltou = () => { if (!arrasto) return; const { a: id, cel } = arrasto; arrasto = null; pintou = Date.now(); const a = S.areas.find(x => x.id === id); if (!a || !cel.size) return;
  muda(() => { for (const k of cel.keys()) { const [r, d] = k.split('|'), [de, ate] = r.split('-').map(Number); pintaCel(a, de, ate, +d, ui.q); } }, { velha: true }); };
document.addEventListener('pointerup', soltou); document.addEventListener('pointercancel', soltou);
// redesenha só ao sair do campo, para não fechar o seletor de hora do celular
$('tela').addEventListener('focusout', e => { if (e.target.dataset.sujo) { clearTimeout(tR); tR = setTimeout(render, 220); } });
$('arq').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const n = JSON.parse(await f.text()); if (n.v !== 1 || !Array.isArray(n.areas) || !Array.isArray(n.pess) || !Modelos[n.neg?.seg]) throw 0; muda(() => { S = n; }); } catch { ui.msg = 'Este arquivo não é uma escala salva pelo Ápice Equipes.'; render(); } });

/* ---------- passo a passo: barra de progresso, "o que falta", Voltar/Continuar fixos e "Salvo ✓" (só tela; dados e cálculo iguais) ---------- */
const PP = [['negocio', 'Negócio', 'i-empresa'], ['areas', 'Áreas', 'i-setores'], ['equipe', 'Equipe', 'i-equipe'], ['escala', 'Escala', 'i-escala'], ['mes', 'Mês', 'i-mes'], ['relatorio', 'Relatório', 'i-relatorio']];
const PA = [['Negócio', 'i-empresa'], ['Horário', 'i-relogio'], ['Equipe', 'i-equipe'], ['Você', 'i-dono'], ['Pico', 'i-pico'], ['Conferir', 'i-lista'], ['Pronta', 'i-escala']];
const PT = [['Contar', 'i-msg'], ['Conferir', 'i-lista'], ['Pronta', 'i-escala']];
const ehP = r => PP.some(x => x[0] === r), ehA = r => ['conta', 'guia', 'entendi', 'pronta'].includes(r);
const dmA = a => Motor.demanda(a, cfg().aberto).semana, diaRuim = () => S.horas.findIndex(h => h.ab && h.de === h.ate), montada = () => Object.keys(S.escala).length > 0;
function faltas() {
  const ab = S.horas.filter(h => h.ab).length, dr = diaRuim(), semQ = S.areas.filter(a => !dmA(a)), eq = pessOp(), op = eq.filter(p => p.tipo !== 'socio');
  const precisa = S.areas.reduce((t, a) => { const r = S.dim[a.id], m = dmA(a); return t + (r && r.chave === chaveDim(a) && r.n ? r.n : m ? Math.max(1, Math.ceil(m / 60 / S.limite)) : 0); }, 0);
  const vaz = S.areas.find(a => dmA(a) && !daArea(a.id).length), semH = completo() ? [] : op.filter(p => !S.escala[p.id]);
  return [
    { k: 'negocio', t: 'Negócio', ok: ab > 0 && dr < 0, txt: !ab ? 'Marque os dias em que a casa abre' : dr >= 0 ? `${DIAL[dr]}: fecha na mesma hora em que abre` : `Aberto ${pl(ab, 'dia', 'dias')} por semana`, h: 'negocio', alvo: 'dias' },
    { k: 'areas', t: 'Áreas', ok: !semQ.length, txt: semQ.length ? `${semQ.map(a => a.nome).join(', ')}: falta dizer quantas pessoas` : `${pl(S.areas.length, 'área', 'áreas')} com quantidade de pessoas`, h: 'areas', alvo: semQ[0] && 'ar' + semQ[0].id },
    { k: 'pessoas', t: 'Pessoas', ok: eq.length > 0 && !vaz && eq.length >= precisa, txt: `${eq.length} de ${precisa} ${precisa === 1 ? 'necessária' : 'necessárias'}${vaz ? ` · ${vaz.nome} sem ninguém` : ''}`, h: 'equipe', alvo: 'eq' + (vaz || S.areas[0])?.id },
    { k: 'horarios', t: 'Horários', ok: S.pess.length > 0 && !semH.length, txt: !S.pess.length ? 'Depois de cadastrar a equipe' : completo() ? 'O app sugere o horário de cada pessoa' : `${op.length - semH.length} de ${pl(op.length, 'pessoa', 'pessoas')} com horário lançado`, h: 'equipe', pes: semH[0]?.id },
    { k: 'escala', t: 'Escala', ok: montada() && !(S.velha && completo()), txt: !montada() ? 'Ainda não montada' : S.velha && completo() ? 'Você mudou algo depois: monte de novo' : 'Montada', h: 'escala' }];
}
const okPassos = () => { const F = faltas(); return { negocio: F[0].ok, areas: F[1].ok, equipe: F[2].ok && F[3].ok, escala: F[4].ok, mes: F[4].ok, relatorio: F[4].ok }; };
function motivoP(r) {
  if (r === 'negocio') { const d = diaRuim(); return !S.horas.some(h => h.ab) ? 'Marque pelo menos um dia em que a casa abre.' : d >= 0 ? `${DIAL[d]}: a hora de fechar é igual à de abrir.` : ''; }
  if (r === 'areas') return S.areas.some(dmA) ? '' : 'Diga quantas pessoas pelo menos uma área precisa.';
  if (r === 'equipe') return S.pess.length ? '' : 'Cadastre pelo menos uma pessoa.';
  if (r === 'escala') return montada() ? '' : completo() ? 'Toque em Montar a escala, acima.' : 'Lance o horário de pelo menos uma pessoa.';
  return '';
}
const tipoMsg = t => /^(Marque|Diga|Cadastre|Lance|Toque|Escolha|Responda)/.test(t) ? 'falta' : 'erro';
function passos(r) {
  let L, i, sub = '';
  if (ehP(r)) { const ok = okPassos();
    L = PP.map(([h, t, ic]) => ({ t, ic, ok: ok[h], el: `a href="#${h}"` })); i = PP.findIndex(x => x[0] === r); }
  else if (ehA(r)) { const E = guia.estado(), pronta = !!S.guia && montada();
    if (r === 'conta' || E.texto) { L = PT.map(([t, ic], k) => ({ t, ic, ok: [E.frase, !E.falta, pronta][k], el: ['button data-a="gConta"', 'a href="#entendi"', pronta ? 'a href="#pronta"' : ''][k] })); i = r === 'conta' ? 0 : r === 'pronta' && pronta ? 2 : 1; if (r === 'guia') sub = 'respondendo: ' + PA[E.passo - 1][0].toLowerCase(); }
    else { L = PA.map(([t, ic], k) => ({ t, ic, ok: k < 5 ? E.feito(k + 1) : pronta, el: k < 5 ? `button data-a="gPasso" data-v="${k + 1}"` : k === 5 ? 'a href="#entendi"' : pronta ? 'a href="#pronta"' : '' })); i = r === 'guia' ? E.passo - 1 : r === 'entendi' ? 5 : pronta ? 6 : E.passo - 1; } }
  else return '';
  const n = L.length, pr = L.slice(i + 1).map(x => x.t);
  // O que falta fica numa linha só, aqui no topo (antes era um painel à parte, repetindo os passos).
  const fx = ehP(r) ? faltas().find(f => !f.ok) : null;
  const linhaFalta = fx ? `<p class="passos-falta"><button data-a="vaiFalta" data-v="${fx.h}" data-k="${fx.k}"${fx.alvo ? ` data-alvo="${fx.alvo}"` : ''}${fx.pes ? ` data-i="${fx.pes}"` : ''}><span class="st" aria-hidden="true">!</span><span>Falta: <b>${fx.t}</b> · ${esc(fx.txt)}</span><span aria-hidden="true">›</span></button></p>` : '';
  return `<nav class="passos" aria-label="Progresso"><p class="passos-txt"><b>Passo ${i + 1} de ${n}</b><span class="atual-nome">${L[i].t}${sub ? ` <span class="sub">(${sub})</span>` : ''}</span><span class="prox">${pr.length ? 'Depois: ' + pr.join(' · ') : 'Último passo'}</span></p>
<div class="trilho" role="progressbar" aria-label="Progresso: passo ${i + 1} de ${n}" aria-valuemin="1" aria-valuemax="${n}" aria-valuenow="${i + 1}"><i style="width:${((i + 1) / n * 100).toFixed(1)}%"></i></div>
<ol>${L.map((x, k) => { const c = k === i ? 'atual' : k > i ? 'depois' : x.ok ? 'ok' : 'falta', tag = k === i || !x.el ? 'span' : x.el.split(' ')[0], dentro = `<span class="bola">${c === 'ok' ? '<svg class="i"><use href="#i-ok"/></svg>' : c === 'falta' ? '!' : `<svg class="i"><use href="#${x.ic}"/></svg>`}</span><span class="nome">${x.t}</span><span class="vh">${c === 'ok' ? ' (concluído)' : c === 'falta' ? ' (falta)' : c === 'atual' ? ' (passo atual)' : ''}</span>`;
    return `<li class="${c}"><${k === i || !x.el ? 'span' : x.el}${k === i ? ' aria-current="step"' : ''}>${dentro}</${tag}></li>`; }).join('')}</ol>${linhaFalta}</nav>`;
}
const PROX = { negocio: 'areas', areas: 'equipe', equipe: 'escala', escala: 'mes', mes: 'relatorio' }, ANT = { negocio: 'inicio', areas: 'negocio', equipe: 'areas', escala: 'equipe', mes: 'escala', relatorio: 'mes' };
function barra(r) {
  let b;
  if (ehP(r)) { const m = motivoP(r), oc = ui.ocup ? 'disabled' : '';
    b = { volta: `<a class="b" href="#${ANT[r]}">Voltar</a>`, motivo: m,
      vai: r === 'relatorio' ? (montada() ? `<button class="b p" id="seguir" data-a="pdf" ${oc}>Baixar o PDF</button>` : `<a class="b p" id="seguir" href="#escala">Ir para a escala</a>`)
        : r === 'equipe' && completo() && (!montada() || S.velha) ? `<button class="b p" id="seguir" data-a="montarIr" ${oc || m ? 'disabled' : ''}>Montar a escala</button>`
        : `<button class="b p" id="seguir" data-a="seguir" data-v="${PROX[r]}" ${m ? 'disabled' : ''}>Continuar: ${PP.find(x => x[0] === PROX[r])[1]}</button>` }; }
  else if (ehA(r)) b = guia.barra(r);
  if (!b) return '';
  return `<div class="barra"><p class="motivo ${tipoMsg(b.motivo || '')}" id="motivo" role="status"${b.motivo ? '' : ' hidden'}>${esc(b.motivo || '')}</p><div class="bts">${b.volta}${b.vai}</div></div>`;
}
// depois de digitar (sem redesenhar a tela): liga ou desliga o Continuar e troca o motivo
function atualizaBarra() {
  const r = rota(), m = ehP(r) ? motivoP(r) : guia.motivo(r), b = $('seguir'), e = $('motivo'), g = $('motivoG');
  if (b && b.dataset.a !== 'pdf' && b.dataset.a !== 'gLer' && b.dataset.a !== 'gMontar' && b.dataset.a !== 'gPasso' && b.tagName === 'BUTTON') b.disabled = !!m || !!ui.ocup;
  for (const x of [e, g]) if (x) { x.textContent = m; x.hidden = !m; x.classList.remove('falta', 'erro'); x.classList.add(tipoMsg(m)); }
}
function resumoCad() {
  const ab = S.horas.map((h, d) => h.ab ? `${DIAS[d]} ${relogio(h.de)}–${relogio(h.ate)}` : '').filter(Boolean), it = [
    ['negocio', 'Negócio', `${esc(S.neg.nome || 'Sem nome')} · ${esc(segNome())}<br>${ab.join(', ')}`],
    ['areas', 'Áreas', S.areas.map(a => esc(a.nome)).join(', ')],
    ['equipe', 'Equipe', S.areas.map(a => `${esc(a.nome)}: ${daArea(a.id).map(p => esc(p.nome)).join(', ') || 'ninguém'}`).join('<br>')],
    ['escala', 'Escala', S.velha && completo() ? 'Você mudou algo depois da última montagem.' : `${cfg().semanas > 1 ? 'Duas semanas' : 'Uma semana'}, ${pl(S.pess.length, 'pessoa', 'pessoas')}`]];
  const icE = { negocio: 'i-empresa', areas: 'i-setores', equipe: 'i-equipe', escala: 'i-escala' };
  return `<div class="gr resumo-cad"><h2>O que você cadastrou</h2><ul class="lst cad">${it.map(([h, t, v]) => { const al = h === 'escala' && S.velha && completo();
    return `<li class="${al ? 'alerta' : 'okk'}"><span class="cad-ic">${ic(icE[h])}</span><span class="cad-tx"><b>${t}</b> <span class="status ${al ? 'atencao' : 'bom'}">${ic(al ? 'i-alerta' : 'i-ok')}${al ? 'Monte de novo' : 'Em dia'}</span><br>${v}</span><a class="b" href="#${h}">Editar</a></li>`; }).join('')}</ul></div>`;
}
function vaiAlvo() { const a = ui.alvo; ui.alvo = null; const e = a && $(a); if (!e) return false; e.scrollIntoView({ block: 'center' }); e.classList.add('pisca'); setTimeout(() => e.classList.remove('pisca'), 1800); return true; }
let tS, carregou = false;
function salvo() { const e = $('estado'); if (!carregou || !e) return; e.textContent = Ponte.demo ? 'Exemplo: não salva' : 'Salvo ✓'; e.className = Ponte.demo ? 'salvo demo' : 'salvo'; clearTimeout(tS); tS = setTimeout(() => { e.textContent = ''; }, 2200); }
const rota = () => { const h = location.hash.slice(1); return telas[h] && (completo() || !TELAS_PAGAS.includes(h)) ? h : 'inicio'; };
function ir(h) { if (rota() === h) render(); else location.hash = h; }
function render() {
  const f = document.activeElement?.id, rx = document.querySelector('.scroll')?.scrollLeft || 0, r = rota();
  const msgA = ui.acesso ? `<p class="nota ${ui.acesso.bom ? 'bem' : 'olho'}" role="status" id="acessoMsg" style="flex-basis:100%">${esc(ui.acesso.t)}</p>` : '', trancado = !ACESSO.tem();
  document.body.classList.toggle('trancado', trancado); guia.solta();
  if (trancado) { $('passos').innerHTML = $('barra').innerHTML = ''; document.body.classList.remove('com-passos'); $('teste').innerHTML = msgA; $('tela').innerHTML = telaCompra(); $('tituloTela').textContent = 'Escala 5×2'; return; }
  $('teste').innerHTML = `<span>Versão:</span><span class="seg-v" role="group" aria-label="Versão do app">${[['essencial', 'Essencial'], ['completo', ACESSO.comprado() === 'completo' ? 'Completo' : 'Completo · + R$ 20']].map(([k, t]) => `<button data-a="plano" data-v="${k}" aria-pressed="${Ponte.plano === k}">${t}</button>`).join('')}</span>${msgA}`;
  const pas = passos(r); $('passos').innerHTML = pas; $('barra').innerHTML = barra(r); document.body.classList.toggle('com-passos', !!pas);
  const scP = document.querySelector('#dlgPes .folha-corpo')?.scrollTop || 0; if (r !== 'equipe' && ui.pes) ui.pes = ui.pesSnap = null;
  $('tela').innerHTML = telas[r](); guia.depois();
  const dp = $('dlgPes'); if (dp) { dp.addEventListener('cancel', e => { e.preventDefault(); acao.pesCancela(); }); dp.addEventListener('click', e => { if (e.target === dp) acao.pesCancela(); }); dp.showModal(); dp.querySelector('.folha-corpo').scrollTop = scP; if (ui.pesNova) { $('pn' + ui.pes)?.focus(); ui.pesNova = false; } } $('undo').disabled = !hist.length; $('tituloTela').textContent = TITULOS[r] || 'Escala 5×2'; consultor();
  document.querySelectorAll('nav a').forEach(a => a.hash === '#' + r || r === 'pronta' && a.hash === '#escala' ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); // progresso (✓) só na barra de passos do topo
  retoca();
  const s = document.querySelector('.scroll'); if (s) s.scrollLeft = rx; if (f && f !== 'undo') $(f)?.focus({ preventScroll: true });
  if (!dp && ui.foco) { const fo = $(ui.foco); ui.foco = null; fo?.focus({ preventScroll: true }); }
}
addEventListener('hashchange', () => { if (!S) return; ui.msg = ''; ui.acesso = null; render(); if (!vaiAlvo()) scrollTo(0, 0); });
$('tela').addEventListener('toggle', e => { if (e.target.id === 'faltas') { ui.faltaAberta = e.target.open; const a = e.target.querySelector('.abre'); if (a) a.textContent = e.target.open ? 'Fechar' : 'Ver'; } }, true);
// escalas salvas antes desta regra: o app preenchia horário e intervalo de sócio sozinho
function semPausaSocio() { if (S.soc) return; S.pess.filter(p => p.tipo === 'socio').forEach(p => { const t = p.turno; if (t) { if (t.bs != null && Motor.conta(t).computado === Motor.alvoDia(p)) { p.modo = 'auto'; p.turno = null; } else { t.bs = t.be = null; } } (S.escala[p.id] || []).forEach(s => s.forEach(x => { if (x) x.bs = x.be = null; })); S.velha = true; }); }
function comeca(d) { S = d?.S?.v === 1 ? d.S : Ponte.demo ? clone(Exemplo) : novo('rua'); hist = []; ui.msg = ''; semPausaSocio(); guia.volta(d?.g || null); $('onde').textContent = Ponte.demo ? 'Este é um exemplo: nada do que você mudar aqui fica salvo.' : 'Os dados ficam salvos só neste aparelho.'; render(); guarda(); carregou = true; }
/* ---------- Escala 5×2: títulos, consultor e gancho de teste ---------- */
const TITULOS = { inicio: 'Boas-vindas', negocio: 'Negócio', areas: 'Áreas', equipe: 'Equipe', escala: 'Escala', mes: 'Mês', relatorio: 'Relatório', conta: 'Monte para mim', entendi: 'Monte para mim', guia: 'Monte para mim', pronta: 'Sua escala' };
const zap = () => { const c = typeof CONFIG !== 'undefined' ? CONFIG : {}, t = encodeURIComponent('Olá, Flávio! Uso o app Escala 5×2 e quero marcar uma consultoria.'); return c.whatsapp ? `https://wa.me/${c.whatsapp}?text=${t}` : '#'; };
function consultor() { const h = zap(); document.querySelectorAll('.btn-consultor').forEach(a => a.href = h); }
const CTA = () => `<div class="cta"><div class="topo-cta"><img src="../img/flavio.jpg" alt=""><div><span class="eyebrow">Quer ajuda para implantar?</span><h2>Marque uma consultoria com o Flávio</h2></div></div><p class="sub">Ele revisa com você a escala, a demanda e a equipe, com os números reais do seu negócio.</p><a class="btn-cta btn-consultor" href="${zap()}" target="_blank" rel="noopener">Marcar pelo WhatsApp</a></div>`;
// Legenda das cores das células (escala da semana e quadro do mês).
function legenda(onde) {
  const it = [['t m', '08:00', 'Entra de manhã (antes das 12h)'], ['t n', '14:00', 'Entra à tarde (12h ou depois)'], ['t f', 'Folga', 'Folga'], ['t f', '–', onde === 'mes' ? 'Casa fechada (dia escuro no topo)' : 'Casa fechada']];
  if (onde === 'mes') it.push(['t au', 'Fér.', 'Férias ou ausência'], ['t m mx', '08:00', 'Mudado só nesta data']); else it.push(['t m e', '08:00', 'Fora da regra (veja a lista)']);
  return `<ul class="legenda" aria-label="O que significa cada cor"><li class="leg-tit">${ic('i-olho')}Cores:</li>${it.map(([c, x, t]) => `<li><span class="${c}" aria-hidden="true">${x}</span>${t}</li>`).join('')}${onde === 'mes' ? '<li><b class="ast" aria-hidden="true">*</b>Feriado nacional</li>' : ''}</ul>`;
}
/* ---------- rodada 6: ícones nas ações e títulos, ícone por área, escolhas no padrão da marca (só tela; dados e cálculo iguais) ---------- */
const ic = (id, c = '') => `<svg class="i${c ? ' ' + c : ''}" aria-hidden="true"><use href="#${id}"/></svg>`;
// ícone da área pelo nome (o nome não muda; área criada pelo usuário sem palavra conhecida fica com o ✓ padrão)
const IC_AREA = [[/cozinh|chef|\bcopa\b|confeit/, 'a-cozinha'], [/salao|mesa|garco/, 'a-salao'], [/caixa|pagament|tesour/, 'a-caixa'], [/limpez|faxin|higien|zelad|servicos gerais/, 'a-limpeza'], [/estoq|expedi|almox|deposit/, 'a-estoque'],
  [/entreg|delivery|motoboy|logistic/, 'a-entrega'], [/\bbar\b|bebida|drink|barista/, 'a-bar'], [/recep|portaria/, 'a-recepcao'], [/admin|escritori|financ|gerenc|\brh\b/, 'i-pasta'], [/assist|tecnic|manuten|oficina/, 'a-assist'],
  [/farmac|drog|medic|enferm/, 'a-farmacia'], [/perecive|hortifrut|acoug|padari|frios|feira/, 'a-pereciveis'], [/reposi|gondol|prateleir/, 'a-reposicao'], [/vend|loja|comerci/, 'a-vendas'], [/seguranc|vigia/, 'a-seguranca'], [/atend|balcao|cliente/, 'i-pessoa']];
const icArea = nome => (IC_AREA.find(([r]) => r.test(semAc(nome))) || [0, 'a-padrao'])[1];
const icA = a => ic(icArea(a?.nome), 'ia');
const av = (nome, c = '') => `<span class="av${c ? ' ' + c : ''}" aria-hidden="true">${esc(String(nome || '').trim().charAt(0).toUpperCase() || '?')}</span>`;
// cada ação com o ícone do que ela faz (a seta → fica só no Continuar)
const IC_ACAO = { pdf: 'i-baixar', mPdf: 'i-baixar', copiar: 'i-zap', mCopia: 'i-zap', montar: 'i-montar', montarIr: 'i-montar', gMontar: 'i-montar', gNovo: 'i-montar', gMudar: 'i-montar', mRemonta: 'i-refazer', gCompleto: 'i-ajustes',
  novaArea: 'i-mais', novaPes: 'i-mais', novaFaixa: 'i-mais', novoPico: 'i-mais', gFun: 'i-mais', mAus: 'i-mais', reforco: 'i-mais', apagarArea: 'i-lixo', apagarPes: 'i-lixo', mAusX: 'i-lixo', abrePes: 'i-lapis', desfazer: 'i-desfazer',
  testar: 'i-calc', testarTudo: 'i-calc', verDia: 'i-olho', mFecha: 'i-cadeado', mFer: 'i-cadeado', salvarArq: 'i-salvar', abrirArq: 'i-pasta', exemplo: 'i-olho', jaComprei: 'i-chave', lancar: 'i-ok', fecha: 'i-relogio',
  gFala: 'i-mic', gEnvia: 'i-enviar', gPerg: 'i-lista', gOutra: 'i-desfazer', zerar: 'i-empresa', donoSim: 'i-ok', donoNao: 'i-equipe', pesSalva: 'i-ok', pesCancela: 'i-x' };
const IC_TXT = [[/^editar/i, 'i-lapis'], [/^(remover|apagar|excluir)/i, 'i-lixo'], [/^(\+|adicionar)/i, 'i-mais'], [/baixar/i, 'i-baixar'], [/imprimir/i, 'i-imprimir'], [/^copiar/i, 'i-copiar'], [/^(montar|remontar)/i, 'i-montar'],
  [/^(fechar|cancelar|não)$/i, 'i-x'], [/^(salvar|aplicar|pronto|ok|sim)\b/i, 'i-ok'], [/^ver\b/i, 'i-olho'], [/^(falar|gravar)/i, 'i-mic'], [/^calcular/i, 'i-calc'], [/^desfazer/i, 'i-desfazer'], [/^mais$/i, 'i-pontos'],
  [/whatsapp/i, 'i-zap'], [/^(comprar|liberar|pagar|quero)/i, 'i-chave'], [/^trocar/i, 'i-refazer'], [/^replicar/i, 'i-copiar'], [/^(abrir|usar)/i, 'i-pasta']];
const IC_TIT = [[/cadastrou/, 'i-lista'], [/horario de cada|horarios de cada/, 'i-relogio'], [/precisa de solucao|onde falta|falta gente|fora da regra/, 'i-alerta'], [/quem cobre|dono/, 'i-dono'], [/pico/, 'i-pico'],
  [/imprimir|fechar|pdf|folha/, 'i-imprimir'], [/ferias|ausenc/, 'i-folga'], [/resumo|numeros/, 'i-lista'], [/configure|ajuste/, 'i-ajustes'], [/demanda/, 'i-pico'], [/dias|semana|escala|turno|folga/, 'i-escala'],
  [/horario|abre|funciona|quando/, 'i-relogio'], [/mes\b|mês/, 'i-mes'], [/equipe|pessoa|funcionari|quem/, 'i-equipe'], [/area|setor|funcao|funcoes/, 'i-setores'], [/negocio|loja|segmento|empresa/, 'i-empresa']];
function enfeita(root) {
  root.querySelectorAll('button.b, a.b, summary.b, a.btn-cta, a.btn-consultor').forEach(b => {
    const t = b.textContent.trim(), zap = b.classList.contains('btn-consultor') || b.dataset.a === 'copiar' || b.dataset.a === 'mCopia';
    if (zap) b.classList.add('zap');
    if (b.dataset.a === 'seguir' || /^(continuar|voltar)\b/i.test(t) || b.closest('.seg, .seg-v, .qtd, .nav-per, .abas')) return; // Continuar → e Voltar ← vêm do CSS
    const id = zap ? 'i-zap' : IC_ACAO[b.dataset.a] || (IC_TXT.find(([r]) => r.test(t)) || [])[1];
    if (!id) return;
    const velho = b.querySelector(':scope > svg.i');
    if (velho) { if (!velho.classList.contains('ib')) { velho.classList.add('ib'); velho.querySelector('use')?.setAttribute('href', '#' + id); } return; }
    const tn = [...b.childNodes].find(n => n.nodeType === 3 && n.textContent.trim());
    if (tn && id === 'i-mais' && t !== '+') tn.textContent = tn.textContent.replace(/^\s*\+\s*/, ''); // o + escrito vira o ícone
    b.insertAdjacentHTML('afterbegin', ic(id, 'ib'));
  });
  root.querySelectorAll('button.x').forEach(b => { if (!b.querySelector('svg') && b.textContent.trim() === '×') b.innerHTML = ic('i-lixo', 'ib'); }); // × de remover vira lixeira
  root.querySelectorAll('h2').forEach(h => { if (!h.closest('#tela, dialog') || h.querySelector('svg') || h.closest('.cta, .boas, .cab-tela, .folha-cab')) return;
    const id = (IC_TIT.find(([r]) => r.test(semAc(h.textContent))) || [])[1] || (h.closest('#tela') ? 'i-lista' : ''); if (id) { h.classList.add('com-ic'); h.insertAdjacentHTML('afterbegin', ic(id, 'ih')); } });
}
// escolhas: o <select> nativo fica escondido (mesmo id, valor e evento de mudança) e no lugar entra um controle da marca:
// até 4 opções, segmentado; mais que isso, lista própria (role=listbox, setas, Enter, Esc, aria-expanded).
let nEsc = 0;
function escolhas(root) {
  root.querySelectorAll('select:not([data-pronto])').forEach(s => {
    s.dataset.pronto = '1'; if (!s.id) s.id = 'esc' + ++nEsc; const id = s.id, ops = [...s.options], lab = s.closest('label');
    const nome = (lab ? [...lab.childNodes].filter(n => n !== s).map(n => n.textContent).join(' ') : s.getAttribute('aria-label') || '').replace(/Obrigatório/g, '').replace(/\s+/g, ' ').replace(/:$/, '').trim();
    const icones = s.dataset.ic === 'area' ? ops.map(o => o.value === 'todas' ? 'i-setores' : icArea(S.areas.find(a => a.id === o.value)?.nome || o.textContent)) : null;
    const modo = s.dataset.ui || (ops.length <= 4 ? 'seg' : 'lista'), txt = o => o.textContent.replace(/ \(falta\)$/, ''), falta = o => / \(falta\)$/.test(o.textContent);
    s.classList.add('sel-nativo'); s.tabIndex = -1; s.setAttribute('aria-hidden', 'true'); (lab || s.parentNode).classList.add('tem-esc');
    const troca = v => { if (s.value === v) return; s.value = v; s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true })); };
    const w = document.createElement('div'); w.id = id + '-c'; let pinta;
    if (modo !== 'lista') {
      w.className = modo === 'abas' ? 'abas' : 'seg seg-sel'; w.setAttribute('role', 'group'); w.setAttribute('aria-label', nome);
      w.innerHTML = ops.map((o, k) => `<button type="button" data-v="${esc(o.value)}" ${s.disabled ? 'disabled' : ''}${falta(o) ? ' class="tem-falta"' : ''}>${icones ? ic(icones[k], 'ia') : ''}<span>${esc(txt(o))}</span>${falta(o) ? `<span class="pto-falta" title="Falta preencher">${ic('i-alerta')}<span class="vh"> (falta)</span></span>` : ''}</button>`).join('');
      pinta = () => w.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === s.value));
      w.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; troca(b.dataset.v); pinta(); });
    } else {
      w.className = 'lb'; const lista = ops.map((o, k) => `<li role="option" id="${id}-o${k}" data-k="${k}">${icones ? ic(icones[k], 'ia') : ''}<span>${esc(txt(o))}</span>${ic('i-ok', 'ck')}</li>`).join('');
      w.innerHTML = `<button type="button" class="lb-btn" id="${id}-b" aria-haspopup="listbox" aria-expanded="false" ${s.disabled ? 'disabled' : ''}><span class="lb-v"></span></button><ul class="lb-lista" role="listbox" tabindex="-1" aria-label="${esc(nome)}" hidden>${lista}</ul>`;
      const bt = w.firstElementChild, ul = w.lastElementChild, li = [...ul.children]; let at = 0;
      const cur = () => Math.max(0, ops.findIndex(o => o.value === s.value));
      const ativa = k => { at = Math.max(0, Math.min(li.length - 1, k)); li.forEach((x, j) => x.classList.toggle('ativo', j === at)); ul.setAttribute('aria-activedescendant', li[at].id); li[at].scrollIntoView({ block: 'nearest' }); };
      pinta = () => { const k = cur(); li.forEach((x, j) => x.setAttribute('aria-selected', j === k)); bt.querySelector('.lb-v').innerHTML = (icones ? ic(icones[k], 'ia') : '') + `<span>${esc(ops[k] ? txt(ops[k]) : '')}</span>`; bt.setAttribute('aria-label', `${nome ? nome + ': ' : ''}${ops[k] ? txt(ops[k]) : ''}`); };
      const fecha = foco => { if (ul.hidden) return; ul.hidden = true; bt.setAttribute('aria-expanded', 'false'); w.classList.remove('aberta', 'cima'); if (foco) bt.focus(); };
      const abre = () => { document.querySelectorAll('.lb.aberta').forEach(x => x._fecha?.(false)); ul.hidden = false; bt.setAttribute('aria-expanded', 'true'); w.classList.add('aberta');
        const r = bt.getBoundingClientRect(); w.classList.toggle('cima', innerHeight - r.bottom < Math.min(320, ul.scrollHeight + 12) && r.top > innerHeight - r.bottom); ativa(cur()); ul.focus({ preventScroll: true }); };
      const escolhe = k => { fecha(true); troca(ops[k].value); pinta(); };
      w._fecha = fecha;
      bt.addEventListener('click', () => ul.hidden ? abre() : fecha(true));
      bt.addEventListener('keydown', e => { if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); abre(); } });
      ul.addEventListener('keydown', e => { const k = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: li.length - 1, PageDown: at + 5, PageUp: at - 5 }[e.key];
        if (k != null) { e.preventDefault(); ativa(k); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); escolhe(at); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fecha(true); } else if (e.key === 'Tab') fecha(false);
        else if (e.key.length === 1) { const j = li.findIndex((x, n) => n > at && semAc(x.textContent).startsWith(semAc(e.key))), j0 = li.findIndex(x => semAc(x.textContent).startsWith(semAc(e.key))); if (j >= 0 || j0 >= 0) ativa(j >= 0 ? j : j0); } });
      ul.addEventListener('click', e => { const x = e.target.closest('li'); if (x) { e.preventDefault(); escolhe(+x.dataset.k); } });
      ul.addEventListener('pointermove', e => { const x = e.target.closest('li'); if (x && +x.dataset.k !== at) ativa(+x.dataset.k); });
    }
    s.after(w); pinta(); s.addEventListener('change', pinta);
  });
}
document.addEventListener('pointerdown', e => { document.querySelectorAll('.lb.aberta').forEach(w => { if (!w.contains(e.target)) w._fecha(false); }); }, true);
function retoca(root = document) { escolhas(root); enfeita(root); }
new MutationObserver(() => retoca()).observe(document.body, { childList: true, subtree: true });
window.__apice = { icArea, novo, pessoa, uid, S: () => S, carrega(n) { muda(() => { S = n; }); }, montar, cobertura, conferencia, frases, semanasDe, donoP, cfg, render, ir, mes, guia, acao, completo };
Ponte.em('abrir', comeca); Ponte.em('plano', () => { if (S) mudouPlano(); }); Ponte.em('aviso', (t, bom) => { ui.acesso = { t, bom }; if (S) render(); }); Ponte.pronto(); ACESSO.inicio();
}
