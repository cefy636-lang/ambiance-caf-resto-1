// Ambiance Café Resto - scripts P7 extraits de index.html.
// Cinq modules autonomes (IIFE) exécutés dans l’ordre d’origine : tilt + poussière, i18n FR/AR, menu mobile, pièce 3D + intro, vidéo.
(function(){
var root=document.documentElement,hero=document.getElementById('hero');
var reduce=matchMedia('(prefers-reduced-motion:reduce)');
var fine=matchMedia('(hover:hover) and (pointer:fine)');
function bindTilt(el,target,sx,sy){
 var frame=0,lx=0,ly=0;
 function apply(){frame=0;var r=el.getBoundingClientRect();var x=(lx-r.left)/r.width-.5,y=(ly-r.top)/r.height-.5;target.style.setProperty('--ry',(x*sx).toFixed(1)+'deg');target.style.setProperty('--rx',(-y*sy).toFixed(1)+'deg')}
 el.addEventListener('pointermove',function(e){if(reduce.matches||e.pointerType==='touch')return;lx=e.clientX;ly=e.clientY;if(!frame)frame=requestAnimationFrame(apply)});
 el.addEventListener('pointerleave',function(){if(frame){cancelAnimationFrame(frame);frame=0}target.style.setProperty('--ry','0deg');target.style.setProperty('--rx','0deg')});
 return function(){if(frame){cancelAnimationFrame(frame);frame=0}target.style.setProperty('--ry','0deg');target.style.setProperty('--rx','0deg')};
}
var resets=[];
if(hero)resets.push(bindTilt(hero,root,26,22));
if(fine.matches){[].slice.call(document.querySelectorAll('.card')).forEach(function(c){resets.push(bindTilt(c,c,22,22))})}
function resetTilts(){resets.forEach(function(f){f()})}
function onReduce(){if(reduce.matches)resetTilts()}
if(reduce.addEventListener)reduce.addEventListener('change',onReduce);else if(reduce.addListener)reduce.addListener(onReduce);

var cv=document.getElementById('dust'),g=cv&&cv.getContext?cv.getContext('2d'):null,P=[],W=0,H=0,DPR=1,raf=0,running=false,small=innerWidth<700;
var C={gold:'rgba(244,183,63,.55)',cyan:'rgba(66,232,255,.55)'};
function size(){DPR=Math.min(window.devicePixelRatio||1,2);W=innerWidth;H=innerHeight;cv.width=Math.round(W*DPR);cv.height=Math.round(H*DPR);g.setTransform(DPR,0,0,DPR,0,0)}
function seed(){P=[];var n=small?28:60;for(var i=0;i<n;i++)P.push({x:Math.random(),y:Math.random(),s:Math.random()*1.8+.4,v:Math.random()*.0004+.0001,c:Math.random()>.7?C.cyan:C.gold})}
function frame(){raf=0;if(!running)return;g.clearRect(0,0,W,H);for(var i=0;i<P.length;i++){var p=P[i];p.y-=p.v;if(p.y<0)p.y=1;g.fillStyle=p.c;g.beginPath();g.arc(p.x*W,p.y*H,p.s,0,6.283);g.fill()}raf=requestAnimationFrame(frame)}
function start(){if(running||reduce.matches||document.hidden)return;running=true;raf=requestAnimationFrame(frame)}
function stop(){running=false;if(raf){cancelAnimationFrame(raf);raf=0}g.clearRect(0,0,W,H)}
function sync(){if(reduce.matches||document.hidden)stop();else start()}
if(g){
size();seed();
addEventListener('resize',function(){var nowSmall=innerWidth<700;size();if(nowSmall!==small){small=nowSmall;seed()}sync()},{passive:true});
document.addEventListener('visibilitychange',sync);
if(reduce.addEventListener)reduce.addEventListener('change',sync);else if(reduce.addListener)reduce.addListener(sync);
sync();
}
})();

