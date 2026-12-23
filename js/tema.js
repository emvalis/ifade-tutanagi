/* ---------------- Theme (404.html ile ortak: 'emv' anahtarı) ---------------- */
const THEME_KEY = 'emv';
const THEME_META = { dark:'#0f1328', light:'#e9ecf6' };
const knob = $('knob'), tog = $('tog'), metaTheme = $('themeColorMeta');
const reduceMotion = matchMedia('(prefers-reduced-motion:reduce)').matches;

const SVG_BAS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
const TEMA_IKON = {
  light: SVG_BAS + '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  dark:  SVG_BAS + '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>'
};

function setTheme(t, save){
  document.documentElement.setAttribute('data-theme', t);
  knob.innerHTML = TEMA_IKON[t];
  tog.setAttribute('aria-checked', String(t === 'dark'));
  metaTheme.content = THEME_META[t];
  if(save){ try{ localStorage.setItem(THEME_KEY, t); }catch(e){} }
}
setTheme(document.documentElement.getAttribute('data-theme') || 'dark');

function toggleTheme(){
  const root = document.documentElement;
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
  const tg = tog.getBoundingClientRect();
  const x = tg.left + tg.width/2, y = tg.top + tg.height/2;
  const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const apply = () => { setTheme(next, true); knob.classList.remove('spin'); void knob.offsetWidth; knob.classList.add('spin'); };
  if(!document.startViewTransition || reduceMotion){ apply(); return; }
  root.classList.add('theme-vt');
  const vt = document.startViewTransition(apply);
  vt.ready.then(() => root.animate(
    { clipPath: ['circle(0px at ' + x + 'px ' + y + 'px)', 'circle(' + r + 'px at ' + x + 'px ' + y + 'px)'] },
    { duration: 700, easing: 'cubic-bezier(.65,0,.25,1)', pseudoElement: '::view-transition-new(root)' }
  )).catch(() => {});
  vt.finished.finally(() => root.classList.remove('theme-vt'));
}
tog.onclick = toggleTheme;
tog.onkeydown = e => { if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); toggleTheme(); } };

/* Başka sekmede/sayfada tema değişirse bu sayfa da anında uysun */
window.addEventListener('storage', e => {
  if(e.key === THEME_KEY && (e.newValue === 'dark' || e.newValue === 'light')) setTheme(e.newValue);
});

