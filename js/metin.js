/* Beyan cümle bankası ve tutarlılık denetimi */
const MALIK = 'Adı geçen malik';
const cap  = x => x ? x.charAt(0).toLocaleUpperCase('tr') + x.slice(1) : x;
const sent = x => cap(x.trim().replace(/[.\s]+$/,'')) + '.';
const joinVe  = a => a.length < 2 ? (a[0]||'') : a.slice(0,-1).join(', ') + ' ve ' + a[a.length-1];
const joinIle = a => a.length < 2 ? (a[0]||'') : a.slice(0,-1).join(', ') + ' ile ' + a[a.length-1];

/* [geçmiş, şimdiki (malik), edilgen] */
const KULLANIM = {
  tarla: ['taşınmazı ekip biçerek tarımsal amaçla düzenli olarak kullanmıştır','taşınmazı ekip biçerek tarımsal amaçla düzenli olarak kullanmaktadır','taşınmaz ekilip biçilerek tarımsal amaçla düzenli olarak kullanılmaktadır'],
  ev: ['taşınmazda hane halkıyla birlikte bizzat ikamet etmiştir','taşınmazda hane halkıyla birlikte bizzat ikamet etmektedir','taşınmazda mesken olarak ikamet edilmektedir'],
  ikisi: ['taşınmazda hem ikamet etmiş hem de tarımsal faaliyet yürütmüştür','taşınmazda hem ikamet etmekte hem de tarımsal faaliyet yürütmektedir','taşınmazda hem ikamet edilmekte hem de tarımsal faaliyet yürütülmektedir'],
  bahce: ['taşınmazı bahçe ve meyvelik olarak işlemiş, ağaçların ve ürünlerin bakımını düzenli olarak yapmıştır','taşınmazı bahçe ve meyvelik olarak işlemekte, ağaçların ve ürünlerin bakımını düzenli olarak yapmaktadır','taşınmaz bahçe ve meyvelik olarak işlenmekte, ağaçların ve ürünlerin bakımı düzenli olarak yapılmaktadır'],
  hayvancilik: ['taşınmazı ahır ve mera olarak hayvancılık faaliyetinde kullanmıştır','taşınmazı ahır ve mera olarak hayvancılık faaliyetinde kullanmaktadır','taşınmaz ahır ve mera olarak hayvancılık faaliyetinde kullanılmaktadır'],
  isyeri: ['taşınmazı işyeri olarak kullanmış ve ticari faaliyetini burada sürdürmüştür','taşınmazı işyeri olarak kullanmakta ve ticari faaliyetini burada sürdürmektedir','taşınmaz işyeri olarak kullanılmakta ve burada ticari faaliyet sürdürülmektedir'],
  bos: ['taşınmazı fiilen kullanmamış, boş halde muhafaza etmiştir','taşınmazı fiilen kullanmamakta, boş halde muhafaza etmektedir','taşınmaz fiilen kullanılmamakta, boş halde muhafaza edilmektedir']
};
const EK_ORDER = ['long_acquaintance','hemsehri','akrabalik_yok','neighbor','sinir','zilyetlik','no_other_claim','devir_yok','no_dispute'];