(function(){
var root=document.documentElement,AR={
 'title':'Ambiance Café Resto — مطعم ولاونج',
 'skip':'الانتقال إلى المحتوى',
 'intro.label':'مقدمة Ambiance Café Resto',
 'logo.alt':'Ambiance — مطعم ولاونج',
 'intro.tagline':'مقهى • مطعم • لاونج',
 'intro.skipAria':'تخطي المقدمة',
 'intro.skip':'تخطي',
 'nav.menu':'القائمة',
 'nav.order':'اطلب الآن',
 'nav.open':'فتح القائمة',
 'nav.close':'إغلاق القائمة',
 'lang.label':'اللغة',
 'demo.badge':'عرض توضيحي',
 'demo.text':'مطعم افتراضي. الأسعار المذكورة أمثلة للعرض فقط، ورقم الهاتف والعنوان بيانات تجريبية، ومعلومات التوصيل مقدَّمة على سبيل العرض التوضيحي.',
 'coin.label':'شعار Ambiance',
 'hero.sub':'مقهى ومطعم',
 'hero.text':'مقهى ومطعم ولاونج بأجواء أنيقة واحتفالية. برغرنا المطلي بالذهب: خبز بريوش، لحم سماش، وصلصة البيت، يُقدَّم ساخنًا في دقائق.',
 'hero.order':'اطلب الآن',
 'hero.menu':'شاهد القائمة',
 'ring.text':'AMBIANCE • برغر ذهبي • من صنع البيت • ساخن • AMBIANCE • برغر ذهبي • من صنع البيت • ساخن • AMBIANCE • برغر ذهبي • من صنع البيت • ساخن •',
 'video.label':'برغر ذهبي يدور',
 'video.fallback':'متصفحك غير قادر على تشغيل هذا الفيديو.',
 'video.download':'تنزيل فيديو البرغر',
 'chip.smash':'سماش 180 غ',
 'chip.sauce':'صلصة ذهبية سرية',
 'band.text':'AMBIANCE • رقائق ذهب صالحة للأكل • يُحضَّر في الحين • AMBIANCE • رقائق ذهب صالحة للأكل • يُحضَّر في الحين •\u00a0AMBIANCE • رقائق ذهب صالحة للأكل • يُحضَّر في الحين • AMBIANCE • رقائق ذهب صالحة للأكل • يُحضَّر في الحين •\u00a0',
 'menu.h1':'ثلاثة برغر.',
 'menu.h2':'ولا شيء غير ذلك.',
 'menu.sub':'نصنع القليل، لكننا نُتقنه إلى أقصى حد. مرّر المؤشر فوق البطاقة لتدويرها.',
 'card1.desc':'لحم بقري سماش، شيدر ذائب، بصل مكرمل وصلصة ذهبية في خبز بريوش ذهبي.',
 'card2.desc':'قطعتا لحم، جبنة مضاعفة، مخلل مقرمش وصلصة حارة بالفلفل الأزرق.',
 'card3.desc':'خبز أسود بالفحم، لحم بقري، كريمة الكمأة وفطر مقلي.',
 'price.1':'1 200 دج',
 'price.2':'1 600 دج',
 'price.3':'1 800 دج',
 'order.title':'جوعان؟',
 'order.sub':'اطلب عبر الهاتف أو زُرنا مباشرة. برغرك ينطلق إلى المطبخ فورًا.',
 'order.cta':'اتصل لتطلب',
 'order.hours':'أوقات العمل',
 'order.hoursValue':'يوميًا من 12:00 إلى 00:00',
 'order.address':'العنوان',
 'order.addressValue':'عنوانك هنا',
 'order.delivery':'التوصيل',
 'order.deliveryValue':'متوفّر في كامل المدينة',
 'exterior.label':'صالة مطعم Ambiance Café Resto',
 'exterior.alt':'صالة مطعم Ambiance Café Resto مع البار والشعار المضيء',
 'footer.rights':'جميع الحقوق محفوظة.'
};
var textEls=[],ariaEls=[],altEls=[];
function grab(keyAttr,valAttr,list){var els=document.querySelectorAll('['+keyAttr+']');for(var i=0;i<els.length;i++){var el=els[i];list.push({el:el,key:el.getAttribute(keyAttr),fr:valAttr?el.getAttribute(valAttr):el.textContent,lang:el.getAttribute('lang')})}}
grab('data-i18n',null,textEls);grab('data-i18n-aria','aria-label',ariaEls);grab('data-i18n-alt','alt',altEls);
var lang='fr';
function apply(l){
 l=(l==='ar')?'ar':'fr';var ar=l==='ar',i,e;
 root.setAttribute('lang',l);root.setAttribute('dir',ar?'rtl':'ltr');
 for(i=0;i<textEls.length;i++){e=textEls[i];if(ar){if(AR[e.key]){e.el.textContent=AR[e.key];e.el.setAttribute('lang','ar')}}else{e.el.textContent=e.fr;if(e.lang===null)e.el.removeAttribute('lang');else e.el.setAttribute('lang',e.lang)}}
 for(i=0;i<ariaEls.length;i++){e=ariaEls[i];e.el.setAttribute('aria-label',ar&&AR[e.key]?AR[e.key]:e.fr)}
 for(i=0;i<altEls.length;i++){e=altEls[i];e.el.setAttribute('alt',ar&&AR[e.key]?AR[e.key]:e.fr)}
 var b=document.querySelector('.nav-toggle');
 if(b){var open=b.getAttribute('aria-expanded')==='true';b.setAttribute('aria-label',ar?(open?AR['nav.close']:AR['nav.open']):(open?'Fermer le menu':'Ouvrir le menu'));if(ar)b.setAttribute('lang','ar');else b.removeAttribute('lang')}
 var btns=document.querySelectorAll('.lang-btn');
 for(i=0;i<btns.length;i++)btns[i].setAttribute('aria-pressed',btns[i].getAttribute('data-lang')===l?'true':'false');
 lang=l;document.dispatchEvent(new CustomEvent('ambiance:langchange',{detail:{lang:l}}));
}
window.AmbianceI18n={set:apply,get:function(){return lang},label:function(state){var ar=lang==='ar';return ar?(state==='close'?AR['nav.close']:AR['nav.open']):(state==='close'?'Fermer le menu':'Ouvrir le menu')}};
var ls=document.querySelectorAll('.lang-btn');
for(var j=0;j<ls.length;j++)ls[j].addEventListener('click',function(){apply(this.getAttribute('data-lang'))});
})();

