const FALLBACK={latitude:31.9539,longitude:35.9106,cityName:"Amman",countryName:"Jordan",countryCode:"JO",timezone:"Asia/Amman"};
const NAMES=["Fajr","Dhuhr","Asr","Maghrib","Isha"];
const METHOD_BY_COUNTRY={
 JO:23,US:2,CA:2,SA:4,EG:5,PK:1,IN:1,BD:1,AF:1,IR:7,AE:16,KW:9,QA:10,
 SG:11,FR:12,TR:13,RU:14,MY:17,TN:18,DZ:19,ID:20,MA:21,PT:22
};
const HANAFI_COUNTRIES=new Set(["PK","IN","BD","AF","TR"]);
const copy={
 en:{theme:"Theme",language:"Language",location:"Location",currentLocation:"Use current location",search:"Search",searchPlaceholder:"Search city or country",searchHint:"Type at least two letters",searching:"Searching…",noResults:"No locations found",support:"Support",about:"About",today:"Today",times:"Prayer times",fetching:"Fetching today's times…",updated:"Updated just now",fallback:"Showing default-location times",denied:"Location unavailable — showing default times",error:"Could not get prayer times",next:"Next",tomorrow:"Tomorrow's Fajr",auto:"Auto",light:"Light",dark:"Dark",aboutTitle:"A quieter way to keep prayer in view.",aboutCopy:"Times are calculated using your coordinates. Follow your local mosque when times differ.",prayers:{Fajr:"Fajr",Dhuhr:"Dhuhr",Asr:"Asr",Maghrib:"Maghrib",Isha:"Isha"}},
 ar:{theme:"المظهر",language:"اللغة",location:"الموقع",currentLocation:"استخدم موقعي الحالي",search:"بحث",searchPlaceholder:"ابحث عن مدينة أو دولة",searchHint:"اكتب حرفين على الأقل",searching:"جارٍ البحث…",noResults:"لم يتم العثور على مواقع",support:"ادعم المشروع",about:"عن مواقيت",today:"اليوم",times:"مواقيت الصلاة",fetching:"جارٍ جلب مواقيت اليوم…",updated:"تم التحديث الآن",fallback:"تُعرض مواقيت الموقع الافتراضي",denied:"تعذر تحديد الموقع — تُعرض المواقيت الافتراضية",error:"تعذر جلب مواقيت الصلاة",next:"الصلاة القادمة",tomorrow:"فجر الغد",auto:"تلقائي",light:"فاتح",dark:"داكن",aboutTitle:"طريقة هادئة لتبقى الصلاة أمام عينيك.",aboutCopy:"تُحسب المواقيت باستخدام إحداثياتك. اتبع مسجدك المحلي عند اختلاف المواقيت.",prayers:{Fajr:"الفجر",Dhuhr:"الظهر",Asr:"العصر",Maghrib:"المغرب",Isha:"العشاء"}}
};
const state={lang:localStorage.getItem("mawaqeet-language")||"en",theme:localStorage.getItem("mawaqeet-theme")||"auto",location:FALLBACK,timezone:FALLBACK.timezone,timings:null,tomorrow:null,currentBackground:"",searchResults:[]};
const $=s=>document.querySelector(s), tr=k=>copy[state.lang][k];
const menu=$("#menu"),overlay=$("#overlay"),menuBtn=$("#menuBtn"),status=$("#status"),timeRow=$("#timeRow"),prayers=$("#prayers");
const locationBtn=$("#locationBtn"),locationPicker=$("#locationPicker"),locationSearch=$("#locationSearch"),locationResults=$("#locationResults"),locationSearchStatus=$("#locationSearchStatus");
const salahStartSound=$("#salahStartSound");
let lastSalahKey=null;
let salahSoundUnlocked=false;

