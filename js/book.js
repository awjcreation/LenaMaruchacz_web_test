/* Horizontal, responsive book pagination. Original sections remain intact. */
(function(){
'use strict';
var root=document.documentElement,main=document.querySelector('main'),header=document.querySelector('.site-header'),menu=document.getElementById('navigation'),toggle=document.querySelector('.menu-toggle'),panel=document.querySelector('.section-nav');
if(!main||!panel||!header||!menu||!toggle)return;
root.classList.add('book-mode','intro-enabled','intro-at-top');
var sections=Array.from(main.querySelectorAll(':scope > section')),pages=[],index=0,width=0,height=0,frame=0,layoutFrame=0,menuAnimation=null,animating=false,initial=true,gesture=null,ignoreClickUntil=0,ghost=null,transitions=[];
var buttons=Array.from(panel.querySelectorAll('[data-section-action]'));
function reduced(){return matchMedia('(prefers-reduced-motion: reduce)').matches;}
function visibleHeight(){var v=window.visualViewport;return Math.round(v&&Math.abs(v.scale-1)<.01?v.height:window.innerHeight);}
function active(){return pages[index]||{section:sections[0],sub:0,start:0,end:height,total:height,pad:0};}
function update(){
 var page=active(),home=page.section===sections[0],expanded=!menu.hidden;
 root.classList.toggle('intro-at-top',home&&!expanded);
 header.querySelectorAll('.brand,.language,.menu-toggle').forEach(function(n){n.inert=home&&!expanded;});
 panel.hidden=!!(window.visualViewport&&Math.abs(window.visualViewport.scale-1)>=.01);
 panel.classList.toggle('on-light',page.section.matches('.about,.biography,.masterclasses,.scholarships,.downloads'));
 buttons.forEach(function(b){var a=b.dataset.sectionAction;b.disabled=(a==='home'||a==='previous')?index===0:index===pages.length-1;});
 sections.forEach(function(s){s.inert=s!==page.section;s.classList.toggle('book-visible',s===page.section);});
 main.style.backgroundColor=getComputedStyle(page.section).backgroundColor;
 if(page.section!==sections[0]){
  page.section.style.setProperty('--book-shift',(page.pad-page.start)+'px');
  page.section.style.setProperty('--book-clip-top',page.start+'px');
  page.section.style.setProperty('--book-clip-bottom',Math.max(0,page.total-page.end)+'px');
 }
}
function cancel(){
 cancelAnimationFrame(frame);frame=0;animating=false;
 transitions.forEach(function(a){a.cancel();});transitions=[];
 if(ghost){ghost.remove();ghost=null;}
}
function blocks(section,capacity){
 var origin=section.getBoundingClientRect().top,items=[];
 function addRect(r,limit){if(r.height>1&&r.height<=limit+1)items.push({top:r.top-origin,bottom:r.bottom-origin});}
 function lines(el){
  var walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),n;
  while((n=walker.nextNode())){
   if(!n.nodeValue.trim())continue;
   var range=document.createRange();range.selectNodeContents(n);
   Array.from(range.getClientRects()).forEach(function(r){addRect(r,capacity);});
  }
 }
 var selectors='.section-title,.about-portrait,.biography-portrait,.biography-concert,.biography-premiere-heading,.biography-ornament,.editorial-entry,.portfolio-item,.lm-event,.lm-year > summary,.utility-action,.social-links,.contact-detail,.usage-terms,footer,p,figure,li,img';
 section.querySelectorAll(selectors).forEach(function(el){
  if(el.closest('details:not([open])')&&!el.closest('summary'))return;
  var r=el.getBoundingClientRect();
  if(!r.height)return;
  if(r.height<=capacity+1){addRect(r,capacity);return;}
  if(el.matches('p,li'))lines(el);
 });
 var portrait=section.querySelector('.about-portrait,.biography-portrait'),title=section.querySelector('.section-title');
 if(portrait&&title){var a=portrait.getBoundingClientRect(),b=title.getBoundingClientRect(),top=Math.min(a.top,b.top),bottom=Math.max(a.bottom,b.bottom);if(bottom-top<=capacity)items.push({top:top-origin,bottom:bottom-origin});}
 return items;
}
function sectionPages(section,available){
 if(section===sections[0])return [{section:section,sub:0,start:0,end:height,total:height,pad:0}];
 var total=Math.ceil(section.getBoundingClientRect().height),style=getComputedStyle(section),pad=Math.min(parseFloat(style.paddingTop)||0,Math.max(0,available*.15));
 var capacity=Math.max(80,available-pad),items=blocks(section,capacity),result=[],start=0;
 while(start<total-1&&result.length<400){
  var extra=result.length?pad:0,limit=Math.min(total,start+Math.max(80,available-extra)),end=limit;
  if(limit<total){
   var changed=true;
   while(changed){changed=false;items.forEach(function(b){
    if(b.top<end-.5&&b.bottom>end+.5&&b.top>start+1){end=b.top;changed=true;}
   });}
   if(end-start<Math.min(60,(limit-start)*.25))end=limit;
  }
  result.push({section:section,sub:result.length,start:start,end:end,total:total,pad:extra});start=end;
 }
 return result.length?result:[{section:section,sub:0,start:0,end:total,total:total,pad:0}];
}
function pageFor(target){
 if(!target||target===main)return 0;
 var section=target.closest('main > section');if(!section)return 0;
 var first=pages.findIndex(function(p){return p.section===section;});if(first<0)return 0;
 if(target===section||section===sections[0])return first;
 var y=target.getBoundingClientRect().top-section.getBoundingClientRect().top;
 var match=pages.findIndex(function(p){return p.section===section&&y<p.end-.5;});
 return match<0?first:match;
}
function layout(){
 layoutFrame=0;
 var old=active(),oldStart=old.start||0;
 cancel();
 width=Math.max(1,document.documentElement.clientWidth);height=Math.max(1,visibleHeight());
 root.style.setProperty('--book-width',width+'px');
 root.style.setProperty('--book-height',height+'px');
 root.style.setProperty('--settled-viewport',height+'px');
 root.style.setProperty('--layout-viewport',height+'px');
 var headerHeight=parseFloat(getComputedStyle(root).scrollPaddingTop)||74;
 root.style.setProperty('--book-header',headerHeight+'px');
 var probe=panel.getBoundingClientRect(),bottom=52;
 if(probe.height){var dist=height-probe.top;if(dist>0&&dist<120)bottom=dist;}
 var available=Math.max(90,height-headerHeight-bottom);
 pages=[];
 sections.forEach(function(s){
  s.style.removeProperty('--book-shift');s.style.removeProperty('--book-clip-top');s.style.removeProperty('--book-clip-bottom');s.style.removeProperty('--book-span');
  s.style.setProperty('--book-section-gutter',getComputedStyle(s).paddingLeft);
  pages.push.apply(pages,sectionPages(s,available));
 });
 var best=pages.findIndex(function(p){return p.section===old.section&&oldStart<p.end-.5;});
 if(best<0)best=pages.findIndex(function(p){return p.section===old.section;});
 index=Math.max(0,best);
 if(initial){initial=false;var target=hashTarget();if(target)index=pageFor(target);}
 update();
 window.dispatchEvent(new Event('lena-layout-change'));
}
function schedule(){if(!layoutFrame)layoutFrame=requestAnimationFrame(layout);}
function hashTarget(){var id;try{id=decodeURIComponent(location.hash.slice(1));}catch(e){return null;}return id?document.getElementById(id):null;}
function openTarget(target){var d=target&&target.closest('details');if(d&&!d.open){d.open=true;layout();}}
function go(n,hash,instant){
 n=Math.max(0,Math.min(pages.length-1,n));if(!pages[n])return;
 cancel();var previous=active().section,oldIndex=index,direction=n>=index?1:-1;
 if(n!==oldIndex&&!instant&&!reduced()&&Element.prototype.animate){
  ghost=previous.cloneNode(true);ghost.classList.add('book-ghost');ghost.inert=true;ghost.setAttribute('aria-hidden','true');
  ghost.removeAttribute('id');ghost.querySelectorAll('[id]').forEach(function(el){el.removeAttribute('id');});
  main.appendChild(ghost);
 }
 index=n;update();
 if(hash==='auto'&&previous!==active().section){
  var id=active().section.id;history.replaceState(null,'',location.pathname+location.search+(id?'#'+id:''));
 }else if(typeof hash==='string'&&hash!=='auto')history.pushState(null,'',location.pathname+location.search+hash);
 if(!ghost)return;
 animating=true;
 var easing='cubic-bezier(.4,0,.2,1)',options={duration:400,easing:easing,fill:'both'};
 var outgoing=ghost.animate([{transform:'translateX(0)'},{transform:'translateX('+(-direction*width)+'px)'}],options);
 var incoming=active().section.animate([{transform:'translateX('+(direction*width)+'px)'},{transform:'translateX(0)'}],options);
 transitions=[outgoing,incoming];
 Promise.all(transitions.map(function(a){return a.finished.catch(function(){});})).then(function(){if(transitions[0]===outgoing)cancel();});
}
function open(value){
 if(menuAnimation){menuAnimation.cancel();menuAnimation=null;}
 toggle.setAttribute('aria-expanded',String(value));
 if(value){menu.hidden=false;menu.querySelectorAll('details').forEach(function(d){d.open=true;});update();return Promise.resolve();}
 if(menu.hidden||reduced()||!header.animate){menu.hidden=true;update();return Promise.resolve();}
 var a=header.animate([{transform:'translateY(0)'},{transform:'translateY(-100%)'}],{duration:400,easing:'ease-in',fill:'forwards'});menuAnimation=a;
 return a.finished.catch(function(){}).then(function(){if(menuAnimation!==a)return;menu.hidden=true;menuAnimation=null;a.cancel();update();});
}
toggle.hidden=false;toggle.addEventListener('click',function(){open(menu.hidden||!!menuAnimation);});
var heroToggle=document.querySelector('.hero-menu-toggle');if(heroToggle)heroToggle.addEventListener('click',function(){open(true);toggle.focus({preventScroll:true});});
document.addEventListener('click',function(e){
 if(Date.now()<ignoreClickUntil){e.preventDefault();e.stopPropagation();return;}
 if(!menu.hidden&&!header.contains(e.target)&&!e.target.closest('.hero-menu-toggle')){e.preventDefault();e.stopPropagation();open(false);}
},true);
document.addEventListener('click',function(e){
 var a=e.target.closest('a');if(!a||e.defaultPrevented||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
 var href=a.getAttribute('href');if(!href||href.charAt(0)!=='#'||href.length<2)return;
 var target=document.getElementById(href.slice(1));if(!target)return;e.preventDefault();
 openTarget(target);
 if(!menu.hidden){open(false).then(function(){go(pageFor(target),href);});}else go(pageFor(target),href);
});
panel.addEventListener('click',function(e){
 var b=e.target.closest('[data-section-action]');if(!b||b.disabled)return;
 var action=b.dataset.sectionAction,n=action==='home'?0:action==='contact'?pages.findIndex(function(p){return p.section.id==='contact';}):index+(action==='previous'?-1:1);
 go(n,'auto');
});
main.addEventListener('touchstart',function(e){if(e.touches.length!==1||!menu.hidden){gesture=null;return;}var t=e.touches[0];gesture={x:t.clientX,y:t.clientY};},{passive:true});
main.addEventListener('touchcancel',function(){gesture=null;},{passive:true});
main.addEventListener('touchend',function(e){
 if(!gesture||!e.changedTouches.length)return;
 var t=e.changedTouches[0],dx=t.clientX-gesture.x,dy=t.clientY-gesture.y;gesture=null;
 if(Math.abs(dx)>=42&&Math.abs(dx)>Math.abs(dy)*1.25){ignoreClickUntil=Date.now()+350;go(index+(dx<0?1:-1),'auto');}
},{passive:true});
var lastWheel=0;
main.addEventListener('wheel',function(e){
 if(!menu.hidden||e.ctrlKey)return;
 var dx=e.deltaX|| (e.shiftKey?e.deltaY:0);if(Math.abs(dx)<15)return;
 e.preventDefault();if(Date.now()-lastWheel<450)return;lastWheel=Date.now();go(index+(dx>0?1:-1),'auto');
},{passive:false});
document.addEventListener('keydown',function(e){
 if(e.key==='Escape'&&!menu.hidden){open(false);return;}
 if(!menu.hidden||e.altKey||e.ctrlKey||e.metaKey||e.target.closest('input,textarea,select,dialog,[contenteditable]'))return;
 var n={ArrowLeft:index-1,ArrowRight:index+1,PageUp:index-1,PageDown:index+1,Home:0,End:pages.length-1}[e.key];
 if(n===undefined)return;e.preventDefault();go(n,'auto');
});
main.addEventListener('focusin',function(e){if(!animating){var n=pageFor(e.target);if(n!==index)go(n,null,true);}});
window.addEventListener('resize',schedule,{passive:true});
if(window.visualViewport)window.visualViewport.addEventListener('resize',schedule,{passive:true});
main.addEventListener('load',function(e){if(e.target.tagName==='IMG'&&!e.target.closest('.book-ghost'))schedule();},true);
main.addEventListener('toggle',function(e){if(!e.target.closest('.book-ghost'))schedule();},true);
new MutationObserver(function(records){if(records.some(function(r){if(r.target instanceof Element&&r.target.closest('.book-ghost'))return false;if(r.type!=='childList')return true;return Array.from(r.addedNodes).concat(Array.from(r.removedNodes)).some(function(n){return !(n instanceof Element&&n.matches('.book-ghost'));});}))schedule();}).observe(main,{childList:true,subtree:true,characterData:true});
if(document.fonts)document.fonts.ready.then(schedule);
window.addEventListener('lena-cancel-navigation',cancel);
window.addEventListener('lena-refresh-reveal',schedule);
window.addEventListener('popstate',function(){var lang=/fr\.html$/.test(location.pathname)?'fr':/en\.html$/.test(location.pathname)?'en':'pl';if(root.lang!==lang)return;var t=hashTarget();openTarget(t);go(pageFor(t),null,true);});
window.addEventListener('hashchange',function(){var t=hashTarget();openTarget(t);go(pageFor(t),null,true);});
layout();var firstTarget=hashTarget();if(firstTarget){openTarget(firstTarget);go(pageFor(firstTarget),null,true);}
header.removeAttribute('data-initializing');root.classList.add('header-ready');
})();