(function(){
var b=document.querySelector('.nav-toggle'),p=document.getElementById('navlinks');
if(!b||!p)return;
function set(open){if(open)p.classList.add('open');else p.classList.remove('open');b.setAttribute('aria-expanded',open?'true':'false');var L=window.AmbianceI18n;b.setAttribute('aria-label',open?(L?L.label('close'):'Fermer le menu'):(L?L.label('open'):'Ouvrir le menu'))}
b.addEventListener('click',function(e){e.stopPropagation();set(b.getAttribute('aria-expanded')!=='true')});
p.addEventListener('click',function(e){if(e.target.closest&&e.target.closest('a'))set(false)});
document.addEventListener('click',function(e){if(b.getAttribute('aria-expanded')==='true'&&!p.contains(e.target)&&!b.contains(e.target))set(false)});
document.addEventListener('keydown',function(e){if((e.key==='Escape'||e.key==='Esc'||e.code==='Escape')&&b.getAttribute('aria-expanded')==='true'){e.preventDefault();set(false);b.focus()}});
var mq=matchMedia('(min-width:861px)');
function sync(){if(mq.matches)set(false)}
if(mq.addEventListener)mq.addEventListener('change',sync);else if(mq.addListener)mq.addListener(sync);
})();

(function(){var c=document.getElementById('coin'),img=document.querySelector('.logo img');if(!c||!img)return;var s=img.src;for(var i=0;i<14;i++){var m=new Image();m.src=s;m.alt='';m.style.setProperty('--i',i);if(i)m.className='back';c.appendChild(m)}})();
(function(){var n=document.getElementById('intro');if(!n)return;
if(matchMedia('(prefers-reduced-motion:reduce)').matches){n.remove();return}
var root=document.documentElement,skip=n.querySelector('.skip'),main=document.querySelector('main'),bg=[].slice.call(document.querySelectorAll('header,main,footer')),closed=false,timer;
function setBg(on){bg.forEach(function(el){if(on){el.setAttribute('inert','');el.setAttribute('aria-hidden','true')}else{el.removeAttribute('inert');el.removeAttribute('aria-hidden')}})}
function focusMain(){if(main){try{main.focus({preventScroll:true})}catch(e){main.focus()}}}
function onKey(e){if(e.key==='Escape'||e.key==='Esc'||e.code==='Escape'){e.preventDefault();close();return}if(e.key==='Tab'){e.preventDefault();if(skip){try{skip.focus({preventScroll:true})}catch(err){skip.focus()}}}}
function onFocus(e){if(!closed&&!n.contains(e.target)&&skip){try{skip.focus({preventScroll:true})}catch(err){skip.focus()}}}
function close(){if(closed)return;closed=true;clearTimeout(timer);document.removeEventListener('keydown',onKey);document.removeEventListener('focusin',onFocus);setBg(false);n.classList.add('out');n.setAttribute('inert','');document.body.classList.remove('lock');root.classList.remove('lock');focusMain();setTimeout(function(){n.remove();document.dispatchEvent(new Event('ambiance:introclosed'))},1000)}
setBg(true);document.body.classList.add('lock');root.classList.add('lock');
if(skip){skip.addEventListener('click',function(e){e.stopPropagation();close()});try{skip.focus({preventScroll:true})}catch(e){skip.focus()}}
document.addEventListener('keydown',onKey);document.addEventListener('focusin',onFocus);
n.addEventListener('click',close);timer=setTimeout(close,3400)})();

(function(){
var v=document.querySelector('.frame video');if(!v)return;
var reduce=matchMedia('(prefers-reduced-motion:reduce)');
var pending=!!document.getElementById('intro'),started=false,inView=false;
function noVideo(){var f=v.parentNode;if(f&&(v.error||v.networkState===3))f.classList.add('no-video')}
noVideo();setTimeout(noVideo,0);addEventListener('load',noVideo);
v.addEventListener('error',noVideo);
[].forEach.call(v.querySelectorAll('source'),function(s){s.addEventListener('error',function(){setTimeout(noVideo,0)})});
function play(){if(!inView||pending||reduce.matches||document.hidden)return;try{v.muted=true;var p=v.play();if(p&&p.catch)p.catch(function(){setTimeout(noVideo,0)});started=true}catch(e){}}
function go(){if(started)return;play()}
function pause(){try{v.pause()}catch(e){}}
function onReduce(){if(reduce.matches)pause();else play()}
if('IntersectionObserver' in window){new IntersectionObserver(function(es){inView=es[0].isIntersecting;if(inView)go()},{threshold:.12}).observe(v)}else{inView=true;go()}
document.addEventListener('ambiance:introclosed',function(){pending=false;var r=v.getBoundingClientRect();if(r.top<innerHeight&&r.bottom>0)inView=true;go()});
document.addEventListener('visibilitychange',function(){if(document.hidden)pause();else if(started)play()});
if(reduce.addEventListener)reduce.addEventListener('change',onReduce);else if(reduce.addListener)reduce.addListener(onReduce);
})();