function clean(value){const match=String(value||"").match(/\d{1,2}:\d{2}/);return match?match[0].padStart(5,"0"):"--:--"}
function locationNow(date=new Date()){
 const formatter=new Intl.DateTimeFormat("en-CA",{timeZone:state.timezone,year:"numeric",month:"numeric",day:"numeric",hour:"numeric",minute:"numeric",second:"numeric",hourCycle:"h23"});
 const parts=Object.fromEntries(formatter.formatToParts(date).filter(part=>part.type!=="literal").map(part=>[part.type,part.value]));
 return new Date(Number(parts.year),Number(parts.month)-1,Number(parts.day),Number(parts.hour),Number(parts.minute),Number(parts.second));
}
function at(time,offset=0){const [h,m]=clean(time).split(":").map(Number),d=locationNow();d.setDate(d.getDate()+offset);d.setHours(h,m,0,0);return d}
function localizedTime(time){return time==="--:--"?time:new Intl.DateTimeFormat(state.lang==="ar"?"ar-JO":"en-GB",{hour:"2-digit",minute:"2-digit",hour12:false}).format(at(time))}
function localizedNumber(value){
 return state.lang==="ar"
  ?new Intl.NumberFormat("ar-JO",{minimumIntegerDigits:2,useGrouping:false}).format(value)
  :String(value).padStart(2,"0");
}

