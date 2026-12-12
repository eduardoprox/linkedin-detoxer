(() => {
  'use strict';
  const F = globalThis.LTF;
  const $ = (id) => document.getElementById(id);
  const CHECKBOXES = ['enabled', 'englishOnly', 'exemptFirstDegree', 'hideUnknownLanguage',
    'hideSponsored', 'blockKeywords', 'keywordsApplyToFirstDegree'];

  function render(s) {
    for (const id of CHECKBOXES) $(id).checked = !!s[id];
    for (const r of document.querySelectorAll('input[name="mode"]')) r.checked = r.value === s.mode;
    $('keywords').value = (s.keywords || []).join('\n');
    syncDisabled();
  }

  function syncDisabled() {
    $('exemptFirstDegree').disabled = $('hideUnknownLanguage').disabled = !$('englishOnly').checked;
    $('keywordsApplyToFirstDegree').disabled = $('keywords').disabled = !$('blockKeywords').checked;
  }

  function collect() {
    const s = {};
    for (const id of CHECKBOXES) s[id] = $(id).checked;
    s.mode = document.querySelector('input[name="mode"]:checked')?.value || 'collapse';
    s.keywords = [...new Set($('keywords').value.split('\n').map((l) => l.trim()).filter(Boolean))];
    return s;
  }

  function flash(msg) {
    $('status').textContent = msg;
    setTimeout(() => { $('status').textContent = ''; }, 1800);
  }

  chrome.storage.sync.get(F.DEFAULT_SETTINGS, render);
  chrome.storage.local.get({ hiddenTotal: 0 }, ({ hiddenTotal }) => { $('total').textContent = hiddenTotal; });

  $('englishOnly').addEventListener('change', syncDisabled);
  $('blockKeywords').addEventListener('change', syncDisabled);

  $('save').addEventListener('click', () => {
    chrome.storage.sync.set(collect(), () => flash(chrome.runtime.lastError ? 'Erro ao salvar' : 'Salvo ✓'));
  });

  $('reset').addEventListener('click', () => {
    $('keywords').value = F.DEFAULT_KEYWORDS.join('\n');
    flash('Clique em Salvar para aplicar');
  });
})();
