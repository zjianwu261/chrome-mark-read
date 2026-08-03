(function(){"use strict";const P='直接给出结果，不要复述我选中的内容，不要"下面我来…""这段话的意思是…"之类的开场白和收尾话。',w=[{id:"explain",label:"解释",mode:"run",enabled:!0,prompt:`你是一名优秀的老师。解释下面这段内容：

{{text}}

【上下文（这段内容在网页中周围的文字，帮助你理解它的语境）】
{{context}}

要求：
1. ${P}
2. 简单易懂，必要时举例说明
3. 补充有用的背景知识
4. 如果上下文里有相关信息，结合上下文解释`},{id:"translate",label:"翻译",mode:"run",enabled:!0,prompt:`翻译下面这段内容：

{{text}}

【上下文（帮助理解术语和语境）】
{{context}}

要求：
1. 只输出译文本身，不要原文、不要解释、不要开场白
2. 中文译成英文，英文译成中文
3. 专业术语保持准确，结合上下文选择最合适的译法`},{id:"summary",label:"总结",mode:"run",enabled:!0,prompt:`总结下面这段内容：

{{text}}

【上下文（这段内容在网页中周围的文字）】
{{context}}

要求：${P}

按这三点输出：
1. 核心观点
2. 关键事实
3. 结论`},{id:"ask",label:"问 AI",mode:"chat",enabled:!0,prompt:`用户正在浏览网页，选中了以下内容，后续问题都与此相关：

{{text}}

【选中内容在网页中的上下文】
{{context}}

回答时直接切入正题，不要复述选中的内容，不要开场白。`}],_=new Set(w.map(e=>e.id));function b(){return w.map(e=>({...e}))}const S="settings",m={provider:"deepseek",apiKey:"",model:"deepseek-v4-flash",temperature:.7,actions:b(),promptsVersion:2};function k(e,r){return r===2?e:e.map(t=>{if(t.edited||!_.has(t.id))return t;const n=w.find(a=>a.id===t.id);return n?{...t,label:n.label,prompt:n.prompt,mode:n.mode}:t})}function I(e){if(!Array.isArray(e))return b();const r=e.filter(t=>!!t&&typeof t=="object").map((t,n)=>({id:typeof t.id=="string"&&t.id?t.id:`action-${n}`,label:typeof t.label=="string"?t.label.trim():"",prompt:typeof t.prompt=="string"?t.prompt:"",mode:t.mode==="chat"?"chat":"run",enabled:t.enabled!==!1,edited:t.edited===!0})).filter(t=>t.label.length>0&&(t.mode==="chat"||t.prompt.trim().length>0));return r.length>0?r:b()}async function A(){const r=(await chrome.storage.sync.get(S))[S]??{};return{provider:r.provider??m.provider,apiKey:r.apiKey??m.apiKey,model:r.model??m.model,baseUrl:r.baseUrl,temperature:typeof r.temperature=="number"?r.temperature:m.temperature,actions:k(I(r.actions),r.promptsVersion),promptsVersion:2}}async function D(e){await chrome.storage.sync.set({[S]:{...e,actions:I(e.actions),promptsVersion:2}})}const $="AI_CHAT_STREAM";class c extends Error{}async function T(e){var l,s,d;const r=typeof e.onDelta=="function",t=`${e.baseUrl.replace(/\/+$/,"")}/chat/completions`;let n;try{n=await fetch(t,{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${e.apiKey}`},body:JSON.stringify({model:e.model,messages:e.messages,temperature:e.temperature,stream:r}),signal:e.signal})}catch(i){throw i instanceof DOMException&&i.name==="AbortError"?i:new c(`网络错误：无法连接到 ${e.baseUrl}，请检查网络或代理设置。`)}if(!n.ok){const i=await n.text().catch(()=>"");throw new c(R(n.status,i))}if(r)return N(n,e.onDelta);const a=await n.json().catch(()=>null),o=(d=(s=(l=a==null?void 0:a.choices)==null?void 0:l[0])==null?void 0:s.message)==null?void 0:d.content;if(typeof o!="string"||o.length===0)throw new c("API 返回了无法解析的响应。");return o}async function N(e,r){var l,s,d;if(!e.body)throw new c("API 未返回流式响应体。");const t=e.body.getReader(),n=new TextDecoder;let a="",o="";try{for(;;){const{done:i,value:O}=await t.read();if(i)break;a+=n.decode(O,{stream:!0});const p=a.split(`

`);a=p.pop()??"";for(const h of p)for(const u of h.split(`
`)){const f=u.trim();if(!f.startsWith("data:"))continue;const g=f.slice(5).trim();if(!(!g||g==="[DONE]"))try{const E=(d=(s=(l=JSON.parse(g))==null?void 0:l.choices)==null?void 0:s[0])==null?void 0:d.delta,y=E==null?void 0:E.content;typeof y=="string"&&y.length>0&&(o+=y,r(y))}catch{}}}}finally{try{t.releaseLock()}catch{}}if(o.length===0)throw new c("API 返回了空的流式响应。");return o}function R(e,r){switch(e){case 400:return`请求参数有误 (400)。${v(r)}`;case 401:return"API Key 无效或已过期 (401)，请到设置页检查 API Key。";case 403:return"没有访问权限 (403)，请检查 API Key 权限或账户状态。";case 404:return"接口或模型不存在 (404)，请到设置页检查模型名称。";case 429:return"请求过于频繁或额度不足 (429)，请稍后再试或检查账户余额。";default:return e>=500?`服务端错误 (${e})，请稍后再试。`:`请求失败 (${e})。${v(r)}`}}function v(e){var r,t;try{const n=(t=(r=JSON.parse(e))==null?void 0:r.error)==null?void 0:t.message;return typeof n=="string"?n.slice(0,200):""}catch{return""}}const K="https://api.deepseek.com";function L(e){return{chat(r,t){return T({baseUrl:e.baseUrl||K,apiKey:e.apiKey,model:e.model||"deepseek-v4-flash",temperature:e.temperature,messages:r,signal:t==null?void 0:t.signal,onDelta:t==null?void 0:t.onDelta})}}}const U="https://api.openai.com/v1";function M(e){return{chat(r,t){return T({baseUrl:e.baseUrl||U,apiKey:e.apiKey,model:e.model||"gpt-4.1",temperature:e.temperature,messages:r,signal:t==null?void 0:t.signal,onDelta:t==null?void 0:t.onDelta})}}}const C="http://localhost:11434";function V(e){const r=(e.baseUrl||C).replace(/\/+$/,"");return{async chat(t,n){var d;const a=typeof(n==null?void 0:n.onDelta)=="function";let o;try{o=await fetch(`${r}/api/chat`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({model:e.model||"deepseek-r1",messages:t,stream:a,options:{temperature:e.temperature}}),signal:n==null?void 0:n.signal})}catch(i){throw i instanceof DOMException&&i.name==="AbortError"?i:new c(`无法连接 Ollama (${r})，请确认已在本地运行 ollama serve。`)}if(!o.ok){const i=await o.text().catch(()=>"");throw o.status===404?new c(`模型不存在 (404)，请先用 ollama pull ${e.model} 拉取模型。${i.slice(0,120)}`):new c(`Ollama 请求失败 (${o.status})。${i.slice(0,120)}`)}if(a)return j(o,n.onDelta);const l=await o.json().catch(()=>null),s=(d=l==null?void 0:l.message)==null?void 0:d.content;if(typeof s!="string"||s.length===0)throw new c("Ollama 返回了无法解析的响应。");return s}}}async function j(e,r){var l;if(!e.body)throw new c("Ollama 未返回流式响应体。");const t=e.body.getReader(),n=new TextDecoder;let a="",o="";try{for(;;){const{done:s,value:d}=await t.read();if(s)break;a+=n.decode(d,{stream:!0});const i=a.split(`
`);a=i.pop()??"";for(const O of i){const p=O.trim();if(!p)continue;let h;try{h=JSON.parse(p)}catch{continue}const u=h;if(u!=null&&u.error)throw new c(`Ollama 错误：${String(u.error).slice(0,160)}`);const f=(l=u==null?void 0:u.message)==null?void 0:l.content;typeof f=="string"&&f.length>0&&(o+=f,r(f))}}}finally{try{t.releaseLock()}catch{}}if(o.length===0)throw new c("Ollama 返回了空的流式响应。");return o}function x(e){switch(e.provider){case"deepseek":if(!e.apiKey)throw new c("尚未配置 DeepSeek API Key，请先到设置页填写。");return L(e);case"openai":if(!e.apiKey)throw new c("尚未配置 OpenAI API Key，请先到设置页填写。");return M(e);case"ollama":return V(e)}}chrome.runtime.onInstalled.addListener(()=>{A().then(e=>D({...m,...e}))}),chrome.runtime.onMessage.addListener((e,r,t)=>(e==null?void 0:e.type)==="OPEN_OPTIONS"?(chrome.runtime.openOptionsPage(),!1):(e==null?void 0:e.type)!=="AI_CHAT"?!1:(B(e).then(t).catch(n=>{t({ok:!1,error:n instanceof Error?n.message:String(n)})}),!0)),chrome.runtime.onConnect.addListener(e=>{if(e.name!==$)return;const r=new AbortController;let t=!1;const n=a=>{if(!t)try{e.postMessage(a)}catch{t=!0,r.abort()}};e.onDisconnect.addListener(()=>{t=!0,r.abort()}),e.onMessage.addListener(a=>{(a==null?void 0:a.type)==="START"&&(async()=>{try{const o=await A(),s=await x(o).chat(a.messages,{signal:r.signal,onDelta:d=>n({type:"delta",text:d})});n({type:"done",text:s})}catch(o){if(r.signal.aborted)return;o instanceof c?n({type:"error",error:o.message}):n({type:"error",error:`未知错误：${o instanceof Error?o.message:String(o)}`})}})()})});async function B(e){try{const r=await A();return{ok:!0,text:await x(r).chat(e.messages)}}catch(r){return r instanceof c?{ok:!1,error:r.message}:{ok:!1,error:`未知错误：${r instanceof Error?r.message:String(r)}`}}}})();
