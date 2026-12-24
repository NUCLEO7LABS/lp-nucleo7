/* Caminho "Monte para mim": cinco perguntas simples e a resposta em português claro. Usa o estado e o motor do app.
   Guia(ctx) devolve as telas e as ações que app.js registra. */
const Guia = ctx => {
  const { esc, hm, DIAS, DIAL, uid, min, relogio, pl, selo } = ctx, U = [0, 1, 2, 3, 4];
  const DIAM = DIAL.map(d => d.toLowerCase()), hora = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; const r = m % 60; return Math.floor(m / 60) + 'h' + (r ? String(r).padStart(2, '0') : ''); };
  const DESC = { restaurante: 'Restaurante, lanchonete, bar', clinica: 'Clínica, consultório', shopping: 'Loja de shopping', rua: 'Loja de rua: roupas, bijuteria, calçados, presentes', construcao: 'Materiais de construção', mercado: 'Mercado, mercearia', farmacia: 'Farmácia', outro: 'Outro tipo' };
  const NO = { Equipe: 'na loja', Entrega: 'na entrega', Caixa: 'no caixa', Atendimento: 'no atendimento', Salão: 'no salão', Farmacêutico: 'como farmacêutico', Vendas: 'nas vendas', 'Estoque e expedição': 'no estoque', Cozinha: 'na cozinha', Limpeza: 'na limpeza', Recepção: 'na recepção', Assistência: 'na assistência', Administração: 'na administração', Reposição: 'na reposição', Perecíveis: 'nos perecíveis' }, no = n => NO[n] || 'em ' + n.toLowerCase();
  const PAPEL = { Equipe: 'Funcionário', Entrega: 'Entregador', Caixa: 'Pessoa do caixa', Atendimento: 'Atendente', Vendas: 'Vendas', Salão: 'Garçom ou garçonete', Assistência: 'Assistente', Administração: 'Administrativo' };
  const novo = () => ({ passo: 1, seg: '', nome: '', dias: [...U], de: 480, ate: 1080, almoco: false, ade: 720, aate: 780, sab: { ab: true, de: 480, ate: 780 }, dom: { ab: false, de: 480, ate: 720 }, eq: [], frase: '', texto: false, visto: false, avisos: [], ajuda: null, dono: null, ddias: null, dareas: null, pico: '', pk: {} });
  let g = novo();
  const guarda = () => { ctx.foto(); };
  const abre = d => d < 5 ? (g.dias.includes(d) ? g : null) : (d === 5 ? g.sab : g.dom).ab ? (d === 5 ? g.sab : g.dom) : null;
  const diasAb = () => [0, 1, 2, 3, 4, 5, 6].filter(abre), eqs = () => g.eq.filter(e => e.n > 0 || e.eu), H = e => { e.h = Array.from({ length: e.n }, (_, k) => e.h?.[k] || 42); return e.h; };
  function diasTxt(l) { const r = []; l = [...l].sort((a, b) => a - b); for (let i = 0; i < l.length;) { let j = i; while (j + 1 < l.length && l[j + 1] === l[j] + 1) j++; if (j - i >= 2) r.push(`${DIAM[l[i]]} a ${DIAM[l[j]]}`); else for (let k = i; k <= j; k++) r.push(DIAM[l[k]]); i = j + 1; } const t = r.length > 1 ? r.slice(0, -1).join(', ') + ' e ' + r.at(-1) : r[0] || ''; return t; }
  const maiu = s => s.charAt(0).toUpperCase() + s.slice(1);

  /* ---------- perguntas ---------- */
  const op = (sel, attr, t, sub = '') => `<button class="op" aria-pressed="${!!sel}" ${attr}><b>${t}</b>${sub ? `<span>${sub}</span>` : ''}</button>`;
  const tm = (id, k, v, rot) => `<label>${rot}<input type="time" id="${id}" value="${relogio(v)}" data-g="${k}"></label>`;
  const chips = (l, sel, a) => `<div class="chips">${l.map(([v, t]) => `<button class="chip" aria-pressed="${sel.includes(v)}" data-a="${a}" data-v="${v}">${esc(t)}</button>`).join('')}</div>`;
  const O = '<span class="obr">Obrigatório</span>';
  const PK = [['manha', 'De manhã', 540, 660], ['meio', 'Na hora do almoço', 720, 840], ['tarde', 'À tarde', 840, 960], ['noite', 'À noite', 1080, 1260]];
  const passos = {
    1: () => `<h1>Que tipo de negócio você tem?</h1>${aj('Toque na opção mais parecida com o seu. Exemplo: loja de roupas no centro é “Loja de rua”.')}<div class="gr"><p class="rot">Tipo de negócio ${O}</p><div class="ops">${Object.entries(DESC).map(([k, t]) => op(g.seg === k, `data-a="gSeg" data-v="${k}"`, t)).join('')}</div></div>
${g.seg === 'outro' ? `<label>Informe:<input id="goutro" value="${esc(g.outro || '')}" placeholder="Ex.: pet shop, academia, oficina" maxlength="60" data-g="outro"></label>` : ''}<label><span>Nome do negócio <span class="opc">opcional, sai no relatório</span></span><input id="gnome" value="${esc(g.nome)}" data-g="nome"></label>`,
    2: () => `<h1>Quando a loja abre?</h1>${aj('Marque os dias e diga a hora de abrir e de fechar. Exemplo: segunda a sexta, das 8h às 18h; sábado, das 8h às 13h.')}<div class="gr"><h2>Dias de semana ${O}</h2>${chips(U.map(d => [d, DIAS[d]]), g.dias, 'gDia')}<div class="h4">${tm('gde', 'de', g.de, 'Abre às')}${tm('gate', 'ate', g.ate, 'Fecha às')}</div></div>
<div class="gr"><label class="ck"><input type="checkbox" id="galm" data-g="almoco" ${g.almoco ? 'checked' : ''}><span>A loja fecha para o almoço</span></label>${g.almoco ? `<div class="h4">${tm('gade', 'ade', g.ade, 'Das')}${tm('gaate', 'aate', g.aate, 'Às')}</div>` : ''}</div>
${[['sab', 'Sábado'], ['dom', 'Domingo']].map(([k, t]) => `<div class="gr"><h2>${t}</h2><label class="ck"><input type="checkbox" id="g${k}" data-g="${k}.ab" ${g[k].ab ? 'checked' : ''}><span>Abre no ${t.toLowerCase()}</span></label>${g[k].ab ? `<div class="h4">${tm(`g${k}de`, k + '.de', g[k].de, 'Abre às')}${tm(`g${k}ate`, k + '.ate', g[k].ate, 'Fecha às')}</div>` : ''}</div>`).join('')}`,
    3: () => `<h1>Quem trabalha com você?</h1>${aj('Conte só os funcionários, com o + e o −. Deixe 0 na função que não existe aí. Exemplo: 2 no atendimento e 1 no caixa.')}<p class="rot">Quantas pessoas em cada função ${O}</p><label class="ck"><input type="checkbox" id="gtudo" data-g="tudo" ${tudo() ? 'checked' : ''}><span>Aqui todo mundo faz de tudo, não tem função separada</span></label>
<div>${g.eq.map((e, i) => `<div class="fun"><div class="cont"><b>${e.area === 'Equipe' ? 'Funcionários' : esc(e.area)}</b><button class="x" data-a="gMenos" data-v="${i}" aria-label="Menos uma pessoa em ${esc(e.area)}" ${e.n ? '' : 'disabled'}>−</button><output>${e.n}</output><button class="x" data-a="gMais" data-v="${i}" aria-label="Mais uma pessoa em ${esc(e.area)}">+</button></div>
${!e.n && e.area !== 'Equipe' ? `<label class="ck"><input type="checkbox" id="geu${i}" data-g="eu" data-i="${i}" ${e.eu ? 'checked' : ''}><span>Eu, dono, fico ${no(e.area)}</span></label>` : ''}
${e.n ? `<div class="gr">${Array.from({ length: e.n }, (_, k) => `<div class="h4"><label>Nome ${e.n > 1 ? k + 1 : ''} (opcional)<input id="gn${i}-${k}" value="${esc(e.nomes[k] || '')}" placeholder="${esc(rot(e, k))}" data-g="nomes" data-i="${i}" data-k="${k}"></label><label>Trabalha<select id="gh${i}-${k}" data-g="jorn" data-i="${i}" data-k="${k}">${[[42, 'O dia inteiro'], [30, '6 horas por dia'], [25, '5 horas por dia'], [20, '4 horas por dia']].map(([v, t]) => `<option value="${v}" ${H(e)[k] === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>`).join('')}</div>` : ''}
${e.area === 'Equipe' && e.n > 1 ? `<div class="gr"><p>Quantas precisam estar na loja ao mesmo tempo, no mínimo?</p><div class="seg" role="group" aria-label="Mínimo ao mesmo tempo">${[0, 1, 2, 3, 4, 5].filter(x => x < e.n + 1).map(x => `<button aria-pressed="${(e.min || 0) === x}" data-a="gMin" data-v="${x}">${x || 'Não sei'}</button>`).join('')}</div></div>` : ''}</div>`).join('')}</div>
<div class="lin"><button class="b" data-a="gFun">Adicionar outra função</button></div>
${eqs().filter(e => e.n).length > 1 ? `<div class="gr"><h2>Uma pode ficar no lugar da outra?</h2><p>Por exemplo: quem atende também sabe ficar no caixa na hora do almoço. Precisa ter treino, e a tarefa precisa caber na função dela.</p><div class="ops">${op(g.ajuda === true, 'data-a="gAjuda" data-v="1"', 'Sim, elas se revezam')}${op(g.ajuda === false, 'data-a="gAjuda" data-v="0"', 'Não, cada uma só na sua função')}</div></div>` : ''}`,
    4: () => `<h1>Você, dono, pode cobrir quando faltar alguém?</h1>${aj('Na folga, no almoço, antes de alguém chegar ou depois de alguém sair. Exemplo: você fica no caixa enquanto a moça do caixa almoça.')}<p class="rot">Escolha uma opção ${O}</p><div class="ops">${op(g.dono === true, 'data-a="gDono" data-v="1"', 'Sim, eu cubro quando precisar')}${op(g.dono === false, 'data-a="gDono" data-v="0"', 'Não posso ficar na loja')}</div>
