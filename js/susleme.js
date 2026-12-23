/* Adım simgeleri, ilerleme çubuğu ve indirme kutlaması */
(() => {
  const nav = document.querySelector('.adimlar');
  const yollar = [
    'M6 3h9l4 4v14H6zM9 12h7M9 16h7',
    'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1-4.5 4-6 8-6s7 1.5 8 6',
    'M3 11l9-8 9 8M5 10v11h14V10M10 21v-6h4v6',
    'M4 5h16v11H10l-5 4v-4H4zM8 9h8M8 12h5',
    'M4 20h16M5 16l10-11 3 3L8 19H5z'
  ];
  [...nav.children].forEach((b,i) => b.querySelector('i').innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${yollar[i]}"/></svg>`);
  const cubuk = document.createElement('div'); cubuk.className = 'ilerleme'; cubuk.innerHTML = '<b></b>'; nav.after(cubuk);
  const olc = () => cubuk.firstChild.style.width = nav.querySelectorAll('.bitti').length * 20 + '%';
  new MutationObserver(olc).observe(nav, {subtree:true, attributes:true, attributeFilter:['class']}); olc();

  const durum = $('f_statusMsg');
  new MutationObserver(() => {
    if(!durum.textContent.startsWith('İndirildi') || reduceMotion) return;
    const r = durum.getBoundingClientRect();
    for(let i=0;i<45;i++){
      const k = document.createElement('i'); k.className = 'konfeti';
      k.style.cssText = `left:${r.left + r.width/2}px;top:${r.top}px;background:${['#4553b8','#e3b566','#0d7d74','#8f9cf5','#c9943f'][i%5]}`;
      document.body.appendChild(k);
      const x = (Math.random()-.5)*420, y = -80 - Math.random()*220;
      k.animate([{transform:'none'},{transform:`translate(${x}px,${y}px) rotate(${x}deg)`,offset:.4},{transform:`translate(${x*1.3}px,${y+420}px) rotate(${x*3}deg)`,opacity:0}],
        {duration:1600+Math.random()*700, easing:'cubic-bezier(.2,.6,.5,1)'}).onfinish = () => k.remove();
    }
  }).observe(durum, {childList:true});
})();

/* Tanıklar iki kişi kartı; seçilen kartın formu aynı renkte çerçevede açılır */
(() => {
  const sekmeler = document.querySelector('.witness-tabs'), bolum = sekmeler.closest('.section');
  const alan = document.createElement('div'); alan.className = 'tanik-alani';
  while(sekmeler.nextSibling) alan.appendChild(sekmeler.nextSibling);
  sekmeler.after(alan);
  const serit = document.createElement('div'); serit.className = 'tanik-serit'; serit.setAttribute('aria-live','polite'); alan.prepend(serit);
  const kartlar = [...sekmeler.querySelectorAll('.wtab')];
  kartlar.forEach(k => { const a = document.createElement('i'), d = document.createElement('small'); a.className = 'avatar'; a.style.fontStyle = 'normal'; d.className = 'durum'; k.prepend(a); k.append(d); });
  let onceki = null;
  const yaz = () => {
    stashW();
    kartlar.forEach((k,i) => {
      const v = W[i].vals, ad = (v.f_adSoyad||'').trim(), n = W[i].parcels.length;
      const bas = ad.split(/\s+/).filter(Boolean).map(x => x[0]).slice(0,2).join('').toLocaleUpperCase('tr');
      k.querySelector('.avatar').textContent = bas || (i ? '+' : '1');
      if(k.classList.contains('kayitli') !== !!ad) k.classList.toggle('kayitli', !!ad);
      k.querySelector('.durum').textContent = !ad && !v.f_tcKimlikNo && !n ? (i ? 'Eklemek için dokunun' : 'Zorunlu')
        : !ad ? 'Ad eksik' : !isValidTCKimlik(v.f_tcKimlikNo||'') ? 'T.C. eksik veya hatalı' : tcKullanimi(v.f_tcKimlikNo,i) ? 'Aynı kişi iki kez girildi' : !n ? 'Parsel eksik' : '✓ Hazır';
    });
    const n = curW + 1;
    bolum.dataset.tanik = n;
    serit.textContent = `${n}. Tanığın formu`;
    if(onceki !== null && onceki !== curW){ alan.classList.remove('kay-sol','kay-sag'); void alan.offsetWidth; alan.classList.add(curW ? 'kay-sag' : 'kay-sol'); }
    onceki = curW;
    document.querySelector('[data-pdf="tanik"]').closest('details').querySelector('summary').firstChild.textContent = `${n}. Tanığı PDF’den doldur `;
  };
  const izle = new MutationObserver(yaz);
  kartlar.forEach((k,i) => { izle.observe($('f_wtabName'+i), {childList:true}); izle.observe(k, {attributes:true, attributeFilter:['class']}); });
  yaz();
})();

/* PDF kutusu kullanıcının bıraktığı gibi kalır; Sıfırla ve Reset dokunmaz */
document.querySelectorAll('details.pdf-box').forEach(d => {
  const anahtar = 'pdfKutu_' + d.querySelector('[data-pdf]').dataset.pdf;
  try{ d.open = localStorage.getItem(anahtar) === '1'; }catch(e){}
  d.querySelector('summary').addEventListener('click', () => setTimeout(() => { try{ localStorage.setItem(anahtar, d.open ? '1' : '0'); }catch(e){} }));
});

/* Renk seçimi: açık/koyu temayla birlikte çalışır, Reset dokunmaz */
(() => {
  const kok = document.documentElement, kutu = document.createElement('div');
  kutu.className = 'renkler'; kutu.setAttribute('role','group'); kutu.setAttribute('aria-label','Renk seçimi');
  const sec = (ad, kaydet) => {
    kok.dataset.renk = ad;
    [...kutu.children].forEach(b => b.setAttribute('aria-pressed', String(b.dataset.ad === ad)));
    if(kaydet){ try{ localStorage.setItem('tutanakRenk', ad); }catch(e){} }
  };
  [['okyanus','Okyanus','#1282a2'],['zumrut','Zümrüt','#1d7a5f'],['lavanta','Lavanta','#7357b6']].forEach(([ad,isim,renk]) => {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.ad = ad; b.title = isim; b.setAttribute('aria-label', isim + ' rengi'); b.style.background = renk;
    b.onclick = () => sec(ad, true); kutu.appendChild(b);
  });
  document.querySelector('.header-right').prepend(kutu);
  let ad = 'okyanus'; try{ ad = localStorage.getItem('tutanakRenk') || ad; }catch(e){}
  sec(ad);
})();

/* Tıklanan yerden yayılan dalga */
document.addEventListener('pointerdown', e => {
  const h = e.target.closest('button,.toggle-card');
  if(!h || reduceMotion || h.closest('.renkler,.chip')) return;
  const r = h.getBoundingClientRect(), d = document.createElement('i');
  d.className = 'dalga'; d.style.left = e.clientX - r.left + 'px'; d.style.top = e.clientY - r.top + 'px';
  const eski = h.style.overflow; if(!h.classList.contains('wtab')) h.style.overflow = 'hidden';
  h.appendChild(d); setTimeout(() => { d.remove(); h.style.overflow = eski; }, 600);
});
