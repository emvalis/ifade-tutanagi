/* Parsel ifadesi: "Gazi Mahallesi 12 ada 5 parsel ile 14 ada 3 parsel sayılı taşınmazların" */
function formatParcelPhrase(arr){
  if(!arr.length) return '';
  const groups = [], idx = new Map();
  arr.forEach(p => {
    const k = trKey(p.mahalle);
    if(!idx.has(k)){ idx.set(k, groups.length); groups.push({mahalle:p.mahalle, items:[]}); }
    groups[idx.get(k)].items.push(p.ada ? `${p.ada} ada ${p.parsel} parsel` : `${p.parsel} parsel`);
  });
  const phrases = groups.map(g => `${g.mahalle} Mahallesi ${joinIle(g.items)}`);
  return `${joinVe(phrases)} sayılı taşınmaz${arr.length > 1 ? 'ların' : 'ın'}`;
}

/* ---------------- Collect form state ---------------- */
function getState(){
  stashW();
  const manualZaman = $('f_manualIfadeZaman').checked;
  const tanikler = W.map((w, i) => {
    const v = w.vals;
    const adres = (v.f_adres||'').trim(), tel = (v.f_telefon||'').trim();
    const adSoyad = (v.f_adSoyad||'').trim();
    return {
      no: i+1, adSoyad, tanikAdi: adSoyad,
      tcKimlikNo: (v.f_tcKimlikNo||'').trim(),
      kimlikSeriNo: (v.f_kimlikSeriNo||'').trim(),
      adresTel: tel ? `${adres}${adres ? ' - ' : ''}Tel: ${tel}` : adres,
      parcels: w.parcels,
      dolu: !!(adSoyad || (v.f_tcKimlikNo||'').trim() || (v.f_kimlikSeriNo||'').trim() || adres || tel || w.parcels.length)
    };
  });
  return {
    basvuruNo: $('f_basvuruNo').value.trim(),
    basvuruTarihi: isoToSlash($('f_basvuruTarihi').value),
    ifadeAlinanYer: $('f_ifadeAlinanYer').value.trim(),
    ifadeTarihi: manualZaman ? MANUAL_DATE_PLACEHOLDER : isoToSlash($('f_ifadeTarihi').value),
    ifadeSaati: manualZaman ? MANUAL_TIME_PLACEHOLDER : $('f_ifadeSaati').value.trim(),
    tutanakTarihi: manualZaman ? MANUAL_DATE_PLACEHOLDER.replace(/\//g,'.') : isoToDot($('f_ifadeTarihi').value),
    alan1Adi: $('f_alan1Adi').value.trim(), alan1Unvani: $('f_alan1Unvani').value.trim(),
    alan2Adi: $('f_alan2Adi').value.trim(), alan2Unvani: $('f_alan2Unvani').value.trim(),
    malikAd: $('f_malikAd').value.trim(), malikTc: $('f_malikTc').value.trim(),
    ekCumle: $('f_ekCumle').value.trim(),
    tanikler
  };
}

/* ---------------- Beyan paragrafları (tek kaynak) ---------------- */
function computeIfadeParagraphs(s, t, story){
  const paras = [];
  if(t.adSoyad && t.parcels.length && s.malikAd && s.malikTc && malikParcels.length){
    const tani = selections.ek.has('long_acquaintance') ? '' : story.vefat ? ' ve kendisini sağlığında yakinen tanıdığımı' : ' ve kendisini yakinen tanıdığımı';
    paras.push(`Ben, ${t.adSoyad}; ${formatParcelPhrase(t.parcels)} maliki olarak, ${formatParcelPhrase(malikParcels)}, ${s.malikTc} T.C. kimlik numaralı${/^\d/.test(s.malikAd) ? ',' : ''} ${s.malikAd} adlı kişiye ait olduğunu bildiğimi${tani} beyan ederim.`);
  }
  if(story.durum.length) paras.push(story.durum.join(' '));
  if(story.ek.length)    paras.push(story.ek.join(' '));
  if(s.ekCumle) s.ekCumle.split(/\r?\n+/).map(x=>x.trim()).filter(Boolean)
    .forEach(x => paras.push(/[.!?…]$/.test(x) ? x : x + '.'));
  return paras;
}

const PARTIAL_CLEAR_FIELD_IDS = ['f_basvuruNo','f_ifadeSaati','f_malikAd','f_malikTc','f_malikOlum','f_malikMahalle'];

function partialReset(){
  clearPdfMessages();
  PARTIAL_CLEAR_FIELD_IDS.forEach(id => { $(id).value = ''; });
  $('f_basvuruTarihi').value = todayISO();
  $('f_ifadeTarihi').value = todayISO();
  ['f_sahitMahalle','f_sahitAda','f_sahitParsel','f_malikAda','f_malikParsel'].forEach(id => { $(id).value = ''; });
  W.forEach(w => { w.vals = {}; w.parcels.length = 0; });
  curW = 0; loadW();
  malikParcels.length = 0; refreshMalikList();
  $('f_syncMalikMahalle').checked = true;
  $('f_syncMalikMahalle').disabled = false;
  $('f_syncMalikMahalleHint').style.display = 'none';
  Object.entries(TC_FIELD_MAP).forEach(([i,st]) => applyTcValidationStyle($(i), $(st)));
  $('f_statusMsg').textContent = '';
  updateMalikSyncAvailability();
  renderPreview();
}

function saveState(){
  try{
    stashW();
    const data = { fields:{}, checks:{}, malikParcels,
      W: W.map(w => ({vals:w.vals, parcels:w.parcels})),
      selections:{ kullanim:selections.kullanim, durum:selections.durum, ek:Array.from(selections.ek) } };
    TEXT_FIELD_IDS.forEach(id => data.fields[id] = $(id).value);
    CHECK_FIELD_IDS.forEach(id => data.checks[id] = $(id).checked);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }catch(e){}
}

function loadState(){
  let data;
  try{ data = JSON.parse(localStorage.getItem(STORAGE_KEY)); }catch(e){}
  if(!data) return;
  TEXT_FIELD_IDS.forEach(id => { if(data.fields && data.fields[id] !== undefined) $(id).value = data.fields[id]; });
  CHECK_FIELD_IDS.forEach(id => { if(data.checks && data.checks[id] !== undefined) $(id).checked = data.checks[id]; });
  $('f_ifadeZamanAutoWrap').style.display = $('f_manualIfadeZaman').checked ? 'none' : '';
  $('f_ifadeZamanManualNote').style.display = $('f_manualIfadeZaman').checked ? '' : 'none';
  if(Array.isArray(data.W)) data.W.forEach((w,i) => { if(W[i]){ W[i].vals = w.vals || {}; W[i].parcels.push(...(w.parcels || [])); } });
  if(Array.isArray(data.malikParcels)) malikParcels.push(...data.malikParcels);
  curW = 0; loadW();
  refreshMalikList();
  updateMalikSyncAvailability();
  if(data.selections){
    selections.kullanim = data.selections.kullanim || null;
    selections.durum = data.selections.durum || null;
    (data.selections.ek || []).forEach(v => selections.ek.add(v));
    ['kullanim','durum'].forEach(g => { if(selections[g]) document.querySelector(`.toggle-card[data-group="${g}"][data-value="${selections[g]}"]`)?.classList.add('selected'); });
    selections.ek.forEach(v => document.querySelector(`.toggle-card[data-group="ek"][data-value="${v}"]`)?.classList.add('selected'));
  }
}

/* ---------------- Live preview render (2 sayfa) ---------------- */
function pageHtml(s, t, paras){
  const v = (x) => x ? escapeHtml(x) : '—';
  const body = paras.length
    ? paras.map(p => `<p>${escapeHtml(p)}</p>`).join('')
    : '<p class="placeholder-text">Yukarıdaki alanları ve hikâye kartlarını doldurdukça beyan metni burada oluşacak…</p>';
  return `<div class="page-block">
  <div class="page-label">${t.no}. Tanık${t.adSoyad ? ' · ' + escapeHtml(t.adSoyad) : ''}</div>
  <div class="page-shell">
    <div class="doc-header">EK-1</div>
    <div class="doc-title">İFADE TUTANAĞI</div>
    <table class="doc-table">
      <tr><td class="lbl-cell">İfade Sebebi</td><td class="val-cell">Tanık</td><td class="lbl-cell">Başvuru No</td><td class="val-cell">${v(s.basvuruNo)}</td></tr>
      <tr><td class="lbl-cell">Adı Soyadı</td><td class="val-cell">${v(t.adSoyad)}</td><td class="lbl-cell">Başvuru Tarihi</td><td class="val-cell">${v(s.basvuruTarihi)}</td></tr>
      <tr><td class="lbl-cell">T.C. Kimlik No</td><td class="val-cell">${v(t.tcKimlikNo)}</td><td class="lbl-cell">İfade Tarihi</td><td class="val-cell">${v(s.ifadeTarihi)}</td></tr>
      <tr><td class="lbl-cell">Kimlik Seri No</td><td class="val-cell">${v(t.kimlikSeriNo)}</td><td class="lbl-cell">İfade Saati</td><td class="val-cell">${v(s.ifadeSaati)}</td></tr>
      <tr><td class="lbl-cell" colspan="2"><b>Adresi ve Telefonu:</b> ${escapeHtml(t.adresTel)}</td><td class="lbl-cell" colspan="2"><b>İfade Alınan Yer:</b> ${escapeHtml(s.ifadeAlinanYer)}</td></tr>
      <tr><td class="body-cell" colspan="4">
        <div class="stmt-block">${body}</div>
        <p class="legal-fixed">${LEGAL[0]}</p>
        <p class="legal-fixed">${LEGAL[1]} ${v(s.tutanakTarihi)}</p>
        <table class="sign-table">
          <tr><td>Tanık</td><td>İfadeyi Alan</td><td>İfadeyi Alan</td></tr>
          <tr class="sign-gap"><td>${v(t.tanikAdi)}</td><td>${v(s.alan1Adi)}</td><td>${v(s.alan2Adi)}</td></tr>
          <tr class="sign-title"><td></td><td>${v(s.alan1Unvani)}</td><td>${v(s.alan2Unvani)}</td></tr>
        </table>
      </td></tr>
    </table>
    <div class="doc-footer">70156023.FR.434&nbsp;&nbsp;Rev. No/Tarih: 00/31.05.2016</div>
  </div></div>`;
}

function renderPreview(){
  const s = getState();
  const aktif = s.tanikler.filter((t, i) => i === 0 || t.dolu);
  const warns = new Set();
  $('f_pages').innerHTML = aktif.map(t => { const story = buildStory(t); story.warns.forEach(x => warns.add(x)); return pageHtml(s, t, computeIfadeParagraphs(s, t, story)); }).join('');
  $('f_storyWarn').textContent = [...warns].join(' ');
  $('f_storyWarn').style.display = warns.size ? 'block' : 'none';
  document.querySelectorAll('.wtab').forEach((b, i) => {
    b.classList.toggle('active', i === curW);
    $('f_wtabName' + i).textContent = s.tanikler[i].adSoyad || (i === 1 ? 'İsteğe bağlı' : 'Henüz girilmedi');
  });
  dupCheck(s);
  requestAnimationFrame(fitPreviewScale);
  saveState();
}

[...TEXT_FIELD_IDS, ...WFIELDS].forEach(id => { $(id).addEventListener('input', renderPreview); });



loadState();
syncAria();
renderPreview();
fitPreviewScale();




Object.entries(TC_FIELD_MAP).forEach(([inputId, statusId]) => {
  const el = $(inputId);
  const statusEl = $(statusId);
  el.addEventListener('input', dupCheck);
});

// Sayfa yüklenince (localStorage'dan gelen değerler için) hemen kontrol et
Object.entries(TC_FIELD_MAP).forEach(([inputId, statusId]) => {
  dupCheck();
});




$('f_resetBtn').addEventListener('click', () => {
  $('f_resetModal').classList.add('open');
});
$('f_resetCancel').addEventListener('click', () => {
  $('f_resetModal').classList.remove('open');
});
$('f_resetConfirm').addEventListener('click', () => {
  $('f_resetModal').classList.remove('open');
  fullReset();
});
document.addEventListener('keydown', (e) => {
  if(e.key === 'Escape'){
    $('f_resetModal').classList.remove('open');
    $('f_partialResetModal').classList.remove('open');
  }
});
window.addEventListener('load', fitPreviewScale);
if(document.fonts && document.fonts.ready) document.fonts.ready.then(fitPreviewScale);

function fullReset(){
  $('f_malikOlum').value = '';
  clearPdfMessages();
  try{ localStorage.removeItem(STORAGE_KEY); }catch(e){}
  document.querySelectorAll('.form-panel input[type="text"], .form-panel textarea').forEach(el => { el.value = ''; });
  $('f_basvuruTarihi').value = todayISO();
  $('f_ifadeTarihi').value = todayISO();
  $('f_ifadeSaati').value = '';
  $('f_manualIfadeZaman').checked = false;
  $('f_ifadeZamanAutoWrap').style.display = '';
  $('f_ifadeZamanManualNote').style.display = 'none';
  $('f_syncMalikMahalle').checked = true;
  W.forEach(w => { w.vals = {}; w.parcels.length = 0; });
  curW = 0; loadW();
  malikParcels.length = 0; refreshMalikList();
  selections.kullanim = null; selections.durum = null; selections.ek.clear();
  document.querySelectorAll('.toggle-card.selected').forEach(c => c.classList.remove('selected'));
  syncAria();
  Object.entries(TC_FIELD_MAP).forEach(([i,st]) => applyTcValidationStyle($(i), $(st)));
  $('f_statusMsg').textContent = '';
  updateMalikSyncAvailability();
  renderPreview();
}

$('f_resetModal').addEventListener('click', (e) => {
  if(e.target.id === 'f_resetModal') $('f_resetModal').classList.remove('open');
});








$('f_partialResetBtn').addEventListener('click', () => {
  $('f_partialResetModal').classList.add('open');
});
$('f_partialResetCancel').addEventListener('click', () => {
  $('f_partialResetModal').classList.remove('open');
});
$('f_partialResetConfirm').addEventListener('click', () => {
  $('f_partialResetModal').classList.remove('open');
  partialReset();
});
$('f_partialResetModal').addEventListener('click', (e) => {
  if(e.target.id === 'f_partialResetModal') $('f_partialResetModal').classList.remove('open');
});