/* In-place multilingual transition; keep existing interactive nodes and menu state. */
(function(){
 var busy=false,root=document.documentElement;
 var selectors=['.skip','.brand','#navigation','.site-header .language','main','.section-nav'];
 function sync(a,b){
  // Calendar content is managed by concerts.js, not static language templates.
  if(a.nodeType===1&&a.matches('.hero-concert-drawer,#concert-upcoming-list,#concert-archive-list'))return;
  if(a.nodeType!==b.nodeType||a.nodeName!==b.nodeName){a.replaceWith(document.importNode(b,true));return;}
  if(a.nodeType===3){if(a.nodeValue!==b.nodeValue)a.nodeValue=b.nodeValue;return;}
  if(a.nodeType!==1)return;
  ['href','lang','hreflang','aria-current','aria-label','alt','title','download'].forEach(function(k){if(b.hasAttribute(k))a.setAttribute(k,b.getAttribute(k));else a.removeAttribute(k);});
  var ac=Array.from(a.childNodes),bc=Array.from(b.childNodes);
  if(ac.length===bc.length){ac.forEach(function(n,i){sync(n,bc[i]);});}
  else if(!a.querySelector('button,details,section,iframe,video')){a.replaceChildren.apply(a,bc.map(function(n){return document.importNode(n,true);}));}
  else {var ae=Array.from(a.children),be=Array.from(b.children);if(ae.length===be.length)ae.forEach(function(n,i){sync(n,be[i]);});}
 }
 async function change(url,push){
  if(busy)return;busy=true;window.dispatchEvent(new Event('lena-cancel-navigation'));
  // The scroll anchor is captured just before applying translated content.
  var targets=Array.from(document.querySelectorAll('#navigation > a,#navigation summary,#navigation .subnav a,.brand-role,main .motto,main .cta-label,main .hero-role,main .section h2,main .section h3,main .section h4,main .section p,main .recording-caption,main .performance,main .work-description,main .download-links .utility-action,main .contact-save,main .section li,footer .rights')).filter(function(n,i,all){return !all.some(function(p){return p!==n&&p.contains(n);})&&!n.querySelector('img,picture,video,iframe');});
  var reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  try{
   var response=await fetch(url.href);if(!response.ok)throw Error('Language unavailable');
   var doc=new DOMParser().parseFromString(await response.text(),'text/html');if(!doc.querySelector('main'))throw Error('Invalid language page');
   var languageAnimations=[];if(!reduced&&Element.prototype.animate){languageAnimations=targets.map(function(n){return n.animate([{opacity:1},{opacity:0}],{duration:200,fill:'forwards'});});await Promise.all(languageAnimations.map(function(a){return a.finished;}));}
   selectors.forEach(function(s){var a=document.querySelector(s),b=doc.querySelector(s);if(a&&b)sync(a,b);});document.querySelectorAll('meta[name="description"],meta[property="og:title"],meta[property="og:description"]').forEach(function(n){var k=n.hasAttribute('name')?'name':'property',b=doc.querySelector('meta['+k+'="'+n.getAttribute(k)+'"]');if(b)n.content=b.content;});document.querySelectorAll('link[rel="alternate"]').forEach(function(n){n.remove();});doc.querySelectorAll('link[rel="alternate"]').forEach(function(n){document.head.appendChild(document.importNode(n,true));});
   // Reconcile the hero explicitly even when dynamic sections differ in structure.
   ['.hero-language','.hero-identity','.hero-copy'].forEach(function(s){var a=document.querySelector(s),b=doc.querySelector(s);if(a&&b)sync(a,b);});
   root.lang=doc.documentElement.lang;document.title=doc.title;
   if(push)history.pushState(null,'',url.pathname+url.search+location.hash);
   languageAnimations.forEach(function(a){a.cancel();});targets.forEach(function(n){if(!reduced&&Element.prototype.animate&&n.isConnected)n.animate([{opacity:0},{opacity:1}],{duration:300});});
   window.dispatchEvent(new Event('lena-refresh-reveal'));
  }catch(e){location.href=url.href;}finally{busy=false;}
 }
 document.addEventListener('click',function(e){var a=e.target.closest('.site-header .language a,.hero-language a');if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;var url=new URL(a.href,location.href);if(url.origin!==location.origin)return;e.preventDefault();if(url.pathname!==location.pathname)change(url,true);},true);
 window.addEventListener('popstate',function(){var lang=/fr\.html$/.test(location.pathname)?'fr':/en\.html$/.test(location.pathname)?'en':'pl';if(root.lang!==lang)change(new URL(location.href),false);});
})();


