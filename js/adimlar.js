/* Form adımları: aynı anda tek bölüm görünür */
(() => {
  const panel = document.querySelector('.form-panel');
  const bolumler = [...panel.querySelectorAll(':scope > .section')];
  const bar = panel.querySelector('.download-bar');
  const nav = document.createElement('nav'); nav.className = 'adimlar'; nav.setAttribute('aria-label','Form adımları');
  nav.innerHTML = ['Başvuru','Tanık','Malik','Beyan','İmza'].map((ad,i) => `<button type="button"><i>${i+1}</i>${ad}</button>`).join('');
  panel.prepend(nav);
  const gecis = document.createElement('div'); gecis.className = 'gecis';
  gecis.innerHTML = '<button type="button" id="f_geri">Geri</button><button type="button" id="f_ileri">Devam et</button>';
  bar.before(gecis);

  const dolu = id => !!$(id).value.trim();
  const tamam = [
    () => dolu('f_basvuruNo') && dolu('f_basvuruTarihi') && dolu('f_ifadeAlinanYer') && ($('f_manualIfadeZaman').checked || (dolu('f_ifadeTarihi') && dolu('f_ifadeSaati'))),
    () => { stashW(); return W.every((w,i) => { const v = w.vals, bos = !v.f_adSoyad && !v.f_tcKimlikNo && !w.parcels.length;
      return (i === 1 && bos) || (v.f_adSoyad && isValidTCKimlik(v.f_tcKimlikNo||'') && !tcKullanimi(v.f_tcKimlikNo,i) && w.parcels.length); }); },
    () => dolu('f_malikAd') && isValidTCKimlik($('f_malikTc').value) && !tcKullanimi($('f_malikTc').value,'malik') && malikParcels.length > 0,
    () => !!(selections.durum || selections.kullanim || selections.ek.size || dolu('f_ekCumle')),
    () => dolu('f_alan1Adi') || dolu('f_alan2Adi')
  ];
  let aktif = 0;
  const dugmeler = [...nav.children];
  const isaretle = () => dugmeler.forEach((b,i) => b.classList.toggle('bitti', !!tamam[i]()));
  function git(n, kaydir){
    aktif = Math.max(0, Math.min(bolumler.length-1, n));
    bolumler.forEach((s,i) => s.hidden = i !== aktif);
    dugmeler.forEach((b,i) => i === aktif ? b.setAttribute('aria-current','step') : b.removeAttribute('aria-current'));
    const son = aktif === bolumler.length-1;
    $('f_geri').style.visibility = aktif ? '' : 'hidden';
    $('f_ileri').hidden = son; bar.hidden = !son;
    try{ sessionStorage.setItem('adim', aktif); }catch(e){}
    isaretle();
    if(kaydir) panel.scrollIntoView({block:'start'});
  }
  dugmeler.forEach((b,i) => b.onclick = () => git(i));
  $('f_geri').onclick = () => git(aktif-1, true);
  $('f_ileri').onclick = () => git(aktif+1, true);
  ['input','change','click'].forEach(e => document.addEventListener(e, () => setTimeout(isaretle)));
  ['f_resetConfirm','f_partialResetConfirm'].forEach(id => $(id).addEventListener('click', () => git(0)));
  let ilk = 0; try{ ilk = +sessionStorage.getItem('adim') || 0; }catch(e){}
  git(ilk);

  /* Dar ekranda önizleme ayrı görünüm */
  const d = document.createElement('button'); d.type = 'button'; d.className = 'onizle'; d.textContent = 'Önizlemeyi göster';
  d.onclick = () => { const acik = document.body.classList.toggle('onizleme'); d.textContent = acik ? 'Forma dön' : 'Önizlemeyi göster'; scrollTo(0,0); fitPreviewScale(); };
  document.body.appendChild(d);
})();
