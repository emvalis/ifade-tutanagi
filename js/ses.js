/* Arayüz sesleri: dosya gerektirmez, Web Audio ile üretilir. Sıfırlama tercihi silmez. */
(() => {
  const ANAHTAR = 'tutanakSes';
  let acik = true, ctx = null, son = 0;
  try{ acik = localStorage.getItem(ANAHTAR) !== '0'; }catch(e){}

  /* [frekans, başlangıç(sn), süre(sn), şiddet, dalga] */
  const SESLER = {
    tik:    [[660,0,.05,.05]],
    sec:    [[587,0,.07,.07],[880,.05,.09,.06]],
    gecis:  [[392,0,.08,.06],[523,.06,.1,.06]],
    ekle:   [[523,0,.08,.08],[784,.07,.14,.07]],
    sil:    [[440,0,.08,.07],[294,.07,.14,.07]],
    hata:   [[220,0,.11,.09,'triangle'],[196,.13,.16,.09,'triangle']],
    basari: [[523,0,.12,.08],[659,.1,.12,.08],[784,.2,.14,.08],[1047,.3,.3,.07]],
    ac:     [[523,0,.08,.08],[1047,.08,.16,.07]]
  };

  function cal(ad){
    if(!acik) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if(!AC) return;
    ctx = ctx || new AC();
    if(ctx.state === 'suspended') ctx.resume();
    son = performance.now();
    SESLER[ad].forEach(([f,t,sure,siddet,tip]) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), bas = ctx.currentTime + t;
      o.type = tip || 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(.0001, bas);
      g.gain.exponentialRampToValueAtTime(siddet, bas + .008);
      g.gain.exponentialRampToValueAtTime(.0001, bas + sure);
      o.connect(g).connect(ctx.destination);
      o.start(bas); o.stop(bas + sure + .02);
    });
  }

  const b = document.createElement('button');
  b.type = 'button'; b.className = 'ses-btn';
  b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path class="wv" d="M15.5 8.5a5 5 0 0 1 0 7"/><path class="wv" d="M18.5 5.5a9 9 0 0 1 0 13"/><path class="x" d="M3 3l18 18"/></svg>';
  const yaz = () => {
    b.setAttribute('aria-pressed', String(acik));
    b.title = acik ? 'Sesi kapat' : 'Sesi aç';
    b.setAttribute('aria-label', b.title);
  };
  b.onclick = () => {
    acik = !acik; yaz();
    try{ localStorage.setItem(ANAHTAR, acik ? '1' : '0'); }catch(e){}
    cal('ac');
  };
  yaz();
  document.getElementById('tog').before(b);

  document.addEventListener('click', e => {
    const h = e.target.closest('button,.toggle-card,.tog,a,summary,input[type=checkbox]');
    if(!h || h === b) return;
    const ad = h.matches('.chip button,#f_resetConfirm,#f_partialResetConfirm') ? 'sil'
      : h.matches('.wtab,.adimlar *,.tog') ? 'gecis'
      : h.matches('.toggle-card,input,.renkler button') ? 'sec' : 'tik';
    /* sayfa kendi hata/ekleme sesini çaldıysa üstüne tık bindirme */
    if(performance.now() - son > 60) cal(ad);
  }, true);

  /* Parsel eklendi */
  ['f_sahitParcelList','f_malikParcelList'].forEach(id => {
    const liste = document.getElementById(id);
    let n = liste.querySelectorAll('.chip').length;
    new MutationObserver(() => {
      const yeni = liste.querySelectorAll('.chip').length;
      if(yeni > n && !document.querySelector('.wtab:active')) cal('ekle');
      n = yeni;
    }).observe(liste, {childList:true});
  });

  /* Hatalı alan */
  new MutationObserver(m => {
    if(m.some(x => x.target.classList.contains('err') && !/\berr\b/.test(x.oldValue || ''))) cal('hata');
  }).observe(document.body, {subtree:true, attributeFilter:['class'], attributeOldValue:true});

  /* Belge indirildi */
  const durum = document.getElementById('f_statusMsg');
  new MutationObserver(() => { if(durum.textContent.startsWith('İndirildi')) cal('basari'); })
    .observe(durum, {childList:true});
})();
