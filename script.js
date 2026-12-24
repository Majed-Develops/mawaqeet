const FALLBACK={latitude:31.9539,longitude:35.9106};
const NAMES=["Fajr","Dhuhr","Asr","Maghrib","Isha"];
const copy={
 en:{theme:"Theme",language:"Language",locate:"Use my location",support:"Support",about:"About",today:"Today",times:"Prayer times",fetching:"Fetching today's times…",updated:"Updated just now",fallback:"Showing default-location times",denied:"Location unavailable — showing default times",error:"Could not get prayer times",next:"Next",tomorrow:"Tomorrow's Fajr",auto:"Auto",light:"Light",dark:"Dark",aboutTitle:"A quieter way to keep prayer in view.",aboutCopy:"Times are calculated using your coordinates. Follow your local mosque when times differ.",prayers:{Fajr:"Fajr",Dhuhr:"Dhuhr",Asr:"Asr",Maghrib:"Maghrib",Isha:"Isha"}},
 ar:{theme:"المظهر",language:"اللغة",locate:"استخدم موقعي",support:"ادعم المشروع",about:"عن مواقيت",today:"اليوم",times:"مواقيت الصلاة",fetching:"جارٍ جلب مواقيت اليوم…",updated:"تم التحديث الآن",fallback:"تُعرض مواقيت الموقع الافتراضي",denied:"تعذر تحديد الموقع — تُعرض المواقيت الافتراضية",error:"تعذر جلب مواقيت الصلاة",next:"الصلاة القادمة",tomorrow:"فجر الغد",auto:"تلقائي",light:"فاتح",dark:"داكن",aboutTitle:"طريقة هادئة لتبقى الصلاة أمام عينيك.",aboutCopy:"تُحسب المواقيت باستخدام إحداثياتك. اتبع مسجدك المحلي عند اختلاف المواقيت.",prayers:{Fajr:"الفجر",Dhuhr:"الظهر",Asr:"العصر",Maghrib:"المغرب",Isha:"العشاء"}}
};
const state={lang:localStorage.getItem("mawaqeet-language")||"en",theme:localStorage.getItem("mawaqeet-theme")||"auto",location:FALLBACK,timings:null,tomorrow:null,currentBackground:""};
const $=s=>document.querySelector(s), tr=k=>copy[state.lang][k];
const menu=$("#menu"),overlay=$("#overlay"),menuBtn=$("#menuBtn"),status=$("#status"),timeRow=$("#timeRow"),prayers=$("#prayers");

function clean(value){const match=String(value||"").match(/\d{1,2}:\d{2}/);return match?match[0].padStart(5,"0"):"--:--"}
function at(time,offset=0){const [h,m]=clean(time).split(":").map(Number),d=new Date();d.setDate(d.getDate()+offset);d.setHours(h,m,0,0);return d}
function localizedTime(time){return time==="--:--"?time:new Intl.DateTimeFormat(state.lang==="ar"?"ar-JO":"en-GB",{hour:"2-digit",minute:"2-digit",hour12:false}).format(at(time))}
function localizedNumber(value){
 return state.lang==="ar"
  ?new Intl.NumberFormat("ar-JO",{minimumIntegerDigits:2,useGrouping:false}).format(value)
  :String(value).padStart(2,"0");
}

