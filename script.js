
/* Progressive enhancement: reveal on scroll, with reduced-motion support. */
document.addEventListener('DOMContentLoaded',()=>{
  const reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const revealTargets=document.querySelectorAll('.hero-copy,.hero-visual,.trust-inner,.product-preview-copy,.product-shot-shell,.section-heading,.feature-card,.base-band-inner,.closing-cta,.page-hero,.info-panel,.plan-card');
  revealTargets.forEach((el,index)=>{
    if(!el.hasAttribute('data-reveal')) el.setAttribute('data-reveal','');
    if(el.classList.contains('feature-card')) el.style.transitionDelay=(index%4)*70+'ms';
  });
  if(reduceMotion||!('IntersectionObserver' in window)){
    document.querySelectorAll('[data-reveal]').forEach(el=>el.classList.add('is-visible'));
  }else{
    const observer=new IntersectionObserver((entries)=>{
      entries.forEach(entry=>{
        if(entry.isIntersecting){
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    },{threshold:0.12,rootMargin:'0px 0px -36px 0px'});
    document.querySelectorAll('[data-reveal]').forEach(el=>observer.observe(el));
  }
});

document.addEventListener('DOMContentLoaded',()=>{const toggle=document.querySelector('.menu-toggle');const nav=document.querySelector('.main-nav');if(toggle&&nav){toggle.addEventListener('click',()=>{const open=nav.classList.toggle('open');toggle.setAttribute('aria-expanded',String(open));toggle.setAttribute('aria-label',open?'Close navigation':'Toggle navigation');toggle.textContent=open?'×':'☰'});nav.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>{nav.classList.remove('open');toggle.setAttribute('aria-expanded','false');toggle.textContent='☰'}))}document.querySelectorAll('[data-year]').forEach(el=>el.textContent=String(new Date().getFullYear()))});

/* BAE website theme preference: light by default, with a persistent dark option. */
document.addEventListener('DOMContentLoaded',()=>{
  const root=document.documentElement;
  const toggle=document.querySelector('.theme-toggle');
  const meta=document.querySelector('meta[name="theme-color"]');
  let theme='light';
  try{theme=localStorage.getItem('kanakk-site-theme')==='dark'?'dark':'light'}catch(_){}
  const apply=()=>{
    root.dataset.theme=theme;
    if(meta)meta.content=theme==='dark'?'#101b15':'#10291e';
    if(toggle){
      toggle.textContent=theme==='dark'?'☀':'☾';
      toggle.setAttribute('aria-label',theme==='dark'?'Switch to light theme':'Switch to dark theme');
      toggle.title=theme==='dark'?'Switch to light theme':'Switch to dark theme';
    }
  };
  apply();
  if(toggle)toggle.addEventListener('click',()=>{
    theme=theme==='dark'?'light':'dark';
    try{localStorage.setItem('kanakk-site-theme',theme)}catch(_){}
    apply();
  });
});

/* Load the isolated SIRAH Website Chat widget on every public website page. */
(() => {
  const widgetUrl = new URL('website-chat-widget.js', document.currentScript?.src || document.baseURI).href;
  const loadWidget = () => {
    if (document.querySelector('script[data-kanakk-sirah-widget]')) return;
    const widget = document.createElement('script');
    widget.src = widgetUrl;
    widget.async = true;
    widget.dataset.kanakkSirahWidget = 'true';
    document.head.appendChild(widget);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', loadWidget, { once: true });
  else loadWidget();
})();
