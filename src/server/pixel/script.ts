import { PIXEL_ATTRIBUTION_WINDOW_CHOICES, PIXEL_ATTRIBUTION_WINDOW_DAYS } from "@/config/constants";

// The source of /p.js (PRD 10.8.2), served as it is: no build step, no dependency. Hand-compacted to stay under
// 3 KB gzipped (a test measures it).
//
// What it stores, and nothing else: the click token `bp_ref` from the landing URL, in a first-party cookie
// (SameSite=Lax; Secure; Max-Age = the attribution window) and in localStorage with a timestamp, both under the
// one key "bp_ref". No fingerprinting, no third-party request (events go to the origin the script came from),
// no personal data (`userRef` is an opaque id the founder chooses).
//
//   <script async src="https://APP_ORIGIN/p.js" data-site="bp_site_XXXX"></script>
//   data-window-days="7|14|30"      cookie and storage lifetime, default 14 (C-07)
//   data-require-consent="true"     store and send nothing until bd.consent(true)
//   data-auto-path="/welcome"       fire `signup` once when location.pathname equals this
//   ?bp_verify=TOKEN                on the install check, send a `verify` event (also gated by consent)
//
// Events are sent as text/plain JSON so a cross-origin sendBeacon needs no CORS preflight.
const days = JSON.stringify([...PIXEL_ATTRIBUTION_WINDOW_CHOICES]);

export const PIXEL_SCRIPT = String.raw`(function(w,d){
var s=d.currentScript,n=w.navigator;if(!s)return;
var site=s.getAttribute("data-site");if(!site)return;
var url=new URL(s.src).origin+"/api/track/event",K="bp_ref",DAY=864e5;
var win=+s.getAttribute("data-window-days");if(${days}.indexOf(win)<0)win=${PIXEL_ATTRIBUTION_WINDOW_DAYS};
var ok=s.getAttribute("data-require-consent")!=="true",L=null,TYPES=["signup","trial","purchase"];
try{L=w.localStorage}catch(e){}
function param(k){try{return new URLSearchParams(w.location.search).get(k)}catch(e){return null}}
function keep(v){
if(!/^[A-Za-z0-9_-]{1,128}$/.test(v))return;
try{L&&L.setItem(K,JSON.stringify({v:v,t:Date.now()}))}catch(e){}
try{d.cookie=K+"="+v+";Max-Age="+win*86400+";Path=/;SameSite=Lax;Secure"}catch(e){}
}
function drop(){
try{L&&L.removeItem(K)}catch(e){}
try{d.cookie=K+"=;Max-Age=0;Path=/;SameSite=Lax;Secure"}catch(e){}
}
function ref(){
try{var r=JSON.parse(L.getItem(K));if(r&&Date.now()-r.t<win*DAY)return r.v}catch(e){}
var m=/(?:^|; )bp_ref=([^;]*)/.exec(d.cookie||"");return m?m[1]:null
}
function id(){
var c=w.crypto;if(c&&c.randomUUID)return c.randomUUID();
return"e"+Date.now().toString(36)+Math.random().toString(36).slice(2,12)
}
function send(o){
var j=JSON.stringify(o);
try{if(n.sendBeacon&&n.sendBeacon(url,new Blob([j],{type:"text/plain"})))return}catch(e){}
try{w.fetch(url,{method:"POST",body:j,keepalive:true,credentials:"omit",headers:{"content-type":"text/plain"}})}catch(e){}
}
function track(t,o){
if(!ok||TYPES.indexOf(t)<0)return;
o=o||{};
var e={site:site,type:t,event_id:o.eventId||id()},r=ref();
if(r)e.ref=r;
if(o.userRef)e.user_ref=String(o.userRef).slice(0,100);
send(e)
}
function start(){
var r=param("bp_ref");if(r)keep(r);
var v=param("bp_verify");
if(v&&/^[A-Za-z0-9_-]{1,128}$/.test(v))send({site:site,type:"verify",event_id:id(),ref:v});
var p=s.getAttribute("data-auto-path");
if(p&&w.location.pathname===p)track("signup")
}
w.bd={track:track,consent:function(y){
if(y&&!ok){ok=true;start()}
else if(!y){ok=false;drop()}
}};
if(ok)start()
})(window,document);
`;