/* Measure the photo boundary and position the hero footer without resizing sections
   when mobile browser chrome appears or disappears. */
(function(){
 var hero=document.querySelector('.hero'),photo=document.querySelector('.hero-photo'),copy=document.querySelector('.hero-copy');
 if(!hero||!photo||!copy)return;
 var pending=0;
 // 100svh is the viewport with browser controls visible, even if the page opens
 // while they are hidden. The probe never participates in document layout.
 var reference=document.createElement('span');
 reference.setAttribute('aria-hidden','true');
 reference.style.cssText='position:fixed;left:0;top:0;width:0;height:100vh;height:100svh;visibility:hidden;pointer-events:none;overflow:hidden;';
 document.body.appendChild(reference);
 function schedule(){if(!pending)pending=requestAnimationFrame(function(){pending=0;layout();});}
 function visibleHeight(){
  var v=window.visualViewport;
  if(v&&Math.abs(v.scale-1)>=.01)return null;
  return v?v.height:window.innerHeight;
 }
 function proportionalShift(relativeBottom,stageOffset,ratio){
  // Normal bottom distance = normal viewport - relativeBottom.
  // Multiply that distance by ratio; compensate for any stage centering.
  return relativeBottom*(ratio-1)-stageOffset;
 }
 function layout(){
  var currentHeight=visibleHeight();if(!currentHeight)return;
  var stage=hero.querySelector('.hero-stage'),staged=stage&&getComputedStyle(stage).display!=='contents';
  var h=(staged?stage:hero).getBoundingClientRect(),hr=hero.getBoundingClientRect(),p=photo.getBoundingClientRect();
  var m=copy.querySelector('.motto'),c=copy.querySelector('.cta'),arrow=copy.querySelector('.hero-secondary');
  var minimum=Math.max(m?m.offsetHeight:0,c?c.offsetHeight:0)+56;
  var available=Math.max(0,h.bottom-p.bottom);
  hero.style.setProperty('--hero-footer-height',Math.max(minimum,available,Math.min(160,h.height*.23))+'px');
  // Measure unshifted reference geometry before applying proportional offsets.
  hero.style.setProperty('--hero-quote-shift','0px');
  hero.style.setProperty('--hero-cta-shift','0px');
  var normalHeight=reference.getBoundingClientRect().height||currentHeight;
  var ratio=staged?currentHeight/normalHeight:1;
  var stageOffset=staged?h.top-hr.top:0;
  hero.style.setProperty('--hero-viewport-ratio',String(ratio));
  if(m&&c){
   c.style.marginTop=Math.max(0,m.offsetHeight-c.offsetHeight)+'px';
   c.style.setProperty('--cta-mid-offset','0px');c.style.setProperty('--cta-x-offset','0px');
   if(arrow){
    var q=m.getBoundingClientRect(),a=arrow.getBoundingClientRect(),b=c.getBoundingClientRect();
    var line=parseFloat(getComputedStyle(m,'::after').left)||0;
    var play=c.querySelector('.audio-play'),ring=play&&getComputedStyle(play,'::after'),pr=play&&play.getBoundingClientRect();
    var edge=pr&&ring?Math.max(b.right,pr.right-(parseFloat(ring.right)||0)*1.1-pr.width*.0666667):b.right;
    var inset=q.left+line*1.1-h.left;
    c.style.setProperty('--cta-x-offset',(h.right-inset-edge)+'px');
    var lift=parseFloat(getComputedStyle(hero).getPropertyValue('--hero-content-lift'))||0;
    var extra=staged?Math.max(0,hr.height-h.height)/2:0;
    c.style.setProperty('--cta-mid-offset',((q.bottom+a.top-extra)/2-(b.top+b.bottom)/2-lift/2)+'px');
   }
   var quoteBottom=m.getBoundingClientRect().bottom-h.top,ctaBottom=c.getBoundingClientRect().bottom-h.top;
   hero.style.setProperty('--hero-quote-shift',proportionalShift(quoteBottom,stageOffset,ratio)+'px');
   hero.style.setProperty('--hero-cta-shift',proportionalShift(ctaBottom,stageOffset,ratio)+'px');
  }
  window.dispatchEvent(new Event('lena-hero-position-change'));
 }
 if('ResizeObserver'in window){var ro=new ResizeObserver(schedule);ro.observe(hero);var stage=hero.querySelector('.hero-stage');if(stage)ro.observe(stage);ro.observe(photo);var motto=copy.querySelector('.motto');if(motto)ro.observe(motto);ro.observe(reference);}
 window.addEventListener('resize',schedule,{passive:true});
 window.addEventListener('pageshow',schedule);
 window.addEventListener('lena-layout-change',schedule);
 window.addEventListener('lena-refresh-reveal',schedule);
 if(window.visualViewport)window.visualViewport.addEventListener('resize',schedule,{passive:true});
 if(document.fonts)document.fonts.ready.then(schedule);
 layout();
})();
