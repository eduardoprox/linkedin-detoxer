// Run with: node tests/filters.test.js
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const F = require(path.join(__dirname, '..', 'filters.js'));

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log(`  ✓ ${name}`); }
  catch (e) { failed++; console.log(`  ✗ ${name}\n    ${e.message}`); }
}

console.log('findKeyword (default list)');
const K = F.DEFAULT_KEYWORDS;
const shouldMatch = [
  ['Estou feliz em anunciar que comecei na Acme!', 'estou feliz em anunciar'],
  ['Thrilled to announce I joined Acme', 'thrilled to announce'],
  ['After 5 years I was laid off today', 'laid off'],
  ['Mass LAYOFFS at BigCorp', 'layoff*'],
  ['#OpenToWork procurando vaga de dev', '#opentowork'],
  ['Fui promovida a gerente!', 'fui promovid*'],
  ['Fui demitido ontem', 'demitid*'],
];
for (const [text, kw] of shouldMatch) {
  test(`matches "${text}"`, () => assert.equal(F.findKeyword(text, K), kw));
}
const shouldNotMatch = [
  'Here is how we scaled Postgres to 10TB',
  'A promotora do evento falou sobre arquitetura',
  'Playoffs tonight',
];
for (const text of shouldNotMatch) {
  test(`ignores "${text}"`, () => assert.equal(F.findKeyword(text, K), null));
}

console.log('findKeyword (custom terms)');
test('ignores accents and case', () => assert.equal(F.findKeyword('DEMISSÃO em massa', ['demissao']), 'demissao'));
test('matches whole words only', () => assert.equal(F.findKeyword('crypto', ['crypt']), null));
test('trailing * matches any ending', () => assert.equal(F.findKeyword('cryptocurrency', ['crypto*']), 'crypto*'));
test('skips empty terms', () => assert.equal(F.findKeyword('anything', ['', '  ']), null));

console.log('classifyLanguage');
const languages = [
  ["i might seem okay, but I don't have it t o g e t h e r", 'en'],
  ['Here is how we scaled our database to handle more traffic without downtime.', 'en'],
  ['Hi, my name is, what? My name is, who? Ian, and I am the guy who replied', 'en'],
  ['Planned. Built. Tested. Live. These are four different things', 'en'],
  ['Hoje eu quero falar sobre como a nossa equipe melhorou o processo de deploy.', 'other'],
  ['Quando criança, Vanessa gostava de jogos, era curiosa, criativa e tinha facilidade com números.', 'other'],
  ['Em quem os brasileiros mais confiam? Um levantamento do Ipsos com cerca de', 'other'],
  ['Hoy quiero hablar de cómo el equipo mejoró la arquitectura de la empresa.', 'other'],
  ['今日はチームのアーキテクチャについて話したいと思います', 'other'],
  ['Great job!', 'unknown'],
  ['', 'unknown'],
];
for (const [text, expected] of languages) {
  test(`"${text.slice(0, 40)}" -> ${expected}`, () => assert.equal(F.classifyLanguage(text), expected));
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
