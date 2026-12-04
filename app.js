// TROQUE pelo e-mail real do projeto: é para ele que o formulário escreve.
const EMAIL_CONTATO = 'contato@viverbem.exemplo';

const raiz = document.documentElement;
const semMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- Tamanho da letra (lembrado entre visitas) ----------
// localStorage pode lançar erro (cookies bloqueados): sem o try, o script todo para e a página fica invisível.
const lerLetra = () => { try { return Number(localStorage.getItem('viverbem-letra')); } catch { return 0; } };
let tamanho = Math.min(28, Math.max(16, lerLetra() || 20));
const aplicarLetra = () => {
  // Em %, para somar com a letra que a pessoa já configurou no navegador (20 = 125% do padrão de 16px).
  raiz.style.setProperty('--base', (tamanho / 16 * 100) + '%');
  try { localStorage.setItem('viverbem-letra', tamanho); } catch {}
  window.dispatchEvent(new Event('letra'));
};
aplicarLetra();
document.getElementById('aumentar').onclick = () => { if (tamanho < 28) { tamanho += 2; aplicarLetra(); } };
document.getElementById('diminuir').onclick = () => { if (tamanho > 16) { tamanho -= 2; aplicarLetra(); } };

// ---------- Menu no celular ----------
const menu = document.getElementById('menu');
const menuBtn = document.getElementById('menuBtn');
const fecharMenu = () => { menu.classList.remove('aberto'); menuBtn.setAttribute('aria-expanded', 'false'); menuBtn.setAttribute('aria-label', 'Abrir menu'); };
menuBtn.onclick = () => {
  const aberto = menu.classList.toggle('aberto');
  menuBtn.setAttribute('aria-expanded', aberto);
  menuBtn.setAttribute('aria-label', aberto ? 'Fechar menu' : 'Abrir menu');
};
menu.querySelectorAll('a').forEach(a => a.addEventListener('click', fecharMenu));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && menu.classList.contains('aberto')) { fecharMenu(); menuBtn.focus(); } });

// ---------- Painel de acessibilidade ----------
const acessBtn = document.getElementById('acessBtn');
const acessPainel = document.getElementById('acessPainel');
const OPCOES = ['contraste', 'cinza', 'links', 'leitura'];
let opcoes = (() => { try { return JSON.parse(localStorage.getItem('viverbem-acess')) || {}; } catch { return {}; } })();
const aplicarOpcoes = () => {
  OPCOES.forEach(o => {
    raiz.classList.toggle('a11y-' + o, !!opcoes[o]);
    acessPainel.querySelector(`[data-opcao="${o}"]`).setAttribute('aria-pressed', !!opcoes[o]);
  });
  if (!opcoes.leitura && 'speechSynthesis' in window) speechSynthesis.cancel();
  try { localStorage.setItem('viverbem-acess', JSON.stringify(opcoes)); } catch {}
};
aplicarOpcoes();
const abrirAcess = abrir => { acessPainel.hidden = !abrir; acessBtn.setAttribute('aria-expanded', abrir); };
acessBtn.onclick = () => abrirAcess(acessPainel.hidden);
acessPainel.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const acao = b.dataset.acao;
  const opcao = b.dataset.opcao;
  if (opcao === 'leitura' && !opcoes.leitura && !temVozPortugues()) { avisar('Este aparelho não tem voz em português para ler o texto.', true); return; }
  if (opcao) { opcoes[opcao] = !opcoes[opcao]; aplicarOpcoes(); }
  if (opcao === 'leitura' && opcoes.leitura) { abrirAcess(false); falar('Leitura ligada. Toque em um texto para ouvir.'); }
  else if (acao === 'aumentar') document.getElementById('aumentar').click();
  else if (acao === 'diminuir') document.getElementById('diminuir').click();
  else if (acao === 'restaurar') { opcoes = {}; aplicarOpcoes(); tamanho = 20; aplicarLetra(); avisar('Acessibilidade voltou ao padrão.'); }
  else if (acao === 'vlibras') { abrirAcess(false); abrirVLibras(); }
});
document.addEventListener('click', e => { if (!acessPainel.hidden && !e.target.closest('.acess')) abrirAcess(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !acessPainel.hidden) { abrirAcess(false); acessBtn.focus(); } });