function tick(){
 const instant=new Date(),now=locationNow(instant);
 $("#hours").textContent=localizedNumber(now.getHours());
 $("#minutes").textContent=localizedNumber(now.getMinutes());
 $("#clock").dateTime=now.toTimeString().slice(0,5);
 $("#date").textContent=new Intl.DateTimeFormat(state.lang==="ar"?"ar-JO":"en-GB",{timeZone:state.timezone,weekday:"long",day:"numeric",month:"long",year:"numeric"}).format(instant);
 checkSalahStart(now);
 nextPrayer(now);applyTheme(now);
}
function checkSalahStart(now){
 if(!state.timings)return;
 const currentTime=`${String(now.getHours()).padStart(2,"0")}:${String(now.getMinutes()).padStart(2,"0")}`;
 const prayer=NAMES.find(name=>state.timings[name]===currentTime);
 const key=prayer?`${now.getFullYear()}-${now.getMonth()+1}-${now.getDate()}-${prayer}`:"";
 if(lastSalahKey===null){lastSalahKey=key;return}
 if(!prayer||key===lastSalahKey)return;
 lastSalahKey=key;
 salahStartSound.currentTime=0;
 const playback=salahStartSound.play();
 if(playback)playback.catch(error=>console.warn("Salah-start sound was blocked by the browser.",error));
}
function unlockSalahSound(){
 if(salahSoundUnlocked)return;
 salahStartSound.muted=true;
 const playback=salahStartSound.play();
 if(!playback){salahStartSound.pause();salahStartSound.currentTime=0;salahStartSound.muted=false;salahSoundUnlocked=true;return}
 playback.then(()=>{
  salahStartSound.pause();salahStartSound.currentTime=0;salahStartSound.muted=false;salahSoundUnlocked=true;
 }).catch(error=>{salahStartSound.muted=false;console.warn("Could not prepare salah-start sound.",error)});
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
 const countryCode=countryCodeFor(location);
 const params=new URLSearchParams({
  latitude:location.latitude,
  longitude:location.longitude,
  method:String(METHOD_BY_COUNTRY[countryCode]||3),
  school:HANAFI_COUNTRIES.has(countryCode)?"1":"0"
 });
 const response=await fetch(`https://api.aladhan.com/v1/timings/${stamp}?${params}`);
 if(!response.ok)throw new Error(`Prayer service: ${response.status}`);
 const json=await response.json();if(!json.data?.timings)throw new Error("Missing prayer times");return json.data;
}
function locationText(location){
 const currentLocation=state.lang==="ar"?"\u0627\u0644\u0645\u0648\u0642\u0639 \u0627\u0644\u062d\u0627\u0644\u064a":"Current location";
 return [location.cityName||currentLocation,location.countryName].filter(Boolean).join(", ");
}
function isInJordan(location){
 const latitude=Number(location.latitude),longitude=Number(location.longitude);
 return latitude>=29&&latitude<=34&&longitude>=34&&longitude<=40;
}
function countryCodeFor(location){
 return String(location.countryCode||(isInJordan(location)?"JO":"")).toUpperCase();
}
function normalizeLocation(location){
 const countryCode=countryCodeFor(location);
 return {
  ...location,
  countryCode,
  countryName:location.countryName||(countryCode==="JO"?(state.lang==="ar"?"\u0627\u0644\u0623\u0631\u062f\u0646":"Jordan"):undefined)
 };
}
async function reverseGeocode(location){
 let namedLocation=normalizeLocation(location);
 try{
  const params=new URLSearchParams({latitude:location.latitude,longitude:location.longitude,localityLanguage:state.lang});
  const response=await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?${params}`);
  if(!response.ok)throw new Error(`Reverse geocoder: ${response.status}`);
  const data=await response.json();
  namedLocation=normalizeLocation({
   ...namedLocation,
   cityName:data.city||data.locality||data.principalSubdivision||namedLocation.cityName,
   countryName:data.countryName||namedLocation.countryName,
   countryCode:data.countryCode||namedLocation.countryCode
  });
  if(namedLocation.cityName&&namedLocation.countryName&&namedLocation.countryCode)return namedLocation;
 }catch(error){console.warn(error)}
 try{
  const params=new URLSearchParams({
   format:"jsonv2",lat:location.latitude,lon:location.longitude,zoom:"10",
   addressdetails:"1","accept-language":state.lang
  });
  const response=await fetch(`https://nominatim.openstreetmap.org/reverse?${params}`);
  if(!response.ok)throw new Error(`Fallback reverse geocoder: ${response.status}`);
  const data=await response.json(),address=data.address||{};
  return normalizeLocation({
   ...namedLocation,
   cityName:address.city||address.town||address.village||address.municipality||address.county||address.state||namedLocation.cityName,
   countryName:address.country||namedLocation.countryName,
   countryCode:address.country_code?.toUpperCase()||namedLocation.countryCode
  });
 }catch(error){console.warn(error);return namedLocation}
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
  const namedLocation=await reverseGeocode(location);
  const [today,next]=await Promise.all([fetchDay(namedLocation),fetchDay(namedLocation,tomorrow)]);
  const locationChanged=Number(state.location.latitude)!==Number(namedLocation.latitude)||Number(state.location.longitude)!==Number(namedLocation.longitude);
  state.location=namedLocation;
  state.timezone=today.meta?.timezone||namedLocation.timezone||state.timezone;
  state.location.timezone=state.timezone;
  state.timings=Object.fromEntries([...NAMES,"Sunrise"].map(n=>[n,clean(today.timings[n])]));
  state.tomorrow=clean(next.timings.Fajr);
  if(locationChanged)lastSalahKey=null;
  $("#locationName").textContent=locationText(namedLocation);
  $("#locationValue").textContent=namedLocation.countryCode||"";
  render();status.textContent=message;
 }catch(error){console.error(error);status.textContent=tr("error")}
}
function requestCurrentLocation(initial=false){
 if(!initial)closeMenu();
 if(!navigator.geolocation){status.textContent=tr("denied");load(FALLBACK,tr("fallback"));return}
 status.textContent=tr("fetching");
 navigator.geolocation.getCurrentPosition(
  ({coords})=>load({latitude:coords.latitude.toFixed(5),longitude:coords.longitude.toFixed(5)}),
  ()=>{status.textContent=tr("denied");load(FALLBACK,tr("fallback"))},
  {timeout:10000,maximumAge:3600000}
 );
}
function setLocationPicker(open){
 locationPicker.hidden=!open;
 locationBtn.setAttribute("aria-expanded",String(open));
 if(open){
  locationSearchStatus.textContent=tr("searchHint");
  setTimeout(()=>locationSearch.focus(),0);
 }
}
function renderLocationResults(results){
 locationResults.replaceChildren();
 state.searchResults=results;
 results.forEach((place,index)=>{
  const item=document.createElement("li"),button=document.createElement("button");
  const name=document.createElement("strong"),country=document.createElement("small");
  button.type="button";button.className="location-result";button.dataset.index=String(index);
  name.textContent=[place.name,place.admin1].filter((value,position,list)=>value&&list.indexOf(value)===position).join(", ");
  country.textContent=place.country||place.country_code||"";
  button.append(name,country);item.append(button);locationResults.append(item);
 });
}
async function searchLocations(query){
 const term=query.trim();
 if(term.length<2){renderLocationResults([]);locationSearchStatus.textContent=tr("searchHint");return}
 locationSearchStatus.textContent=tr("searching");
 try{
  const params=new URLSearchParams({name:term,count:"10",language:state.lang,format:"json"});
  const response=await fetch(`https://geocoding-api.open-meteo.com/v1/search?${params}`);
  if(!response.ok)throw new Error(`Location search: ${response.status}`);
  const data=await response.json(),results=data.results||[];
  renderLocationResults(results);
  locationSearchStatus.textContent=results.length?"":tr("noResults");
 }catch(error){console.error(error);renderLocationResults([]);locationSearchStatus.textContent=tr("noResults")}
}
async function selectLocation(place){
 if(place.feature_code==="PCLI"&&place.country_code){
  try{
   locationSearchStatus.textContent=tr("searching");
   const response=await fetch(`https://restcountries.com/v3.1/alpha/${place.country_code}?fields=name,capital,capitalInfo,timezones`);
   if(response.ok){
    const country=await response.json(),coordinates=country.capitalInfo?.latlng;
    if(coordinates?.length===2)place={...place,name:country.capital?.[0]||place.name,country:country.name?.common||place.country,latitude:coordinates[0],longitude:coordinates[1],timezone:country.timezones?.[0]||place.timezone};
   }
  }catch(error){console.error(error)}
 }
 const location={
  latitude:place.latitude,longitude:place.longitude,cityName:place.name,
  countryName:place.country,countryCode:place.country_code,timezone:place.timezone
 };
 state.timezone=location.timezone||state.timezone;
 setLocationPicker(false);closeMenu();load(location);
}
function plusMinutes(date,minutes){return new Date(date.getTime()+minutes*60000)}
function scheduledBackground(now=locationNow()){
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
function applyTheme(now=locationNow()){
 const actual=state.theme==="auto"?scheduledBackground(now):state.theme;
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
 locationSearch.placeholder=tr("searchPlaceholder");
 $("#locationValue").textContent=state.location.countryCode||"";
 $("#locationName").textContent=locationText(state.location);
 status.textContent=state.timings?tr("updated"):tr("fetching");tick();if(state.timings)render();
}
function switchLanguage(){state.lang=state.lang==="en"?"ar":"en";localStorage.setItem("mawaqeet-language",state.lang);applyLanguage();refreshLocationName()}
function openMenu(){menu.hidden=false;overlay.hidden=false;menuBtn.setAttribute("aria-expanded","true");menu.querySelector("button,a").focus()}
function closeMenu(){menu.hidden=true;overlay.hidden=true;menuBtn.setAttribute("aria-expanded","false");setLocationPicker(false)}
function setPrayerVisibility(show){
 prayers.classList.toggle("visible",show);
 prayers.setAttribute("aria-hidden",String(!show));
 timeRow.setAttribute("aria-expanded",String(show));
}
function togglePrayerVisibility(){setPrayerVisibility(!prayers.classList.contains("visible"))}

menuBtn.addEventListener("click",()=>menu.hidden?openMenu():closeMenu());overlay.addEventListener("click",closeMenu);
$("#themeBtn").addEventListener("click",cycleTheme);$("#langBtn").addEventListener("click",switchLanguage);
locationBtn.addEventListener("click",()=>setLocationPicker(locationPicker.hidden));
$("#currentLocationBtn").addEventListener("click",()=>requestCurrentLocation(false));
$("#locationSearchForm").addEventListener("submit",event=>{event.preventDefault();searchLocations(locationSearch.value)});
let locationSearchTimer;
locationSearch.addEventListener("input",()=>{clearTimeout(locationSearchTimer);locationSearchTimer=setTimeout(()=>searchLocations(locationSearch.value),350)});
locationResults.addEventListener("click",event=>{const button=event.target.closest(".location-result");if(button)selectLocation(state.searchResults[Number(button.dataset.index)])});
$("#aboutBtn").addEventListener("click",()=>{closeMenu();$("#about").showModal()});
$("#closeAbout").addEventListener("click",()=>$("#about").close());$("#about").addEventListener("click",e=>{if(e.target===$("#about"))$("#about").close()});
document.addEventListener("click",e=>{if(!e.target.closest("button,a,dialog,.menu"))togglePrayerVisibility()});
timeRow.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();togglePrayerVisibility()}});
document.addEventListener("keydown",e=>{if(e.key==="Escape"){closeMenu();setPrayerVisibility(false)}});
document.addEventListener("pointerdown",unlockSalahSound,{once:true});
document.addEventListener("keydown",unlockSalahSound,{once:true});
["light","dhuha-time","dhuhur-time-salah","dhuhur-time","asr-time-salah","asr-time","dark-on","no-man-dark-on","dark-off","fajr-time"].forEach(name=>{const image=new Image();image.src=`images/${name}.png`});
applyLanguage();requestCurrentLocation(true);setInterval(tick,1000);setInterval(()=>load(),30*60*1000);
