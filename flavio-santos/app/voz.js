/* Escala 5×2: "Falar" no "Conte como é o seu negócio", sem chave de API e sem servidor.
   Usa o reconhecimento de fala do próprio navegador (no Chrome e no Android é o do Google; no iPhone, o da Apple).
   A fala vira texto dentro da caixa, e esse texto é lido pelo leitor.js do Ápice Equipes, como se a pessoa tivesse digitado.
   Navegador sem o recurso (ex.: Firefox): o botão não aparece e vale o microfone do teclado. */
(() => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return;
  const LIM = 90; // segundos
  let rec = null, base = '', finais = '', ouvindo = false, relogio = null;

  const caixa = () => document.getElementById('gfrase');
  const st = t => { const p = document.getElementById('n7vozst'); if (p) p.textContent = t; };
  const botao = () => document.getElementById('n7voz');
  function pinta() {
    const b = botao(); if (!b) return;
    b.textContent = ouvindo ? '■ Parar' : '🎤 Falar';
    b.classList.toggle('p', ouvindo);
    b.setAttribute('aria-pressed', ouvindo ? 'true' : 'false');
  }
  function grava(texto) {
    const c = caixa(); if (!c) return;
    c.value = texto;
    c.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function para() { if (rec && ouvindo) { try { rec.stop(); } catch (e) { console.error('voz: stop', e); } } }
  function comeca() {
    const c = caixa(); if (!c) return;
    base = c.value.trim(); finais = '';
    rec = new SR();
    rec.lang = 'pt-BR'; rec.continuous = true; rec.interimResults = true;
    rec.onresult = e => {
      let prov = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) finais += (finais ? ' ' : '') + t.trim(); else prov += t;
      }
      const c2 = caixa(); if (c2) c2.value = [base, finais, prov.trim()].filter(Boolean).join(' ');
    };
    rec.onerror = e => {
      const m = {
        'not-allowed': 'O microfone não foi liberado. Toque no cadeado ao lado do endereço do site, permita o microfone e tente de novo. Se preferir, escreva.',
        'service-not-allowed': 'O microfone não foi liberado. Toque no cadeado ao lado do endereço do site, permita o microfone e tente de novo. Se preferir, escreva.',
        'no-speech': 'Não ouvi nada. Toque em Falar e fale perto do celular.',
        'audio-capture': 'Não encontrei um microfone neste aparelho. Você pode escrever.',
        network: 'Sem internet, não consigo transformar a fala em texto. Você pode escrever.',
      }[e.error];
      if (e.error !== 'aborted') { console.error('voz: erro', e.error); st(m || 'Não consegui ouvir agora. Você pode escrever.'); }
    };
    rec.onend = () => {
      ouvindo = false; clearTimeout(relogio); pinta();
      grava([base, finais].filter(Boolean).join(' '));
      if (finais) st('Pronto. Confira o texto e toque em Continuar.');
    };
    try { rec.start(); } catch (e) { console.error('voz: start', e); st('Não consegui ligar o microfone. Você pode escrever.'); return; }
    ouvindo = true; pinta(); st('Pode falar, estou ouvindo. Toque em Parar quando terminar.');
    relogio = setTimeout(para, LIM * 1000);
  }

  // A tela é redesenhada pelo app.js: quando a caixa do texto aparece, coloca o botão logo abaixo dela.
  function poe() {
    const c = caixa();
    if (!c || document.getElementById('n7vozbox')) return;
    const box = document.createElement('div');
    box.id = 'n7vozbox'; box.className = 'gravar';
    box.innerHTML = '<div class="lin"><button class="b" type="button" id="n7voz" aria-pressed="false">🎤 Falar</button></div>'
      + '<p class="nota" id="n7vozst">Toque em Falar e conte do seu jeito. A fala vira texto aqui na caixa; confira antes de continuar.</p>';
    (c.closest('label') || c).insertAdjacentElement('afterend', box);
    box.querySelector('#n7voz').addEventListener('click', () => (ouvindo ? para() : comeca()));
    pinta();
  }
  // "Continuar" com o microfone ainda ligado: grava o que já foi ouvido antes de o app ler a caixa.
  document.addEventListener('click', e => {
    if (!e.target.closest?.('[data-a="gLer"]')) return;
    const c = caixa(); if (c) c.dispatchEvent(new Event('change', { bubbles: true }));
    if (ouvindo) { rec.onend = null; ouvindo = false; clearTimeout(relogio); try { rec.abort(); } catch (x) { console.error('voz: abort', x); } }
  }, true);
  const alvo = document.getElementById('tela') || document.body;
  new MutationObserver(() => { if (!caixa() && ouvindo) para(); poe(); }).observe(alvo, { childList: true, subtree: true });
  poe();
})();