function tick(){
 const now=new Date();
 $("#hours").textContent=localizedNumber(now.getHours());
 $("#minutes").textContent=localizedNumber(now.getMinutes());
 $("#clock").dateTime=now.toTimeString().slice(0,5);
 $("#date").textContent=new Intl.DateTimeFormat(state.lang==="ar"?"ar-JO":"en-GB",{weekday:"long",day:"numeric",month:"long",year:"numeric"}).format(now);
 nextPrayer(now);applyTheme();
}
function nextPrayer(now=new Date()){
 if(!state.timings)return;
 let name=NAMES.find(n=>at(state.timings[n])>now),target,tomorrow=false;
 if(name)target=at(state.timings[name]);else{name="Fajr";target=at(state.tomorrow||state.timings.Fajr,1);tomorrow=true}
 const left=Math.max(0,target-now),parts=[Math.floor(left/3600000),Math.floor(left%3600000/60000),Math.floor(left%60000/1000)];
 $("#countdown").textContent=parts.map(localizedNumber).join(":");
 $("#nextLabel").textContent=tomorrow?tr("tomorrow"):`${tr("next")}: ${tr("prayers")[name]}`;
 document.querySelectorAll("#prayers li").forEach(li=>li.classList.toggle("active",!tomorrow&&li.dataset.prayer===name));
}
function render(){
 NAMES.forEach(name=>{const row=document.querySelector(`[data-prayer="${name}"]`);row.querySelector("span").textContent=tr("prayers")[name];row.querySelector("time").textContent=localizedTime(state.timings[name])});
 nextPrayer();
}
async function fetchDay(location,date=new Date()){
 const stamp=[String(date.getDate()).padStart(2,"0"),String(date.getMonth()+1).padStart(2,"0"),date.getFullYear()].join("-");
 const params=new URLSearchParams({latitude:location.latitude,longitude:location.longitude,method:"3",school:"0"});
 const response=await fetch(`https://api.aladhan.com/v1/timings/${stamp}?${params}`);
 if(!response.ok)throw new Error(`Prayer service: ${response.status}`);
 const json=await response.json();if(!json.data?.timings)throw new Error("Missing prayer times");return json.data.timings;
}
function locationText(location){
 const name=[location.cityName,location.countryName].filter(Boolean).join(", ");
 return name||`${Number(location.latitude).toFixed(4)}, ${Number(location.longitude).toFixed(4)}`;
}
async function reverseGeocode(location){
 try{
  const params=new URLSearchParams({latitude:location.latitude,longitude:location.longitude,localityLanguage:state.lang});
  const response=await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?${params}`);
  if(!response.ok)throw new Error(`Reverse geocoder: ${response.status}`);
  const data=await response.json();
  return {...location,cityName:data.city||data.locality||data.principalSubdivision,countryName:data.countryName};
 }catch(error){console.error(error);return {...location,cityName:"",countryName:""}}
}
async function refreshLocationName(){
 const namedLocation=await reverseGeocode(state.location);
 state.location=namedLocation;
 $("#locationName").textContent=locationText(namedLocation);
}
async function load(location=state.location,message=tr("updated")){
 status.textContent=tr("fetching");
 try{
  const tomorrow=new Date();tomorrow.setDate(tomorrow.getDate()+1);
  const [today,next,namedLocation]=await Promise.all([fetchDay(location),fetchDay(location,tomorrow),reverseGeocode(location)]);
  state.location=namedLocation;state.timings=Object.fromEntries([...NAMES,"Sunrise"].map(n=>[n,clean(today[n])]));state.tomorrow=clean(next.Fajr);
  $("#locationName").textContent=locationText(namedLocation);render();status.textContent=message;
 }catch(error){console.error(error);status.textContent=tr("error")}
}
function locate(){
 closeMenu();
 if(!navigator.geolocation){status.textContent=tr("denied");return}
 status.textContent=tr("fetching");
 navigator.geolocation.getCurrentPosition(
  ({coords})=>load({latitude:coords.latitude.toFixed(5),longitude:coords.longitude.toFixed(5)}),
  ()=>{status.textContent=tr("denied");load(FALLBACK,tr("fallback"))},
  {timeout:10000,maximumAge:3600000}
 );
}
function plusMinutes(date,minutes){return new Date(date.getTime()+minutes*60000)}
function scheduledBackground(now=new Date()){
 if(!state.timings){const h=now.getHours();return h>=7&&h<18?"light":h<7?"dark-off":"dark-on"}
 const fajr=at(state.timings.Fajr),sunrise=at(state.timings.Sunrise),dhuhr=at(state.timings.Dhuhr);
 const asr=at(state.timings.Asr),maghrib=at(state.timings.Maghrib),isha=at(state.timings.Isha);
 if(now<fajr)return"dark-off";
 if(now<sunrise)return"fajr-time";
 if(now<plusMinutes(dhuhr,-120))return"light";
 if(now<dhuhr)return"dhuha-time";
 if(now<plusMinutes(dhuhr,30))return"dhuhur-time-salah";
 if(now<asr)return"dhuhur-time";
 if(now<plusMinutes(asr,30))return"asr-time-salah";
 if(now<maghrib)return"asr-time";
 if(now<plusMinutes(maghrib,20))return"dark-on";
 if(now<isha)return"no-man-dark-on";
 if(now<plusMinutes(isha,30))return"dark-on";
 return"dark-off";
}
function applyTheme(){
 const actual=state.theme==="auto"?scheduledBackground():state.theme;
 const dark=["fajr-time","dark-on","no-man-dark-on","dark-off"].includes(actual);
 document.body.classList.toggle("dark",dark);
 if(actual!==state.currentBackground){state.currentBackground=actual;$("#background").src=`images/${actual}.png`}
 document.querySelector('meta[name="theme-color"]').content=dark?"#0c0c0b":"#f5f1e8";
 $("#themeValue").textContent=tr(state.theme==="dark-on"?"dark":state.theme);
}
function cycleTheme(){const values=["auto","light","dark-on"];state.theme=values[(values.indexOf(state.theme)+1)%values.length];localStorage.setItem("mawaqeet-theme",state.theme);applyTheme()}
function applyLanguage(){
 const ar=state.lang==="ar";document.documentElement.lang=state.lang;document.documentElement.dir=ar?"rtl":"ltr";
 document.querySelectorAll("[data-text]").forEach(el=>el.textContent=tr(el.dataset.text));
 $("#langValue").textContent=ar?"English":"العربية";
 $("#locationName").textContent=locationText(state.location);
 status.textContent=state.timings?tr("updated"):tr("fetching");tick();if(state.timings)render();
}
function switchLanguage(){state.lang=state.lang==="en"?"ar":"en";localStorage.setItem("mawaqeet-language",state.lang);applyLanguage();refreshLocationName()}
function openMenu(){menu.hidden=false;overlay.hidden=false;menuBtn.setAttribute("aria-expanded","true");menu.querySelector("button,a").focus()}
function closeMenu(){menu.hidden=true;overlay.hidden=true;menuBtn.setAttribute("aria-expanded","false")}
function setPrayerVisibility(show){
 prayers.classList.toggle("visible",show);
 prayers.setAttribute("aria-hidden",String(!show));
 timeRow.setAttribute("aria-expanded",String(show));
}
function togglePrayerVisibility(){setPrayerVisibility(!prayers.classList.contains("visible"))}

menuBtn.addEventListener("click",()=>menu.hidden?openMenu():closeMenu());overlay.addEventListener("click",closeMenu);
$("#themeBtn").addEventListener("click",cycleTheme);$("#langBtn").addEventListener("click",switchLanguage);$("#locationBtn").addEventListener("click",locate);
$("#aboutBtn").addEventListener("click",()=>{closeMenu();$("#about").showModal()});
$("#closeAbout").addEventListener("click",()=>$("#about").close());$("#about").addEventListener("click",e=>{if(e.target===$("#about"))$("#about").close()});
document.addEventListener("click",e=>{if(!e.target.closest("button,a,dialog,.menu"))togglePrayerVisibility()});
timeRow.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();togglePrayerVisibility()}});
document.addEventListener("keydown",e=>{if(e.key==="Escape"){closeMenu();setPrayerVisibility(false)}});
["light","dhuha-time","dhuhur-time-salah","dhuhur-time","asr-time-salah","asr-time","dark-on","no-man-dark-on","dark-off","fajr-time"].forEach(name=>{const image=new Image();image.src=`images/${name}.png`});
applyLanguage();load(FALLBACK,tr("fallback"));setInterval(tick,1000);setInterval(()=>load(),30*60*1000);
