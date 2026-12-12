// Roda nas páginas do LinkedIn: encontra os posts do feed e esconde os que batem com as regras.
(() => {
  'use strict';
  const F = globalThis.LTF;
  let settings = { ...F.DEFAULT_SETTINGS };

  // O LinkedIn muda o HTML com frequência; por isso há vários seletores alternativos.
  const POST_SELECTOR = [
    // Layout novo (dez/2026): classes ofuscadas, posts como listitem dentro de mainFeed
    '[role="listitem"][componentkey^="update-card-focus"]',
    '[data-testid="mainFeed"] > [data-lazy-mount-id] [role="listitem"]',
    // Layouts antigos
    'div.feed-shared-update-v2',
    '[data-urn^="urn:li:activity:"]',
    '[data-urn^="urn:li:aggregate"]',
    '[data-id^="urn:li:activity:"]',
    '[data-id^="urn:li:aggregate"]',
    '[data-view-name="feed-full-update"]'
  ].join(',');

  const TEXT_SELECTOR = [
    '[data-testid="expandable-text-box"]',
    '[data-sdui-anchor-id^="commentary-"]',
    '.update-components-text',
    '.feed-shared-update-v2__description',
    '.feed-shared-inline-show-more-text',
    '.update-components-update-v2__commentary',
    '[data-view-name="feed-commentary"]'
  ].join(',');

  const isFeedPage = () => location.pathname.startsWith('/feed');

  function findPosts() {
    const out = [];
    for (const el of document.querySelectorAll(POST_SELECTOR)) {
      // Fica só com o elemento mais externo (posts compartilhados têm um post dentro do outro).
      if (el.parentElement && el.parentElement.closest(POST_SELECTOR)) continue;
      // No layout novo, a caixa "escrever post" também é um listitem: só conta se tiver cabeçalho/texto de post.
      if (el.getAttribute('role') === 'listitem' &&
          !el.querySelector('[data-sdui-anchor-id^="feed-header-"], [data-sdui-anchor-id^="commentary-"], [data-testid="expandable-text-box"]') &&
          !/(?:^|[\s•·])(?:\d(?:º|°|ª|st|nd|rd|th)\+?|1er)(?=\s|$)/.test((el.innerText || '').slice(0, 700))) continue;
      out.push(el);
    }
    return out;
  }

  // Comentários não fazem parte do post: nome, selo #OpenToWork e grau de quem comentou
  // não podem decidir se o post some.
  const COMMENT_SELECTOR = [
    '[componentkey*="li:comment:"]',
    '.comments-comments-list',
    '.comments-comment-item'
  ].join(',');

  // Texto só para leitores de tela (ex.: "Fulano, Open to work" do selo da foto).
  // Não aparece na tela, então não deve decidir nada.
  function isScreenReaderOnly(el, cache) {
    if (!el) return false;
    if (cache.has(el)) return cache.get(el);
    const s = getComputedStyle(el);
    const hidden =
      s.clip === 'rect(0px, 0px, 0px, 0px)' ||
      s.clipPath === 'inset(50%)' ||
      (s.position === 'absolute' && parseFloat(s.width) <= 1 && parseFloat(s.height) <= 1);
    cache.set(el, hidden);
    return hidden;
  }

  // Trechos de texto VISÍVEL do post, na ordem, sem os comentários.
  // Só lê a página; não altera nada.
  function postTextParts(post) {
    const parts = [];
    const cache = new Map();
    const walker = document.createTreeWalker(post, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const el = node.parentElement;
        if (!el || el.closest(COMMENT_SELECTOR)) return NodeFilter.FILTER_REJECT;
        if (isScreenReaderOnly(el, cache) || isScreenReaderOnly(el.parentElement, cache)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    let node;
    while ((node = walker.nextNode())) {
      const t = node.nodeValue.replace(/\s+/g, ' ').trim();
      if (t) parts.push(t);
    }
    return parts;
  }

  // Cabeçalho = primeiros trechos do post (quem postou, grau de conexão, "Promoted").
  function headerParts(parts) {
    const out = [];
    let size = 0;
    for (const p of parts) {
      out.push(p);
      size += p.length;
      if (size > 700) break;
    }
    return out;
  }

  function isFirstDegree(parts) {
    return headerParts(parts).some((l) => /(?:^|[\s•·,])(?:1º|1°|1ª|1st|1er)(?=\s|$)/.test(l));
  }

  function isSponsored(parts) {
    return headerParts(parts).some((l) => /^(promovido|promoted|patrocinado|sponsored)(\s+(por|by)\b.*)?$/i.test(l));
  }

  // Texto escrito pelo autor (sem botões e rótulos da interface, que estão no idioma do usuário).
  function commentaryText(post, parts) {
    const texts = [];
    for (const el of post.querySelectorAll(TEXT_SELECTOR)) {
      if (el.parentElement && el.parentElement.closest(TEXT_SELECTOR)) continue;
      if (el.closest(COMMENT_SELECTOR)) continue;
      texts.push(el.innerText || el.textContent || '');
    }
    let text = texts.join('\n').trim();
    if (!text) {
      // Plano B: só trechos longos, para não contar "Curtir", "Comentar", "1 sem" etc.
      text = parts.filter((l) => l.split(/\s+/).length >= 6).join('\n');
    }
    return text.replace(/…\s*(mais|see more|ver mais|more)\s*$/i, '');
  }

  function detectWithChrome(text) {
    return new Promise((resolve) => {
      try {
        chrome.i18n.detectLanguage(text, (r) => resolve(chrome.runtime.lastError ? null : r));
      } catch {
        resolve(null);
      }
    });
  }

  // A heurística por palavras manda; o detector do Chrome só desempata quando ela não sabe,
  // porque ele erra com textos estilizados (ex.: "t o g e t h e r").
  async function classifyLanguage(text) {
    const heuristic = F.classifyLanguage(text);
    if (heuristic !== 'unknown' || text.length < 60) return heuristic;
    const r = await detectWithChrome(text);
    const top = r && r.languages && r.languages[0];
    if (top && r.isReliable && top.percentage >= 80) return top.language === 'en' ? 'en' : 'other';
    return 'unknown';
  }

  async function evaluate(post) {
    const parts = postTextParts(post);

    if (settings.hideSponsored && isSponsored(parts)) return 'sponsored';

    const firstDegree = isFirstDegree(parts);

    if (settings.blockKeywords && (!firstDegree || settings.keywordsApplyToFirstDegree)) {
      const kw = F.findKeyword(parts.join('\n'), settings.keywords);
      if (kw) return `mentions "${kw}"`;
    }

    if (settings.englishOnly && !(firstDegree && settings.exemptFirstDegree)) {
      const lang = await classifyLanguage(commentaryText(post, parts));
      if (lang === 'other') return 'not in English';
      if (lang === 'unknown' && settings.hideUnknownLanguage) return 'language not detected';
    }
    return null;
  }

  // IMPORTANTE: nunca inserir nem remover elementos dentro do feed. O LinkedIn usa React com
  // hidratação; nós extras quebram o React (erro #418) e travam o scroll infinito.
  // Só marcamos o post com atributos data-* e o CSS faz o resto (content.css).
  function onHiddenClick(e) {
    const post = e.currentTarget;
    if (!post.dataset.ltfHidden) return;
    e.preventDefault();
    e.stopPropagation();
    post.dataset.ltfRevealed = '1';
    unhide(post);
  }

  function unhide(post) {
    delete post.dataset.ltfHidden;
    delete post.dataset.ltfReason;
    post.removeEventListener('click', onHiddenClick, true);
  }

  function hide(post, reason) {
    post.dataset.ltfHidden = settings.mode === 'remove' ? 'remove' : 'collapse';
    post.dataset.ltfReason = reason;
    post.addEventListener('click', onHiddenClick, true);
    if (!post.dataset.ltfCounted) {
      post.dataset.ltfCounted = '1';
      chrome.storage.local.get({ hiddenTotal: 0 }, ({ hiddenTotal }) =>
        chrome.storage.local.set({ hiddenTotal: hiddenTotal + 1 }));
    }
  }

  async function processPost(post) {
    // O React pode reaproveitar o mesmo elemento para outro post: aí recomeça do zero.
    const key = post.getAttribute('componentkey') || '';
    if (post.dataset.ltfKey !== undefined && post.dataset.ltfKey !== key) {
      unhide(post);
      delete post.dataset.ltfRevealed;
      delete post.dataset.ltfLen;
    }
    post.dataset.ltfKey = key;

    if (post.dataset.ltfRevealed) return;
    // Post já escondido fica escondido. Reavaliar não funciona: com o conteúdo oculto,
    // innerText volta vazio, o post "deixa" de ser patrocinado e fica abrindo e fechando.
    if (post.dataset.ltfHidden) return;

    const len = (post.textContent || '').length;
    if (len < 30) return; // ainda carregando
    if (post.dataset.ltfLen === String(len)) return; // nada mudou desde a última análise
    post.dataset.ltfLen = String(len);
    const reason = await evaluate(post);
    if (reason) hide(post, reason);
  }

  let running = false, rerun = false, timer = null;
  async function run() {
    if (running) { rerun = true; return; }
    running = true;
    try {
      if (settings.enabled && isFeedPage()) {
        for (const post of findPosts()) await processPost(post);
      }
    } catch (e) {
      console.warn('[LinkedIn Detoxer]', e);
    } finally {
      running = false;
      if (rerun) { rerun = false; schedule(); }
    }
  }

  function schedule() {
    if (timer) return;
    timer = setTimeout(() => { timer = null; run(); }, 200);
  }

  function resetAll() {
    document.querySelectorAll('[data-ltf-len]').forEach((post) => {
      unhide(post);
      delete post.dataset.ltfLen;
    });
  }

  function loadSettings() {
    chrome.storage.sync.get(F.DEFAULT_SETTINGS, (s) => {
      settings = s;
      resetAll();
      schedule();
    });
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'sync') loadSettings();
  });

  // Espera a página terminar de carregar (e o React hidratar) antes de mexer em qualquer coisa.
  function start() {
    setTimeout(() => {
      new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
      loadSettings();
    }, 1000);
  }
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
})();