// ---------- Ouvir o texto: voz do próprio aparelho, sem serviço de fora ----------
const pararLeitura = document.getElementById('pararLeitura');
const vozes = () => ('speechSynthesis' in window ? speechSynthesis.getVoices() : []);
// Lista vazia = o navegador ainda está carregando as vozes: deixa tentar.
const temVozPortugues = () => 'speechSynthesis' in window && (!vozes().length || vozes().some(v => v.lang.toLowerCase().startsWith('pt')));
let falaAtual = null;
let lendo = null;
const fimLeitura = () => { lendo?.classList.remove('lendo'); lendo = null; falaAtual = null; pararLeitura.hidden = true; };
const falar = (texto, el) => {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  fimLeitura();
  const fala = new SpeechSynthesisUtterance(texto);
  fala.lang = 'pt-BR';
  fala.rate = 0.9; // um pouco mais devagar que o normal
  fala.volume = 1; // máximo permitido pelo navegador; acima disso é o volume do aparelho
  // Prefere voz instalada no aparelho: as vozes "online" (Google/Microsoft) mandam o texto para fora.
  const pt = vozes().filter(v => v.lang.toLowerCase().startsWith('pt'));
  const ptBR = v => v.lang.toLowerCase().replace('_', '-') === 'pt-br';
  fala.voice = pt.find(v => v.localService && ptBR(v)) || pt.find(v => v.localService) || pt.find(ptBR) || pt[0] || null;
  // o cancel() acima dispara o "fim" da fala anterior depois: só a fala atual pode limpar a tela
  fala.onend = fala.onerror = () => { if (falaAtual === fala) fimLeitura(); };
  falaAtual = fala;
  if (el) { lendo = el; el.classList.add('lendo'); }
  pararLeitura.hidden = false;
  speechSynthesis.speak(fala);
};
pararLeitura.onclick = () => { fimLeitura(); speechSynthesis.cancel(); };
document.addEventListener('click', e => {
  // links e botões continuam funcionando normalmente (ex.: tocar no 192 liga)
  if (!opcoes.leitura || e.target.closest('a, button, input, select, textarea, label, .acess')) return;
  const el = e.target.closest('main :is(p, li, h1, h2, h3, dt, dd, figcaption, th, td), footer p');
  const texto = el?.innerText.trim();
  if (texto) falar(texto, el);
});

// VLibras (Governo Federal) só carrega quando a pessoa pede: até lá nenhum serviço de fora é acionado.
const abrirVLibras = () => {
  if (window.VLibrasWidget?.open) return window.VLibrasWidget.open();
  avisar('Carregando o VLibras…');
  const s = document.createElement('script');
  s.src = 'https://vlibras.gov.br/app/vlibras-plugin.js';
  s.onload = () => setTimeout(() => window.VLibrasWidget?.open?.(), 150); // o plugin se monta 50ms depois de carregar
  s.onerror = () => avisar('Não foi possível carregar o VLibras. Confira a internet.', true);
  document.body.append(s);
};

// ---------- Rolagem: borda do topo e botão voltar ----------
const voltarTopo = document.getElementById('voltarTopo');
const aoRolar = () => {
  const y = window.scrollY;
  raiz.classList.toggle('rolou', y > 8);
  voltarTopo.classList.toggle('mostrar', y > 900);
};
window.addEventListener('scroll', aoRolar, { passive: true });
aoRolar();
voltarTopo.onclick = () => { window.scrollTo({ top: 0, behavior: semMovimento ? 'auto' : 'smooth' }); document.querySelector('.marca').focus({ preventScroll: true }); };

// ---------- Título do topo entra linha a linha ----------
requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById('heroGrade').classList.add('hero-pronto')));