${g.dono ? `<div class="gr"><h2>Em quais dias você pode?</h2>${chips(diasAb().map(d => [d, DIAS[d]]), g.ddias || diasAb(), 'gDd')}</div><div class="gr"><h2>Em quais funções você pode ficar?</h2>${chips(eqs().map(e => [e.area, e.area]), dareas(), 'gDa')}${eqs().some(e => e.critica) ? '<p class="sub">Só marque uma função que exige habilitação, como farmacêutico, se você tem o registro.</p>' : ''}</div>` : ''}`,
    5: () => `<h1>Quais são os horários de pico?</h1>${aj('São as horas de mais movimento. Nelas, o app põe todo mundo que trabalha no dia. Exemplo: na hora do almoço, num restaurante.')}<p class="rot">Escolha uma ou mais opções ${O}</p><div class="ops">${PK.filter(([k]) => k !== 'noite' || diasAb().some(d => abre(d).ate > 1080)).map(([k, t]) => op(g.pk?.[k], `data-a="gPico" data-v="${k}"`, t)).join('')}${op(g.pico === 'nao', 'data-a="gPico" data-v="nao"', 'Não sei ou é tudo igual')}</div>
${PK.filter(([k]) => g.pk?.[k]).map(([k, t]) => `<div class="gr"><h2>${t}</h2><div class="h4">${tm(`gpk${k}0`, `pk.${k}.0`, g.pk[k][0], 'Começa às')}${tm(`gpk${k}1`, `pk.${k}.1`, g.pk[k][1], 'Termina às')}</div></div>`).join('')}${g.pico === 'sim' ? '<p class="sub">Os horários acima são só uma sugestão. Troque pelos seus.</p>' : ''}`
  };
  const tudo = () => g.eq.length === 1 && g.eq[0].area === 'Equipe';
  const rot = (e, k) => { const n = PAPEL[e.area] || e.area; return e.n > 1 ? `${n} ${k + 1}` : n; };
  const dareas = () => g.dareas || eqs().filter(e => !e.critica).map(e => e.area);
  const erro = p => p === 1 && !g.seg ? 'Escolha o tipo de negócio.' : p === 2 && !diasAb().length ? 'Marque pelo menos um dia.' : p === 2 && diasAb().some(d => abre(d).ate <= abre(d).de) ? 'A hora de fechar precisa ser depois da hora de abrir. Se a sua casa fecha depois da meia-noite, use o modo completo.' : p === 2 && g.almoco && !(g.ade > g.de && g.aate > g.ade && g.aate < g.ate) ? 'O horário de almoço precisa ficar entre abrir e fechar.'
    : p === 3 && !eqs().some(e => e.n) ? 'Diga quantas pessoas trabalham com você.' : p === 3 && eqs().reduce((s, e) => s + e.n, 0) > 20 ? 'Para mais de 20 pessoas, use o modo completo.' : p === 3 && eqs().filter(e => e.n).length > 1 && g.ajuda == null ? 'Responda se uma pode ficar no lugar da outra.' : p === 4 && g.dono == null ? 'Escolha uma das opções.' : p === 5 && !(g.pico === 'nao' || g.pico === 'sim' && Object.keys(g.pk || {}).length) ? 'Escolha pelo menos uma opção. Se não souber, marque a última.' : p === 5 && g.pico === 'sim' && Object.values(g.pk).some(([a, b]) => b <= a) ? 'O pico precisa terminar depois de começar.' : p === 5 && g.pico === 'sim' && Object.values(g.pk).some(([a, b]) => !diasAb().some(d => a < abre(d).ate && b > abre(d).de)) ? 'Um dos horários de pico fica fora do horário da loja.' : '';
  const aj = t => `<p class="ajuda">${t}</p>`, tipo = t => /^(Escolha|Marque|Diga|Responda)/.test(t) ? 'falta' : 'erro';
  const msgCampo = () => { const e = erro(g.passo); return `<p class="campo-msg ${tipo(e)}" id="motivoG" role="status"${e ? '' : ' hidden'}>${e}</p>`; };
  const telaGuia = () => `<section class="guia">${passos[g.passo]()}${msgCampo()}${ctx.aviso()}</section>`;
  // barra fixa do passo a passo: Voltar e a ação principal (desligada, com o motivo, enquanto falta resposta)
  function barra(r) { const oc = ctx.ocupado() ? 'disabled' : '', f = falta();
    if (r === 'conta') return { volta: '<a class="b" href="#inicio">Voltar</a>', vai: `<button class="b p" id="seguir" data-a="gLer">Continuar</button>` };
    if (r === 'guia') return { volta: `<button class="b" data-a="${g.passo > 1 || g.texto ? 'gVolta' : 'gConta'}">Voltar</button>`, vai: `<button class="b p" id="seguir" data-a="gVai" ${oc || erro(g.passo) ? 'disabled' : ''}>${g.texto ? 'Continuar' : g.passo < 5 ? 'Continuar' : 'Conferir as respostas'}</button>`, motivo: erro(g.passo) };
    if (r === 'entendi') return { volta: g.texto ? '<button class="b" data-a="gConta">Voltar ao texto</button>' : '<button class="b" data-a="gPasso" data-v="5">Voltar</button>', vai: f.length ? `<button class="b p" id="seguir" data-a="gPasso" data-v="${f[0]}">Responder o que falta</button>` : `<button class="b p" id="seguir" data-a="gMontar" ${oc}>Montar minha escala</button>` };
    if (r === 'pronta' && ctx.S().guia && Object.keys(ctx.S().escala).length) return { volta: '<button class="b" data-a="gMudar">Mudar respostas</button>', vai: `<button class="b p" id="seguir" data-a="pdf" ${oc}>Baixar em PDF</button>` };
    return r === 'pronta' ? barra('guia') : null; }

  /* ---------- fala: o áudio vai para a função ler-negocio pelo site e nunca é guardado ---------- */
  const el = i => document.getElementById(i), LIM = 60, AVISO = 'Sua fala ou seu texto será enviado ao Google só para entender o pedido. Não diga documentos, salários nem dados de saúde.';
  const ERRO = { plano: 'Falar com o app faz parte da versão Completo.', limite: 'Você usou todas as leituras de hoje. Escreva ou responda às perguntas.', audio_longo: 'A gravação ficou longa demais. Grave até 1 minuto.' };
  let rec = null, fluxo = null, rel = null, seg = 0, som = null, url = '', aceite = false, fase = ''; // fase: '' | ouvindo | pronta | lendo
  const mmss = n => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`, vozMsg = t => { if (el('vozst')) el('vozst').textContent = t; };
  function pinta() { const c = el('voz'); if (!c) return; c.hidden = !Ponte.voz; if (!Ponte.voz) return;
    c.innerHTML = `<div class="gravar">${fase === 'ouvindo' ? `<p>Pode falar, estou ouvindo. <b id="vozt">${mmss(seg)}</b> de ${mmss(LIM)}</p><div class="lin"><button class="b p" type="button" data-a="gFala">Parar</button></div>` : fase === 'pronta' ? `<p>Ouça antes de enviar, se quiser.</p><audio controls src="${url}"></audio><div class="lin"><button class="b p" type="button" data-a="gEnvia">Usar esta gravação</button><button class="b" type="button" data-a="gFala">Gravar de novo</button></div>` : fase === 'lendo' ? '<p>Entendendo o que você disse…</p>' : `<p>Prefere falar? Toque no botão e conte como é o seu negócio.</p><div class="lin"><button class="b p" type="button" data-a="gFala">Falar</button></div>`}<span class="sub" id="vozst" role="status"></span></div>`; }
  const larga = () => { clearInterval(rel); fluxo?.getTracks().forEach(t => t.stop()); fluxo = null; };
  function consente(fn) { if (aceite) return fn(); ctx.pergunta('Posso enviar ao Google?', AVISO, 'Pode enviar', () => { aceite = true; fn(); }); }
  async function grava() {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return vozMsg('Este navegador não grava áudio. Você pode escrever.');
    try { fluxo = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { return vozMsg('O microfone não foi liberado. Toque no cadeado ao lado do endereço do site, permita o microfone e tente de novo. Se preferir, escreva.'); }
    const partes = []; rec = new MediaRecorder(fluxo); rec.ondataavailable = e => partes.push(e.data);
    rec.onstop = () => { larga(); if (fase !== 'ouvindo') return; som = new Blob(partes, { type: rec.mimeType }); if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(som); fase = seg < 1 ? '' : 'pronta'; pinta(); if (!fase) vozMsg('Ficou curto demais. Tente de novo.'); };
    seg = 0; fase = 'ouvindo'; rec.start(); pinta(); rel = setInterval(() => { seg++; if (el('vozt')) el('vozt').textContent = mmss(seg); if (seg >= LIM) rec.stop(); }, 1000);
  }
  async function wav(blob) { // mono, 16 kHz, 16 bits, em base64
    const ac = new AudioContext(), b = await ac.decodeAudioData(await blob.arrayBuffer()); ac.close(); const n = Math.ceil(Math.min(b.duration, LIM + 1) * 16000), off = new OfflineAudioContext(1, n, 16000), src = off.createBufferSource(); src.buffer = b; src.connect(off.destination); src.start();
    const x = (await off.startRendering()).getChannelData(0), v = new DataView(new ArrayBuffer(44 + n * 2)), txt = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    txt(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); txt(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); txt(36, 'data'); v.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) { const s = Math.max(-1, Math.min(1, x[i])); v.setInt16(44 + i * 2, s < 0 ? s * 32768 : s * 32767, true); }
    const u = new Uint8Array(v.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s);
  }
  async function le(corpo, volta) { // pede a leitura; se falhar, devolve a pessoa para onde estava
    fase = 'lendo'; pinta(); const m = await Ponte.ler(corpo).catch(() => ({ ok: false })); fase = ''; pinta();
    if (!m.ok) return volta(ERRO[m.erro] || (corpo.audio ? 'Não consegui ouvir agora. Você pode escrever ou responder às perguntas.' : 'Não consegui entender agora. Escreva de outro jeito ou responda às perguntas.'));
    if (m.r.transcricao) g.frase = m.r.transcricao; interpreta(m.r);
  }

  /* ---------- conte do seu jeito ---------- */
  const EX = ['Tenho uma loja de bijuteria, abro de segunda a sexta das 8 às 18 e sábado das 8 às 13. Tenho 2 meninas no atendimento, 1 no caixa e eu, dono, cubro quando precisa. O pico é das 9 às 11 e das 14 às 16.', 'Tenho 3 pessoas que fazem de tudo e eu também ajudo. A loja abre das 9 às 19, de segunda a sábado.', 'Restaurante de terça a domingo, das 11 às 22. São 4 na cozinha, 3 garçons e 1 caixa.'];
  const telaConta = () => `<section class="guia"><h1>Conte como é o seu negócio</h1><p>Escreva do seu jeito, como numa conversa. Ou toque em Falar.</p>
<label>Que negócio é, quando abre, quantas pessoas trabalham e se você ajuda<textarea id="gfrase" rows="6" data-g="frase" placeholder="Tenho uma loja de…">${esc(g.frase)}</textarea></label><div id="voz" hidden></div>${ctx.aviso()}
<div class="lin"><button class="b" data-a="gPerg">Prefiro responder perguntas, uma de cada vez</button></div>
<div class="gr"><h2>Exemplos</h2><p class="sub">Toque em um para usar como modelo e trocar pelos seus dados.</p><div class="ops um2">${EX.map((t, i) => `<button class="op" data-a="gEx" data-v="${i}"><span>${t}</span></button>`).join('')}</div></div></section>`;
  const falta = () => [1, 2, 3, 4, 5].filter(p => p === 2 ? !g.visto || erro(2) : erro(p));
  function telaEntendi() {
    const f = falta(), e = eqs(), hor = agrupa([0, 1, 2, 3, 4, 5, 6].map(d => { const h = abre(d); return h ? `das ${hora(h.de)} às ${hora(h.ate)}` : null; })).map(x => `${maiu(diasTxt(x.dias))}, ${x.v}`), fe = [0, 1, 2, 3, 4, 5, 6].filter(d => !abre(d));
    const jor = x => { const m = H(x).filter(h => h < 42).length; return m ? ` (${m === x.n ? '' : m + ' em '}meio período)` : ''; };
    const linhas = [[1, 'Negócio', g.seg ? (g.seg === 'outro' && g.outro?.trim() ? esc(g.outro.trim()) : DESC[g.seg]) + (g.nome ? `: ${esc(g.nome)}` : '') : ''], [2, 'Horário', g.visto ? hor.join('<br>') + (g.almoco ? `<br>Fecha para o almoço das ${hora(g.ade)} às ${hora(g.aate)}` : '') + (fe.length ? `<br>Fechado: ${diasTxt(fe)}` : '') : ''],
      [3, 'Equipe', e.map(x => x.n ? `${x.n} ${x.area === 'Equipe' ? (x.n > 1 ? 'pessoas que fazem de tudo' : 'pessoa que faz de tudo') : esc(no(x.area))}${jor(x)}` : `Você fica ${no(x.area)}`).join('<br>') + (e.filter(x => x.n).length > 1 ? g.ajuda == null ? '<br><b>Falta dizer se uma pode ficar no lugar da outra.</b>' : g.ajuda ? '<br>Uma cobre a outra' : '<br>Cada uma só na sua função' : '')], [4, 'Você, dono', g.dono == null ? '' : g.dono ? 'Cobre quando faltar alguém' : 'Não fica na loja'], [5, 'Horário de pico', g.pico === 'nao' ? 'Movimento igual o dia todo' : g.pico === 'sim' ? Object.values(g.pk || {}).sort((a, b) => a[0] - b[0]).map(([a, b]) => `das ${hora(a)} às ${hora(b)}`).join(' e ').replace(/^d/, 'D') : '']];
    return `<section class="guia"><div class="gr"><h1>${f.length ? f.length === 1 ? 'Entendi quase tudo. Falta uma resposta' : `Faltam ${f.length} respostas` : g.texto ? 'Foi isto que eu entendi' : 'Confira o que você respondeu'}</h1><p class="ajuda">${f.length ? 'Confira o que está certo e responda só o que falta.' : 'Este é o resumo do que você cadastrou. Se algo estiver errado, toque em Mudar ao lado.'}</p></div>
<ul class="lst ent">${linhas.map(([p, t, v]) => `<li class="${f.includes(p) ? 'ff' : 'okk'}"><span class="st" aria-hidden="true">${f.includes(p) ? '!' : ''}</span><span><b>${t}</b><br>${v || 'Não encontrei essa informação.'}</span><button class="b" data-a="gPasso" data-v="${p}">${f.includes(p) ? 'Responder' : 'Mudar'}</button></li>`).join('')}</ul>
${g.avisos.map(a => `<p class="nota olho">${esc(a)}</p>`).join('')}${ctx.aviso()}
${g.texto && Ponte.voz && g.frase ? '<div class="lin"><button class="b" data-a="gOutra">Não foi isso que eu quis dizer</button></div>' : ''}</section>`;
  }
  // lido: resposta da função ler-negocio, no mesmo formato de Leitor.ler. Sem ela, vale o leitor por regras deste navegador
  function interpreta(lido) {
    const r = lido || Leitor.ler(g.frase), n = novo(); n.frase = g.frase; n.nome = g.nome; n.texto = true; if (r.picos.length) { n.pico = 'sim'; n.pk = {}; for (const [a, b] of r.picos) n.pk[a < 690 ? 'manha' : a < 810 ? 'meio' : a < 1050 ? 'tarde' : 'noite'] = [a, b]; } else if (r.picoIgual) n.pico = 'nao'; n.seg = r.seg || ''; n.avisos = r.avisos;
    if (!Object.keys(r.horas).length && !r.eq.length && !lido && Ponte.voz && g.frase.length > 14) return consente(() => le({ texto: g.frase }, t => ctx.diz(t)));
    if (!Object.keys(r.horas).length && !r.eq.length) return ctx.diz('Não consegui entender. Diga quando a loja abre e quantas pessoas trabalham, como nos exemplos abaixo, ou responda às perguntas.');
    const ds = Object.keys(r.horas).map(Number); if (ds.length) { n.visto = true; n.dias = U.filter(d => r.horas[d]); const c = {}; n.dias.forEach(d => { const k = r.horas[d].join(); c[k] = (c[k] || 0) + 1; }); const top = Object.entries(c).sort((a, b) => b[1] - a[1]);
      if (top.length) [n.de, n.ate] = top[0][0].split(',').map(Number); if (top.length > 1) n.avisos.push('Você disse horários diferentes em dias de semana. Aqui uso um só; para separar dia a dia, use o modo de detalhes.');
      for (const [k, d] of [['sab', 5], ['dom', 6]]) n[k] = r.horas[d] ? { ab: true, de: r.horas[d][0], ate: r.horas[d][1] } : { ...n[k], ab: false }; }
    if (r.almoco) { n.almoco = true; [n.ade, n.aate] = r.almoco; }
    n.eq = r.eq.map(e => ({ ...e, nomes: [] })); if (n.eq[0]?.area !== 'Equipe' && n.seg) for (const a of Modelos[n.seg].areas) if (!n.eq.some(e => e.area === a.nome)) n.eq.push({ area: a.nome, critica: !!a.critica, n: 0, nomes: [] });
    n.dono = r.dono; n.ajuda = r.ajuda; g = n; guarda(); ctx.ir('entendi'); scrollTo(0, 0);
  }

  /* ---------- das respostas para a escala ---------- */
  function estado() {
    const S = ctx.novo(g.seg), hs = [0, 1, 2, 3, 4, 5, 6].map(d => abre(d)); S.neg.nome = g.nome.trim(); if (g.seg === 'outro') S.neg.outro = (g.outro || '').trim(); S.guia = true;
    S.horas = hs.map((h, d) => h ? { ab: true, de: h.de, ate: h.ate } : { ab: false, de: g.de, ate: g.ate });
    const cortes = h => g.almoco && h.de < g.ade && h.ate > g.aate ? [[h.de, g.ade], [g.aate, h.ate]] : [[h.de, h.ate]];
    const semana = hs.reduce((s, h) => s + (h ? cortes(h).reduce((x, [a, b]) => x + b - a, 0) : 0), 0);
    S.areas = []; S.pess = [];
    for (const e of eqs()) { const m = new Map(); hs.forEach((h, d) => { if (h) for (const [a, b] of cortes(h)) { const k = a + '-' + b; if (!m.has(k)) m.set(k, { id: uid(), dias: [], de: a, ate: b % 1440, qtd: 1 }); m.get(k).dias.push(d); } });
      const soma = H(e).reduce((x, y) => x + y, 0), q = e.min || Math.max(1, Math.floor(soma * 60 * .65 / semana)), a = { id: uid(), nome: e.area, critica: !!e.critica, faixas: [...m.values()].map(f => ({ ...f, qtd: q })) }; S.areas.push(a);
      if (g.pico === 'sim') { const dia = Math.floor(e.n * 5 / diasAb().length); a.cheio = Math.max(q, Math.min(e.n, dia)); a.fora = Math.min(q, a.cheio); } // no pico, todos os que trabalham no dia
      for (let k = 0; k < e.n; k++) S.pess.push(ctx.pessoa(a.id, (e.nomes[k] || '').trim() || rot(e, k), H(e)[k] < 42 ? { tipo: 'parcial', horas: H(e)[k] } : { horas: S.limite })); if (e.eu && !e.n) g.dono = true; }
    const id = n => S.areas.filter(a => n.includes(a.nome)).map(a => a.id);
    S.apoio = { dono: !!g.dono, dias: g.dono ? (g.ddias || diasAb()).filter(d => hs[d]) : [], areas: g.dono ? id([...dareas(), ...eqs().filter(e => e.eu && !e.n).map(e => e.area)]) : [], ajuda: g.ajuda && S.areas.length > 1 ? S.areas.map(a => a.id) : [] };
    if (g.almoco) S.almoco = [g.ade, g.aate];
    S.pico = null; S.picos = g.pico === 'sim' ? Object.values(g.pk).sort((a, b) => a[0] - b[0]).map(([de, ate]) => ({ id: uid(), de, ate, dias: diasAb().filter(d => Math.min(ate, abre(d).ate) - Math.max(de, abre(d).de) >= 30) })).filter(p => p.dias.length) : [];
    return S;
  }

  /* ---------- resposta ---------- */
  // junta dias iguais: [{dias, itens}]
  function agrupa(porDia) { const m = new Map(); porDia.forEach((v, d) => { if (v == null) return; const k = JSON.stringify(v); if (!m.has(k)) m.set(k, { dias: [], v }); m.get(k).dias.push(d); }); return [...m.values()]; }
  const turnoTxt = t => `das ${hora(t.in)} às ${hora(t.out)}` + (t.bs == null ? '' : t.be - t.bs >= 45 ? `, com ${t.bs >= 630 && t.bs <= 870 ? 'almoço' : 'intervalo'} das ${hora(t.bs)} às ${hora(t.be)}` : `, com pausa das ${hora(t.bs)} às ${hora(t.be)}`);
  function motivo(S, b) { const eq = S.pess.filter(p => p.area === b.area && p.id !== b.id && p !== ctx.donoP()), dia = eq.map(p => [p, ctx.semanas(p)[b.w][b.d]]);
    const pausa = dia.filter(([, t]) => t && t.bs != null && t.bs <= b.a + 1 && t.be >= b.b - 1).map(x => x[0].nome), antes = dia.filter(([, t]) => t && t.in >= b.b - 1).map(x => x[0].nome), dep = dia.filter(([, t]) => t && t.out <= b.a + 1).map(x => x[0].nome), folga = dia.filter(([, t]) => !t).map(x => x[0].nome);
    const n = l => l.length > 2 ? `${l.length} pessoas` : l.join(' e '), so = eq.length && folga.length === eq.length;
    if (so && S.apoio?.ajuda.includes(b.area)) { const sub = S.pess.filter(p => p.area !== b.area && p.id !== b.id && S.apoio.ajuda.includes(p.area)).filter(p => { const t = ctx.semanas(p)[b.w][b.d]; return t && t.bs != null && t.bs <= b.a + 1 && t.be >= b.b - 1; }).map(p => p.nome); if (sub.length) return `pausa de ${n(sub)}`; }
    return so ? `folga de ${n(folga)}` : pausa.length ? `intervalo de ${n(pausa)}` : antes.length && !dep.length ? `até ${n(antes)} chegar${antes.length > 1 ? 'em' : ''}` : dep.length ? `depois que ${n(dep)} ${dep.length > 1 ? 'saem' : 'sai'}` : folga.length ? `folga de ${n(folga)}` : ''; }
  function linhasApoio(S, blocos, W, quem) { // quem: true = dono; id = funcionário
    const sel = blocos.filter(b => quem === true ? b.dono : b.id === quem), r = [];
    for (let w = 0; w < W; w++) for (const { dias, v } of agrupa(Array.from({ length: 7 }, (_, d) => { const l = sel.filter(b => b.w === w && b.d === d).map(b => { const m = motivo(S, b); return `das ${hora(b.a)} às ${hora(b.b)} ${no(S.areas.find(a => a.id === b.area).nome)}${m ? ` (${m})` : ''}`; }); return l.length ? l : null; }))) r.push({ w, dias: maiu(diasTxt(dias)), itens: v });
    return r;
  }
  function linhasPessoa(S, p, W) { return ctx.semanas(p).slice(0, W).map(s => ({ turnos: agrupa(s.map(t => t && turnoTxt(t))).map(x => `<b>${maiu(diasTxt(x.dias))}:</b> ${x.v}.`), folga: diasTxt(s.map((t, d) => t ? -1 : d).filter(d => d >= 0)), tot: s.reduce((a, t) => a + (t ? Motor.conta(t).computado : 0), 0) })); }
  function telaPronta() {
    const S = ctx.S(); if (!S.guia || !Object.keys(S.escala).length) return telaGuia();
    const W = ctx.cfg().semanas, C = ctx.cobertura(), falta = C.L.reduce((s, x) => s + x.total, 0), F = ctx.frases(C.L), sm = w => W > 1 ? `<p class="sub">Semana ${w + 1}</p>` : '';
    const dono = linhasApoio(S, C.blocos, W, true), semDono = C.total ? ctx.semDono() : C.L, ref = semDono.map(x => [x, Motor.reforco(x.a, ctx.cfg(), x)]).filter(x => x[1]);
    const bloco = l => Array.from({ length: W }, (_, w) => { const i = l.filter(x => x.w === w); return i.length ? sm(w) + `<ul class="lst">${i.map(x => `<li><span><b>${x.dias}</b><br>${x.itens.map(esc).join('<br>')}</span></li>`).join('')}</ul>` : ''; }).join('');
    const curta = S.pess.some(p => p.tipo === 'clt' && ctx.semanas(p).some(s => { const t = s.reduce((a, x) => a + (x ? Motor.conta(x).computado : 0), 0); return t < p.horas * 60 - 9; }));
    return `<section class="guia res"><div class="gr"><h1>${falta < 1 ? C.total ? `Sua equipe dá conta, com você na loja ${hm(C.total)} por semana` : 'Sua equipe dá conta sozinha' : `Ainda faltam ${hm(falta)} por semana para a loja não ficar descoberta`}</h1><p>${W > 1 ? 'São duas semanas que se alternam.' : 'A escala é igual toda semana.'} Cada funcionário tem duas folgas por semana, intervalo quando o turno passa de 4 horas e no máximo 42 horas.</p></div>
${falta >= 1 ? `<div class="gr"><h2>Onde falta gente</h2><ul class="lst">${F.slice(0, 8).map(f => `<li><span>${esc(f.txt)}</span></li>`).join('')}</ul></div>` : ''}
<div class="gr"><h2>Horário de cada pessoa</h2>${S.pess.map(p => `<article class="area"><h3>${esc(p.nome)}</h3>${linhasPessoa(S, p, W).map((s, w) => `<div>${sm(w)}${s.turnos.map(t => `<p>${t}</p>`).join('')}<p><b>Folga:</b> ${s.folga}.</p><p class="sub">${hm(s.tot)} de trabalho na semana.</p></div>`).join('')}${(l => l.length ? `<div><p><b>Também cobre:</b></p>${bloco(l)}</div>` : '')(linhasApoio(S, C.blocos, W, p.id))}</article>`).join('')}</div>
${curta ? '<p class="nota">Quem trabalha em dia mais curto faz menos de 42 horas na semana. O salário continua inteiro e a pessoa não fica devendo hora. Confirme isso com o seu contador.</p>' : ''}
${dono.length ? `<div class="gr"><h2>Quando você precisa estar na loja</h2>${bloco(dono)}</div>` : ''}
${ref.length || semDono.some(x => x.total >= 1) ? `<div class="gr"><h2>${C.total ? 'E se você não puder cobrir?' : 'Como resolver'}</h2>${ref.map(([x, r]) => `<p class="nota">Uma pessoa de meio período ${esc(no(x.a.nome))}, das ${hora(r.t.in)} às ${hora(r.t.out)}, ${diasTxt(r.dias)}, cobre ${Math.round(r.resolve * 100)}% do que falta nessa função. São ${r.horas.toLocaleString('pt-BR')} horas por semana.</p>`).join('')}<p>Para os horários curtos ${ref.length ? 'que ainda sobrarem' : 'que faltam'}, dá para abrir um pouco mais tarde, fechar um pouco mais cedo ou deixar uma pessoa cuidando de tudo nesses minutos, sem contratar.</p></div>` : ''}
${ctx.aviso()}<div class="gr"><h2>E agora?</h2><div class="lin"><a class="b" href="#mes" style="text-decoration:none">Ver o mês</a><a class="b" href="#relatorio" style="text-decoration:none">Mandar pelo WhatsApp</a><a class="b" href="#escala" style="text-decoration:none">Ver e ajustar a escala</a></div></div>
<p class="sub">Antes de aplicar, mostre a escala ao seu contador. A convenção coletiva da sua cidade pode ter regras próprias para sábado, domingo e feriado.</p></section>`;
  }
  const telaInicio = () => { const S = ctx.S(); return `<section class="guia"><div class="gr"><h1>Vamos montar a escala do seu negócio</h1><p>Duas folgas por semana e até 42 horas para cada funcionário, sem deixar horário descoberto.</p></div>
<div class="caminhos"><article class="caminho dest"><div class="etqs"><span class="etq">Automático</span>${selo()}</div><h2>Não sabe montar a escala da sua equipe?</h2><p>Informe quem trabalha, os dias e horários de funcionamento da sua empresa. A inteligência do aplicativo monta a escala completa para você.</p><button class="b p grande" data-a="gNovo">Montar escala automaticamente</button></article>
<article class="caminho"><span class="etq">Personalizado</span><h2>Prefere definir cada detalhe da escala?</h2><p>Cadastre setores, funcionários, folgas e horários. O aplicativo organiza as informações, verifica as regras e identifica onde faltam colaboradores.</p><button class="b grande" data-a="gCompleto">Montar escala personalizada</button></article></div>
${S.exemplo ? '<p class="sub"><a href="#escala" style="color:inherit">Ver um exemplo pronto</a></p>' : !S.pess.length ? '' : `<div class="lin"><a class="b" style="text-decoration:none" href="#${S.guia && ctx.completo() ? 'pronta' : 'escala'}">Continuar a escala${S.neg.nome ? ' de ' + esc(S.neg.nome) : ' que já comecei'}</a></div>`}</section>`; };

  const liga = (l, v) => { const i = l.indexOf(v); i < 0 ? l.push(v) : l.splice(i, 1); return l; }, muda = f => { f(); guarda(); ctx.render(); };
  const topo = () => { ctx.render(); scrollTo(0, 0); };
  const acao = {
    gNovo() { ctx.ir('conta'); }, gConta() { ctx.ir('conta'); }, gPerg() { if (g.texto) { const f = g.frase; g = novo(); g.frase = f; } g.passo = 1; guarda(); ctx.ir('guia'); scrollTo(0, 0); },
    gMudar() { if (g.texto) return ctx.ir('entendi'); g.passo = 1; guarda(); ctx.ir('guia'); }, gFala() { if (fase === 'ouvindo') return rec.stop(); if (fase !== 'lendo') consente(grava); }, async gEnvia() { const a = som; fase = 'lendo'; pinta(); let w; try { w = await wav(a); } catch { fase = 'pronta'; pinta(); return vozMsg('Não consegui preparar o áudio. Grave de novo ou escreva.'); } le({ audio: w }, vozMsg); }, gOutra() { consente(() => le({ texto: g.frase }, t => ctx.diz(t))); }, gLer() { if (fase === 'ouvindo' || fase === 'lendo') return; g.frase = document.getElementById('gfrase').value.trim(); interpreta(); }, gEx(b) { g.frase = EX[+b.dataset.v]; guarda(); ctx.render(); scrollTo(0, 0); document.getElementById('gfrase').focus(); },
    gPasso(b) { g.passo = +b.dataset.v; guarda(); ctx.ir('guia'); scrollTo(0, 0); }, gMontar() { ctx.aplicar(estado()); }, gMin(b) { muda(() => g.eq[0].min = +b.dataset.v); }, gCompleto() { ctx.ir('negocio'); },
    gSeg(b) { muda(() => { if (g.seg !== b.dataset.v) { g.seg = b.dataset.v; if (g.texto && eqs().length) { if (!tudo()) for (const a of Modelos[g.seg].areas) if (!g.eq.some(e => e.area === a.nome)) g.eq.push({ area: a.nome, critica: !!a.critica, n: 0, nomes: [] }); return; } const m = Modelos[g.seg]; g.eq = m.areas.map(a => ({ area: a.nome, critica: !!a.critica, n: 0, nomes: [] })); g.ajuda = null; g.dareas = null; } }); },
    gDia(b) { muda(() => { liga(g.dias, +b.dataset.v).sort(); g.ddias = null; }); },
    gMais(b) { muda(() => { const e = g.eq[+b.dataset.v]; e.n++; e.eu = false; g.dareas = null; }); }, gMenos(b) { muda(() => { const e = g.eq[+b.dataset.v]; e.n = Math.max(0, e.n - 1); g.dareas = null; }); },
    gFun() { ctx.texto('Qual é a função?', 'Adicionar', v => { if (v && !g.eq.some(e => e.area.toLowerCase() === v.toLowerCase())) muda(() => g.eq.push({ area: v, n: 1, nomes: [] })); }); },
    gAjuda(b) { muda(() => g.ajuda = b.dataset.v === '1'); }, gDono(b) { muda(() => g.dono = b.dataset.v === '1'); }, gPico(b) { muda(() => { const k = b.dataset.v; if (k === 'nao') { g.pico = 'nao'; g.pk = {}; return; } g.pk = g.pk || {}; if (g.pk[k]) delete g.pk[k]; else { const x = PK.find(y => y[0] === k); g.pk[k] = [x[2], x[3]]; } g.pico = Object.keys(g.pk).length ? 'sim' : ''; }); },
    gDd(b) { muda(() => { g.ddias = liga([...(g.ddias || diasAb())], +b.dataset.v); }); }, gDa(b) { muda(() => { g.dareas = liga([...dareas()], b.dataset.v); }); },
    gVolta() { if (g.texto) return ctx.ir('entendi'); g.passo--; guarda(); topo(); },
    gVai() { const e = erro(g.passo); if (e) { ctx.diz(e); return; } if (g.passo === 2) g.visto = true; if (g.texto) { guarda(); const f = falta(); if (f.length) { g.passo = f[0]; guarda(); return topo(); } ctx.ir('entendi'); return scrollTo(0, 0); } if (g.passo < 5) { g.passo++; guarda(); return topo(); } guarda(); ctx.ir('entendi'); scrollTo(0, 0); }
  };
  function mudou(el) { if (el.dataset.g.startsWith('pk.')) { const [, q, i] = el.dataset.g.split('.'), t = min(el.value); if (t != null && g.pk?.[q]) { g.pk[q][+i] = t; guarda(); } return; }
    const [k, s] = el.dataset.g.split('.'), v = el.type === 'checkbox' ? el.checked : el.type === 'time' ? min(el.value) : el.value; if (v == null) return;
    if (k === 'tudo') { if (v) g.eq = [{ area: 'Equipe', critica: false, n: Math.max(1, g.eq.reduce((x, e) => x + e.n, 0)), nomes: [] }]; else { g.eq = Modelos[g.seg || 'outro'].areas.map(a => ({ area: a.nome, critica: !!a.critica, n: 0, nomes: [] })); g.ajuda = null; } g.dareas = null; guarda(); return ctx.render(); }
    if (k === 'eu') { g.eq[+el.dataset.i].eu = v; if (v) g.dono = true; g.dareas = null; guarda(); return; } if (k === 'jorn') { const e = g.eq[+el.dataset.i]; H(e)[+el.dataset.k] = +v; guarda(); return; }
    if (k === 'ate' || s === 'ate') { if (v === 0) { if (s) g[k].ate = 1440; else g.ate = 1440; guarda(); return; } }
    if (k === 'nomes') g.eq[+el.dataset.i].nomes[+el.dataset.k] = v; else if (s) { g[k][s] = v; if (s === 'ab') g.ddias = null; } else g[k] = v; guarda(); if (el.type === 'checkbox') ctx.render(); }
  return { barra, motivo: r => r === 'guia' ? erro(g.passo) : '', estado: () => ({ texto: g.texto, passo: g.passo, frase: !!g.frase.trim(), falta: falta().length, feito: p => !erro(p) && (p !== 2 || g.visto) }), solta() { if (fase === 'ouvindo' && location.hash !== '#conta') { fase = ''; try { rec.stop(); } catch {} } }, depois: pinta, telas: { inicio: telaInicio, conta: telaConta, entendi: telaEntendi, guia: telaGuia, pronta: telaPronta }, acao, mudou, linhasApoio, diasTxt, foto: () => g, volta: x => { g = x?.eq ? x : novo(); } };
};
