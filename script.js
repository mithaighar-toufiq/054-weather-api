
(function(){
"use strict";
var $=function(id){return document.getElementById(id);};
var LS_HIST="tousi054.history",LS_SUBS="tousi054.subscriptions";
var CITIES={
 "tadipatri":{name:"Tadipatri",state:"Andhra Pradesh",country:"IN",lat:14.91,lon:78.01,base:30,zone:"hot-dry"},
 "hyderabad":{name:"Hyderabad",state:"Telangana",country:"IN",lat:17.39,lon:78.49,base:28,zone:"hot-dry"},
 "bengaluru":{name:"Bengaluru",state:"Karnataka",country:"IN",lat:12.97,lon:77.59,base:24,zone:"mild"},
 "chennai":{name:"Chennai",state:"Tamil Nadu",country:"IN",lat:13.08,lon:80.27,base:31,zone:"hot-humid"},
 "mumbai":{name:"Mumbai",state:"Maharashtra",country:"IN",lat:19.08,lon:72.88,base:30,zone:"hot-humid"},
 "delhi":{name:"Delhi",state:"Delhi",country:"IN",lat:28.61,lon:77.21,base:27,zone:"continental"},
 "kochi":{name:"Kochi",state:"Kerala",country:"IN",lat:9.93,lon:76.27,base:29,zone:"tropical"},
 "shimla":{name:"Shimla",state:"Himachal Pradesh",country:"IN",lat:31.1,lon:77.17,base:14,zone:"cold"},
 "dubai":{name:"Dubai",state:"Dubai",country:"AE",lat:25.2,lon:55.27,base:34,zone:"desert"},
 "london":{name:"London",state:"England",country:"GB",lat:51.51,lon:-0.13,base:13,zone:"maritime"}
};
var CONDS={"hot-dry":["Sunny","Partly cloudy"],"hot-humid":["Humid","Scattered showers"],"mild":["Pleasant","Overcast"],
 "tropical":["Tropical showers","Humid"],"continental":["Clear","Dusty winds"],"cold":["Cold and clear","Light snow"],
 "desert":["Blazing sunshine","Clear"],"maritime":["Grey and drizzly","Light rain"]};
var ENDPOINTS=[
 {m:"GET",p:"/v1/current?city=Tadipatri",d:"Current simulated conditions. Param: city (required), units=c|f.",doc:"GET /v1/current — required query: city. Optional: units=c (default) or f."},
 {m:"GET",p:"/v1/forecast?city=Hyderabad&days=5",d:"Daily forecast. Params: city (required), days=1–7.",doc:"GET /v1/forecast — required: city. Optional: days (1–7, default 3)."},
 {m:"GET",p:"/v1/cities",d:"List all cities in the mock dataset.",doc:"GET /v1/cities — no parameters."},
 {m:"GET",p:"/v1/cities/Chennai",d:"One city's metadata by name in the path.",doc:"GET /v1/cities/{name} — name in path, case-insensitive."},
 {m:"GET",p:"/v1/alerts?city=Kochi",d:"Simulated weather alerts for a city.",doc:"GET /v1/alerts — required query: city."},
 {m:"POST",p:"/v1/subscriptions",d:"Create an alert subscription (stored locally). JSON body: city + email.",doc:'POST /v1/subscriptions — JSON body {"city":"...","email":"..."} returns 201.',body:'{"city":"Tadipatri","email":"you@example.com"}'},
 {m:"GET",p:"/v1/subscriptions",d:"List your locally stored subscriptions.",doc:"GET /v1/subscriptions — no parameters."},
 {m:"DELETE",p:"/v1/subscriptions/sub_1",d:"Delete a subscription by id.",doc:"DELETE /v1/subscriptions/{id} — id from a POST response."}
];
var lastResponse=null;
function msg(t,k){var m=$("msg");m.textContent=t;m.className=k||"";}
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
function hashSeed(str){var h=2166136261;for(var i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
function rng(seed){return function(){seed|=0;seed=seed+0x6D2B79F5|0;var t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function weatherFor(city,dateStr){
 var r=rng(hashSeed(city.name+dateStr));
 var high=Math.round(city.base+(r()*6-3)),low=Math.round(high-7-r()*4);
 return{condition:CONDS[city.zone][Math.floor(r()*CONDS[city.zone].length)],
  temp_c:Math.round(low+(high-low)*0.7),high_c:high,low_c:low,
  humidity_pct:Math.round(25+r()*60),wind_kmh:Math.round(4+r()*26),
  rain_chance_pct:Math.round(r()*80),pressure_hpa:Math.round(1002+r()*18),uv_index:Math.max(1,Math.round(r()*10))};
}
function convert(w,units){
 if(units!=="f")return w;var o={};
 Object.keys(w).forEach(function(k){
   if(/_c$/.test(k))o[k.replace(/_c$/,"_f")]=Math.round(w[k]*9/5+32);
   else if(k==="wind_kmh")o.wind_mph=Math.round(w[k]*0.621);
   else o[k]=w[k];});
 return o;
}
function errBody(code,message,hint){return{error:{code:code,message:message,hint:hint||null},simulated:true};}
function subs(){try{return JSON.parse(localStorage.getItem(LS_SUBS)||"[]");}catch(e){return[];}}
function saveSubs(s){try{localStorage.setItem(LS_SUBS,JSON.stringify(s));}catch(e){}}
function route(method,rawPath,bodyText,apiKey){
 if(apiKey!=="demo-key-123")
   return{status:401,body:errBody("unauthorized","Missing or invalid X-API-Key header.","Use the demo key: demo-key-123")};
 var parts=rawPath.split("?"),path=parts[0].replace(/\/+$/,"")||"/";
 var q={};(parts[1]||"").split("&").forEach(function(kv){if(!kv)return;var i=kv.indexOf("=");
   q[decodeURIComponent(kv.slice(0,i))]=decodeURIComponent(kv.slice(i+1)||"");});
 var today=new Date().toISOString().slice(0,10);
 function needCity(){
   if(!q.city)return{error:{status:400,body:errBody("missing_parameter","Query parameter 'city' is required.","Try /v1/current?city=Tadipatri")}};
   var c=CITIES[q.city.trim().toLowerCase()];
   if(!c)return{error:{status:404,body:errBody("city_not_found","City '"+q.city+"' is not in the mock dataset.","GET /v1/cities lists available cities.")}};
   return{city:c};
 }
 if(path==="/v1/current"){
   if(method!=="GET")return{status:405,body:errBody("method_not_allowed",method+" is not allowed on /v1/current.","Use GET.")};
   var n=needCity();if(n.error)return n.error;
   var units=(q.units||"c").toLowerCase();
   if(units!=="c"&&units!=="f")return{status:400,body:errBody("invalid_parameter","units must be 'c' or 'f'.","Example: units=f")};
   return{status:200,body:{city:n.city.name,country:n.city.country,date:today,units:units,
     current:convert(weatherFor(n.city,today),units),simulated:true,source:"mock in-browser dataset"}};
 }
 if(path==="/v1/forecast"){
   if(method!=="GET")return{status:405,body:errBody("method_not_allowed",method+" is not allowed on /v1/forecast.","Use GET.")};
   var n2=needCity();if(n2.error)return n2.error;
   var days=q.days===undefined?3:parseInt(q.days,10);
   if(isNaN(days)||days<1||days>7)return{status:400,body:errBody("invalid_parameter","days must be an integer between 1 and 7.","Example: days=5")};
   var fc=[];for(var i=0;i<days;i++){var d=new Date();d.setDate(d.getDate()+i);
     var ds=d.toISOString().slice(0,10),w=weatherFor(n2.city,ds);
     fc.push({date:ds,condition:w.condition,high_c:w.high_c,low_c:w.low_c,rain_chance_pct:w.rain_chance_pct});}
   return{status:200,body:{city:n2.city.name,days:days,forecast:fc,simulated:true}};
 }
 if(path==="/v1/cities"){
   if(method!=="GET")return{status:405,body:errBody("method_not_allowed",method+" is not allowed on /v1/cities.","Use GET.")};
   return{status:200,body:{count:Object.keys(CITIES).length,
     cities:Object.keys(CITIES).map(function(k){var c=CITIES[k];return{name:c.name,state:c.state,country:c.country,lat:c.lat,lon:c.lon};}),
     simulated:true}};
 }
 var cityMatch=path.match(/^\/v1\/cities\/(.+)$/);
 if(cityMatch){
   if(method!=="GET")return{status:405,body:errBody("method_not_allowed",method+" is not allowed here.","Use GET.")};
   var c=CITIES[decodeURIComponent(cityMatch[1]).trim().toLowerCase()];
   if(!c)return{status:404,body:errBody("city_not_found","No mock city named '"+decodeURIComponent(cityMatch[1])+"'.","GET /v1/cities lists available cities.")};
   return{status:200,body:{name:c.name,state:c.state,country:c.country,lat:c.lat,lon:c.lon,climate_zone:c.zone,simulated:true}};
 }
 if(path==="/v1/alerts"){
   if(method!=="GET")return{status:405,body:errBody("method_not_allowed",method+" is not allowed on /v1/alerts.","Use GET.")};
   var n3=needCity();if(n3.error)return n3.error;
   var w3=weatherFor(n3.city,today),alerts=[];
   if(w3.rain_chance_pct>=60)alerts.push({level:"yellow",type:"heavy_rain",message:"Simulated heavy-rain watch for "+n3.city.name+"."});
   if(w3.high_c>=40)alerts.push({level:"orange",type:"heatwave",message:"Simulated heatwave warning for "+n3.city.name+"."});
   if(w3.wind_kmh>=28)alerts.push({level:"yellow",type:"strong_wind",message:"Simulated strong-wind advisory for "+n3.city.name+"."});
   return{status:200,body:{city:n3.city.name,date:today,alerts:alerts,simulated:true}};
 }
 if(path==="/v1/subscriptions"){
   if(method==="GET")return{status:200,body:{count:subs().length,subscriptions:subs(),simulated:true}};
   if(method==="POST"){
     var data;try{data=JSON.parse(bodyText||"");}catch(e){
       return{status:400,body:errBody("invalid_json","Request body is not valid JSON.",'Example: {"city":"Tadipatri","email":"you@example.com"}')};}
     if(!data.city||!data.email)return{status:400,body:errBody("missing_field","Body needs both 'city' and 'email'.",null)};
     if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(data.email))return{status:400,body:errBody("invalid_field","'email' does not look like an email address.",null)};
     var cc=CITIES[String(data.city).trim().toLowerCase()];
     if(!cc)return{status:404,body:errBody("city_not_found","City '"+data.city+"' is not in the mock dataset.",null)};
     var list=subs(),id="sub_"+(list.reduce(function(m,s){return Math.max(m,parseInt(String(s.id).split("_")[1],10)||0);},0)+1);
     var rec={id:id,city:cc.name,email:data.email,created_at:new Date().toISOString()};
     list.push(rec);saveSubs(list);
     return{status:201,body:{subscription:rec,simulated:true,note:"Stored only in this browser's localStorage."}};
   }
   return{status:405,body:errBody("method_not_allowed",method+" is not allowed on /v1/subscriptions.","Use GET or POST.")};
 }
 var subMatch=path.match(/^\/v1\/subscriptions\/(.+)$/);
 if(subMatch){
   if(method!=="DELETE")return{status:405,body:errBody("method_not_allowed",method+" is not allowed here.","Use DELETE.")};
   var id2=decodeURIComponent(subMatch[1]),list2=subs();
   var idx=list2.findIndex(function(s){return s.id===id2;});
   if(idx<0)return{status:404,body:errBody("not_found","No subscription with id '"+id2+"'.","GET /v1/subscriptions lists ids.")};
   list2.splice(idx,1);saveSubs(list2);
   return{status:200,body:{deleted:id2,simulated:true}};
 }
 return{status:404,body:errBody("endpoint_not_found","No mock endpoint at "+method+" "+path+".","Pick an endpoint from the list on the left.")};
}
var STATUS_TEXT={200:"OK",201:"Created",400:"Bad Request",401:"Unauthorized",404:"Not Found",405:"Method Not Allowed"};
function highlight(json){
 return esc(json).replace(/"([^"]+)":/g,'<span class="k">"$1"</span>:')
   .replace(/: "([^"]*)"/g,': <span class="s">"$1"</span>')
   .replace(/: (-?\d+\.?\d*)/g,': <span class="n">$1</span>')
   .replace(/: (true|false|null)/g,': <span class="b">$1</span>');
}
function history(){try{return JSON.parse(localStorage.getItem(LS_HIST)||"[]");}catch(e){return[];}}
function renderHistory(){
 var h=history();$("histEmpty").hidden=h.length>0;$("histTable").hidden=h.length===0;
 $("histBody").innerHTML=h.slice().reverse().map(function(x){
   return "<tr><td>"+esc(x.method+" "+x.path)+"</td><td>"+x.status+"</td><td>"+x.ms+"</td></tr>";}).join("");
}
function send(){
 var method=$("method").value,path=$("path").value.trim(),body=$("body").value;
 if(!path||path.charAt(0)!=="/"){msg("Path must start with / — e.g. /v1/current?city=Tadipatri","err");return;}
 $("sendBtn").disabled=true;$("sendBtn").textContent="Sending…";
 var latency=120+Math.floor(Math.random()*260),t0=performance.now();
 setTimeout(function(){
   var res=route(method,path,body,$("apiKey").value.trim());
   var ms=Math.round(performance.now()-t0);
   lastResponse=res;
   $("respEmpty").hidden=true;$("respBox").hidden=false;
   var pill=$("statusPill");pill.textContent=res.status+" "+(STATUS_TEXT[res.status]||"");
   pill.className="status "+(res.status<300?"s2":res.status<500?"s4":"s5");
   $("respMeta").textContent=" "+method+" mock://weather"+path+" · "+ms+" ms (simulated latency) · content-type: application/json";
   $("respBody").innerHTML=highlight(JSON.stringify(res.body,null,2));
   var h=history();h.push({method:method,path:path,status:res.status,ms:ms});
   try{localStorage.setItem(LS_HIST,JSON.stringify(h.slice(-25)));}catch(e){}
   renderHistory();
   $("sendBtn").disabled=false;$("sendBtn").textContent="Send request";
   msg(res.status<300?"Request succeeded ("+res.status+").":"Request returned "+res.status+" — read the error body for the hint.",res.status<300?"ok":"err");
 },latency);
}
function selectEndpoint(i){
 var ep=ENDPOINTS[i];
 Array.prototype.forEach.call(document.querySelectorAll(".ep"),function(el,j){el.classList.toggle("active",j===i);});
 $("method").value=ep.m;$("path").value=ep.p;$("body").value=ep.body||"";$("docLine").textContent=ep.doc;
}
$("epList").innerHTML=ENDPOINTS.map(function(ep,i){
 return '<button class="ep" data-ep="'+i+'"><span class="m '+ep.m+'">'+ep.m+"</span> "+esc(ep.p)+"<small>"+esc(ep.d)+"</small></button>";}).join("");
Array.prototype.forEach.call(document.querySelectorAll("[data-ep]"),function(b){
 b.addEventListener("click",function(){selectEndpoint(+b.getAttribute("data-ep"));});});
$("sendBtn").addEventListener("click",send);
$("path").addEventListener("keydown",function(e){if(e.key==="Enter")send();});
$("copyResp").addEventListener("click",function(){
 if(!lastResponse){msg("Send a request first.","err");return;}
 var t=JSON.stringify(lastResponse.body,null,2);
 if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(function(){msg("JSON copied.","ok");},function(){msg("Copy blocked by browser.","err");});
 else msg("Clipboard unavailable in this browser.","err");});
$("curlBtn").addEventListener("click",function(){
 var cmd="curl -X "+$("method").value+' "mock://weather'+$("path").value.trim()+'" -H "X-API-Key: '+$("apiKey").value.trim()+'"';
 if($("method").value==="POST"&&$("body").value.trim())cmd+=' -H "Content-Type: application/json" -d \''+$("body").value.trim()+"'";
 cmd+="  # mock URL — replace with a real API base URL in production";
 if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(cmd).then(function(){msg("cURL command copied (mock URL — not a real server).","ok");},function(){msg("Copy blocked by browser.","err");});
 else msg("Clipboard unavailable in this browser.","err");});
$("clearHist").addEventListener("click",function(){try{localStorage.removeItem(LS_HIST);}catch(e){}renderHistory();msg("History cleared.","ok");});
selectEndpoint(0);renderHistory();
window.__tousi054={route:route,send:send,getLast:function(){return lastResponse;}};
})();