// ---------- Vídeo do topo: troca de cena, pausa, fora da tela ----------
const filme = document.getElementById('filme');
if (filme) {
  const cenas = [...filme.querySelectorAll('.cena')];
  const barras = [...filme.querySelectorAll('.filme-barras button')];
  const btnPlay = document.getElementById('filmePlay');
  const status = document.getElementById('filmeStatus');
  let atual = 0;
  let pausado = true; // começa parado: movimento ao lado do botão principal distrai; a pessoa aperta Continuar

  const mostrar = i => {
    const n = (i + cenas.length) % cenas.length;
    cenas.forEach((c, j) => {
      c.classList.toggle('saindo', j === atual && j !== n);
      c.classList.toggle('ativa', j === n);
      if (j === n) c.removeAttribute('aria-hidden'); else c.setAttribute('aria-hidden', 'true');
    });
    barras.forEach((b, j) => {
      b.classList.remove('ativa');
      b.classList.toggle('feita', j < n);
      if (j === n) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
    });
    void barras[n].offsetWidth; // reinicia a barra de progresso
    barras[n].classList.add('ativa');
    atual = n;
    status.textContent = `Cena ${n + 1} de ${cenas.length} · ${cenas[n].dataset.tema}`;
  };

  const definirPausa = valor => {
    pausado = valor;
    filme.classList.toggle('pausado', pausado);
    btnPlay.setAttribute('aria-label', pausado ? 'Continuar o vídeo' : 'Pausar o vídeo');
    btnPlay.querySelector('use').setAttribute('href', pausado ? '#i-play' : '#i-pausa');
    document.getElementById('filmePlayTexto').textContent = pausado ? 'Continuar' : 'Pausar';
  };

  filme.addEventListener('animationend', e => { if (e.animationName === 'encher') mostrar(atual + 1); });
  barras.forEach((b, j) => b.addEventListener('click', () => mostrar(j)));
  document.getElementById('filmeAnt').onclick = () => mostrar(atual - 1);
  document.getElementById('filmeProx').onclick = () => mostrar(atual + 1);
  btnPlay.onclick = () => definirPausa(!pausado);

  // Para sozinho quando sai da tela ou quando a aba fica escondida
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => filme.classList.toggle('fora', !e.isIntersecting)).observe(filme);
  }
  document.addEventListener('visibilitychange', () => filme.classList.toggle('oculto', document.hidden));

  // Quem pediu menos movimento: sem reprodução automática, só as setas
  if (semMovimento) btnPlay.hidden = true;
}