/* t: tanık (komşuluk ve soyadı denetimi için) */
function buildStory(t){
  const pick = v => v && v !== 'none' ? v : null;
  const durum = pick(selections.durum), kul = pick(selections.kullanim);
  const U = kul ? KULLANIM[kul] : null, bos = kul === 'bos';
  const olumKaydi = !!($('f_malikOlum') && $('f_malikOlum').value);
  const vefat = (!!durum && durum.startsWith('vefat')) || (!durum && olumKaydi);
  const cokParsel = malikParcels.length > 1;
  const warns = [], out = [];
  const bosUyari = () => warns.push('“Boş Arazi” seçimi, malikin durumuyla çeliştiği için beyana eklenmedi.');
  if(olumKaydi && durum && !vefat) warns.push('Dikkat: Nüfus kaydında malik ölü görünüyor, ancak “Hayatta” seçildi.');

  if(durum === 'vefat_mirasci'){
    if(U && !bos){
      out.push(`${MALIK}, sağlığında ${U[0]}`, 'Vefatından sonra mirasçıları taşınmazı aynı amaçla kullanmayı sürdürmüş olup bu kullanım halen devam etmektedir');
    } else { out.push(`${MALIK} vefat etmiş olup taşınmaz, vefatından sonra mirasçıları tarafından kullanılmaya devam edilmektedir`); if(bos) bosUyari(); }
  } else if(durum === 'vefat_bos'){
    if(U && !bos) out.push(`${MALIK}, sağlığında ${U[0]}`, 'Vefatından sonra taşınmaz boş kalmış olup halen kimse tarafından kullanılmamaktadır');
    else out.push(`${MALIK} vefat etmiş olup taşınmaz, vefatından sonra boş kalmıştır ve halen kimse tarafından kullanılmamaktadır`);
  } else if(durum === 'hayatta_kendisi'){
    if(bos) bosUyari();
    out.push(U && !bos ? `${MALIK} halen hayatta olup ${U[1]}` : `${MALIK} halen hayatta olup taşınmazı bizzat kullanmakta ve tasarrufunda bulundurmaktadır`);
  } else if(durum === 'hayatta_baskasi' || durum === 'hayatta_aile'){
    out.push(durum === 'hayatta_aile' ? `${MALIK} halen hayatta olup taşınmaz, yakın aile bireyleri tarafından fiilen kullanılmaktadır`
      : `${MALIK} halen hayatta olup taşınmazı bizzat kullanmamakta; taşınmaz, malikin bilgisi ve izni dahilinde başka bir kişi tarafından fiilen kullanılmaktadır`);
    if(U && !bos) out.push(`Bu kapsamda ${U[2]}`); else if(bos) bosUyari();
  } else if(durum === 'hayatta_bos'){
    out.push(`${MALIK} halen hayatta olup taşınmaz şu anda kimse tarafından kullanılmamaktadır`);
    if(U && !bos) warns.push('Taşınmaz boş seçildiği için kullanım cümlesi eklenmedi.');
  } else if(U){
    if(vefat && !bos) out.push(`${MALIK}, sağlığında ${U[0]}`);
    else out.push(U[2]);
  }

  const has = k => selections.ek.has(k);
  const komsuOlabilir = !t || !t.parcels.length || !malikParcels.length || t.parcels.some(p => malikParcels.some(m => trKey(m.mahalle) === trKey(p.mahalle)));
  const kullanimYok = durum === 'hayatta_bos' || (bos && !['hayatta_baskasi','hayatta_aile','vefat_mirasci'].includes(durum));
  if(has('neighbor') && !komsuOlabilir) warns.push('Tanık ile malik parselleri farklı mahallelerde olduğundan komşuluk beyanı eklenmedi.');
  if(has('zilyetlik') && kullanimYok) warns.push('Taşınmaz kullanılmıyor göründüğü için kesintisiz kullanım beyanı eklenmedi.');
  const soyad = x => trKey((x||'').trim().split(/\s+/).pop());
  if(has('akrabalik_yok') && t && t.adSoyad && soyad(t.adSoyad) === soyad($('f_malikAd').value)) warns.push('Tanık ile malikin soyadı aynı; “akrabalık yok” beyanını teyit edin.');

  const kimler = vefat && durum !== 'vefat_bos' ? 'adı geçen malik ve mirasçıları' : 'adı geçen malik';
  const EK = {
    long_acquaintance: vefat ? 'Adı geçen maliki sağlığında uzun yıllar boyunca şahsen tanıdım; taşınmazın geçmişi ve kullanım durumu hakkında yakından bilgi sahibiyim'
      : 'Adı geçen maliki uzun yıllardır şahsen tanımaktayım; taşınmazın geçmişi ve kullanım durumu hakkında yakından bilgi sahibiyim',
    hemsehri: 'Aynı bölgede yaşadığım için malik ve taşınmaz hakkındaki bilgilerim doğrudan kendi gözlemlerime dayanmaktadır',
    akrabalik_yok: `Adı geçen malik ${vefat?'veya mirasçıları ':''}ile aramda herhangi bir akrabalık, ortaklık ya da menfaat ilişkisi bulunmamaktadır`,
    neighbor: komsuOlabilir ? `Söz konusu taşınmaz, maliki olduğum ${t && t.parcels.length > 1 ? 'parsellere' : 'parsele'} komşu olduğundan taşınmazın durumunu yakından bilmekteyim` : '',
    sinir: 'Taşınmazın sınırlarını ve arazideki konumunu bilmekteyim; gerektiğinde yerinde gösterebilirim',
    zilyetlik: kullanimYok ? '' : durum === 'vefat_bos' ? 'Adı geçen malikin, vefatına kadar taşınmaz üzerindeki fiilî kullanımını kesintisiz ve çekişmesiz olarak sürdürdüğünü bilmekteyim'
      : `Taşınmazın uzun yıllardır ${kimler} adına kesintisiz ve çekişmesiz olarak kullanıldığını bilmekteyim`,
    no_other_claim: `Bildiğim kadarıyla ${kimler} dışında bu taşınmaz üzerinde hak veya mülkiyet iddiasında bulunan başka bir kimse yoktur`,
    devir_yok: 'Bildiğim kadarıyla taşınmaz bugüne kadar üçüncü kişilere satılmamış ve devredilmemiştir',
    no_dispute: 'Bildiğim kadarıyla taşınmaz hakkında bugüne kadar herhangi bir anlaşmazlık, itiraz veya hukuki ihtilaf yaşanmamıştır'
  };
  /* Birden fazla parselde “taşınmaz” sözcüğü çoğullanır */
  const cogul = x => cokParsel ? x.replace(/([Tt]aşınmaz)(?!lar)/g, '$1lar') : x;
  return { durum: out.map(x => sent(cogul(x))), ek: EK_ORDER.filter(k => has(k) && EK[k]).map(k => sent(cogul(EK[k]))), warns, vefat };
}
