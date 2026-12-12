// Lógica pura dos filtros (sem DOM), usada pelo content script, pelo popup e pelos testes.
(function (root) {
  'use strict';

  // Um termo por item. "*" no final = qualquer continuação (ex.: "layoff*" pega "layoffs").
  // Acentos e maiúsculas são ignorados na comparação.
  const DEFAULT_KEYWORDS = [
    // Layoffs / demissões
    'layoff*', 'laid off', 'lay off', 'lay-off*', 'demissao', 'demissoes', 'demitid*',
    'fui desligad*', 'desligamento', 'corte de pessoal', 'downsizing',
    // Open to work / recolocação
    '#opentowork', 'opentowork', 'open to work', 'recolocacao', 'em busca de uma nova oportunidade',
    'buscando novas oportunidades', 'looking for new opportunities', 'looking for my next',
    // Anúncios pessoais
    'estou feliz em anunciar', 'feliz em anunciar', 'feliz em compartilhar', 'tenho o prazer de anunciar',
    'e com muita alegria', 'com grande alegria', 'com muito orgulho', 'happy to announce',
    'excited to announce', 'thrilled to announce', 'pleased to announce', 'proud to announce',
    'happy to share', 'excited to share', 'thrilled to share', 'humbled to',
    // Novo cargo / promoções
    'starting a new position', 'new position', 'comecando um novo cargo', 'novo cargo', 'nova posicao',
    'fui promovid*', 'promovid* a', 'promocao', 'got promoted', 'been promoted', 'promoted to',
    'work anniversary', 'aniversario de empresa'
  ];

  const DEFAULT_SETTINGS = {
    enabled: true,
    mode: 'collapse',              // 'collapse' (mostra uma faixa "post oculto") | 'remove'
    blockKeywords: true,
    keywords: DEFAULT_KEYWORDS,
    keywordsApplyToFirstDegree: true,
    englishOnly: true,
    exemptFirstDegree: true,
    hideUnknownLanguage: false,    // posts com pouco texto para identificar o idioma
    hideSponsored: true
  };

  function normalize(s) {
    return String(s || '')
      .toLowerCase()
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[‘’]/g, "'")
      .replace(/\s+/g, ' ')
      .trim();
  }

  const reCache = new Map();
  function keywordRegex(kw) {
    if (reCache.has(kw)) return reCache.get(kw);
    let k = normalize(kw);
    if (!k) { reCache.set(kw, null); return null; }
    const prefix = k.endsWith('*');
    if (prefix) k = k.replace(/\*+$/, '');
    const esc = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp('(?:^|[^\\p{L}\\p{N}])' + esc + (prefix ? '' : '(?=$|[^\\p{L}\\p{N}])'), 'u');
    reCache.set(kw, re);
    return re;
  }

  // Devolve o primeiro termo encontrado no texto, ou null.
  function findKeyword(text, keywords) {
    const t = normalize(text);
    for (const kw of keywords || []) {
      const re = keywordRegex(kw);
      if (re && re.test(t)) return kw;
    }
    return null;
  }

  const EN_WORDS = new Set(('the and is are to of in for with that this it on you we i my our have has be was ' +
    'will not but at from as an they their your about what so just can all more out who been were would ' +
    'there how if or when which do does did its than into because these those team work people').split(' '));
  const OTHER_WORDS = new Set((
    // português
    'de que e o os as do da dos das em no na nos nas um uma para com nao por mais se eu meu minha voce ' +
    'foi sao esta isso como muito tambem ele ela seu sua ao aos pelo pela quando ja ser tem sobre ' +
    'mas ate nosso nossa estou essa esse hoje equipe trabalho pessoas ' +
    // espanhol
    'el la los las y del en una es muy pero este yo mi su lo al ' +
    // francês / italiano / alemão (bem básico)
    'le les et des une est pour avec dans il che di per sono der die das und ist nicht mit'
  ).split(' '));
  const NON_LATIN = /[Ѐ-ӿ֐-ۿऀ-෿฀-๿぀-ヿ一-鿿가-힯]/g;
  const FOREIGN_ACCENTS = /[ãõçáéíóúâêôàñ¿¡ü]/gi;

  // Heurística simples: 'en' | 'other' | 'unknown'.
  function classifyLanguage(text) {
    const raw = String(text || '');
    const nonLatin = (raw.match(NON_LATIN) || []).length;
    if (nonLatin > 0 && nonLatin >= raw.replace(/\s/g, '').length * 0.2) return 'other';

    // Remove letras espaçadas ("t o g e t h e r"), que viram falsos "o"/"e" do português.
    const cleaned = normalize(raw).replace(/(?:^|\s)(?:\p{L}\s+){2,}\p{L}(?=\s|$|[^\p{L}])/gu, ' ');
    const words = cleaned.match(/\p{L}+/gu) || [];
    if (words.length < 5) return 'unknown';

    let en = 0, other = 0;
    for (const w of words) {
      if (EN_WORDS.has(w)) en++;
      if (OTHER_WORDS.has(w)) other++;
    }
    other += (raw.match(FOREIGN_ACCENTS) || []).length * 0.5;

    if (en + other < 2) return 'unknown';
    if (en >= 2 && en >= other) return 'en';
    if (other >= 3 && other >= en * 2) return 'other';
    return 'unknown';
  }

  const api = { DEFAULT_KEYWORDS, DEFAULT_SETTINGS, normalize, findKeyword, classifyLanguage };
  root.LTF = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