// ---------- Revelar blocos ao rolar (uma vez) ----------
const revelaveis = document.querySelectorAll('[data-revelar], [data-foto]');
if ('IntersectionObserver' in window && !semMovimento) {
  const obs = new IntersectionObserver(entradas => {
    entradas.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visivel'); obs.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0 });
  revelaveis.forEach(el => obs.observe(el));
} else {
  revelaveis.forEach(el => el.classList.add('visivel'));
}

// ---------- Menu marca a seção atual ----------
const linksMenu = [...menu.querySelectorAll('a')];
if ('IntersectionObserver' in window) {
  const spy = new IntersectionObserver(entradas => {
    entradas.forEach(e => {
      if (!e.isIntersecting) return;
      linksMenu.forEach(a => {
        const atual = a.getAttribute('href') === '#' + e.target.id;
        a.classList.toggle('atual', atual);
        if (atual) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      });
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  linksMenu.forEach(a => { const s = document.querySelector(a.getAttribute('href')); if (s) spy.observe(s); });
}

// ---------- Abas de cuidados com indicador deslizante ----------
const lista = document.querySelector('.abas-lista');
const abas = [...lista.querySelectorAll('[role="tab"]')];
const indicador = lista.querySelector('.abas-indicador');
const paineis = abas.map(a => document.getElementById(a.getAttribute('aria-controls')));
const moverIndicador = aba => {
  indicador.style.width = aba.offsetWidth + 'px';
  indicador.style.transform = `translateX(${aba.offsetLeft}px)`;
};
const selecionar = (i, focar) => {
  abas.forEach((a, j) => {
    const sel = i === j;
    a.setAttribute('aria-selected', sel);
    a.tabIndex = sel ? 0 : -1;
    paineis[j].hidden = !sel;
  });
  paineis[i].classList.remove('entrando');
  void paineis[i].offsetWidth;
  paineis[i].classList.add('entrando');
  moverIndicador(abas[i]);
  if (focar) abas[i].focus();
  abas[i].scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: semMovimento ? 'auto' : 'smooth' });
};
abas.forEach((a, i) => {
  a.addEventListener('click', () => selecionar(i));
  a.addEventListener('keydown', e => {
    const mapa = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: abas.length - 1 };
    if (!(e.key in mapa)) return;
    e.preventDefault();
    selecionar((mapa[e.key] + abas.length) % abas.length, true);
  });
});
paineis.forEach((p, j) => { p.hidden = j !== 0; });
const reposicionar = () => moverIndicador(abas.find(a => a.getAttribute('aria-selected') === 'true'));
reposicionar();
requestAnimationFrame(() => lista.classList.add('pronta'));
window.addEventListener('resize', reposicionar);
window.addEventListener('letra', reposicionar);
if (document.fonts) document.fonts.ready.then(reposicionar);

// ---------- Perguntas frequentes ----------
document.querySelectorAll('.pergunta button').forEach(btn => {
  btn.addEventListener('click', () => {
    const item = btn.closest('.pergunta');
    const aberta = item.classList.toggle('aberta');
    btn.setAttribute('aria-expanded', aberta);
  });
});

// ---------- Imprimir só o cartão de telefones ----------
document.getElementById('imprimir').onclick = () => {
  raiz.classList.add('imprimir-cartao');
  window.print();
};
window.addEventListener('afterprint', () => raiz.classList.remove('imprimir-cartao'));

// ---------- Aviso (toast) ----------
const toast = document.getElementById('toast');
let toastTempo;
const avisar = (texto, erro = false) => {
  document.getElementById('toastTexto').textContent = texto;
  document.getElementById('toastIcone').setAttribute('href', erro ? '#i-atencao' : '#i-ok');
  toast.classList.toggle('erro', erro);
  toast.classList.add('mostrar');
  clearTimeout(toastTempo);
  toastTempo = setTimeout(() => toast.classList.remove('mostrar'), 8000);
};

// ---------- Formulário: monta um e-mail (sem servidor, nada é guardado) ----------
const linkEmail = document.getElementById('linkEmail');
linkEmail.href = 'mailto:' + EMAIL_CONTATO;
linkEmail.textContent = EMAIL_CONTATO;

// Erro aparece em texto embaixo do campo e é lido pelo leitor de tela (não só a borda vermelha).
const marcarErro = (campo, erro) => {
  campo.parentElement.classList.toggle('campo-erro', erro);
  if (erro) { campo.setAttribute('aria-invalid', 'true'); campo.setAttribute('aria-describedby', 'erro-' + campo.id); }
  else { campo.removeAttribute('aria-invalid'); campo.removeAttribute('aria-describedby'); }
};

document.getElementById('formContato').addEventListener('submit', e => {
  e.preventDefault();
  const form = e.target;
  let primeiroErro = null;
  form.querySelectorAll('[required]').forEach(campo => {
    marcarErro(campo, false);
    if (!campo.value.trim()) {
      void campo.offsetWidth; // reinicia a animação de tremer
      marcarErro(campo, true);
      primeiroErro = primeiroErro || campo;
    }
  });
  if (primeiroErro) { primeiroErro.focus(); avisar('Preencha os campos marcados, por favor.', true); return; }

  const d = Object.fromEntries(new FormData(form));
  const corpo = `${d.mensagem}\n\n—\nNome: ${d.nome}\nResposta para: ${d.retorno}`;
  window.location.href = `mailto:${EMAIL_CONTATO}?subject=${encodeURIComponent('[Viver Bem] ' + d.assunto)}&body=${encodeURIComponent(corpo)}`;
  avisar('Abrindo seu aplicativo de e-mail com a mensagem pronta.');
});
document.querySelectorAll('#formContato [required]').forEach(c => c.addEventListener('input', () => { if (c.value.trim()) marcarErro(c, false); }));

document.getElementById('ano').textContent = new Date().getFullYear();

// ---------- Aviso de cookies (some depois do "Entendi") ----------
const avisoCookies = document.getElementById('avisoCookies');
try { avisoCookies.hidden = !!localStorage.getItem('viverbem-aviso'); } catch { avisoCookies.hidden = false; }
document.getElementById('avisoOk').onclick = () => {
  avisoCookies.hidden = true;
  try { localStorage.setItem('viverbem-aviso', '1'); } catch {}
};
