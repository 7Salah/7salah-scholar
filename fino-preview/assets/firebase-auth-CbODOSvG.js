/**
 * @license
 * Copyright 2025 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const lo=()=>{};var or={};/**
 * @license
 * Copyright 2017 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const Fr=function(i){const e=[];let n=0;for(let r=0;r<i.length;r++){let a=i.charCodeAt(r);a<128?e[n++]=a:a<2048?(e[n++]=a>>6|192,e[n++]=a&63|128):(a&64512)===55296&&r+1<i.length&&(i.charCodeAt(r+1)&64512)===56320?(a=65536+((a&1023)<<10)+(i.charCodeAt(++r)&1023),e[n++]=a>>18|240,e[n++]=a>>12&63|128,e[n++]=a>>6&63|128,e[n++]=a&63|128):(e[n++]=a>>12|224,e[n++]=a>>6&63|128,e[n++]=a&63|128)}return e},uo=function(i){const e=[];let n=0,r=0;for(;n<i.length;){const a=i[n++];if(a<128)e[r++]=String.fromCharCode(a);else if(a>191&&a<224){const l=i[n++];e[r++]=String.fromCharCode((a&31)<<6|l&63)}else if(a>239&&a<365){const l=i[n++],h=i[n++],I=i[n++],v=((a&7)<<18|(l&63)<<12|(h&63)<<6|I&63)-65536;e[r++]=String.fromCharCode(55296+(v>>10)),e[r++]=String.fromCharCode(56320+(v&1023))}else{const l=i[n++],h=i[n++];e[r++]=String.fromCharCode((a&15)<<12|(l&63)<<6|h&63)}}return e.join("")},Br={byteToCharMap_:null,charToByteMap_:null,byteToCharMapWebSafe_:null,charToByteMapWebSafe_:null,ENCODED_VALS_BASE:"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789",get ENCODED_VALS(){return this.ENCODED_VALS_BASE+"+/="},get ENCODED_VALS_WEBSAFE(){return this.ENCODED_VALS_BASE+"-_."},HAS_NATIVE_SUPPORT:typeof atob=="function",encodeByteArray(i,e){if(!Array.isArray(i))throw Error("encodeByteArray takes an array as a parameter");this.init_();const n=e?this.byteToCharMapWebSafe_:this.byteToCharMap_,r=[];for(let a=0;a<i.length;a+=3){const l=i[a],h=a+1<i.length,I=h?i[a+1]:0,v=a+2<i.length,E=v?i[a+2]:0,C=l>>2,S=(l&3)<<4|I>>4;let P=(I&15)<<2|E>>6,N=E&63;v||(N=64,h||(P=64)),r.push(n[C],n[S],n[P],n[N])}return r.join("")},encodeString(i,e){return this.HAS_NATIVE_SUPPORT&&!e?btoa(i):this.encodeByteArray(Fr(i),e)},decodeString(i,e){return this.HAS_NATIVE_SUPPORT&&!e?atob(i):uo(this.decodeStringToByteArray(i,e))},decodeStringToByteArray(i,e){this.init_();const n=e?this.charToByteMapWebSafe_:this.charToByteMap_,r=[];for(let a=0;a<i.length;){const l=n[i.charAt(a++)],I=a<i.length?n[i.charAt(a)]:0;++a;const E=a<i.length?n[i.charAt(a)]:64;++a;const S=a<i.length?n[i.charAt(a)]:64;if(++a,l==null||I==null||E==null||S==null)throw new fo;const P=l<<2|I>>4;if(r.push(P),E!==64){const N=I<<4&240|E>>2;if(r.push(N),S!==64){const D=E<<6&192|S;r.push(D)}}}return r},init_(){if(!this.byteToCharMap_){this.byteToCharMap_={},this.charToByteMap_={},this.byteToCharMapWebSafe_={},this.charToByteMapWebSafe_={};for(let i=0;i<this.ENCODED_VALS.length;i++)this.byteToCharMap_[i]=this.ENCODED_VALS.charAt(i),this.charToByteMap_[this.byteToCharMap_[i]]=i,this.byteToCharMapWebSafe_[i]=this.ENCODED_VALS_WEBSAFE.charAt(i),this.charToByteMapWebSafe_[this.byteToCharMapWebSafe_[i]]=i,i>=this.ENCODED_VALS_BASE.length&&(this.charToByteMap_[this.ENCODED_VALS_WEBSAFE.charAt(i)]=i,this.charToByteMapWebSafe_[this.ENCODED_VALS.charAt(i)]=i)}}};class fo extends Error{constructor(){super(...arguments),this.name="DecodeBase64StringError"}}const po=function(i){const e=Fr(i);return Br.encodeByteArray(e,!0)},Kt=function(i){return po(i).replace(/\./g,"")},jr=function(i){try{return Br.decodeString(i,!0)}catch(e){console.error("base64Decode failed: ",e)}return null};/**
 * @license
 * Copyright 2022 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function go(){if(typeof self<"u")return self;if(typeof window<"u")return window;if(typeof global<"u")return global;throw new Error("Unable to locate global object.")}/**
 * @license
 * Copyright 2022 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const mo=()=>go().__FIREBASE_DEFAULTS__,yo=()=>{if(typeof process>"u"||typeof or>"u")return;const i=or.__FIREBASE_DEFAULTS__;if(i)return JSON.parse(i)},_o=()=>{if(typeof document>"u")return;let i;try{i=document.cookie.match(/__FIREBASE_DEFAULTS__=([^;]+)/)}catch{return}const e=i&&jr(i[1]);return e&&JSON.parse(e)},tn=()=>{try{return lo()||mo()||yo()||_o()}catch(i){console.info(`Unable to get __FIREBASE_DEFAULTS__ due to: ${i}`);return}},Hr=i=>{var e,n;return(n=(e=tn())==null?void 0:e.emulatorHosts)==null?void 0:n[i]},ll=i=>{const e=Hr(i);if(!e)return;const n=e.lastIndexOf(":");if(n<=0||n+1===e.length)throw new Error(`Invalid host ${e} with no separate hostname and port!`);const r=parseInt(e.substring(n+1),10);return e[0]==="["?[e.substring(1,n-1),r]:[e.substring(0,n),r]},Vr=()=>{var i;return(i=tn())==null?void 0:i.config},$r=i=>{var e;return(e=tn())==null?void 0:e[`_${i}`]};/**
 * @license
 * Copyright 2017 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class Wr{constructor(){this.reject=()=>{},this.resolve=()=>{},this.promise=new Promise((e,n)=>{this.resolve=e,this.reject=n})}wrapCallback(e){return(n,r)=>{n?this.reject(n):this.resolve(r),typeof e=="function"&&(this.promise.catch(()=>{}),e.length===1?e(n):e(n,r))}}}/**
 * @license
 * Copyright 2021 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function ul(i,e){if(i.uid)throw new Error('The "uid" field is no longer supported by mockUserToken. Please use "sub" instead for Firebase Auth User ID.');const n={alg:"none",type:"JWT"},r=e||"demo-project",a=i.iat||0,l=i.sub||i.user_id;if(!l)throw new Error("mockUserToken must contain 'sub' or 'user_id' field!");const h={iss:`https://securetoken.google.com/${r}`,aud:r,iat:a,exp:a+3600,auth_time:a,sub:l,user_id:l,firebase:{sign_in_provider:"custom",identities:{}},...i};return[Kt(JSON.stringify(n)),Kt(JSON.stringify(h)),""].join(".")}/**
 * @license
 * Copyright 2017 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function V(){return typeof navigator<"u"&&typeof navigator.userAgent=="string"?navigator.userAgent:""}function wo(){return typeof window<"u"&&!!(window.cordova||window.phonegap||window.PhoneGap)&&/ios|iphone|ipod|ipad|android|blackberry|iemobile/i.test(V())}function Io(){var e;const i=(e=tn())==null?void 0:e.forceEnvironment;if(i==="node")return!0;if(i==="browser")return!1;try{return Object.prototype.toString.call(global.process)==="[object process]"}catch{return!1}}function vo(){return typeof navigator<"u"&&navigator.userAgent==="Cloudflare-Workers"}function Eo(){const i=typeof chrome=="object"?chrome.runtime:typeof browser=="object"?browser.runtime:void 0;return typeof i=="object"&&i.id!==void 0}function To(){return typeof navigator=="object"&&navigator.product==="ReactNative"}function bo(){const i=V();return i.indexOf("MSIE ")>=0||i.indexOf("Trident/")>=0}function fl(){return!Io()&&!!navigator.userAgent&&navigator.userAgent.includes("Safari")&&!navigator.userAgent.includes("Chrome")}function So(){try{return typeof indexedDB=="object"}catch{return!1}}function Ao(){return new Promise((i,e)=>{try{let n=!0;const r="validate-browser-context-for-indexeddb-analytics-module",a=self.indexedDB.open(r);a.onsuccess=()=>{a.result.close(),n||self.indexedDB.deleteDatabase(r),i(!0)},a.onupgradeneeded=()=>{n=!1},a.onerror=()=>{var l;e(((l=a.error)==null?void 0:l.message)||"")}}catch(n){e(n)}})}/**
 * @license
 * Copyright 2017 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const Co="FirebaseError";class Se extends Error{constructor(e,n,r){super(n),this.code=e,this.customData=r,this.name=Co,Object.setPrototypeOf(this,Se.prototype),Error.captureStackTrace&&Error.captureStackTrace(this,wt.prototype.create)}}class wt{constructor(e,n,r){this.service=e,this.serviceName=n,this.errors=r}create(e,...n){const r=n[0]||{},a=`${this.service}/${e}`,l=this.errors[e],h=l?Po(l,r):"Error",I=`${this.serviceName}: ${h} (${a}).`;return new Se(a,I,r)}}function Po(i,e){try{let n=0,r="";for(;n<i.length;){const a=i.indexOf("{$",n);if(a===-1){r+=i.substring(n);break}const l=i.indexOf("}",a+2);if(l===-1){r+=i.substring(n);break}const h=i.substring(a+2,l),I=e[h];r+=i.substring(n,a)+(I!=null?String(I):`<${h}?>`),n=l+1}return r}catch{return i}}function Ro(i){for(const e in i)if(Object.prototype.hasOwnProperty.call(i,e))return!1;return!0}function We(i,e){if(i===e)return!0;const n=Object.keys(i),r=Object.keys(e);for(const a of n){if(!r.includes(a))return!1;const l=i[a],h=e[a];if(ar(l)&&ar(h)){if(!We(l,h))return!1}else if(l!==h)return!1}for(const a of r)if(!n.includes(a))return!1;return!0}function ar(i){return i!==null&&typeof i=="object"}/**
 * @license
 * Copyright 2017 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function It(i){const e=[];for(const[n,r]of Object.entries(i))Array.isArray(r)?r.forEach(a=>{e.push(encodeURIComponent(n)+"="+encodeURIComponent(a))}):e.push(encodeURIComponent(n)+"="+encodeURIComponent(r));return e.length?"&"+e.join("&"):""}function lt(i){const e={};return i.replace(/^\?/,"").split("&").forEach(r=>{if(r){const[a,l]=r.split("=");e[decodeURIComponent(a)]=decodeURIComponent(l)}}),e}function ut(i){const e=i.indexOf("?");if(!e)return"";const n=i.indexOf("#",e);return i.substring(e,n>0?n:void 0)}function ko(i,e){const n=new Oo(i,e);return n.subscribe.bind(n)}class Oo{constructor(e,n){this.observers=[],this.unsubscribes=[],this.observerCount=0,this.task=Promise.resolve(),this.finalized=!1,this.onNoObservers=n,this.task.then(()=>{e(this)}).catch(r=>{this.error(r)})}next(e){this.forEachObserver(n=>{n.next(e)})}error(e){this.forEachObserver(n=>{n.error(e)}),this.close(e)}complete(){this.forEachObserver(e=>{e.complete()}),this.close()}subscribe(e,n,r){let a;if(e===void 0&&n===void 0&&r===void 0)throw new Error("Missing Observer.");Do(e,["next","error","complete"])?a=e:a={next:e,error:n,complete:r},a.next===void 0&&(a.next=Mn),a.error===void 0&&(a.error=Mn),a.complete===void 0&&(a.complete=Mn);const l=this.unsubscribeOne.bind(this,this.observers.length);return this.finalized&&this.task.then(()=>{try{this.finalError?a.error(this.finalError):a.complete()}catch{}}),this.observers.push(a),l}unsubscribeOne(e){this.observers===void 0||this.observers[e]===void 0||(delete this.observers[e],this.observerCount-=1,this.observerCount===0&&this.onNoObservers!==void 0&&this.onNoObservers(this))}forEachObserver(e){if(!this.finalized)for(let n=0;n<this.observers.length;n++)this.sendOne(n,e)}sendOne(e,n){this.task.then(()=>{if(this.observers!==void 0&&this.observers[e]!==void 0)try{n(this.observers[e])}catch(r){typeof console<"u"&&console.error&&console.error(r)}})}close(e){this.finalized||(this.finalized=!0,e!==void 0&&(this.finalError=e),this.task.then(()=>{this.observers=void 0,this.onNoObservers=void 0}))}}function Do(i,e){if(typeof i!="object"||i===null)return!1;for(const n of e)if(n in i&&typeof i[n]=="function")return!0;return!1}function Mn(){}/**
 * @license
 * Copyright 2021 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function z(i){return i&&i._delegate?i._delegate:i}/**
 * @license
 * Copyright 2025 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function Jn(i){try{return(i.startsWith("http://")||i.startsWith("https://")?new URL(i).hostname:i).endsWith(".cloudworkstations.dev")}catch{return!1}}async function No(i){return(await fetch(i,{credentials:"include"})).ok}class ze{constructor(e,n,r){this.name=e,this.instanceFactory=n,this.type=r,this.multipleInstances=!1,this.serviceProps={},this.instantiationMode="LAZY",this.onInstanceCreated=null}setInstantiationMode(e){return this.instantiationMode=e,this}setMultipleInstances(e){return this.multipleInstances=e,this}setServiceProps(e){return this.serviceProps=e,this}setInstanceCreatedCallback(e){return this.onInstanceCreated=e,this}}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const Ne="[DEFAULT]";/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class Lo{constructor(e,n){this.name=e,this.container=n,this.component=null,this.instances=new Map,this.instancesDeferred=new Map,this.instancesOptions=new Map,this.onInitCallbacks=new Map}get(e){const n=this.normalizeInstanceIdentifier(e);if(!this.instancesDeferred.has(n)){const r=new Wr;if(this.instancesDeferred.set(n,r),this.isInitialized(n)||this.shouldAutoInitialize())try{const a=this.getOrInitializeService({instanceIdentifier:n});a&&r.resolve(a)}catch{}}return this.instancesDeferred.get(n).promise}getImmediate(e){const n=this.normalizeInstanceIdentifier(e==null?void 0:e.identifier),r=(e==null?void 0:e.optional)??!1;if(this.isInitialized(n)||this.shouldAutoInitialize())try{return this.getOrInitializeService({instanceIdentifier:n})}catch(a){if(r)return null;throw a}else{if(r)return null;throw Error(`Service ${this.name} is not available`)}}getComponent(){return this.component}setComponent(e){if(e.name!==this.name)throw Error(`Mismatching Component ${e.name} for Provider ${this.name}.`);if(this.component)throw Error(`Component for ${this.name} has already been provided`);if(this.component=e,!!this.shouldAutoInitialize()){if(Uo(e))try{this.getOrInitializeService({instanceIdentifier:Ne})}catch{}for(const[n,r]of this.instancesDeferred.entries()){const a=this.normalizeInstanceIdentifier(n);try{const l=this.getOrInitializeService({instanceIdentifier:a});r.resolve(l)}catch{}}}}clearInstance(e=Ne){this.instancesDeferred.delete(e),this.instancesOptions.delete(e),this.instances.delete(e)}async delete(){const e=Array.from(this.instances.values());await Promise.all([...e.filter(n=>"INTERNAL"in n).map(n=>n.INTERNAL.delete()),...e.filter(n=>"_delete"in n).map(n=>n._delete())])}isComponentSet(){return this.component!=null}isInitialized(e=Ne){return this.instances.has(e)}getOptions(e=Ne){return this.instancesOptions.get(e)||{}}initialize(e={}){const{options:n={}}=e,r=this.normalizeInstanceIdentifier(e.instanceIdentifier);if(this.isInitialized(r))throw Error(`${this.name}(${r}) has already been initialized`);if(!this.isComponentSet())throw Error(`Component ${this.name} has not been registered yet`);const a=this.getOrInitializeService({instanceIdentifier:r,options:n});for(const[l,h]of this.instancesDeferred.entries()){const I=this.normalizeInstanceIdentifier(l);r===I&&h.resolve(a)}return a}onInit(e,n){const r=this.normalizeInstanceIdentifier(n),a=this.onInitCallbacks.get(r)??new Set;a.add(e),this.onInitCallbacks.set(r,a);const l=this.instances.get(r);return l&&e(l,r),()=>{a.delete(e)}}invokeOnInitCallbacks(e,n){const r=this.onInitCallbacks.get(n);if(r)for(const a of r)try{a(e,n)}catch{}}getOrInitializeService({instanceIdentifier:e,options:n={}}){let r=this.instances.get(e);if(!r&&this.component&&(r=this.component.instanceFactory(this.container,{instanceIdentifier:Mo(e),options:n}),this.instances.set(e,r),this.instancesOptions.set(e,n),this.invokeOnInitCallbacks(r,e),this.component.onInstanceCreated))try{this.component.onInstanceCreated(this.container,e,r)}catch{}return r||null}normalizeInstanceIdentifier(e=Ne){return this.component?this.component.multipleInstances?e:Ne:e}shouldAutoInitialize(){return!!this.component&&this.component.instantiationMode!=="EXPLICIT"}}function Mo(i){return i===Ne?void 0:i}function Uo(i){return i.instantiationMode==="EAGER"}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class xo{constructor(e){this.name=e,this.providers=new Map}addComponent(e){const n=this.getProvider(e.name);if(n.isComponentSet())throw new Error(`Component ${e.name} has already been registered with ${this.name}`);n.setComponent(e)}addOrOverwriteComponent(e){this.getProvider(e.name).isComponentSet()&&this.providers.delete(e.name),this.addComponent(e)}getProvider(e){if(this.providers.has(e))return this.providers.get(e);const n=new Lo(e,this);return this.providers.set(e,n),n}getProviders(){return Array.from(this.providers.values())}}/**
 * @license
 * Copyright 2017 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */var k;(function(i){i[i.DEBUG=0]="DEBUG",i[i.VERBOSE=1]="VERBOSE",i[i.INFO=2]="INFO",i[i.WARN=3]="WARN",i[i.ERROR=4]="ERROR",i[i.SILENT=5]="SILENT"})(k||(k={}));const Fo={debug:k.DEBUG,verbose:k.VERBOSE,info:k.INFO,warn:k.WARN,error:k.ERROR,silent:k.SILENT},Bo=k.INFO,jo={[k.DEBUG]:"log",[k.VERBOSE]:"log",[k.INFO]:"info",[k.WARN]:"warn",[k.ERROR]:"error"},Ho=(i,e,...n)=>{if(e<i.logLevel)return;const r=new Date().toISOString(),a=jo[e];if(a)console[a](`[${r}]  ${i.name}:`,...n);else throw new Error(`Attempted to log a message with an invalid logType (value: ${e})`)};class zr{constructor(e){this.name=e,this._logLevel=Bo,this._logHandler=Ho,this._userLogHandler=null}get logLevel(){return this._logLevel}set logLevel(e){if(!(e in k))throw new TypeError(`Invalid value "${e}" assigned to \`logLevel\``);this._logLevel=e}setLogLevel(e){this._logLevel=typeof e=="string"?Fo[e]:e}get logHandler(){return this._logHandler}set logHandler(e){if(typeof e!="function")throw new TypeError("Value assigned to `logHandler` must be a function");this._logHandler=e}get userLogHandler(){return this._userLogHandler}set userLogHandler(e){this._userLogHandler=e}debug(...e){this._userLogHandler&&this._userLogHandler(this,k.DEBUG,...e),this._logHandler(this,k.DEBUG,...e)}log(...e){this._userLogHandler&&this._userLogHandler(this,k.VERBOSE,...e),this._logHandler(this,k.VERBOSE,...e)}info(...e){this._userLogHandler&&this._userLogHandler(this,k.INFO,...e),this._logHandler(this,k.INFO,...e)}warn(...e){this._userLogHandler&&this._userLogHandler(this,k.WARN,...e),this._logHandler(this,k.WARN,...e)}error(...e){this._userLogHandler&&this._userLogHandler(this,k.ERROR,...e),this._logHandler(this,k.ERROR,...e)}}const Vo=(i,e)=>e.some(n=>i instanceof n);let cr,hr;function $o(){return cr||(cr=[IDBDatabase,IDBObjectStore,IDBIndex,IDBCursor,IDBTransaction])}function Wo(){return hr||(hr=[IDBCursor.prototype.advance,IDBCursor.prototype.continue,IDBCursor.prototype.continuePrimaryKey])}const Gr=new WeakMap,Vn=new WeakMap,Kr=new WeakMap,Un=new WeakMap,Xn=new WeakMap;function zo(i){const e=new Promise((n,r)=>{const a=()=>{i.removeEventListener("success",l),i.removeEventListener("error",h)},l=()=>{n(Te(i.result)),a()},h=()=>{r(i.error),a()};i.addEventListener("success",l),i.addEventListener("error",h)});return e.then(n=>{n instanceof IDBCursor&&Gr.set(n,i)}).catch(()=>{}),Xn.set(e,i),e}function Go(i){if(Vn.has(i))return;const e=new Promise((n,r)=>{const a=()=>{i.removeEventListener("complete",l),i.removeEventListener("error",h),i.removeEventListener("abort",h)},l=()=>{n(),a()},h=()=>{r(i.error||new DOMException("AbortError","AbortError")),a()};i.addEventListener("complete",l),i.addEventListener("error",h),i.addEventListener("abort",h)});Vn.set(i,e)}let $n={get(i,e,n){if(i instanceof IDBTransaction){if(e==="done")return Vn.get(i);if(e==="objectStoreNames")return i.objectStoreNames||Kr.get(i);if(e==="store")return n.objectStoreNames[1]?void 0:n.objectStore(n.objectStoreNames[0])}return Te(i[e])},set(i,e,n){return i[e]=n,!0},has(i,e){return i instanceof IDBTransaction&&(e==="done"||e==="store")?!0:e in i}};function Ko(i){$n=i($n)}function qo(i){return i===IDBDatabase.prototype.transaction&&!("objectStoreNames"in IDBTransaction.prototype)?function(e,...n){const r=i.call(xn(this),e,...n);return Kr.set(r,e.sort?e.sort():[e]),Te(r)}:Wo().includes(i)?function(...e){return i.apply(xn(this),e),Te(Gr.get(this))}:function(...e){return Te(i.apply(xn(this),e))}}function Jo(i){return typeof i=="function"?qo(i):(i instanceof IDBTransaction&&Go(i),Vo(i,$o())?new Proxy(i,$n):i)}function Te(i){if(i instanceof IDBRequest)return zo(i);if(Un.has(i))return Un.get(i);const e=Jo(i);return e!==i&&(Un.set(i,e),Xn.set(e,i)),e}const xn=i=>Xn.get(i);function Xo(i,e,{blocked:n,upgrade:r,blocking:a,terminated:l}={}){const h=indexedDB.open(i,e),I=Te(h);return r&&h.addEventListener("upgradeneeded",v=>{r(Te(h.result),v.oldVersion,v.newVersion,Te(h.transaction),v)}),n&&h.addEventListener("blocked",v=>n(v.oldVersion,v.newVersion,v)),I.then(v=>{l&&v.addEventListener("close",()=>l()),a&&v.addEventListener("versionchange",E=>a(E.oldVersion,E.newVersion,E))}).catch(()=>{}),I}const Yo=["get","getKey","getAll","getAllKeys","count"],Qo=["put","add","delete","clear"],Fn=new Map;function lr(i,e){if(!(i instanceof IDBDatabase&&!(e in i)&&typeof e=="string"))return;if(Fn.get(e))return Fn.get(e);const n=e.replace(/FromIndex$/,""),r=e!==n,a=Qo.includes(n);if(!(n in(r?IDBIndex:IDBObjectStore).prototype)||!(a||Yo.includes(n)))return;const l=async function(h,...I){const v=this.transaction(h,a?"readwrite":"readonly");let E=v.store;return r&&(E=E.index(I.shift())),(await Promise.all([E[n](...I),a&&v.done]))[0]};return Fn.set(e,l),l}Ko(i=>({...i,get:(e,n,r)=>lr(e,n)||i.get(e,n,r),has:(e,n)=>!!lr(e,n)||i.has(e,n)}));/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class Zo{constructor(e){this.container=e}getPlatformInfoString(){return this.container.getProviders().map(n=>{if(ea(n)){const r=n.getImmediate();return`${r.library}/${r.version}`}else return null}).filter(n=>n).join(" ")}}function ea(i){const e=i.getComponent();return(e==null?void 0:e.type)==="VERSION"}const Wn="@firebase/app",ur="0.16.6";/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const re=new zr("@firebase/app"),ta="@firebase/app-compat",na="@firebase/analytics-compat",ia="@firebase/analytics",ra="@firebase/app-check-compat",sa="@firebase/app-check",oa="@firebase/auth",aa="@firebase/auth-compat",ca="@firebase/crashlytics",ha="@firebase/database",la="@firebase/data-connect",ua="@firebase/database-compat",fa="@firebase/functions",da="@firebase/functions-compat",pa="@firebase/installations",ga="@firebase/installations-compat",ma="@firebase/messaging",ya="@firebase/messaging-compat",_a="@firebase/performance",wa="@firebase/performance-compat",Ia="@firebase/remote-config",va="@firebase/remote-config-compat",Ea="@firebase/storage",Ta="@firebase/storage-compat",ba="@firebase/firestore",Sa="@firebase/ai",Aa="@firebase/firestore-compat",Ca="firebase",Pa="13.3.0";/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const zn="[DEFAULT]",Ra={[Wn]:"fire-core",[ta]:"fire-core-compat",[ia]:"fire-analytics",[na]:"fire-analytics-compat",[sa]:"fire-app-check",[ra]:"fire-app-check-compat",[oa]:"fire-auth",[aa]:"fire-auth-compat",[ca]:"fire-cls",[ha]:"fire-rtdb",[la]:"fire-data-connect",[ua]:"fire-rtdb-compat",[fa]:"fire-fn",[da]:"fire-fn-compat",[pa]:"fire-iid",[ga]:"fire-iid-compat",[ma]:"fire-fcm",[ya]:"fire-fcm-compat",[_a]:"fire-perf",[wa]:"fire-perf-compat",[Ia]:"fire-rc",[va]:"fire-rc-compat",[Ea]:"fire-gcs",[Ta]:"fire-gcs-compat",[ba]:"fire-fst",[Aa]:"fire-fst-compat",[Sa]:"fire-vertex","fire-js":"fire-js",[Ca]:"fire-js-all"};/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const pt=new Map,ka=new Map,Gn=new Map;function fr(i,e){try{i.container.addComponent(e)}catch(n){re.debug(`Component ${e.name} failed to register with FirebaseApp ${i.name}`,n)}}function gt(i){const e=i.name;if(Gn.has(e))return re.debug(`There were multiple attempts to register component ${e}.`),!1;Gn.set(e,i);for(const n of pt.values())fr(n,i);for(const n of ka.values())fr(n,i);return!0}function qr(i,e){const n=i.container.getProvider("heartbeat").getImmediate({optional:!0});return n&&n.triggerHeartbeat(),i.container.getProvider(e)}function K(i){return i==null?!1:i.settings!==void 0}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const Oa={"no-app":"No Firebase App '{$appName}' has been created - call initializeApp() first","bad-app-name":"Illegal App name: '{$appName}'","duplicate-app":"Firebase App named '{$appName}' already exists with different {$mismatchedParam}. Existing: '{$oldValue}'. New: '{$newValue}'.","app-deleted":"Firebase App named '{$appName}' already deleted","server-app-deleted":"Firebase Server App has been deleted","no-options":"Need to provide options, when not being deployed to hosting via source.","invalid-app-argument":"firebase.{$appName}() takes either no argument or a Firebase App instance.","invalid-log-argument":"First argument to `onLog` must be null or a function.","idb-open":"Error thrown when opening IndexedDB. Original error: {$originalErrorMessage}.","idb-get":"Error thrown when reading from IndexedDB. Original error: {$originalErrorMessage}.","idb-set":"Error thrown when writing to IndexedDB. Original error: {$originalErrorMessage}.","idb-delete":"Error thrown when deleting from IndexedDB. Original error: {$originalErrorMessage}.","finalization-registry-not-supported":"FirebaseServerApp deleteOnDeref field defined but the JS runtime does not support FinalizationRegistry.","invalid-server-app-environment":"FirebaseServerApp is not for use in browser environments."},te=new wt("app","Firebase",Oa);/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class Da{constructor(e,n,r){this._isDeleted=!1,this._options={...e},this._config={...n},this._name=n.name,this._automaticDataCollectionEnabled=n.automaticDataCollectionEnabled,this._container=r,this.container.addComponent(new ze("app",()=>this,"PUBLIC"))}get automaticDataCollectionEnabled(){return this.checkDestroyed(),this._automaticDataCollectionEnabled}set automaticDataCollectionEnabled(e){this.checkDestroyed(),this._automaticDataCollectionEnabled=e}get name(){return this.checkDestroyed(),this._name}get options(){return this.checkDestroyed(),this._options}get config(){return this.checkDestroyed(),this._config}get container(){return this._container}get isDeleted(){return this._isDeleted}set isDeleted(e){this._isDeleted=e}checkDestroyed(){if(this.isDeleted)throw te.create("app-deleted",{appName:this._name})}}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const vt=Pa;function Na(i,e={}){let n=i;typeof e!="object"&&(e={name:e});const r={name:zn,automaticDataCollectionEnabled:!0,...e},a=r.name;if(typeof a!="string"||!a)throw te.create("bad-app-name",{appName:String(a)});if(n||(n=Vr()),!n)throw te.create("no-options");const l=pt.get(a);if(l)if(We(n,l.options)){if(We(r,l.config))return l;throw te.create("duplicate-app",{appName:a,mismatchedParam:"config",oldValue:JSON.stringify(l.config),newValue:JSON.stringify(r)})}else throw te.create("duplicate-app",{appName:a,mismatchedParam:"options",oldValue:JSON.stringify(l.options),newValue:JSON.stringify(n)});const h=new xo(a);for(const v of Gn.values())h.addComponent(v);const I=new Da(n,r,h);return pt.set(a,I),I}function La(i=zn){const e=pt.get(i);if(!e&&i===zn&&Vr())return Na();if(!e)throw te.create("no-app",{appName:i});return e}function dl(){return Array.from(pt.values())}function He(i,e,n){let r=Ra[i]??i;n&&(r+=`-${n}`);const a=r.match(/\s|\//),l=e.match(/\s|\//);if(a||l){const h=[`Unable to register library "${r}" with version "${e}":`];a&&h.push(`library name "${r}" contains illegal characters (whitespace or "/")`),a&&l&&h.push("and"),l&&h.push(`version name "${e}" contains illegal characters (whitespace or "/")`),re.warn(h.join(" "));return}gt(new ze(`${r}-version`,()=>({library:r,version:e}),"VERSION"))}/**
 * @license
 * Copyright 2021 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const Ma="firebase-heartbeat-database",Ua=1,mt="firebase-heartbeat-store";let Bn=null;function Jr(){return Bn||(Bn=Xo(Ma,Ua,{upgrade:(i,e)=>{switch(e){case 0:try{i.createObjectStore(mt)}catch(n){console.warn(n)}}}}).catch(i=>{throw te.create("idb-open",{originalErrorMessage:i.message})})),Bn}async function xa(i){try{const n=(await Jr()).transaction(mt),r=await n.objectStore(mt).get(Xr(i));return await n.done,r}catch(e){if(e instanceof Se)re.warn(e.message);else{const n=te.create("idb-get",{originalErrorMessage:e==null?void 0:e.message});re.warn(n.message)}}}async function dr(i,e){try{const r=(await Jr()).transaction(mt,"readwrite");await r.objectStore(mt).put(e,Xr(i)),await r.done}catch(n){if(n instanceof Se)re.warn(n.message);else{const r=te.create("idb-set",{originalErrorMessage:n==null?void 0:n.message});re.warn(r.message)}}}function Xr(i){return`${i.name}!${i.options.appId}`}/**
 * @license
 * Copyright 2021 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const Fa=1024,Ba=30;class ja{constructor(e){this.container=e,this._heartbeatsCache=null;const n=this.container.getProvider("app").getImmediate();this._storage=new Va(n),this._heartbeatsCachePromise=this._storage.read().then(r=>(this._heartbeatsCache=r,r))}async triggerHeartbeat(){var e,n;try{const a=this.container.getProvider("platform-logger").getImmediate().getPlatformInfoString(),l=pr();if(((e=this._heartbeatsCache)==null?void 0:e.heartbeats)==null&&(this._heartbeatsCache=await this._heartbeatsCachePromise,((n=this._heartbeatsCache)==null?void 0:n.heartbeats)==null)||this._heartbeatsCache.lastSentHeartbeatDate===l||this._heartbeatsCache.heartbeats.some(h=>h.date===l))return;if(this._heartbeatsCache.heartbeats.push({date:l,agent:a}),this._heartbeatsCache.heartbeats.length>Ba){const h=$a(this._heartbeatsCache.heartbeats);this._heartbeatsCache.heartbeats.splice(h,1)}return this._storage.overwrite(this._heartbeatsCache)}catch(r){re.warn(r)}}async getHeartbeatsHeader(){var e;try{if(this._heartbeatsCache===null&&await this._heartbeatsCachePromise,((e=this._heartbeatsCache)==null?void 0:e.heartbeats)==null||this._heartbeatsCache.heartbeats.length===0)return"";const n=pr(),{heartbeatsToSend:r,unsentEntries:a}=Ha(this._heartbeatsCache.heartbeats),l=Kt(JSON.stringify({version:2,heartbeats:r}));return this._heartbeatsCache.lastSentHeartbeatDate=n,a.length>0?(this._heartbeatsCache.heartbeats=a,await this._storage.overwrite(this._heartbeatsCache)):(this._heartbeatsCache.heartbeats=[],this._storage.overwrite(this._heartbeatsCache)),l}catch(n){return re.warn(n),""}}}function pr(){return new Date().toISOString().substring(0,10)}function Ha(i,e=Fa){const n=[];let r=i.slice();for(const a of i){const l=n.find(h=>h.agent===a.agent);if(l){if(l.dates.push(a.date),gr(n)>e){l.dates.pop();break}}else if(n.push({agent:a.agent,dates:[a.date]}),gr(n)>e){n.pop();break}r=r.slice(1)}return{heartbeatsToSend:n,unsentEntries:r}}class Va{constructor(e){this.app=e,this._canUseIndexedDBPromise=this.runIndexedDBEnvironmentCheck()}async runIndexedDBEnvironmentCheck(){return So()?Ao().then(()=>!0).catch(()=>!1):!1}async read(){if(await this._canUseIndexedDBPromise){const n=await xa(this.app);return n!=null&&n.heartbeats?n:{heartbeats:[]}}else return{heartbeats:[]}}async overwrite(e){if(await this._canUseIndexedDBPromise){const r=await this.read();return dr(this.app,{lastSentHeartbeatDate:e.lastSentHeartbeatDate??r.lastSentHeartbeatDate,heartbeats:e.heartbeats})}else return}async add(e){if(await this._canUseIndexedDBPromise){const r=await this.read();return dr(this.app,{lastSentHeartbeatDate:e.lastSentHeartbeatDate??r.lastSentHeartbeatDate,heartbeats:[...r.heartbeats,...e.heartbeats]})}else return}}function gr(i){return Kt(JSON.stringify({version:2,heartbeats:i})).length}function $a(i){if(i.length===0)return-1;let e=0,n=i[0].date;for(let r=1;r<i.length;r++)i[r].date<n&&(n=i[r].date,e=r);return e}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function Wa(i){gt(new ze("platform-logger",e=>new Zo(e),"PRIVATE")),gt(new ze("heartbeat",e=>new ja(e),"PRIVATE")),He(Wn,ur,i),He(Wn,ur,"esm2020"),He("fire-js","")}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */Wa("");var za="firebase",Ga="13.3.0";/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */He(za,Ga,"app");function Yr(){return{"dependent-sdk-initialized-before-auth":"Another Firebase SDK was initialized and is trying to use Auth before Auth is initialized. Please be sure to call `initializeAuth` or `getAuth` before starting any other Firebase SDK."}}const Ka=Yr,Qr=new wt("auth","Firebase",Yr());/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const qt=new zr("@firebase/auth");function Vt(i,...e){qt.logLevel<=k.WARN&&qt.warn(`Auth (${vt}): ${i}`,...e)}function $t(i,...e){qt.logLevel<=k.ERROR&&qt.error(`Auth (${vt}): ${i}`,...e)}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function J(i,...e){throw Yn(i,...e)}function q(i,...e){return Yn(i,...e)}function nn(i,e,n){const r={...Ka(),[e]:n};return new wt("auth","Firebase",r).create(e,{appName:i.name})}function be(i){return nn(i,"operation-not-supported-in-this-environment","Operations that alter the current user are not supported in conjunction with FirebaseServerApp")}function Zr(i,e,n){const r=n;if(!(e instanceof r))throw r.name!==e.constructor.name&&J(i,"argument-error"),nn(i,"argument-error",`Type of ${e.constructor.name} does not match expected instance.Did you pass a reference from a different Auth SDK?`)}function Yn(i,...e){if(typeof i!="string"){const n=e[0],r=[...e.slice(1)];return r[0]&&(r[0].appName=i.name),i._errorFactory.create(n,...r)}return Qr.create(i,...e)}function b(i,e,...n){if(!i)throw Yn(e,...n)}function ne(i){const e="INTERNAL ASSERTION FAILED: "+i;throw $t(e),new Error(e)}function se(i,e){i||ne(e)}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function Jt(){var i;return typeof self<"u"&&((i=self.location)==null?void 0:i.href)||""}function qa(){return mr()==="http:"||mr()==="https:"}function mr(){var i;return typeof self<"u"&&((i=self.location)==null?void 0:i.protocol)||null}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function Ja(){return typeof navigator<"u"&&navigator&&"onLine"in navigator&&typeof navigator.onLine=="boolean"&&(qa()||Eo()||"connection"in navigator)?navigator.onLine:!0}function Xa(){if(typeof navigator>"u")return null;const i=navigator;return i.languages&&i.languages[0]||i.language||null}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class Et{constructor(e,n){this.shortDelay=e,this.longDelay=n,se(n>e,"Short delay should be less than long delay!"),this.isMobile=wo()||To()}get(){return Ja()?this.isMobile?this.longDelay:this.shortDelay:Math.min(5e3,this.shortDelay)}}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function Qn(i,e){se(i.emulator,"Emulator should always be set here");const{url:n}=i.emulator;return e?`${n}${e.startsWith("/")?e.slice(1):e}`:n}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class es{static initialize(e,n,r){this.fetchImpl=e,n&&(this.headersImpl=n),r&&(this.responseImpl=r)}static fetch(){if(this.fetchImpl)return this.fetchImpl;if(typeof self<"u"&&"fetch"in self)return self.fetch;if(typeof globalThis<"u"&&globalThis.fetch)return globalThis.fetch;if(typeof fetch<"u")return fetch;ne("Could not find fetch implementation, make sure you call FetchProvider.initialize() with an appropriate polyfill")}static headers(){if(this.headersImpl)return this.headersImpl;if(typeof self<"u"&&"Headers"in self)return self.Headers;if(typeof globalThis<"u"&&globalThis.Headers)return globalThis.Headers;if(typeof Headers<"u")return Headers;ne("Could not find Headers implementation, make sure you call FetchProvider.initialize() with an appropriate polyfill")}static response(){if(this.responseImpl)return this.responseImpl;if(typeof self<"u"&&"Response"in self)return self.Response;if(typeof globalThis<"u"&&globalThis.Response)return globalThis.Response;if(typeof Response<"u")return Response;ne("Could not find Response implementation, make sure you call FetchProvider.initialize() with an appropriate polyfill")}}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const Ya={CREDENTIAL_MISMATCH:"custom-token-mismatch",MISSING_CUSTOM_TOKEN:"internal-error",INVALID_IDENTIFIER:"invalid-email",MISSING_CONTINUE_URI:"internal-error",INVALID_PASSWORD:"wrong-password",MISSING_PASSWORD:"missing-password",INVALID_LOGIN_CREDENTIALS:"invalid-credential",EMAIL_EXISTS:"email-already-in-use",PASSWORD_LOGIN_DISABLED:"operation-not-allowed",INVALID_IDP_RESPONSE:"invalid-credential",INVALID_PENDING_TOKEN:"invalid-credential",FEDERATED_USER_ID_ALREADY_LINKED:"credential-already-in-use",MISSING_REQ_TYPE:"internal-error",EMAIL_NOT_FOUND:"user-not-found",RESET_PASSWORD_EXCEED_LIMIT:"too-many-requests",EXPIRED_OOB_CODE:"expired-action-code",INVALID_OOB_CODE:"invalid-action-code",MISSING_OOB_CODE:"internal-error",CREDENTIAL_TOO_OLD_LOGIN_AGAIN:"requires-recent-login",INVALID_ID_TOKEN:"invalid-user-token",TOKEN_EXPIRED:"user-token-expired",USER_NOT_FOUND:"user-token-expired",TOO_MANY_ATTEMPTS_TRY_LATER:"too-many-requests",PASSWORD_DOES_NOT_MEET_REQUIREMENTS:"password-does-not-meet-requirements",INVALID_CODE:"invalid-verification-code",INVALID_SESSION_INFO:"invalid-verification-id",INVALID_TEMPORARY_PROOF:"invalid-credential",MISSING_SESSION_INFO:"missing-verification-id",SESSION_EXPIRED:"code-expired",MISSING_ANDROID_PACKAGE_NAME:"missing-android-pkg-name",UNAUTHORIZED_DOMAIN:"unauthorized-continue-uri",INVALID_OAUTH_CLIENT_ID:"invalid-oauth-client-id",ADMIN_ONLY_OPERATION:"admin-restricted-operation",INVALID_MFA_PENDING_CREDENTIAL:"invalid-multi-factor-session",MFA_ENROLLMENT_NOT_FOUND:"multi-factor-info-not-found",MISSING_MFA_ENROLLMENT_ID:"missing-multi-factor-info",MISSING_MFA_PENDING_CREDENTIAL:"missing-multi-factor-session",SECOND_FACTOR_EXISTS:"second-factor-already-in-use",SECOND_FACTOR_LIMIT_EXCEEDED:"maximum-second-factor-count-exceeded",BLOCKING_FUNCTION_ERROR_RESPONSE:"internal-error",RECAPTCHA_NOT_ENABLED:"recaptcha-not-enabled",MISSING_RECAPTCHA_TOKEN:"missing-recaptcha-token",INVALID_RECAPTCHA_TOKEN:"invalid-recaptcha-token",INVALID_RECAPTCHA_ACTION:"invalid-recaptcha-action",MISSING_CLIENT_TYPE:"missing-client-type",MISSING_RECAPTCHA_VERSION:"missing-recaptcha-version",INVALID_RECAPTCHA_VERSION:"invalid-recaptcha-version",INVALID_REQ_TYPE:"invalid-req-type"};/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const Qa=["/v1/accounts:signInWithCustomToken","/v1/accounts:signInWithEmailLink","/v1/accounts:signInWithIdp","/v1/accounts:signInWithPassword","/v1/accounts:signInWithPhoneNumber","/v1/token"],Za=new Et(3e4,6e4);function Ae(i,e){return i.tenantId&&!e.tenantId?{...e,tenantId:i.tenantId}:e}async function oe(i,e,n,r,a={}){return ts(i,a,async()=>{let l={},h={};r&&(e==="GET"?h=r:l={body:JSON.stringify(r)});const I=It({...h,key:i.config.apiKey}).slice(1),v=await i._getAdditionalHeaders();v["Content-Type"]="application/json",i.languageCode&&(v["X-Firebase-Locale"]=i.languageCode);const E={method:e,headers:v,...l};return vo()||(E.referrerPolicy="strict-origin-when-cross-origin"),i.emulatorConfig&&Jn(i.emulatorConfig.host)&&(E.credentials="include"),es.fetch()(await ns(i,i.config.apiHost,n,I),E)})}async function ts(i,e,n){i._canInitEmulator=!1;const r={...Ya,...e};try{const a=new tc(i),l=await Promise.race([n(),a.promise]);a.clearNetworkTimeout();const h=await l.json();if("needConfirmation"in h)throw jt(i,"account-exists-with-different-credential",h);if(l.ok&&!("errorMessage"in h))return h;{const I=l.ok?h.errorMessage:h.error.message,[v,E]=I.split(" : ");if(v==="FEDERATED_USER_ID_ALREADY_LINKED")throw jt(i,"credential-already-in-use",h);if(v==="EMAIL_EXISTS")throw jt(i,"email-already-in-use",h);if(v==="USER_DISABLED")throw jt(i,"user-disabled",h);const C=r[v]||v.toLowerCase().replace(/[_\s]+/g,"-");if(E)throw nn(i,C,E);J(i,C)}}catch(a){if(a instanceof Se)throw a;J(i,"network-request-failed",{message:String(a)})}}async function rn(i,e,n,r,a={}){const l=await oe(i,e,n,r,a);return"mfaPendingCredential"in l&&J(i,"multi-factor-auth-required",{_serverResponse:l}),l}async function ns(i,e,n,r){const a=`${e}${n}?${r}`,l=i,h=l.config.emulator?Qn(i.config,a):`${i.config.apiScheme}://${a}`;return Qa.includes(n)&&(await l._persistenceManagerAvailable,l._getPersistenceType()==="COOKIE")?l._getPersistence()._getFinalTarget(h).toString():h}function ec(i){switch(i){case"ENFORCE":return"ENFORCE";case"AUDIT":return"AUDIT";case"OFF":return"OFF";default:return"ENFORCEMENT_STATE_UNSPECIFIED"}}class tc{clearNetworkTimeout(){clearTimeout(this.timer)}constructor(e){this.auth=e,this.timer=null,this.promise=new Promise((n,r)=>{this.timer=setTimeout(()=>r(q(this.auth,"network-request-failed")),Za.get())})}}function jt(i,e,n){const r={appName:i.name};n.email&&(r.email=n.email),n.phoneNumber&&(r.phoneNumber=n.phoneNumber);const a=q(i,e,r);return a.customData._tokenResponse=n,a}function yr(i){return i!==void 0&&i.enterprise!==void 0}class nc{constructor(e){if(this.siteKey="",this.recaptchaEnforcementState=[],e.recaptchaKey===void 0)throw new Error("recaptchaKey undefined");this.siteKey=e.recaptchaKey.split("/")[3],this.recaptchaEnforcementState=e.recaptchaEnforcementState}getProviderEnforcementState(e){if(!this.recaptchaEnforcementState||this.recaptchaEnforcementState.length===0)return null;for(const n of this.recaptchaEnforcementState)if(n.provider&&n.provider===e)return ec(n.enforcementState);return null}isProviderEnabled(e){return this.getProviderEnforcementState(e)==="ENFORCE"||this.getProviderEnforcementState(e)==="AUDIT"}isAnyProviderEnabled(){return this.isProviderEnabled("EMAIL_PASSWORD_PROVIDER")||this.isProviderEnabled("PHONE_PROVIDER")}}async function ic(i,e){return oe(i,"GET","/v2/recaptchaConfig",Ae(i,e))}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */async function rc(i,e){return oe(i,"POST","/v1/accounts:delete",e)}async function Xt(i,e){return oe(i,"POST","/v1/accounts:lookup",e)}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function ft(i){if(i)try{const e=new Date(Number(i));if(!isNaN(e.getTime()))return e.toUTCString()}catch{}}async function sc(i,e=!1){const n=z(i),r=await n.getIdToken(e),a=Zn(r);b(a&&a.exp&&a.auth_time&&a.iat,n.auth,"internal-error");const l=typeof a.firebase=="object"?a.firebase:void 0,h=l==null?void 0:l.sign_in_provider;return{claims:a,token:r,authTime:ft(jn(a.auth_time)),issuedAtTime:ft(jn(a.iat)),expirationTime:ft(jn(a.exp)),signInProvider:h||null,signInSecondFactor:(l==null?void 0:l.sign_in_second_factor)||null}}function jn(i){return Number(i)*1e3}function Zn(i){const[e,n,r]=i.split(".");if(e===void 0||n===void 0||r===void 0)return $t("JWT malformed, contained fewer than 3 sections"),null;try{const a=jr(n);return a?JSON.parse(a):($t("Failed to decode base64 JWT payload"),null)}catch(a){return $t("Caught error parsing JWT payload as JSON",a==null?void 0:a.toString()),null}}function _r(i){const e=Zn(i);return b(e,"internal-error"),b(typeof e.exp<"u","internal-error"),b(typeof e.iat<"u","internal-error"),Number(e.exp)-Number(e.iat)}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */async function yt(i,e,n=!1){if(n)return e;try{return await e}catch(r){throw is(r)&&i.auth.currentUser===i&&await i.auth.signOut(),r}}function is(i){return i instanceof Se?i.code==="auth/user-disabled"||i.code==="auth/user-token-expired":!1}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class oc{constructor(e){this.user=e,this.isRunning=!1,this.timerId=null,this.errorBackoff=3e4}_start(){this.isRunning||(this.isRunning=!0,this.schedule())}_stop(){this.isRunning&&(this.isRunning=!1,this.timerId!==null&&clearTimeout(this.timerId))}getInterval(e){if(e){const n=this.errorBackoff;return this.errorBackoff=Math.min(this.errorBackoff*2,96e4),n}else{this.errorBackoff=3e4;const r=(this.user.stsTokenManager.expirationTime??0)-Date.now()-3e5;return Math.max(0,r)}}schedule(e=!1){if(!this.isRunning)return;const n=this.getInterval(e);this.timerId=setTimeout(async()=>{await this.iteration()},n)}async iteration(){try{await this.user.getIdToken(!0)}catch(e){(e==null?void 0:e.code)==="auth/network-request-failed"&&this.schedule(!0);return}this.schedule()}}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class Kn{constructor(e,n){this.createdAt=e,this.lastLoginAt=n,this._initializeTime()}_initializeTime(){this.lastSignInTime=ft(this.lastLoginAt),this.creationTime=ft(this.createdAt)}_copy(e){this.createdAt=e.createdAt,this.lastLoginAt=e.lastLoginAt,this._initializeTime()}toJSON(){return{createdAt:this.createdAt,lastLoginAt:this.lastLoginAt}}}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */async function Yt(i){var S;const e=i.auth,n=await i.getIdToken(),r=await yt(i,Xt(e,{idToken:n}));b(r==null?void 0:r.users.length,e,"internal-error");const a=r.users[0];i._notifyReloadListener(a);const l=(S=a.providerUserInfo)!=null&&S.length?rs(a.providerUserInfo):[],h=cc(i.providerData,l),I=i.isAnonymous,v=!(i.email&&a.passwordHash)&&!(h!=null&&h.length),E=I?v:!1,C={uid:a.localId,displayName:a.displayName||null,photoURL:a.photoUrl||null,email:a.email||null,emailVerified:a.emailVerified||!1,phoneNumber:a.phoneNumber||null,tenantId:a.tenantId||null,providerData:h,metadata:new Kn(a.createdAt,a.lastLoginAt),isAnonymous:E};Object.assign(i,C)}async function ac(i){const e=z(i);await Yt(e),await e.auth._persistUserIfCurrent(e),e.auth._notifyListenersIfCurrent(e)}function cc(i,e){return[...i.filter(r=>!e.some(a=>a.providerId===r.providerId)),...e]}function rs(i){return i.map(({providerId:e,...n})=>({providerId:e,uid:n.rawId||"",displayName:n.displayName||null,email:n.email||null,phoneNumber:n.phoneNumber||null,photoURL:n.photoUrl||null}))}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */async function hc(i,e){const n=await ts(i,{},async()=>{const r=It({grant_type:"refresh_token",refresh_token:e}).slice(1),{tokenApiHost:a,apiKey:l}=i.config,h=await ns(i,a,"/v1/token",`key=${l}`),I=await i._getAdditionalHeaders();I["Content-Type"]="application/x-www-form-urlencoded";const v={method:"POST",headers:I,body:r};return i.emulatorConfig&&Jn(i.emulatorConfig.host)&&(v.credentials="include"),es.fetch()(h,v)});return{accessToken:n.access_token,expiresIn:n.expires_in,refreshToken:n.refresh_token}}async function lc(i,e){return oe(i,"POST","/v2/accounts:revokeToken",Ae(i,e))}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class Ve{constructor(){this.refreshToken=null,this.accessToken=null,this.expirationTime=null}get isExpired(){return!this.expirationTime||Date.now()>this.expirationTime-3e5}updateFromServerResponse(e){b(e.idToken,"internal-error"),b(typeof e.idToken<"u","internal-error"),b(typeof e.refreshToken<"u","internal-error");const n="expiresIn"in e&&typeof e.expiresIn<"u"?Number(e.expiresIn):_r(e.idToken);this.updateTokensAndExpiration(e.idToken,e.refreshToken,n)}updateFromIdToken(e){b(e.length!==0,"internal-error");const n=_r(e);this.updateTokensAndExpiration(e,null,n)}async getToken(e,n=!1){return!n&&this.accessToken&&!this.isExpired?this.accessToken:(b(this.refreshToken,e,"user-token-expired"),this.refreshToken?(await this.refresh(e,this.refreshToken),this.accessToken):null)}clearRefreshToken(){this.refreshToken=null}async refresh(e,n){const{accessToken:r,refreshToken:a,expiresIn:l}=await hc(e,n);this.updateTokensAndExpiration(r,a,Number(l))}updateTokensAndExpiration(e,n,r){this.refreshToken=n||null,this.accessToken=e||null,this.expirationTime=Date.now()+r*1e3}static fromJSON(e,n){const{refreshToken:r,accessToken:a,expirationTime:l}=n,h=new Ve;return r&&(b(typeof r=="string","internal-error",{appName:e}),h.refreshToken=r),a&&(b(typeof a=="string","internal-error",{appName:e}),h.accessToken=a),l&&(b(typeof l=="number","internal-error",{appName:e}),h.expirationTime=l),h}toJSON(){return{refreshToken:this.refreshToken,accessToken:this.accessToken,expirationTime:this.expirationTime}}_assign(e){this.accessToken=e.accessToken,this.refreshToken=e.refreshToken,this.expirationTime=e.expirationTime}_clone(){return Object.assign(new Ve,this.toJSON())}_performRefresh(){return ne("not implemented")}}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function me(i,e){b(typeof i=="string"||typeof i>"u","internal-error",{appName:e})}class X{constructor({uid:e,auth:n,stsTokenManager:r,...a}){this.providerId="firebase",this.proactiveRefresh=new oc(this),this.reloadUserInfo=null,this.reloadListener=null,this.uid=e,this.auth=n,this.stsTokenManager=r,this.accessToken=r.accessToken,this.displayName=a.displayName||null,this.email=a.email||null,this.emailVerified=a.emailVerified||!1,this.phoneNumber=a.phoneNumber||null,this.photoURL=a.photoURL||null,this.isAnonymous=a.isAnonymous||!1,this.tenantId=a.tenantId||null,this.providerData=a.providerData?[...a.providerData]:[],this.metadata=new Kn(a.createdAt||void 0,a.lastLoginAt||void 0)}async getIdToken(e){const n=await yt(this,this.stsTokenManager.getToken(this.auth,e));return b(n,this.auth,"internal-error"),this.accessToken!==n&&(this.accessToken=n,await this.auth._persistUserIfCurrent(this),this.auth._notifyListenersIfCurrent(this)),n}getIdTokenResult(e){return sc(this,e)}reload(){return ac(this)}_assign(e){this!==e&&(b(this.uid===e.uid,this.auth,"internal-error"),this.displayName=e.displayName,this.photoURL=e.photoURL,this.email=e.email,this.emailVerified=e.emailVerified,this.phoneNumber=e.phoneNumber,this.isAnonymous=e.isAnonymous,this.tenantId=e.tenantId,this.providerData=e.providerData.map(n=>({...n})),this.metadata._copy(e.metadata),this.stsTokenManager._assign(e.stsTokenManager))}_clone(e){const n=new X({...this,auth:e,stsTokenManager:this.stsTokenManager._clone()});return n.metadata._copy(this.metadata),n}_onReload(e){b(!this.reloadListener,this.auth,"internal-error"),this.reloadListener=e,this.reloadUserInfo&&(this._notifyReloadListener(this.reloadUserInfo),this.reloadUserInfo=null)}_notifyReloadListener(e){this.reloadListener?this.reloadListener(e):this.reloadUserInfo=e}_startProactiveRefresh(){this.proactiveRefresh._start()}_stopProactiveRefresh(){this.proactiveRefresh._stop()}async _updateTokensIfNecessary(e,n=!1){let r=!1;e.idToken&&e.idToken!==this.stsTokenManager.accessToken&&(this.stsTokenManager.updateFromServerResponse(e),r=!0),n&&await Yt(this),await this.auth._persistUserIfCurrent(this),r&&this.auth._notifyListenersIfCurrent(this)}async delete(){if(K(this.auth.app))return Promise.reject(be(this.auth));const e=await this.getIdToken();return await yt(this,rc(this.auth,{idToken:e})),this.stsTokenManager.clearRefreshToken(),this.auth.signOut()}toJSON(){return{uid:this.uid,email:this.email||void 0,emailVerified:this.emailVerified,displayName:this.displayName||void 0,isAnonymous:this.isAnonymous,photoURL:this.photoURL||void 0,phoneNumber:this.phoneNumber||void 0,tenantId:this.tenantId||void 0,providerData:this.providerData.map(e=>({...e})),stsTokenManager:this.stsTokenManager.toJSON(),_redirectEventId:this._redirectEventId,...this.metadata.toJSON(),apiKey:this.auth.config.apiKey,appName:this.auth.name}}get refreshToken(){return this.stsTokenManager.refreshToken||""}static _fromJSON(e,n){const r=n.displayName??void 0,a=n.email??void 0,l=n.phoneNumber??void 0,h=n.photoURL??void 0,I=n.tenantId??void 0,v=n._redirectEventId??void 0,E=n.createdAt??void 0,C=n.lastLoginAt??void 0,{uid:S,emailVerified:P,isAnonymous:N,providerData:D,stsTokenManager:U}=n;b(S&&U,e,"internal-error");const M=Ve.fromJSON(this.name,U);b(typeof S=="string",e,"internal-error"),me(r,e.name),me(a,e.name),b(typeof P=="boolean",e,"internal-error"),b(typeof N=="boolean",e,"internal-error"),me(l,e.name),me(h,e.name),me(I,e.name),me(v,e.name),me(E,e.name),me(C,e.name);const Y=new X({uid:S,auth:e,email:a,emailVerified:P,displayName:r,isAnonymous:N,photoURL:h,phoneNumber:l,tenantId:I,stsTokenManager:M,createdAt:E,lastLoginAt:C});return D&&Array.isArray(D)&&(Y.providerData=D.map(ae=>({...ae}))),v&&(Y._redirectEventId=v),Y}static async _fromIdTokenResponse(e,n,r=!1){const a=new Ve;a.updateFromServerResponse(n);const l=new X({uid:n.localId,auth:e,stsTokenManager:a,isAnonymous:r});return await Yt(l),l}static async _fromGetAccountInfoResponse(e,n,r){const a=n.users[0];b(a.localId!==void 0,"internal-error");const l=a.providerUserInfo!==void 0?rs(a.providerUserInfo):[],h=!(a.email&&a.passwordHash)&&!(l!=null&&l.length),I=new Ve;I.updateFromIdToken(r);const v=new X({uid:a.localId,auth:e,stsTokenManager:I,isAnonymous:h}),E={uid:a.localId,displayName:a.displayName||null,photoURL:a.photoUrl||null,email:a.email||null,emailVerified:a.emailVerified||!1,phoneNumber:a.phoneNumber||null,tenantId:a.tenantId||null,providerData:l,metadata:new Kn(a.createdAt,a.lastLoginAt),isAnonymous:!(a.email&&a.passwordHash)&&!(l!=null&&l.length)};return Object.assign(v,E),v}}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const wr=new Map;function ie(i){se(i instanceof Function,"Expected a class definition");let e=wr.get(i);return e?(se(e instanceof i,"Instance stored in cache mismatched with class"),e):(e=new i,wr.set(i,e),e)}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class ss{constructor(){this.type="NONE",this.storage={}}async _isAvailable(){return!0}async _set(e,n){this.storage[e]=n}async _get(e){const n=this.storage[e];return n===void 0?null:n}async _remove(e){delete this.storage[e]}_addListener(e,n){}_removeListener(e,n){}}ss.type="NONE";const Ir=ss;/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function Wt(i,e,n){return`firebase:${i}:${e}:${n}`}class Le{constructor(e,n,r){this.persistence=e,this.auth=n,this.userKey=r;const{config:a,name:l}=this.auth;this.fullUserKey=Wt(this.userKey,a.apiKey,l),this.fullPersistenceKey=Wt("persistence",a.apiKey,l),this.boundEventHandler=n._onStorageEvent.bind(n);try{this.persistence._addListener(this.fullUserKey,this.boundEventHandler)}catch{}}setCurrentUser(e){return this.persistence._set(this.fullUserKey,e.toJSON())}async getCurrentUser(){const e=await this.persistence._get(this.fullUserKey);if(!e)return null;if(typeof e=="string"){const n=await Xt(this.auth,{idToken:e}).catch(()=>{});return n?X._fromGetAccountInfoResponse(this.auth,n,e):null}return X._fromJSON(this.auth,e)}removeCurrentUser(){return this.persistence._remove(this.fullUserKey)}savePersistenceForRedirect(){return this.persistence._set(this.fullPersistenceKey,this.persistence.type)}async setPersistence(e){if(this.persistence===e)return;const n=await this.getCurrentUser();if(await this.removeCurrentUser(),this.persistence=e,n)return this.setCurrentUser(n)}delete(){try{this.persistence._removeListener(this.fullUserKey,this.boundEventHandler)}catch{}}static async create(e,n,r="authUser"){if(!n.length)return new Le(ie(Ir),e,r);const a=Wt(r,e.config.apiKey,e.name);let l=null,h=null;const I=new Set;for(const P of n){let N=null;try{N=await P._get(a)}catch{I.add(P);continue}try{if(N){let D;if(typeof N=="string"){const U=await Xt(e,{idToken:N}).catch(()=>{});if(!U)break;D=await X._fromGetAccountInfoResponse(e,U,N)}else D=X._fromJSON(e,N);l=D,h=P;break}}catch{}}const v=(await Promise.all(n.map(async P=>{try{if(await P._isAvailable())return P;P._lastProbeTimedOut&&I.add(P)}catch{return}}))).filter(P=>P);let E=v[0]||ie(Ir),C=null;h&&l&&(h!==E&&(C=l),E=h);const S=v.filter(P=>P._shouldAllowMigration);return!E._shouldAllowMigration||!S.length?new Le(E,e,r):(E=S[0],C&&await E._set(a,C.toJSON()),await Promise.all(n.map(async P=>{if(P!==E&&!I.has(P))try{await P._remove(a)}catch{}})),new Le(E,e,r))}}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function vr(i){const e=i.toLowerCase();if(e.includes("opera/")||e.includes("opr/")||e.includes("opios/"))return"Opera";if(hs(e))return"IEMobile";if(e.includes("msie")||e.includes("trident/"))return"IE";if(e.includes("edge/"))return"Edge";if(os(e))return"Firefox";if(e.includes("silk/"))return"Silk";if(us(e))return"Blackberry";if(fs(e))return"Webos";if(as(e))return"Safari";if((e.includes("chrome/")||cs(e))&&!e.includes("edge/"))return"Chrome";if(ls(e))return"Android";{const n=/([a-zA-Z\d\.]+)\/[a-zA-Z\d\.]*$/,r=i.match(n);if((r==null?void 0:r.length)===2)return r[1]}return"Other"}function os(i=V()){return/firefox\//i.test(i)}function as(i=V()){const e=i.toLowerCase();return e.includes("safari/")&&!e.includes("chrome/")&&!e.includes("crios/")&&!e.includes("android")}function cs(i=V()){return/crios\//i.test(i)}function hs(i=V()){return/iemobile/i.test(i)}function ls(i=V()){return/android/i.test(i)}function us(i=V()){return/blackberry/i.test(i)}function fs(i=V()){return/webos/i.test(i)}function ei(i=V()){return/iphone|ipad|ipod/i.test(i)||/macintosh/i.test(i)&&/mobile/i.test(i)}function uc(i=V()){var e;return ei(i)&&!!((e=window.navigator)!=null&&e.standalone)}function fc(){return bo()&&document.documentMode===10}function ds(i=V()){return ei(i)||ls(i)||fs(i)||us(i)||/windows phone/i.test(i)||hs(i)}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function ps(i,e=[]){let n;switch(i){case"Browser":n=vr(V());break;case"Worker":n=`${vr(V())}-${i}`;break;default:n=i}const r=e.length?e.join(","):"FirebaseCore-web";return`${n}/JsCore/${vt}/${r}`}/**
 * @license
 * Copyright 2022 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class dc{constructor(e){this.auth=e,this.queue=[]}pushCallback(e,n){const r=l=>new Promise((h,I)=>{try{const v=e(l);h(v)}catch(v){I(v)}});r.onAbort=n,this.queue.push(r);const a=this.queue.length-1;return()=>{this.queue[a]=()=>Promise.resolve()}}async runMiddleware(e){if(this.auth.currentUser===e)return;const n=[];try{for(const r of this.queue)await r(e),r.onAbort&&n.push(r.onAbort)}catch(r){n.reverse();for(const a of n)try{a()}catch{}throw this.auth._errorFactory.create("login-blocked",{originalMessage:r==null?void 0:r.message})}}}/**
 * @license
 * Copyright 2023 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */async function pc(i,e={}){return oe(i,"GET","/v2/passwordPolicy",Ae(i,e))}/**
 * @license
 * Copyright 2023 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const gc=6;class mc{constructor(e){var r;const n=e.customStrengthOptions;this.customStrengthOptions={},this.customStrengthOptions.minPasswordLength=n.minPasswordLength??gc,n.maxPasswordLength&&(this.customStrengthOptions.maxPasswordLength=n.maxPasswordLength),n.containsLowercaseCharacter!==void 0&&(this.customStrengthOptions.containsLowercaseLetter=n.containsLowercaseCharacter),n.containsUppercaseCharacter!==void 0&&(this.customStrengthOptions.containsUppercaseLetter=n.containsUppercaseCharacter),n.containsNumericCharacter!==void 0&&(this.customStrengthOptions.containsNumericCharacter=n.containsNumericCharacter),n.containsNonAlphanumericCharacter!==void 0&&(this.customStrengthOptions.containsNonAlphanumericCharacter=n.containsNonAlphanumericCharacter),this.enforcementState=e.enforcementState,this.enforcementState==="ENFORCEMENT_STATE_UNSPECIFIED"&&(this.enforcementState="OFF"),this.allowedNonAlphanumericCharacters=((r=e.allowedNonAlphanumericCharacters)==null?void 0:r.join(""))??"",this.forceUpgradeOnSignin=e.forceUpgradeOnSignin??!1,this.schemaVersion=e.schemaVersion}validatePassword(e){const n={isValid:!0,passwordPolicy:this};return this.validatePasswordLengthOptions(e,n),this.validatePasswordCharacterOptions(e,n),n.isValid&&(n.isValid=n.meetsMinPasswordLength??!0),n.isValid&&(n.isValid=n.meetsMaxPasswordLength??!0),n.isValid&&(n.isValid=n.containsLowercaseLetter??!0),n.isValid&&(n.isValid=n.containsUppercaseLetter??!0),n.isValid&&(n.isValid=n.containsNumericCharacter??!0),n.isValid&&(n.isValid=n.containsNonAlphanumericCharacter??!0),n}validatePasswordLengthOptions(e,n){const r=this.customStrengthOptions.minPasswordLength,a=this.customStrengthOptions.maxPasswordLength;r&&(n.meetsMinPasswordLength=e.length>=r),a&&(n.meetsMaxPasswordLength=e.length<=a)}validatePasswordCharacterOptions(e,n){this.updatePasswordCharacterOptionsStatuses(n,!1,!1,!1,!1);let r;for(let a=0;a<e.length;a++)r=e.charAt(a),this.updatePasswordCharacterOptionsStatuses(n,r>="a"&&r<="z",r>="A"&&r<="Z",r>="0"&&r<="9",this.allowedNonAlphanumericCharacters.includes(r))}updatePasswordCharacterOptionsStatuses(e,n,r,a,l){this.customStrengthOptions.containsLowercaseLetter&&(e.containsLowercaseLetter||(e.containsLowercaseLetter=n)),this.customStrengthOptions.containsUppercaseLetter&&(e.containsUppercaseLetter||(e.containsUppercaseLetter=r)),this.customStrengthOptions.containsNumericCharacter&&(e.containsNumericCharacter||(e.containsNumericCharacter=a)),this.customStrengthOptions.containsNonAlphanumericCharacter&&(e.containsNonAlphanumericCharacter||(e.containsNonAlphanumericCharacter=l))}}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class yc{constructor(e,n,r,a){this.app=e,this.heartbeatServiceProvider=n,this.appCheckServiceProvider=r,this.config=a,this.currentUser=null,this.emulatorConfig=null,this.operations=Promise.resolve(),this.authStateSubscription=new Er(this),this.idTokenSubscription=new Er(this),this.beforeStateQueue=new dc(this),this.redirectUser=null,this.isProactiveRefreshEnabled=!1,this.EXPECTED_PASSWORD_POLICY_SCHEMA_VERSION=1,this._canInitEmulator=!0,this._isInitialized=!1,this._deleted=!1,this._initializationPromise=null,this._popupRedirectResolver=null,this._errorFactory=Qr,this._agentRecaptchaConfig=null,this._tenantRecaptchaConfigs={},this._projectPasswordPolicy=null,this._tenantPasswordPolicies={},this._resolvePersistenceManagerAvailable=void 0,this.lastNotifiedUid=void 0,this.languageCode=null,this.tenantId=null,this.settings={appVerificationDisabledForTesting:!1},this.frameworks=[],this.name=e.name,this.clientVersion=a.sdkClientVersion,this._persistenceManagerAvailable=new Promise(l=>this._resolvePersistenceManagerAvailable=l)}_initializeWithPersistence(e,n){return n&&(this._popupRedirectResolver=ie(n)),this._initializationPromise=this.queue(async()=>{var r,a,l;if(!this._deleted){try{this.persistenceManager=await Le.create(this,e)}catch(h){Vt(`Failed to initialize persistence: ${h}`),this.persistenceManager=await Le.create(this,[])}finally{(r=this._resolvePersistenceManagerAvailable)==null||r.call(this)}if(!this._deleted){if((a=this._popupRedirectResolver)!=null&&a._shouldInitProactively)try{await this._popupRedirectResolver._initialize(this)}catch{}try{await this.initializeCurrentUser(n)}catch(h){Vt(`Failed to initialize current user: ${h}`)}this.lastNotifiedUid=((l=this.currentUser)==null?void 0:l.uid)||null,!this._deleted&&(this._isInitialized=!0)}}}),this._initializationPromise}async _onStorageEvent(){if(this._deleted)return;const e=await this.assertedPersistence.getCurrentUser();if(!(!this.currentUser&&!e)){if(this.currentUser&&e&&this.currentUser.uid===e.uid){this._currentUser._assign(e),await this.currentUser.getIdToken();return}await this._updateCurrentUser(e,!0)}}async initializeCurrentUserFromIdToken(e){try{const n=await Xt(this,{idToken:e}),r=await X._fromGetAccountInfoResponse(this,n,e);await this.directlySetCurrentUser(r)}catch(n){console.warn("FirebaseServerApp could not login user with provided authIdToken: ",n),await this.directlySetCurrentUser(null)}}async initializeCurrentUser(e){var l;if(K(this.app)){const h=this.app.settings.authIdToken;return h?new Promise(I=>{setTimeout(()=>this.initializeCurrentUserFromIdToken(h).then(I,I))}):this.directlySetCurrentUser(null)}const n=await this.assertedPersistence.getCurrentUser();let r=n,a=!1;if(e&&this.config.authDomain){await this.getOrInitRedirectPersistenceManager();const h=(l=this.redirectUser)==null?void 0:l._redirectEventId,I=r==null?void 0:r._redirectEventId,v=await this.tryRedirectSignIn(e);(!h||h===I)&&(v!=null&&v.user)&&(r=v.user,a=!0)}if(!r)return this.directlySetCurrentUser(null);if(!r._redirectEventId){if(a)try{await this.beforeStateQueue.runMiddleware(r)}catch(h){r=n,this._popupRedirectResolver._overrideRedirectResult(this,()=>Promise.reject(h))}return r?this.reloadAndSetCurrentUserOrClear(r):this.directlySetCurrentUser(null)}return b(this._popupRedirectResolver,this,"argument-error"),await this.getOrInitRedirectPersistenceManager(),this.redirectUser&&this.redirectUser._redirectEventId===r._redirectEventId?this.directlySetCurrentUser(r):this.reloadAndSetCurrentUserOrClear(r)}async tryRedirectSignIn(e){let n=null;try{n=await this._popupRedirectResolver._completeRedirectFn(this,e,!0)}catch{await this._setRedirectUser(null)}return n}async reloadAndSetCurrentUserOrClear(e){try{await Yt(e)}catch(n){if(is(n))return this.directlySetCurrentUser(null)}return this.directlySetCurrentUser(e)}useDeviceLanguage(){this.languageCode=Xa()}async _delete(){this._deleted=!0}async updateCurrentUser(e){if(K(this.app))return Promise.reject(be(this));const n=e?z(e):null;return n&&b(n.auth.config.apiKey===this.config.apiKey,this,"invalid-user-token"),this._updateCurrentUser(n&&n._clone(this))}async _updateCurrentUser(e,n=!1){if(!this._deleted)return e&&b(this.tenantId===e.tenantId,this,"tenant-id-mismatch"),n||await this.beforeStateQueue.runMiddleware(e),this.queue(async()=>{await this.directlySetCurrentUser(e),this.notifyAuthListeners()})}async signOut(){return K(this.app)?Promise.reject(be(this)):(await this.beforeStateQueue.runMiddleware(null),(this.redirectPersistenceManager||this._popupRedirectResolver)&&await this._setRedirectUser(null),this._updateCurrentUser(null,!0))}setPersistence(e){return K(this.app)?Promise.reject(be(this)):this.queue(async()=>{await this.assertedPersistence.setPersistence(ie(e))})}_getRecaptchaConfig(){return this.tenantId==null?this._agentRecaptchaConfig:this._tenantRecaptchaConfigs[this.tenantId]}async validatePassword(e){this._getPasswordPolicyInternal()||await this._updatePasswordPolicy();const n=this._getPasswordPolicyInternal();return n.schemaVersion!==this.EXPECTED_PASSWORD_POLICY_SCHEMA_VERSION?Promise.reject(this._errorFactory.create("unsupported-password-policy-schema-version",{})):n.validatePassword(e)}_getPasswordPolicyInternal(){return this.tenantId===null?this._projectPasswordPolicy:this._tenantPasswordPolicies[this.tenantId]}async _updatePasswordPolicy(){const e=await pc(this),n=new mc(e);this.tenantId===null?this._projectPasswordPolicy=n:this._tenantPasswordPolicies[this.tenantId]=n}_getPersistenceType(){return this.assertedPersistence.persistence.type}_getPersistence(){return this.assertedPersistence.persistence}_updateErrorMap(e){this._errorFactory=new wt("auth","Firebase",e())}onAuthStateChanged(e,n,r){return this.registerStateListener(this.authStateSubscription,e,n,r)}beforeAuthStateChanged(e,n){return this.beforeStateQueue.pushCallback(e,n)}onIdTokenChanged(e,n,r){return this.registerStateListener(this.idTokenSubscription,e,n,r)}authStateReady(){return new Promise((e,n)=>{if(this.currentUser)e();else{const r=this.onAuthStateChanged(()=>{r(),e()},n)}})}async revokeAccessToken(e){if(this.currentUser){const n=await this.currentUser.getIdToken(),r={providerId:"apple.com",tokenType:"ACCESS_TOKEN",token:e,idToken:n};this.tenantId!=null&&(r.tenantId=this.tenantId),await lc(this,r)}}toJSON(){var e;return{apiKey:this.config.apiKey,authDomain:this.config.authDomain,appName:this.name,currentUser:(e=this._currentUser)==null?void 0:e.toJSON()}}async _setRedirectUser(e,n){const r=await this.getOrInitRedirectPersistenceManager(n);return e===null?r.removeCurrentUser():r.setCurrentUser(e)}async getOrInitRedirectPersistenceManager(e){if(!this.redirectPersistenceManager){const n=e&&ie(e)||this._popupRedirectResolver;b(n,this,"argument-error"),this.redirectPersistenceManager=await Le.create(this,[ie(n._redirectPersistence)],"redirectUser"),this.redirectUser=await this.redirectPersistenceManager.getCurrentUser()}return this.redirectPersistenceManager}async _redirectUserForId(e){var n,r;return this._isInitialized&&await this.queue(async()=>{}),((n=this._currentUser)==null?void 0:n._redirectEventId)===e?this._currentUser:((r=this.redirectUser)==null?void 0:r._redirectEventId)===e?this.redirectUser:null}async _persistUserIfCurrent(e){if(e===this.currentUser)return this.queue(async()=>this.directlySetCurrentUser(e))}_notifyListenersIfCurrent(e){e===this.currentUser&&this.notifyAuthListeners()}_key(){return`${this.config.authDomain}:${this.config.apiKey}:${this.name}`}_startProactiveRefresh(){this.isProactiveRefreshEnabled=!0,this.currentUser&&this._currentUser._startProactiveRefresh()}_stopProactiveRefresh(){this.isProactiveRefreshEnabled=!1,this.currentUser&&this._currentUser._stopProactiveRefresh()}get _currentUser(){return this.currentUser}notifyAuthListeners(){var n;if(!this._isInitialized)return;this.idTokenSubscription.next(this.currentUser);const e=((n=this.currentUser)==null?void 0:n.uid)??null;this.lastNotifiedUid!==e&&(this.lastNotifiedUid=e,this.authStateSubscription.next(this.currentUser))}registerStateListener(e,n,r,a){if(this._deleted)return()=>{};const l=typeof n=="function"?n:n.next.bind(n);let h=!1;const I=this._isInitialized?Promise.resolve():this._initializationPromise;if(b(I,this,"internal-error"),I.then(()=>{h||l(this.currentUser)}).catch(v=>{if(!h)if(typeof n!="function"&&n.error)n.error(v);else if(r)r(v);else throw v}),typeof n=="function"){const v=e.addObserver(n,r,a);return()=>{h=!0,v()}}else{const v=e.addObserver(n);return()=>{h=!0,v()}}}async directlySetCurrentUser(e){if(this.currentUser&&this.currentUser!==e&&this._currentUser._stopProactiveRefresh(),e&&this.isProactiveRefreshEnabled&&e._startProactiveRefresh(),this.currentUser=e,this.persistenceManager)try{e?await this.persistenceManager.setCurrentUser(e):await this.persistenceManager.removeCurrentUser()}catch(n){const r=(n==null?void 0:n.message)||String(n),a=nn(this,"internal-error",`An internal AuthError has occurred: ${r}`);throw a.customData={originalError:n},a}}queue(e){return this.operations=this.operations.then(e,e),this.operations}get assertedPersistence(){return b(this.persistenceManager,this,"internal-error"),this.persistenceManager}_logFramework(e){!e||this.frameworks.includes(e)||(this.frameworks.push(e),this.frameworks.sort(),this.clientVersion=ps(this.config.clientPlatform,this._getFrameworks()))}_getFrameworks(){return this.frameworks}async _getAdditionalHeaders(){var a;const e={"X-Client-Version":this.clientVersion};this.app.options.appId&&(e["X-Firebase-gmpid"]=this.app.options.appId);const n=await((a=this.heartbeatServiceProvider.getImmediate({optional:!0}))==null?void 0:a.getHeartbeatsHeader());n&&(e["X-Firebase-Client"]=n);const r=await this._getAppCheckToken();return r&&(e["X-Firebase-AppCheck"]=r),e}async _getAppCheckToken(){var n;if(K(this.app)&&this.app.settings.appCheckToken)return this.app.settings.appCheckToken;const e=await((n=this.appCheckServiceProvider.getImmediate({optional:!0}))==null?void 0:n.getToken());return e!=null&&e.error&&Vt(`Error while retrieving App Check token: ${e.error}`),e==null?void 0:e.token}}function Ue(i){return z(i)}class Er{constructor(e){this.auth=e,this.observer=null,this.addObserver=ko(n=>this.observer=n)}get next(){return b(this.observer,this.auth,"internal-error"),this.observer.next.bind(this.observer)}}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */let sn={async loadJS(){throw new Error("Unable to load external scripts")},recaptchaV2Script:"",recaptchaEnterpriseScript:"",gapiScript:""};function _c(i){sn=i}function gs(i){return sn.loadJS(i)}function wc(){return sn.recaptchaEnterpriseScript}function Ic(){return sn.gapiScript}function vc(i){return`__${i}${Math.floor(Math.random()*1e6)}`}class Ec{constructor(){this.enterprise=new Tc}ready(e){e()}execute(e,n){return Promise.resolve("token")}render(e,n){return""}}class Tc{ready(e){e()}execute(e,n){return Promise.resolve("token")}render(e,n){return""}}/**
 * @license
 * Copyright 2022 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const bc="recaptcha-enterprise",ms="NO_RECAPTCHA",Tr="onFirebaseAuthREInstanceReady";class ye{constructor(e){this.type=bc,this.auth=Ue(e)}async verify(e="verify",n=!1){async function r(l){if(!n){if(l.tenantId==null&&l._agentRecaptchaConfig!=null)return l._agentRecaptchaConfig.siteKey;if(l.tenantId!=null&&l._tenantRecaptchaConfigs[l.tenantId]!==void 0)return l._tenantRecaptchaConfigs[l.tenantId].siteKey}return new Promise(async(h,I)=>{ic(l,{clientType:"CLIENT_TYPE_WEB",version:"RECAPTCHA_ENTERPRISE"}).then(v=>{if(v.recaptchaKey===void 0)I(new Error("recaptcha Enterprise site key undefined"));else{const E=new nc(v);return l.tenantId==null?l._agentRecaptchaConfig=E:l._tenantRecaptchaConfigs[l.tenantId]=E,h(E.siteKey)}}).catch(v=>{I(v)})})}function a(l,h,I){const v=window.grecaptcha;yr(v)?v.enterprise.ready(()=>{v.enterprise.execute(l,{action:e}).then(E=>{h(E)}).catch(()=>{h(ms)})}):I(Error("No reCAPTCHA enterprise script loaded."))}return this.auth.settings.appVerificationDisabledForTesting?new Ec().execute("siteKey",{action:"verify"}):new Promise((l,h)=>{r(this.auth).then(async I=>{if(!n&&yr(window.grecaptcha)&&ye.scriptInjectionDeferred)await ye.scriptInjectionDeferred.promise,a(I,l,h);else{if(typeof window>"u"){h(new Error("RecaptchaVerifier is only supported in browser"));return}let v=wc();v.length!==0&&(v+=I+`&onload=${Tr}`),ye.scriptInjectionDeferred=new Wr,window[Tr]=()=>{var E;(E=ye.scriptInjectionDeferred)==null||E.resolve()},gs(v).then(()=>{var E;return(E=ye.scriptInjectionDeferred)==null?void 0:E.promise}).then(()=>{a(I,l,h)}).catch(E=>{h(E)})}}).catch(I=>{h(I)})})}}ye.scriptInjectionDeferred=null;async function br(i,e,n,r=!1,a=!1){const l=new ye(i);let h;if(a)h=ms;else try{h=await l.verify(n)}catch{h=await l.verify(n,!0)}const I={...e};if(n==="mfaSmsEnrollment"||n==="mfaSmsSignIn"){if("phoneEnrollmentInfo"in I){const v=I.phoneEnrollmentInfo.phoneNumber,E=I.phoneEnrollmentInfo.recaptchaToken;Object.assign(I,{phoneEnrollmentInfo:{phoneNumber:v,recaptchaToken:E,captchaResponse:h,clientType:"CLIENT_TYPE_WEB",recaptchaVersion:"RECAPTCHA_ENTERPRISE"}})}else if("phoneSignInInfo"in I){const v=I.phoneSignInInfo.recaptchaToken;Object.assign(I,{phoneSignInInfo:{recaptchaToken:v,captchaResponse:h,clientType:"CLIENT_TYPE_WEB",recaptchaVersion:"RECAPTCHA_ENTERPRISE"}})}return I}return r?Object.assign(I,{captchaResp:h}):Object.assign(I,{captchaResponse:h}),Object.assign(I,{clientType:"CLIENT_TYPE_WEB"}),Object.assign(I,{recaptchaVersion:"RECAPTCHA_ENTERPRISE"}),I}async function qn(i,e,n,r,a){var l;if((l=i._getRecaptchaConfig())!=null&&l.isProviderEnabled("EMAIL_PASSWORD_PROVIDER")){const h=await br(i,e,n,n==="getOobCode");return r(i,h)}else return r(i,e).catch(async h=>{if(h.code==="auth/missing-recaptcha-token"){console.log(`${n} is protected by reCAPTCHA Enterprise for this project. Automatically triggering the reCAPTCHA flow and restarting the flow.`);const I=await br(i,e,n,n==="getOobCode");return r(i,I)}else return Promise.reject(h)})}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function Sc(i,e){const n=qr(i,"auth");if(n.isInitialized()){const a=n.getImmediate(),l=n.getOptions();if(We(l,e??{}))return a;J(a,"already-initialized")}return n.initialize({options:e})}function Ac(i,e){const n=(e==null?void 0:e.persistence)||[],r=(Array.isArray(n)?n:[n]).map(ie);e!=null&&e.errorMap&&i._updateErrorMap(e.errorMap),i._initializeWithPersistence(r,e==null?void 0:e.popupRedirectResolver)}function Cc(i,e,n){const r=Ue(i);b(/^https?:\/\//.test(e),r,"invalid-emulator-scheme");const a=!1,l=ys(e),{host:h,port:I}=Pc(e),v=I===null?"":`:${I}`,E={url:`${l}//${h}${v}/`},C=Object.freeze({host:h,port:I,protocol:l.replace(":",""),options:Object.freeze({disableWarnings:a})});if(!r._canInitEmulator){b(r.config.emulator&&r.emulatorConfig,r,"emulator-config-failed"),b(We(E,r.config.emulator)&&We(C,r.emulatorConfig),r,"emulator-config-failed");return}r.config.emulator=E,r.emulatorConfig=C,r.settings.appVerificationDisabledForTesting=!0,Jn(h)?No(`${l}//${h}${v}`):Rc()}function ys(i){const e=i.indexOf(":");return e<0?"":i.substr(0,e+1)}function Pc(i){const e=ys(i),n=/(\/\/)?([^?#/]+)/.exec(i.substr(e.length));if(!n)return{host:"",port:null};const r=n[2].split("@").pop()||"",a=/^(\[[^\]]+\])(:|$)/.exec(r);if(a){const l=a[1];return{host:l,port:Sr(r.substr(l.length+1))}}else{const[l,h]=r.split(":");return{host:l,port:Sr(h)}}}function Sr(i){if(!i)return null;const e=Number(i);return isNaN(e)?null:e}function Rc(){function i(){const e=document.createElement("p"),n=e.style;e.innerText="Running in emulator mode. Do not use with production credentials.",n.position="fixed",n.width="100%",n.backgroundColor="#ffffff",n.border=".1em solid #000000",n.color="#b50000",n.bottom="0px",n.left="0px",n.margin="0px",n.zIndex="10000",n.textAlign="center",e.classList.add("firebase-emulator-warning"),document.body.appendChild(e)}typeof console<"u"&&typeof console.info=="function"&&console.info("WARNING: You are using the Auth Emulator, which is intended for local testing only.  Do not use with production credentials."),typeof window<"u"&&typeof document<"u"&&(document.readyState==="loading"?window.addEventListener("DOMContentLoaded",i):i())}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class ti{constructor(e,n){this.providerId=e,this.signInMethod=n}toJSON(){return ne("not implemented")}_getIdTokenResponse(e){return ne("not implemented")}_linkToIdToken(e,n){return ne("not implemented")}_getReauthenticationResolver(e){return ne("not implemented")}}async function kc(i,e){return oe(i,"POST","/v1/accounts:signUp",e)}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */async function Oc(i,e){return rn(i,"POST","/v1/accounts:signInWithPassword",Ae(i,e))}async function Dc(i,e){return oe(i,"POST","/v1/accounts:sendOobCode",Ae(i,e))}async function Nc(i,e){return Dc(i,e)}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */async function Lc(i,e){return rn(i,"POST","/v1/accounts:signInWithEmailLink",Ae(i,e))}async function Mc(i,e){return rn(i,"POST","/v1/accounts:signInWithEmailLink",Ae(i,e))}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class _t extends ti{constructor(e,n,r,a=null){super("password",r),this._email=e,this._password=n,this._tenantId=a}static _fromEmailAndPassword(e,n){return new _t(e,n,"password")}static _fromEmailAndCode(e,n,r=null){return new _t(e,n,"emailLink",r)}toJSON(){return{email:this._email,password:this._password,signInMethod:this.signInMethod,tenantId:this._tenantId}}static fromJSON(e){const n=typeof e=="string"?JSON.parse(e):e;if(n!=null&&n.email&&(n!=null&&n.password)){if(n.signInMethod==="password")return this._fromEmailAndPassword(n.email,n.password);if(n.signInMethod==="emailLink")return this._fromEmailAndCode(n.email,n.password,n.tenantId)}return null}async _getIdTokenResponse(e){switch(this.signInMethod){case"password":const n={returnSecureToken:!0,email:this._email,password:this._password,clientType:"CLIENT_TYPE_WEB"};return qn(e,n,"signInWithPassword",Oc);case"emailLink":return Lc(e,{email:this._email,oobCode:this._password});default:J(e,"internal-error")}}async _linkToIdToken(e,n){switch(this.signInMethod){case"password":const r={idToken:n,returnSecureToken:!0,email:this._email,password:this._password,clientType:"CLIENT_TYPE_WEB"};return qn(e,r,"signUpPassword",kc);case"emailLink":return Mc(e,{idToken:n,email:this._email,oobCode:this._password});default:J(e,"internal-error")}}_getReauthenticationResolver(e){return this._getIdTokenResponse(e)}}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */async function $e(i,e){return rn(i,"POST","/v1/accounts:signInWithIdp",Ae(i,e))}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const Uc="http://localhost";class Me extends ti{constructor(){super(...arguments),this.pendingToken=null}static _fromParams(e){const n=new Me(e.providerId,e.signInMethod);return e.idToken||e.accessToken?(e.idToken&&(n.idToken=e.idToken),e.accessToken&&(n.accessToken=e.accessToken),e.nonce&&!e.pendingToken&&(n.nonce=e.nonce),e.pendingToken&&(n.pendingToken=e.pendingToken)):e.oauthToken&&e.oauthTokenSecret?(n.accessToken=e.oauthToken,n.secret=e.oauthTokenSecret):J("argument-error"),n}toJSON(){return{idToken:this.idToken,accessToken:this.accessToken,secret:this.secret,nonce:this.nonce,pendingToken:this.pendingToken,providerId:this.providerId,signInMethod:this.signInMethod}}static fromJSON(e){const n=typeof e=="string"?JSON.parse(e):e,{providerId:r,signInMethod:a,...l}=n;if(!r||!a)return null;const h=new Me(r,a);return h.idToken=l.idToken||void 0,h.accessToken=l.accessToken||void 0,h.secret=l.secret,h.nonce=l.nonce,h.pendingToken=l.pendingToken||null,h}_getIdTokenResponse(e){const n=this.buildRequest();return $e(e,n)}_linkToIdToken(e,n){const r=this.buildRequest();return r.idToken=n,$e(e,r)}_getReauthenticationResolver(e){const n=this.buildRequest();return n.autoCreate=!1,$e(e,n)}buildRequest(){const e={requestUri:Uc,returnSecureToken:!0};if(this.pendingToken)e.pendingToken=this.pendingToken;else{const n={};this.idToken&&(n.id_token=this.idToken),this.accessToken&&(n.access_token=this.accessToken),this.secret&&(n.oauth_token_secret=this.secret),n.providerId=this.providerId,this.nonce&&!this.pendingToken&&(n.nonce=this.nonce),e.postBody=It(n)}return e}}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function xc(i){switch(i){case"recoverEmail":return"RECOVER_EMAIL";case"resetPassword":return"PASSWORD_RESET";case"signIn":return"EMAIL_SIGNIN";case"verifyEmail":return"VERIFY_EMAIL";case"verifyAndChangeEmail":return"VERIFY_AND_CHANGE_EMAIL";case"revertSecondFactorAddition":return"REVERT_SECOND_FACTOR_ADDITION";default:return null}}function Fc(i){const e=lt(ut(i)).link,n=e?lt(ut(e)).deep_link_id:null,r=lt(ut(i)).deep_link_id;return(r?lt(ut(r)).link:null)||r||n||e||i}class on{constructor(e){const n=lt(ut(e)),r=n.apiKey??null,a=n.oobCode??null,l=xc(n.mode??null);b(r&&a&&l,"argument-error"),this.apiKey=r,this.operation=l,this.code=a,this.continueUrl=n.continueUrl??null,this.languageCode=n.lang??null,this.tenantId=n.tenantId??null}static parseLink(e){const n=Fc(e);try{return new on(n)}catch{return null}}}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class Ke{constructor(){this.providerId=Ke.PROVIDER_ID}static credential(e,n){return _t._fromEmailAndPassword(e,n)}static credentialWithLink(e,n){const r=on.parseLink(n);return b(r,"argument-error"),_t._fromEmailAndCode(e,r.code,r.tenantId)}}Ke.PROVIDER_ID="password";Ke.EMAIL_PASSWORD_SIGN_IN_METHOD="password";Ke.EMAIL_LINK_SIGN_IN_METHOD="emailLink";/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class an{constructor(e){this.providerId=e,this.defaultLanguageCode=null,this.customParameters={}}setDefaultLanguage(e){this.defaultLanguageCode=e}setCustomParameters(e){return this.customParameters=e,this}getCustomParameters(){return this.customParameters}}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class Tt extends an{constructor(){super(...arguments),this.scopes=[]}addScope(e){return this.scopes.includes(e)||this.scopes.push(e),this}getScopes(){return[...this.scopes]}}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class _e extends Tt{constructor(){super("facebook.com")}static credential(e){return Me._fromParams({providerId:_e.PROVIDER_ID,signInMethod:_e.FACEBOOK_SIGN_IN_METHOD,accessToken:e})}static credentialFromResult(e){return _e.credentialFromTaggedObject(e)}static credentialFromError(e){return _e.credentialFromTaggedObject(e.customData||{})}static credentialFromTaggedObject({_tokenResponse:e}){if(!e||!("oauthAccessToken"in e)||!e.oauthAccessToken)return null;try{return _e.credential(e.oauthAccessToken)}catch{return null}}}_e.FACEBOOK_SIGN_IN_METHOD="facebook.com";_e.PROVIDER_ID="facebook.com";/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class we extends Tt{constructor(){super("google.com"),this.addScope("profile")}static credential(e,n){return Me._fromParams({providerId:we.PROVIDER_ID,signInMethod:we.GOOGLE_SIGN_IN_METHOD,idToken:e,accessToken:n})}static credentialFromResult(e){return we.credentialFromTaggedObject(e)}static credentialFromError(e){return we.credentialFromTaggedObject(e.customData||{})}static credentialFromTaggedObject({_tokenResponse:e}){if(!e)return null;const{oauthIdToken:n,oauthAccessToken:r}=e;if(!n&&!r)return null;try{return we.credential(n,r)}catch{return null}}}we.GOOGLE_SIGN_IN_METHOD="google.com";we.PROVIDER_ID="google.com";/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class Ie extends Tt{constructor(){super("github.com")}static credential(e){return Me._fromParams({providerId:Ie.PROVIDER_ID,signInMethod:Ie.GITHUB_SIGN_IN_METHOD,accessToken:e})}static credentialFromResult(e){return Ie.credentialFromTaggedObject(e)}static credentialFromError(e){return Ie.credentialFromTaggedObject(e.customData||{})}static credentialFromTaggedObject({_tokenResponse:e}){if(!e||!("oauthAccessToken"in e)||!e.oauthAccessToken)return null;try{return Ie.credential(e.oauthAccessToken)}catch{return null}}}Ie.GITHUB_SIGN_IN_METHOD="github.com";Ie.PROVIDER_ID="github.com";/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class ve extends Tt{constructor(){super("twitter.com")}static credential(e,n){return Me._fromParams({providerId:ve.PROVIDER_ID,signInMethod:ve.TWITTER_SIGN_IN_METHOD,oauthToken:e,oauthTokenSecret:n})}static credentialFromResult(e){return ve.credentialFromTaggedObject(e)}static credentialFromError(e){return ve.credentialFromTaggedObject(e.customData||{})}static credentialFromTaggedObject({_tokenResponse:e}){if(!e)return null;const{oauthAccessToken:n,oauthTokenSecret:r}=e;if(!n||!r)return null;try{return ve.credential(n,r)}catch{return null}}}ve.TWITTER_SIGN_IN_METHOD="twitter.com";ve.PROVIDER_ID="twitter.com";/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class Ge{constructor(e){this.user=e.user,this.providerId=e.providerId,this._tokenResponse=e._tokenResponse,this.operationType=e.operationType}static async _fromIdTokenResponse(e,n,r,a=!1){const l=await X._fromIdTokenResponse(e,r,a),h=Ar(r);return new Ge({user:l,providerId:h,_tokenResponse:r,operationType:n})}static async _forOperation(e,n,r){await e._updateTokensIfNecessary(r,!0);const a=Ar(r);return new Ge({user:e,providerId:a,_tokenResponse:r,operationType:n})}}function Ar(i){return i.providerId?i.providerId:"phoneNumber"in i?"phone":null}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class Qt extends Se{constructor(e,n,r,a){super(n.code,n.message),this.operationType=r,this.user=a,Object.setPrototypeOf(this,Qt.prototype),this.customData={appName:e.name,tenantId:e.tenantId??void 0,_serverResponse:n.customData._serverResponse,operationType:r}}static _fromErrorAndOperation(e,n,r,a){return new Qt(e,n,r,a)}}function _s(i,e,n,r){return(e==="reauthenticate"?n._getReauthenticationResolver(i):n._getIdTokenResponse(i)).catch(l=>{throw l.code==="auth/multi-factor-auth-required"?Qt._fromErrorAndOperation(i,l,e,r):l})}async function Bc(i,e,n=!1){const r=await yt(i,e._linkToIdToken(i.auth,await i.getIdToken()),n);return Ge._forOperation(i,"link",r)}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */async function ws(i,e,n=!1){const{auth:r}=i;if(K(r.app))return Promise.reject(be(r));const a="reauthenticate";try{const l=await yt(i,_s(r,a,e,i),n);b(l.idToken,r,"internal-error");const h=Zn(l.idToken);b(h,r,"internal-error");const{sub:I}=h;return b(i.uid===I,r,"user-mismatch"),Ge._forOperation(i,a,l)}catch(l){throw(l==null?void 0:l.code)==="auth/user-not-found"&&J(r,"user-mismatch"),l}}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */async function Is(i,e,n=!1){if(K(i.app))return Promise.reject(be(i));const r="signIn",a=await _s(i,r,e),l=await Ge._fromIdTokenResponse(i,r,a);return n||await i._updateCurrentUser(l.user),l}async function jc(i,e){return Is(Ue(i),e)}async function pl(i,e){return ws(z(i),e)}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function Hc(i,e,n){var r;b(((r=n.url)==null?void 0:r.length)>0,i,"invalid-continue-uri"),b(typeof n.dynamicLinkDomain>"u"||n.dynamicLinkDomain.length>0,i,"invalid-dynamic-link-domain"),b(typeof n.linkDomain>"u"||n.linkDomain.length>0,i,"invalid-hosting-link-domain"),e.continueUrl=n.url,e.dynamicLinkDomain=n.dynamicLinkDomain,e.linkDomain=n.linkDomain,e.canHandleCodeInApp=n.handleCodeInApp,n.iOS&&(b(n.iOS.bundleId.length>0,i,"missing-ios-bundle-id"),e.iOSBundleId=n.iOS.bundleId),n.android&&(b(n.android.packageName.length>0,i,"missing-android-pkg-name"),e.androidInstallApp=n.android.installApp,e.androidMinimumVersionCode=n.android.minimumVersion,e.androidPackageName=n.android.packageName)}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */async function gl(i,e,n){const r=Ue(i),a={requestType:"EMAIL_SIGNIN",email:e,clientType:"CLIENT_TYPE_WEB"};function l(h,I){b(I.handleCodeInApp,r,"argument-error"),I&&Hc(r,h,I)}l(a,n),await qn(r,a,"getOobCode",Nc)}function ml(i,e){const n=on.parseLink(e);return(n==null?void 0:n.operation)==="EMAIL_SIGNIN"}async function yl(i,e,n){if(K(i.app))return Promise.reject(be(i));const r=z(i),a=Ke.credentialWithLink(e,n||Jt());return b(a._tenantId===(r.tenantId||null),r,"tenant-id-mismatch"),jc(r,a)}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function _l(i,e){return z(i).setPersistence(e)}function Vc(i,e,n,r){return z(i).onIdTokenChanged(e,n,r)}function $c(i,e,n){return z(i).beforeAuthStateChanged(e,n)}function wl(i,e,n,r){return z(i).onAuthStateChanged(e,n,r)}function Il(i){return z(i).signOut()}async function vl(i){return z(i).delete()}const Zt="__sak";/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class vs{constructor(e,n){this.storageRetriever=e,this.type=n}_isAvailable(){try{return this.storage?(this.storage.setItem(Zt,"1"),this.storage.removeItem(Zt),Promise.resolve(!0)):Promise.resolve(!1)}catch{return Promise.resolve(!1)}}_set(e,n){return this.storage.setItem(e,JSON.stringify(n)),Promise.resolve()}_get(e){const n=this.storage.getItem(e);return Promise.resolve(n?JSON.parse(n):null)}_remove(e){return this.storage.removeItem(e),Promise.resolve()}get storage(){return this.storageRetriever()}}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const Wc=1e3,zc=10;class Es extends vs{constructor(){super(()=>window.localStorage,"LOCAL"),this.boundEventHandler=(e,n)=>this.onStorageEvent(e,n),this.listeners={},this.localCache={},this.pollTimer=null,this.fallbackToPolling=ds(),this._shouldAllowMigration=!0}forAllChangedKeys(e){for(const n of Object.keys(this.listeners)){const r=this.storage.getItem(n),a=this.localCache[n];r!==a&&e(n,a,r)}}onStorageEvent(e,n=!1){if(!e.key){this.forAllChangedKeys((h,I,v)=>{this.notifyListeners(h,v)});return}const r=e.key;n?this.detachListener():this.stopPolling();const a=()=>{const h=this.storage.getItem(r);!n&&this.localCache[r]===h||this.notifyListeners(r,h)},l=this.storage.getItem(r);fc()&&l!==e.newValue&&e.newValue!==e.oldValue?setTimeout(a,zc):a()}notifyListeners(e,n){this.localCache[e]=n;const r=this.listeners[e];if(r)for(const a of Array.from(r))a(n&&JSON.parse(n))}startPolling(){this.stopPolling(),this.pollTimer=setInterval(()=>{this.forAllChangedKeys((e,n,r)=>{this.onStorageEvent(new StorageEvent("storage",{key:e,oldValue:n,newValue:r}),!0)})},Wc)}stopPolling(){this.pollTimer&&(clearInterval(this.pollTimer),this.pollTimer=null)}attachListener(){window.addEventListener("storage",this.boundEventHandler)}detachListener(){window.removeEventListener("storage",this.boundEventHandler)}_addListener(e,n){Object.keys(this.listeners).length===0&&(this.fallbackToPolling?this.startPolling():this.attachListener()),this.listeners[e]||(this.listeners[e]=new Set,this.localCache[e]=this.storage.getItem(e)),this.listeners[e].add(n)}_removeListener(e,n){this.listeners[e]&&(this.listeners[e].delete(n),this.listeners[e].size===0&&delete this.listeners[e]),Object.keys(this.listeners).length===0&&(this.detachListener(),this.stopPolling())}async _set(e,n){await super._set(e,n),this.localCache[e]=JSON.stringify(n)}async _get(e){const n=await super._get(e);return this.localCache[e]=JSON.stringify(n),n}async _remove(e){await super._remove(e),delete this.localCache[e]}}Es.type="LOCAL";const Gc=Es;/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class Ts extends vs{constructor(){super(()=>window.sessionStorage,"SESSION")}_addListener(e,n){}_removeListener(e,n){}}Ts.type="SESSION";const bs=Ts;/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function Kc(i){return Promise.all(i.map(async e=>{try{return{fulfilled:!0,value:await e}}catch(n){return{fulfilled:!1,reason:n}}}))}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class cn{constructor(e){this.eventTarget=e,this.handlersMap={},this.boundEventHandler=this.handleEvent.bind(this)}static _getInstance(e){const n=this.receivers.find(a=>a.isListeningto(e));if(n)return n;const r=new cn(e);return this.receivers.push(r),r}isListeningto(e){return this.eventTarget===e}async handleEvent(e){const n=e,{eventId:r,eventType:a,data:l}=n.data,h=this.handlersMap[a];if(!(h!=null&&h.size))return;n.ports[0].postMessage({status:"ack",eventId:r,eventType:a});const I=Array.from(h).map(async E=>E(n.origin,l)),v=await Kc(I);n.ports[0].postMessage({status:"done",eventId:r,eventType:a,response:v})}_subscribe(e,n){Object.keys(this.handlersMap).length===0&&this.eventTarget.addEventListener("message",this.boundEventHandler),this.handlersMap[e]||(this.handlersMap[e]=new Set),this.handlersMap[e].add(n)}_unsubscribe(e,n){this.handlersMap[e]&&n&&this.handlersMap[e].delete(n),(!n||this.handlersMap[e].size===0)&&delete this.handlersMap[e],Object.keys(this.handlersMap).length===0&&this.eventTarget.removeEventListener("message",this.boundEventHandler)}}cn.receivers=[];/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function ni(i="",e=10){let n="";for(let r=0;r<e;r++)n+=Math.floor(Math.random()*10);return i+n}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class qc{constructor(e){this.target=e,this.handlers=new Set}removeMessageHandler(e){e.messageChannel&&(e.messageChannel.port1.removeEventListener("message",e.onMessage),e.messageChannel.port1.close()),this.handlers.delete(e)}async _send(e,n,r=50){const a=typeof MessageChannel<"u"?new MessageChannel:null;if(!a)throw new Error("connection_unavailable");let l,h;return new Promise((I,v)=>{const E=ni("",20);a.port1.start();const C=setTimeout(()=>{v(new Error("unsupported_event"))},r);h={messageChannel:a,onMessage(S){const P=S;if(P.data.eventId===E)switch(P.data.status){case"ack":clearTimeout(C),l=setTimeout(()=>{v(new Error("timeout"))},3e3);break;case"done":clearTimeout(l),I(P.data.response);break;default:clearTimeout(C),clearTimeout(l),v(new Error("invalid_response"));break}}},this.handlers.add(h),a.port1.addEventListener("message",h.onMessage),this.target.postMessage({eventType:e,eventId:E,data:n},[a.port2])}).finally(()=>{h&&this.removeMessageHandler(h)})}}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function ee(){return window}function Jc(i){ee().location.href=i}/**
 * @license
 * Copyright 2020 Google LLC.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function Ss(){return typeof ee().WorkerGlobalScope<"u"&&typeof ee().importScripts=="function"}async function Xc(){if(!(navigator!=null&&navigator.serviceWorker))return null;try{return(await navigator.serviceWorker.ready).active}catch{return null}}function Yc(){var i;return((i=navigator==null?void 0:navigator.serviceWorker)==null?void 0:i.controller)||null}function Qc(){return Ss()?self:null}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const As="firebaseLocalStorageDb",Zc=1,en="firebaseLocalStorage",Cs="fbase_key",eh=800,th=3,Cr=800,hn=2500,dt="DB_TIMEOUT";class bt{constructor(e){this.request=e}toPromise(e=hn){return new Promise((n,r)=>{let a=!1;const l=setTimeout(()=>{var h;if(!a){a=!0;try{(h=this.request.transaction)==null||h.abort()}catch{}r(new Error(dt))}},e);this.request.addEventListener("success",()=>{a||(a=!0,clearTimeout(l),n(this.request.result))}),this.request.addEventListener("error",()=>{a||(a=!0,clearTimeout(l),r(this.request.error))})})}}function ln(i,e){return i.transaction([en],e?"readwrite":"readonly").objectStore(en)}function nh(){const i=indexedDB.deleteDatabase(As);return new bt(i).toPromise()}function Ps(){const i=indexedDB.open(As,Zc);return new Promise((e,n)=>{let r=!1;const a=setTimeout(()=>{r||(r=!0,n(new Error(dt)))},hn);i.addEventListener("error",()=>{r||(r=!0,clearTimeout(a),n(i.error))}),i.addEventListener("upgradeneeded",()=>{const l=i.result;try{l.createObjectStore(en,{keyPath:Cs})}catch(h){r||(r=!0,clearTimeout(a),n(h))}}),i.addEventListener("success",async()=>{const l=i.result;if(r){l.close();return}if(clearTimeout(a),l.objectStoreNames.contains(en))r=!0,e(l);else{l.close();try{await nh();const h=await Ps();r=!0,e(h)}catch(h){r||(r=!0,n(h))}}})})}async function Pr(i,e,n,r=hn){const a=ln(i,!0).put({[Cs]:e,value:n});return new bt(a).toPromise(r)}async function ih(i,e){const n=ln(i,!1).get(e),r=await new bt(n).toPromise();return r===void 0?null:r.value}function Rr(i,e,n=hn){const r=ln(i,!0).delete(e);return new bt(r).toPromise(n)}class Rs{registerLifecycleListeners(){typeof window<"u"&&typeof window.addEventListener=="function"&&(window.addEventListener("pagehide",this.onPageHide),window.addEventListener("pageshow",this.onPageShow))}unregisterLifecycleListeners(){typeof window<"u"&&typeof window.removeEventListener=="function"&&(window.removeEventListener("pagehide",this.onPageHide),window.removeEventListener("pageshow",this.onPageShow))}constructor(){this.type="LOCAL",this.dbPromise=null,this._shouldAllowMigration=!0,this.listeners={},this.localCache={},this.pollTimer=null,this.isClosing=!1,this.pendingWrites=0,this._lastProbeTimedOut=!1,this.receiver=null,this.sender=null,this.serviceWorkerReceiverAvailable=!1,this.activeServiceWorker=null,this.onPageHide=()=>{this.isClosing=!0,this.stopPolling(),this.dbPromise&&(this.dbPromise.then(e=>e.close()).catch(()=>{}),this.dbPromise=null)},this.onPageShow=()=>{this.isClosing&&(this.isClosing=!1,Object.keys(this.listeners).length>0&&this.startPolling())},this._workerInitializationPromise=this.initializeServiceWorkerMessaging().then(()=>{},()=>{})}async _openDb(){if(this.dbPromise)return this.dbPromise;const e=Ps();return this.dbPromise=e,e.catch(()=>{this.dbPromise===e&&(this.dbPromise=null)}),e}async _withRetries(e){let n=0;for(;;){let r,a=null;try{const l=this._openDb();return a=this.dbPromise,r=await l,await e(r)}catch(l){if(r)r.close(),a&&this.dbPromise===a&&(this.dbPromise=null);else if(this.dbPromise&&this.dbPromise===a){const I=this.dbPromise;this.dbPromise=null;try{(await I).close()}catch{}}if(l instanceof Error&&l.message===dt||n++>th)throw l}}}async initializeServiceWorkerMessaging(){return Ss()?this.initializeReceiver():this.initializeSender()}async initializeReceiver(){this.receiver=cn._getInstance(Qc()),this.receiver._subscribe("keyChanged",async(e,n)=>({keyProcessed:(await this._poll()).includes(n.key)})),this.receiver._subscribe("ping",async(e,n)=>["keyChanged"])}async initializeSender(){var n,r;if(this.activeServiceWorker=await Xc(),!this.activeServiceWorker)return;this.sender=new qc(this.activeServiceWorker);const e=await this.sender._send("ping",{},800);e&&(n=e[0])!=null&&n.fulfilled&&(r=e[0])!=null&&r.value.includes("keyChanged")&&(this.serviceWorkerReceiverAvailable=!0)}async notifyServiceWorker(e){if(!(!this.sender||!this.activeServiceWorker||Yc()!==this.activeServiceWorker))try{await this.sender._send("keyChanged",{key:e},this.serviceWorkerReceiverAvailable?800:50)}catch{}}async _isAvailable(){this._lastProbeTimedOut=!1;try{return indexedDB?(await this._withRetries(async e=>{await Pr(e,Zt,"1",Cr),await Rr(e,Zt,Cr)}),!0):!1}catch(e){this._lastProbeTimedOut=e instanceof Error&&e.message===dt}return!1}async _withPendingWrite(e){this.pendingWrites++;try{await e()}finally{this.pendingWrites--}}async _set(e,n){return this._withPendingWrite(async()=>(await this._withRetries(r=>Pr(r,e,n)),this.localCache[e]=n,this.notifyServiceWorker(e)))}async _get(e){try{const n=await this._withRetries(r=>ih(r,e));return this.localCache[e]=n,n}catch(n){if(n instanceof Error&&n.message===dt&&this.localCache[e]!=null)return this.localCache[e];throw n}}async _remove(e){return this._withPendingWrite(async()=>(await this._withRetries(n=>Rr(n,e)),delete this.localCache[e],this.notifyServiceWorker(e)))}async _poll(){if(this.isClosing)return[];try{const e=await this._withRetries(a=>{const l=ln(a,!1).getAll();return new bt(l).toPromise()});if(this.isClosing)return[];if(!e)return[];if(this.pendingWrites!==0)return[];const n=[],r=new Set;if(e.length!==0)for(const{fbase_key:a,value:l}of e)r.add(a),JSON.stringify(this.localCache[a])!==JSON.stringify(l)&&(this.notifyListeners(a,l),n.push(a));for(const a of Object.keys(this.localCache))this.localCache[a]&&!r.has(a)&&(this.notifyListeners(a,null),n.push(a));return n}catch(e){return this.isClosing||Vt(`Firebase Auth cross-tab polling failed with error: ${e}`),[]}}notifyListeners(e,n){this.localCache[e]=n;const r=this.listeners[e];if(r)for(const a of Array.from(r))a(n)}startPolling(){this.stopPolling(),this.pollTimer=setInterval(async()=>this._poll(),eh)}stopPolling(){this.pollTimer&&(clearInterval(this.pollTimer),this.pollTimer=null)}_addListener(e,n){Object.keys(this.listeners).length===0&&(this.startPolling(),this.registerLifecycleListeners()),this.listeners[e]||(this.listeners[e]=new Set,e in this.localCache||this._get(e).catch(()=>{})),this.listeners[e].add(n)}_removeListener(e,n){this.listeners[e]&&(this.listeners[e].delete(n),this.listeners[e].size===0&&delete this.listeners[e]),Object.keys(this.listeners).length===0&&(this.stopPolling(),this.unregisterLifecycleListeners())}}Rs.type="LOCAL";const rh=Rs;new Et(3e4,6e4);/**
 * @license
 * Copyright 2021 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function ii(i,e){return e?ie(e):(b(i._popupRedirectResolver,i,"argument-error"),i._popupRedirectResolver)}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class ri extends ti{constructor(e){super("custom","custom"),this.params=e}_getIdTokenResponse(e){return $e(e,this._buildIdpRequest())}_linkToIdToken(e,n){return $e(e,this._buildIdpRequest(n))}_getReauthenticationResolver(e){return $e(e,this._buildIdpRequest())}_buildIdpRequest(e){const n={requestUri:this.params.requestUri,sessionId:this.params.sessionId,postBody:this.params.postBody,tenantId:this.params.tenantId,pendingToken:this.params.pendingToken,returnSecureToken:!0,returnIdpCredential:!0};return e&&(n.idToken=e),n}}function sh(i){return Is(i.auth,new ri(i),i.bypassAuthState)}function oh(i){const{auth:e,user:n}=i;return b(n,e,"internal-error"),ws(n,new ri(i),i.bypassAuthState)}async function ah(i){const{auth:e,user:n}=i;return b(n,e,"internal-error"),Bc(n,new ri(i),i.bypassAuthState)}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class ks{constructor(e,n,r,a,l=!1){this.auth=e,this.resolver=r,this.user=a,this.bypassAuthState=l,this.pendingPromise=null,this.eventManager=null,this.filter=Array.isArray(n)?n:[n]}execute(){return new Promise(async(e,n)=>{this.pendingPromise={resolve:e,reject:n};try{if(this.eventManager=await this.resolver._initialize(this.auth),!this.pendingPromise||(await this.onExecution(),!this.pendingPromise))return;this.eventManager.registerConsumer(this)}catch(r){this.pendingPromise&&this.reject(r)}})}async onAuthEvent(e){if(!this.pendingPromise)return;const{urlResponse:n,sessionId:r,postBody:a,tenantId:l,error:h,type:I}=e;if(h){this.reject(h);return}const v={auth:this.auth,requestUri:n,sessionId:r,tenantId:l||void 0,postBody:a||void 0,user:this.user,bypassAuthState:this.bypassAuthState};try{this.resolve(await this.getIdpTask(I)(v))}catch(E){this.reject(E)}}onError(e){this.reject(e)}getIdpTask(e){switch(e){case"signInViaPopup":case"signInViaRedirect":return sh;case"linkViaPopup":case"linkViaRedirect":return ah;case"reauthViaPopup":case"reauthViaRedirect":return oh;default:J(this.auth,"internal-error")}}resolve(e){se(this.pendingPromise,"Pending promise was never set"),this.pendingPromise.resolve(e),this.unregisterAndCleanUp()}reject(e){se(this.pendingPromise,"Pending promise was never set"),this.pendingPromise.reject(e),this.unregisterAndCleanUp()}unregisterAndCleanUp(){this.eventManager&&this.eventManager.unregisterConsumer(this),this.pendingPromise=null,this.cleanUp()}}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const ch=new Et(2e3,1e4);async function El(i,e,n){if(K(i.app))return Promise.reject(q(i,"operation-not-supported-in-this-environment"));const r=Ue(i);Zr(i,e,an);const a=ii(r,n);return new Ee(r,"signInViaPopup",e,a).executeNotNull()}async function Tl(i,e,n){const r=z(i);if(K(r.auth.app))return Promise.reject(q(r.auth,"operation-not-supported-in-this-environment"));Zr(r.auth,e,an);const a=ii(r.auth,n);return new Ee(r.auth,"reauthViaPopup",e,a,r).executeNotNull()}class Ee extends ks{constructor(e,n,r,a,l){super(e,n,a,l),this.provider=r,this.authWindow=null,this.pollId=null,Ee.currentPopupAction&&Ee.currentPopupAction.cancel(),Ee.currentPopupAction=this}async executeNotNull(){const e=await this.execute();return b(e,this.auth,"internal-error"),e}async onExecution(){se(this.filter.length===1,"Popup operations only handle one event");const e=ni();this.authWindow=await this.resolver._openPopup(this.auth,this.provider,this.filter[0],e),this.authWindow.associatedEvent=e,this.resolver._originValidation(this.auth).catch(n=>{this.reject(n)}),this.resolver._isIframeWebStorageSupported(this.auth,n=>{n||this.reject(q(this.auth,"web-storage-unsupported"))}),this.pollUserCancellation()}get eventId(){var e;return((e=this.authWindow)==null?void 0:e.associatedEvent)||null}cancel(){this.reject(q(this.auth,"cancelled-popup-request"))}cleanUp(){this.authWindow&&this.authWindow.close(),this.pollId&&window.clearTimeout(this.pollId),this.authWindow=null,this.pollId=null,Ee.currentPopupAction=null}pollUserCancellation(){const e=()=>{var n,r;if((r=(n=this.authWindow)==null?void 0:n.window)!=null&&r.closed){this.pollId=window.setTimeout(()=>{this.pollId=null,this.reject(q(this.auth,"popup-closed-by-user"))},8e3);return}this.pollId=window.setTimeout(e,ch.get())};e()}}Ee.currentPopupAction=null;/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const hh="pendingRedirect",zt=new Map;class lh extends ks{constructor(e,n,r=!1){super(e,["signInViaRedirect","linkViaRedirect","reauthViaRedirect","unknown"],n,void 0,r),this.eventId=null}async execute(){let e=zt.get(this.auth._key());if(!e){try{const r=await uh(this.resolver,this.auth)?await super.execute():null;e=()=>Promise.resolve(r)}catch(n){e=()=>Promise.reject(n)}zt.set(this.auth._key(),e)}return this.bypassAuthState||zt.set(this.auth._key(),()=>Promise.resolve(null)),e()}async onAuthEvent(e){if(e.type==="signInViaRedirect")return super.onAuthEvent(e);if(e.type==="unknown"){this.resolve(null);return}if(e.eventId){const n=await this.auth._redirectUserForId(e.eventId);if(n)return this.user=n,super.onAuthEvent(e);this.resolve(null)}}async onExecution(){}cleanUp(){}}async function uh(i,e){const n=ph(e),r=dh(i);if(!await r._isAvailable())return!1;const a=await r._get(n)==="true";return await r._remove(n),a}function fh(i,e){zt.set(i._key(),e)}function dh(i){return ie(i._redirectPersistence)}function ph(i){return Wt(hh,i.config.apiKey,i.name)}async function gh(i,e,n=!1){if(K(i.app))return Promise.reject(be(i));const r=Ue(i),a=ii(r,e),h=await new lh(r,a,n).execute();return h&&!n&&(delete h.user._redirectEventId,await r._persistUserIfCurrent(h.user),await r._setRedirectUser(null,e)),h}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const mh=600*1e3;class yh{constructor(e){this.auth=e,this.cachedEventUids=new Set,this.consumers=new Set,this.queuedRedirectEvent=null,this.hasHandledPotentialRedirect=!1,this.lastProcessedEventTime=Date.now()}registerConsumer(e){this.consumers.add(e),this.queuedRedirectEvent&&this.isEventForConsumer(this.queuedRedirectEvent,e)&&(this.sendToConsumer(this.queuedRedirectEvent,e),this.saveEventToCache(this.queuedRedirectEvent),this.queuedRedirectEvent=null)}unregisterConsumer(e){this.consumers.delete(e)}onEvent(e){if(this.hasEventBeenHandled(e))return!1;let n=!1;return this.consumers.forEach(r=>{this.isEventForConsumer(e,r)&&(n=!0,this.sendToConsumer(e,r),this.saveEventToCache(e))}),this.hasHandledPotentialRedirect||!_h(e)||(this.hasHandledPotentialRedirect=!0,n||(this.queuedRedirectEvent=e,n=!0)),n}sendToConsumer(e,n){var r;if(e.error&&!Os(e)){const a=((r=e.error.code)==null?void 0:r.split("auth/")[1])||"internal-error";n.onError(q(this.auth,a))}else n.onAuthEvent(e)}isEventForConsumer(e,n){const r=n.eventId===null||!!e.eventId&&e.eventId===n.eventId;return n.filter.includes(e.type)&&r}hasEventBeenHandled(e){return Date.now()-this.lastProcessedEventTime>=mh&&this.cachedEventUids.clear(),this.cachedEventUids.has(kr(e))}saveEventToCache(e){this.cachedEventUids.add(kr(e)),this.lastProcessedEventTime=Date.now()}}function kr(i){return[i.type,i.eventId,i.sessionId,i.tenantId].filter(e=>e).join("-")}function Os({type:i,error:e}){return i==="unknown"&&(e==null?void 0:e.code)==="auth/no-auth-event"}function _h(i){switch(i.type){case"signInViaRedirect":case"linkViaRedirect":case"reauthViaRedirect":return!0;case"unknown":return Os(i);default:return!1}}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */async function wh(i,e={}){return oe(i,"GET","/v1/projects",e)}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const Ih=/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/,vh=/^https?/;async function Eh(i){if(i.config.emulator)return;const{authorizedDomains:e}=await wh(i);for(const n of e)try{if(Th(n))return}catch{}J(i,"unauthorized-domain")}function Th(i){const e=Jt(),{protocol:n,hostname:r}=new URL(e);if(i.startsWith("chrome-extension://")){const h=new URL(i);return h.hostname===""&&r===""?n==="chrome-extension:"&&i.replace("chrome-extension://","")===e.replace("chrome-extension://",""):n==="chrome-extension:"&&h.hostname===r}if(!vh.test(n))return!1;if(Ih.test(i))return r===i;const a=i.replace(/\./g,"\\.");return new RegExp("^(.+\\."+a+"|"+a+")$","i").test(r)}/**
 * @license
 * Copyright 2020 Google LLC.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const bh=new Et(3e4,6e4);function Or(){const i=ee().___jsl;if(i!=null&&i.H){for(const e of Object.keys(i.H))if(i.H[e].r=i.H[e].r||[],i.H[e].L=i.H[e].L||[],i.H[e].r=[...i.H[e].L],i.CP)for(let n=0;n<i.CP.length;n++)i.CP[n]=null}}function Sh(i){return new Promise((e,n)=>{var a,l,h;function r(){Or(),gapi.load("gapi.iframes",{callback:()=>{e(gapi.iframes.getContext())},ontimeout:()=>{Or(),n(q(i,"network-request-failed"))},timeout:bh.get()})}if((l=(a=ee().gapi)==null?void 0:a.iframes)!=null&&l.Iframe)e(gapi.iframes.getContext());else if((h=ee().gapi)!=null&&h.load)r();else{const I=vc("iframefcb");return ee()[I]=()=>{gapi.load?r():n(q(i,"network-request-failed"))},gs(`${Ic()}?onload=${I}`).catch(v=>n(v))}}).catch(e=>{throw Gt=null,e})}let Gt=null;function Ah(i){return Gt=Gt||Sh(i),Gt}/**
 * @license
 * Copyright 2020 Google LLC.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const Ch=new Et(5e3,15e3),Ph="__/auth/iframe",Rh="emulator/auth/iframe",kh={style:{position:"absolute",top:"-100px",width:"1px",height:"1px"},"aria-hidden":"true",tabindex:"-1"},Oh=new Map([["identitytoolkit.googleapis.com","p"],["staging-identitytoolkit.sandbox.googleapis.com","s"],["test-identitytoolkit.sandbox.googleapis.com","t"]]);function Dh(i){const e=i.config;b(e.authDomain,i,"auth-domain-config-required");const n=e.emulator?Qn(e,Rh):`https://${i.config.authDomain}/${Ph}`,r={apiKey:e.apiKey,appName:i.name,v:vt},a=Oh.get(i.config.apiHost);a&&(r.eid=a);const l=i._getFrameworks();return l.length&&(r.fw=l.join(",")),`${n}?${It(r).slice(1)}`}async function Nh(i){const e=await Ah(i),n=ee().gapi;return b(n,i,"internal-error"),e.open({where:document.body,url:Dh(i),messageHandlersFilter:n.iframes.CROSS_ORIGIN_IFRAMES_FILTER,attributes:kh,dontclear:!0},r=>new Promise(async(a,l)=>{await r.restyle({setHideOnLeave:!1});const h=q(i,"network-request-failed"),I=ee().setTimeout(()=>{l(h)},Ch.get());function v(){ee().clearTimeout(I),a(r)}r.ping(v).then(v,()=>{l(h)})}))}/**
 * @license
 * Copyright 2020 Google LLC.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const Lh={location:"yes",resizable:"yes",statusbar:"yes",toolbar:"no"},Mh=500,Uh=600,xh="_blank",Fh="http://localhost";class Dr{constructor(e){this.window=e,this.associatedEvent=null}close(){if(this.window)try{this.window.close()}catch{}}}function Bh(i,e,n,r=Mh,a=Uh){const l=Math.max((window.screen.availHeight-a)/2,0).toString(),h=Math.max((window.screen.availWidth-r)/2,0).toString();let I="";const v={...Lh,width:r.toString(),height:a.toString(),top:l,left:h},E=V().toLowerCase();n&&(I=cs(E)?xh:n),os(E)&&(e=e||Fh,v.scrollbars="yes");const C=Object.entries(v).reduce((P,[N,D])=>`${P}${N}=${D},`,"");if(uc(E)&&I!=="_self")return jh(e||"",I),new Dr(null);const S=window.open(e||"",I,C);b(S,i,"popup-blocked");try{S.focus()}catch{}return new Dr(S)}function jh(i,e){const n=document.createElement("a");n.href=i,n.target=e;const r=document.createEvent("MouseEvent");r.initMouseEvent("click",!0,!0,window,1,0,0,0,0,!1,!1,!1,!1,1,null),n.dispatchEvent(r)}/**
 * @license
 * Copyright 2021 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const Hh="__/auth/handler",Vh="emulator/auth/handler",$h=encodeURIComponent("fac");async function Nr(i,e,n,r,a,l){b(i.config.authDomain,i,"auth-domain-config-required"),b(i.config.apiKey,i,"invalid-api-key");const h={apiKey:i.config.apiKey,appName:i.name,authType:n,redirectUrl:r,v:vt,eventId:a};if(e instanceof an){e.setDefaultLanguage(i.languageCode),h.providerId=e.providerId||"",Ro(e.getCustomParameters())||(h.customParameters=JSON.stringify(e.getCustomParameters()));for(const[C,S]of Object.entries({}))h[C]=S}if(e instanceof Tt){const C=e.getScopes().filter(S=>S!=="");C.length>0&&(h.scopes=C.join(","))}i.tenantId&&(h.tid=i.tenantId);const I=h;for(const C of Object.keys(I))I[C]===void 0&&delete I[C];const v=await i._getAppCheckToken(),E=v?`#${$h}=${encodeURIComponent(v)}`:"";return`${Wh(i)}?${It(I).slice(1)}${E}`}function Wh({config:i}){return i.emulator?Qn(i,Vh):`https://${i.authDomain}/${Hh}`}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const Hn="webStorageSupport";class zh{constructor(){this.eventManagers={},this.iframes={},this.originValidationPromises={},this._redirectPersistence=bs,this._completeRedirectFn=gh,this._overrideRedirectResult=fh}async _openPopup(e,n,r,a){var h;se((h=this.eventManagers[e._key()])==null?void 0:h.manager,"_initialize() not called before _openPopup()");const l=await Nr(e,n,r,Jt(),a);return Bh(e,l,ni())}async _openRedirect(e,n,r,a){await this._originValidation(e);const l=await Nr(e,n,r,Jt(),a);return Jc(l),new Promise(()=>{})}_initialize(e){const n=e._key();if(this.eventManagers[n]){const{manager:a,promise:l}=this.eventManagers[n];return a?Promise.resolve(a):(se(l,"If manager is not set, promise should be"),l)}const r=this.initAndGetManager(e);return this.eventManagers[n]={promise:r},r.catch(()=>{delete this.eventManagers[n]}),r}async initAndGetManager(e){const n=await Nh(e),r=new yh(e);return n.register("authEvent",a=>(b(a==null?void 0:a.authEvent,e,"invalid-auth-event"),{status:r.onEvent(a.authEvent)?"ACK":"ERROR"}),gapi.iframes.CROSS_ORIGIN_IFRAMES_FILTER),this.eventManagers[e._key()]={manager:r},this.iframes[e._key()]=n,r}_isIframeWebStorageSupported(e,n){this.iframes[e._key()].send(Hn,{type:Hn},a=>{var h;const l=(h=a==null?void 0:a[0])==null?void 0:h[Hn];l!==void 0&&n(!!l),J(e,"internal-error")},gapi.iframes.CROSS_ORIGIN_IFRAMES_FILTER)}_originValidation(e){const n=e._key();return this.originValidationPromises[n]||(this.originValidationPromises[n]=Eh(e)),this.originValidationPromises[n]}get _shouldInitProactively(){return ds()||as()||ei()}}const Gh=zh;var Lr="@firebase/auth",Mr="1.13.10";/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class Kh{constructor(e){this.auth=e,this.internalListeners=new Map}getUid(){var e;return this.assertAuthConfigured(),((e=this.auth.currentUser)==null?void 0:e.uid)||null}async getToken(e){return this.assertAuthConfigured(),await this.auth._initializationPromise,this.auth.currentUser?{accessToken:await this.auth.currentUser.getIdToken(e)}:null}addAuthTokenListener(e){if(this.assertAuthConfigured(),this.internalListeners.has(e))return;const n=this.auth.onIdTokenChanged(r=>{e((r==null?void 0:r.stsTokenManager.accessToken)||null)});this.internalListeners.set(e,n),this.updateProactiveRefresh()}removeAuthTokenListener(e){this.assertAuthConfigured();const n=this.internalListeners.get(e);n&&(this.internalListeners.delete(e),n(),this.updateProactiveRefresh())}assertAuthConfigured(){b(this.auth._initializationPromise,"dependent-sdk-initialized-before-auth")}updateProactiveRefresh(){this.internalListeners.size>0?this.auth._startProactiveRefresh():this.auth._stopProactiveRefresh()}}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function qh(i){switch(i){case"Node":return"node";case"ReactNative":return"rn";case"Worker":return"webworker";case"Cordova":return"cordova";case"WebExtension":return"web-extension";default:return}}function Jh(i){gt(new ze("auth",(e,{options:n})=>{const r=e.getProvider("app").getImmediate(),a=e.getProvider("heartbeat"),l=e.getProvider("app-check-internal"),{apiKey:h,authDomain:I}=r.options;b(h&&!h.includes(":"),"invalid-api-key",{appName:r.name});const v={apiKey:h,authDomain:I,clientPlatform:i,apiHost:"identitytoolkit.googleapis.com",tokenApiHost:"securetoken.googleapis.com",apiScheme:"https",sdkClientVersion:ps(i)},E=new yc(r,a,l,v);return Ac(E,n),E},"PUBLIC").setInstantiationMode("EXPLICIT").setInstanceCreatedCallback((e,n,r)=>{e.getProvider("auth-internal").initialize()})),gt(new ze("auth-internal",e=>{const n=Ue(e.getProvider("auth").getImmediate());return(r=>new Kh(r))(n)},"PRIVATE").setInstantiationMode("EXPLICIT")),He(Lr,Mr,qh(i)),He(Lr,Mr,"esm2020")}/**
 * @license
 * Copyright 2021 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const Xh=300,Yh=$r("authIdTokenMaxAge")||Xh;let Ur=null;const Qh=i=>async e=>{const n=e&&await e.getIdTokenResult(),r=n&&(new Date().getTime()-Date.parse(n.issuedAtTime))/1e3;if(r&&r>Yh)return;const a=n==null?void 0:n.token;Ur!==a&&(Ur=a,await fetch(i,{method:a?"POST":"DELETE",headers:a?{Authorization:`Bearer ${a}`}:{}}))};function bl(i=La()){const e=qr(i,"auth");if(e.isInitialized())return e.getImmediate();const n=Sc(i,{popupRedirectResolver:Gh,persistence:[rh,Gc,bs]}),r=$r("authTokenSyncURL");if(r&&typeof isSecureContext=="boolean"&&isSecureContext){const l=new URL(r,location.origin);if(location.origin===l.origin){const h=Qh(l.toString());$c(n,h,()=>h(n.currentUser)),Vc(n,I=>h(I))}}const a=Hr("auth");return a&&Cc(n,`http://${a}`),n}function Zh(){var i;return((i=document.getElementsByTagName("head"))==null?void 0:i[0])??document}_c({loadJS(i){return new Promise((e,n)=>{const r=document.createElement("script");r.setAttribute("src",i),r.onload=e,r.onerror=a=>{const l=q("internal-error");l.customData=a,n(l)},r.type="text/javascript",r.charset="UTF-8",Zh().appendChild(r)})},gapiScript:"https://apis.google.com/js/api.js",recaptchaV2Script:"https://www.google.com/recaptcha/api.js",recaptchaEnterpriseScript:"https://www.google.com/recaptcha/enterprise.js?render="});Jh("Browser");var xr=typeof globalThis<"u"?globalThis:typeof window<"u"?window:typeof global<"u"?global:typeof self<"u"?self:{};/** @license
Copyright The Closure Library Authors.
SPDX-License-Identifier: Apache-2.0
*/var el,tl;(function(){var i;/** @license

 Copyright The Closure Library Authors.
 SPDX-License-Identifier: Apache-2.0
*/function e(g,u){function d(){}d.prototype=u.prototype,g.F=u.prototype,g.prototype=new d,g.prototype.constructor=g,g.D=function(m,p,_){for(var f=Array(arguments.length-2),$=2;$<arguments.length;$++)f[$-2]=arguments[$];return u.prototype[p].apply(m,f)}}function n(){this.blockSize=-1}function r(){this.blockSize=-1,this.blockSize=64,this.g=Array(4),this.C=Array(this.blockSize),this.o=this.h=0,this.u()}e(r,n),r.prototype.u=function(){this.g[0]=1732584193,this.g[1]=4023233417,this.g[2]=2562383102,this.g[3]=271733878,this.o=this.h=0};function a(g,u,d){d||(d=0);const m=Array(16);if(typeof u=="string")for(var p=0;p<16;++p)m[p]=u.charCodeAt(d++)|u.charCodeAt(d++)<<8|u.charCodeAt(d++)<<16|u.charCodeAt(d++)<<24;else for(p=0;p<16;++p)m[p]=u[d++]|u[d++]<<8|u[d++]<<16|u[d++]<<24;u=g.g[0],d=g.g[1],p=g.g[2];let _=g.g[3],f;f=u+(_^d&(p^_))+m[0]+3614090360&4294967295,u=d+(f<<7&4294967295|f>>>25),f=_+(p^u&(d^p))+m[1]+3905402710&4294967295,_=u+(f<<12&4294967295|f>>>20),f=p+(d^_&(u^d))+m[2]+606105819&4294967295,p=_+(f<<17&4294967295|f>>>15),f=d+(u^p&(_^u))+m[3]+3250441966&4294967295,d=p+(f<<22&4294967295|f>>>10),f=u+(_^d&(p^_))+m[4]+4118548399&4294967295,u=d+(f<<7&4294967295|f>>>25),f=_+(p^u&(d^p))+m[5]+1200080426&4294967295,_=u+(f<<12&4294967295|f>>>20),f=p+(d^_&(u^d))+m[6]+2821735955&4294967295,p=_+(f<<17&4294967295|f>>>15),f=d+(u^p&(_^u))+m[7]+4249261313&4294967295,d=p+(f<<22&4294967295|f>>>10),f=u+(_^d&(p^_))+m[8]+1770035416&4294967295,u=d+(f<<7&4294967295|f>>>25),f=_+(p^u&(d^p))+m[9]+2336552879&4294967295,_=u+(f<<12&4294967295|f>>>20),f=p+(d^_&(u^d))+m[10]+4294925233&4294967295,p=_+(f<<17&4294967295|f>>>15),f=d+(u^p&(_^u))+m[11]+2304563134&4294967295,d=p+(f<<22&4294967295|f>>>10),f=u+(_^d&(p^_))+m[12]+1804603682&4294967295,u=d+(f<<7&4294967295|f>>>25),f=_+(p^u&(d^p))+m[13]+4254626195&4294967295,_=u+(f<<12&4294967295|f>>>20),f=p+(d^_&(u^d))+m[14]+2792965006&4294967295,p=_+(f<<17&4294967295|f>>>15),f=d+(u^p&(_^u))+m[15]+1236535329&4294967295,d=p+(f<<22&4294967295|f>>>10),f=u+(p^_&(d^p))+m[1]+4129170786&4294967295,u=d+(f<<5&4294967295|f>>>27),f=_+(d^p&(u^d))+m[6]+3225465664&4294967295,_=u+(f<<9&4294967295|f>>>23),f=p+(u^d&(_^u))+m[11]+643717713&4294967295,p=_+(f<<14&4294967295|f>>>18),f=d+(_^u&(p^_))+m[0]+3921069994&4294967295,d=p+(f<<20&4294967295|f>>>12),f=u+(p^_&(d^p))+m[5]+3593408605&4294967295,u=d+(f<<5&4294967295|f>>>27),f=_+(d^p&(u^d))+m[10]+38016083&4294967295,_=u+(f<<9&4294967295|f>>>23),f=p+(u^d&(_^u))+m[15]+3634488961&4294967295,p=_+(f<<14&4294967295|f>>>18),f=d+(_^u&(p^_))+m[4]+3889429448&4294967295,d=p+(f<<20&4294967295|f>>>12),f=u+(p^_&(d^p))+m[9]+568446438&4294967295,u=d+(f<<5&4294967295|f>>>27),f=_+(d^p&(u^d))+m[14]+3275163606&4294967295,_=u+(f<<9&4294967295|f>>>23),f=p+(u^d&(_^u))+m[3]+4107603335&4294967295,p=_+(f<<14&4294967295|f>>>18),f=d+(_^u&(p^_))+m[8]+1163531501&4294967295,d=p+(f<<20&4294967295|f>>>12),f=u+(p^_&(d^p))+m[13]+2850285829&4294967295,u=d+(f<<5&4294967295|f>>>27),f=_+(d^p&(u^d))+m[2]+4243563512&4294967295,_=u+(f<<9&4294967295|f>>>23),f=p+(u^d&(_^u))+m[7]+1735328473&4294967295,p=_+(f<<14&4294967295|f>>>18),f=d+(_^u&(p^_))+m[12]+2368359562&4294967295,d=p+(f<<20&4294967295|f>>>12),f=u+(d^p^_)+m[5]+4294588738&4294967295,u=d+(f<<4&4294967295|f>>>28),f=_+(u^d^p)+m[8]+2272392833&4294967295,_=u+(f<<11&4294967295|f>>>21),f=p+(_^u^d)+m[11]+1839030562&4294967295,p=_+(f<<16&4294967295|f>>>16),f=d+(p^_^u)+m[14]+4259657740&4294967295,d=p+(f<<23&4294967295|f>>>9),f=u+(d^p^_)+m[1]+2763975236&4294967295,u=d+(f<<4&4294967295|f>>>28),f=_+(u^d^p)+m[4]+1272893353&4294967295,_=u+(f<<11&4294967295|f>>>21),f=p+(_^u^d)+m[7]+4139469664&4294967295,p=_+(f<<16&4294967295|f>>>16),f=d+(p^_^u)+m[10]+3200236656&4294967295,d=p+(f<<23&4294967295|f>>>9),f=u+(d^p^_)+m[13]+681279174&4294967295,u=d+(f<<4&4294967295|f>>>28),f=_+(u^d^p)+m[0]+3936430074&4294967295,_=u+(f<<11&4294967295|f>>>21),f=p+(_^u^d)+m[3]+3572445317&4294967295,p=_+(f<<16&4294967295|f>>>16),f=d+(p^_^u)+m[6]+76029189&4294967295,d=p+(f<<23&4294967295|f>>>9),f=u+(d^p^_)+m[9]+3654602809&4294967295,u=d+(f<<4&4294967295|f>>>28),f=_+(u^d^p)+m[12]+3873151461&4294967295,_=u+(f<<11&4294967295|f>>>21),f=p+(_^u^d)+m[15]+530742520&4294967295,p=_+(f<<16&4294967295|f>>>16),f=d+(p^_^u)+m[2]+3299628645&4294967295,d=p+(f<<23&4294967295|f>>>9),f=u+(p^(d|~_))+m[0]+4096336452&4294967295,u=d+(f<<6&4294967295|f>>>26),f=_+(d^(u|~p))+m[7]+1126891415&4294967295,_=u+(f<<10&4294967295|f>>>22),f=p+(u^(_|~d))+m[14]+2878612391&4294967295,p=_+(f<<15&4294967295|f>>>17),f=d+(_^(p|~u))+m[5]+4237533241&4294967295,d=p+(f<<21&4294967295|f>>>11),f=u+(p^(d|~_))+m[12]+1700485571&4294967295,u=d+(f<<6&4294967295|f>>>26),f=_+(d^(u|~p))+m[3]+2399980690&4294967295,_=u+(f<<10&4294967295|f>>>22),f=p+(u^(_|~d))+m[10]+4293915773&4294967295,p=_+(f<<15&4294967295|f>>>17),f=d+(_^(p|~u))+m[1]+2240044497&4294967295,d=p+(f<<21&4294967295|f>>>11),f=u+(p^(d|~_))+m[8]+1873313359&4294967295,u=d+(f<<6&4294967295|f>>>26),f=_+(d^(u|~p))+m[15]+4264355552&4294967295,_=u+(f<<10&4294967295|f>>>22),f=p+(u^(_|~d))+m[6]+2734768916&4294967295,p=_+(f<<15&4294967295|f>>>17),f=d+(_^(p|~u))+m[13]+1309151649&4294967295,d=p+(f<<21&4294967295|f>>>11),f=u+(p^(d|~_))+m[4]+4149444226&4294967295,u=d+(f<<6&4294967295|f>>>26),f=_+(d^(u|~p))+m[11]+3174756917&4294967295,_=u+(f<<10&4294967295|f>>>22),f=p+(u^(_|~d))+m[2]+718787259&4294967295,p=_+(f<<15&4294967295|f>>>17),f=d+(_^(p|~u))+m[9]+3951481745&4294967295,g.g[0]=g.g[0]+u&4294967295,g.g[1]=g.g[1]+(p+(f<<21&4294967295|f>>>11))&4294967295,g.g[2]=g.g[2]+p&4294967295,g.g[3]=g.g[3]+_&4294967295}r.prototype.v=function(g,u){u===void 0&&(u=g.length);const d=u-this.blockSize,m=this.C;let p=this.h,_=0;for(;_<u;){if(p==0)for(;_<=d;)a(this,g,_),_+=this.blockSize;if(typeof g=="string"){for(;_<u;)if(m[p++]=g.charCodeAt(_++),p==this.blockSize){a(this,m),p=0;break}}else for(;_<u;)if(m[p++]=g[_++],p==this.blockSize){a(this,m),p=0;break}}this.h=p,this.o+=u},r.prototype.A=function(){var g=Array((this.h<56?this.blockSize:this.blockSize*2)-this.h);g[0]=128;for(var u=1;u<g.length-8;++u)g[u]=0;u=this.o*8;for(var d=g.length-8;d<g.length;++d)g[d]=u&255,u/=256;for(this.v(g),g=Array(16),u=0,d=0;d<4;++d)for(let m=0;m<32;m+=8)g[u++]=this.g[d]>>>m&255;return g};function l(g,u){var d=I;return Object.prototype.hasOwnProperty.call(d,g)?d[g]:d[g]=u(g)}function h(g,u){this.h=u;const d=[];let m=!0;for(let p=g.length-1;p>=0;p--){const _=g[p]|0;m&&_==u||(d[p]=_,m=!1)}this.g=d}var I={};function v(g){return-128<=g&&g<128?l(g,function(u){return new h([u|0],u<0?-1:0)}):new h([g|0],g<0?-1:0)}function E(g){if(isNaN(g)||!isFinite(g))return S;if(g<0)return M(E(-g));const u=[];let d=1;for(let m=0;g>=d;m++)u[m]=g/d|0,d*=4294967296;return new h(u,0)}function C(g,u){if(g.length==0)throw Error("number format error: empty string");if(u=u||10,u<2||36<u)throw Error("radix out of range: "+u);if(g.charAt(0)=="-")return M(C(g.substring(1),u));if(g.indexOf("-")>=0)throw Error('number format error: interior "-" character');const d=E(Math.pow(u,8));let m=S;for(let _=0;_<g.length;_+=8){var p=Math.min(8,g.length-_);const f=parseInt(g.substring(_,_+p),u);p<8?(p=E(Math.pow(u,p)),m=m.j(p).add(E(f))):(m=m.j(d),m=m.add(E(f)))}return m}var S=v(0),P=v(1),N=v(16777216);i=h.prototype,i.m=function(){if(U(this))return-M(this).m();let g=0,u=1;for(let d=0;d<this.g.length;d++){const m=this.i(d);g+=(m>=0?m:4294967296+m)*u,u*=4294967296}return g},i.toString=function(g){if(g=g||10,g<2||36<g)throw Error("radix out of range: "+g);if(D(this))return"0";if(U(this))return"-"+M(this).toString(g);const u=E(Math.pow(g,6));var d=this;let m="";for(;;){const p=xe(d,u).g;d=Y(d,p.j(u));let _=((d.g.length>0?d.g[0]:d.h)>>>0).toString(g);if(d=p,D(d))return _+m;for(;_.length<6;)_="0"+_;m=_+m}},i.i=function(g){return g<0?0:g<this.g.length?this.g[g]:this.h};function D(g){if(g.h!=0)return!1;for(let u=0;u<g.g.length;u++)if(g.g[u]!=0)return!1;return!0}function U(g){return g.h==-1}i.l=function(g){return g=Y(this,g),U(g)?-1:D(g)?0:1};function M(g){const u=g.g.length,d=[];for(let m=0;m<u;m++)d[m]=~g.g[m];return new h(d,~g.h).add(P)}i.abs=function(){return U(this)?M(this):this},i.add=function(g){const u=Math.max(this.g.length,g.g.length),d=[];let m=0;for(let p=0;p<=u;p++){let _=m+(this.i(p)&65535)+(g.i(p)&65535),f=(_>>>16)+(this.i(p)>>>16)+(g.i(p)>>>16);m=f>>>16,_&=65535,f&=65535,d[p]=f<<16|_}return new h(d,d[d.length-1]&-2147483648?-1:0)};function Y(g,u){return g.add(M(u))}i.j=function(g){if(D(this)||D(g))return S;if(U(this))return U(g)?M(this).j(M(g)):M(M(this).j(g));if(U(g))return M(this.j(M(g)));if(this.l(N)<0&&g.l(N)<0)return E(this.m()*g.m());const u=this.g.length+g.g.length,d=[];for(var m=0;m<2*u;m++)d[m]=0;for(m=0;m<this.g.length;m++)for(let p=0;p<g.g.length;p++){const _=this.i(m)>>>16,f=this.i(m)&65535,$=g.i(p)>>>16,Ce=g.i(p)&65535;d[2*m+2*p]+=f*Ce,ae(d,2*m+2*p),d[2*m+2*p+1]+=_*Ce,ae(d,2*m+2*p+1),d[2*m+2*p+1]+=f*$,ae(d,2*m+2*p+1),d[2*m+2*p+2]+=_*$,ae(d,2*m+2*p+2)}for(g=0;g<u;g++)d[g]=d[2*g+1]<<16|d[2*g];for(g=u;g<2*u;g++)d[g]=0;return new h(d,0)};function ae(g,u){for(;(g[u]&65535)!=g[u];)g[u+1]+=g[u]>>>16,g[u]&=65535,u++}function ce(g,u){this.g=g,this.h=u}function xe(g,u){if(D(u))throw Error("division by zero");if(D(g))return new ce(S,S);if(U(g))return u=xe(M(g),u),new ce(M(u.g),M(u.h));if(U(u))return u=xe(g,M(u)),new ce(M(u.g),u.h);if(g.g.length>30){if(U(g)||U(u))throw Error("slowDivide_ only works with positive integers.");for(var d=P,m=u;m.l(g)<=0;)d=he(d),m=he(m);var p=G(d,1),_=G(m,1);for(m=G(m,2),d=G(d,2);!D(m);){var f=_.add(m);f.l(g)<=0&&(p=p.add(d),_=f),m=G(m,1),d=G(d,1)}return u=Y(g,p.j(u)),new ce(p,u)}for(p=S;g.l(u)>=0;){for(d=Math.max(1,Math.floor(g.m()/u.m())),m=Math.ceil(Math.log(d)/Math.LN2),m=m<=48?1:Math.pow(2,m-48),_=E(d),f=_.j(u);U(f)||f.l(g)>0;)d-=m,_=E(d),f=_.j(u);D(_)&&(_=P),p=p.add(_),g=Y(g,f)}return new ce(p,g)}i.B=function(g){return xe(this,g).h},i.and=function(g){const u=Math.max(this.g.length,g.g.length),d=[];for(let m=0;m<u;m++)d[m]=this.i(m)&g.i(m);return new h(d,this.h&g.h)},i.or=function(g){const u=Math.max(this.g.length,g.g.length),d=[];for(let m=0;m<u;m++)d[m]=this.i(m)|g.i(m);return new h(d,this.h|g.h)},i.xor=function(g){const u=Math.max(this.g.length,g.g.length),d=[];for(let m=0;m<u;m++)d[m]=this.i(m)^g.i(m);return new h(d,this.h^g.h)};function he(g){const u=g.g.length+1,d=[];for(let m=0;m<u;m++)d[m]=g.i(m)<<1|g.i(m-1)>>>31;return new h(d,g.h)}function G(g,u){const d=u>>5;u%=32;const m=g.g.length-d,p=[];for(let _=0;_<m;_++)p[_]=u>0?g.i(_+d)>>>u|g.i(_+d+1)<<32-u:g.i(_+d);return new h(p,g.h)}r.prototype.digest=r.prototype.A,r.prototype.reset=r.prototype.u,r.prototype.update=r.prototype.v,tl=r,h.prototype.add=h.prototype.add,h.prototype.multiply=h.prototype.j,h.prototype.modulo=h.prototype.B,h.prototype.compare=h.prototype.l,h.prototype.toNumber=h.prototype.m,h.prototype.toString=h.prototype.toString,h.prototype.getBits=h.prototype.i,h.fromNumber=E,h.fromString=C,el=h}).apply(typeof xr<"u"?xr:typeof self<"u"?self:typeof window<"u"?window:{});var Ht=typeof globalThis<"u"?globalThis:typeof window<"u"?window:typeof global<"u"?global:typeof self<"u"?self:{};/** @license
Copyright The Closure Library Authors.
SPDX-License-Identifier: Apache-2.0
*/var nl,il,rl,sl,ol,al,cl,hl;(function(){var i,e=Object.defineProperty;function n(t){t=[typeof globalThis=="object"&&globalThis,t,typeof window=="object"&&window,typeof self=="object"&&self,typeof Ht=="object"&&Ht];for(var s=0;s<t.length;++s){var o=t[s];if(o&&o.Math==Math)return o}throw Error("Cannot find global object")}var r=n(this);function a(t,s){if(s)e:{var o=r;t=t.split(".");for(var c=0;c<t.length-1;c++){var y=t[c];if(!(y in o))break e;o=o[y]}t=t[t.length-1],c=o[t],s=s(c),s!=c&&s!=null&&e(o,t,{configurable:!0,writable:!0,value:s})}}a("Symbol.dispose",function(t){return t||Symbol("Symbol.dispose")}),a("Array.prototype.values",function(t){return t||function(){return this[Symbol.iterator]()}}),a("Object.entries",function(t){return t||function(s){var o=[],c;for(c in s)Object.prototype.hasOwnProperty.call(s,c)&&o.push([c,s[c]]);return o}});/** @license

 Copyright The Closure Library Authors.
 SPDX-License-Identifier: Apache-2.0
*/var l=l||{},h=this||self;function I(t){var s=typeof t;return s=="object"&&t!=null||s=="function"}function v(t,s,o){return t.call.apply(t.bind,arguments)}function E(t,s,o){return E=v,E.apply(null,arguments)}function C(t,s){var o=Array.prototype.slice.call(arguments,1);return function(){var c=o.slice();return c.push.apply(c,arguments),t.apply(this,c)}}function S(t,s){function o(){}o.prototype=s.prototype,t.Z=s.prototype,t.prototype=new o,t.prototype.constructor=t,t.Ob=function(c,y,w){for(var T=Array(arguments.length-2),A=2;A<arguments.length;A++)T[A-2]=arguments[A];return s.prototype[y].apply(c,T)}}var P=typeof AsyncContext<"u"&&typeof AsyncContext.Snapshot=="function"?t=>t&&AsyncContext.Snapshot.wrap(t):t=>t;function N(t){const s=t.length;if(s>0){const o=Array(s);for(let c=0;c<s;c++)o[c]=t[c];return o}return[]}function D(t,s){for(let c=1;c<arguments.length;c++){const y=arguments[c];var o=typeof y;if(o=o!="object"?o:y?Array.isArray(y)?"array":o:"null",o=="array"||o=="object"&&typeof y.length=="number"){o=t.length||0;const w=y.length||0;t.length=o+w;for(let T=0;T<w;T++)t[o+T]=y[T]}else t.push(y)}}class U{constructor(s,o){this.i=s,this.j=o,this.h=0,this.g=null}get(){let s;return this.h>0?(this.h--,s=this.g,this.g=s.next,s.next=null):s=this.i(),s}}function M(t){h.setTimeout(()=>{throw t},0)}function Y(){var t=g;let s=null;return t.g&&(s=t.g,t.g=t.g.next,t.g||(t.h=null),s.next=null),s}class ae{constructor(){this.h=this.g=null}add(s,o){const c=ce.get();c.set(s,o),this.h?this.h.next=c:this.g=c,this.h=c}}var ce=new U(()=>new xe,t=>t.reset());class xe{constructor(){this.next=this.g=this.h=null}set(s,o){this.h=s,this.g=o,this.next=null}reset(){this.next=this.g=this.h=null}}let he,G=!1,g=new ae,u=()=>{const t=Promise.resolve(void 0);he=()=>{t.then(d)}};function d(){for(var t;t=Y();){try{t.h.call(t.g)}catch(o){M(o)}var s=ce;s.j(t),s.h<100&&(s.h++,t.next=s.g,s.g=t)}G=!1}function m(){this.u=this.u,this.C=this.C}m.prototype.u=!1,m.prototype.dispose=function(){this.u||(this.u=!0,this.N())},m.prototype[Symbol.dispose]=function(){this.dispose()},m.prototype.N=function(){if(this.C)for(;this.C.length;)this.C.shift()()};function p(t,s){this.type=t,this.g=this.target=s,this.defaultPrevented=!1}p.prototype.h=function(){this.defaultPrevented=!0};var _=(function(){if(!h.addEventListener||!Object.defineProperty)return!1;var t=!1,s=Object.defineProperty({},"passive",{get:function(){t=!0}});try{const o=()=>{};h.addEventListener("test",o,s),h.removeEventListener("test",o,s)}catch{}return t})();function f(t){return/^[\s\xa0]*$/.test(t)}function $(t,s){p.call(this,t?t.type:""),this.relatedTarget=this.g=this.target=null,this.button=this.screenY=this.screenX=this.clientY=this.clientX=0,this.key="",this.metaKey=this.shiftKey=this.altKey=this.ctrlKey=!1,this.state=null,this.pointerId=0,this.pointerType="",this.i=null,t&&this.init(t,s)}S($,p),$.prototype.init=function(t,s){const o=this.type=t.type,c=t.changedTouches&&t.changedTouches.length?t.changedTouches[0]:null;this.target=t.target||t.srcElement,this.g=s,s=t.relatedTarget,s||(o=="mouseover"?s=t.fromElement:o=="mouseout"&&(s=t.toElement)),this.relatedTarget=s,c?(this.clientX=c.clientX!==void 0?c.clientX:c.pageX,this.clientY=c.clientY!==void 0?c.clientY:c.pageY,this.screenX=c.screenX||0,this.screenY=c.screenY||0):(this.clientX=t.clientX!==void 0?t.clientX:t.pageX,this.clientY=t.clientY!==void 0?t.clientY:t.pageY,this.screenX=t.screenX||0,this.screenY=t.screenY||0),this.button=t.button,this.key=t.key||"",this.ctrlKey=t.ctrlKey,this.altKey=t.altKey,this.shiftKey=t.shiftKey,this.metaKey=t.metaKey,this.pointerId=t.pointerId||0,this.pointerType=t.pointerType,this.state=t.state,this.i=t,t.defaultPrevented&&$.Z.h.call(this)},$.prototype.h=function(){$.Z.h.call(this);const t=this.i;t.preventDefault?t.preventDefault():t.returnValue=!1};var Ce="closure_listenable_"+(Math.random()*1e6|0),Ds=0;function Ns(t,s,o,c,y){this.listener=t,this.proxy=null,this.src=s,this.type=o,this.capture=!!c,this.ha=y,this.key=++Ds,this.da=this.fa=!1}function St(t){t.da=!0,t.listener=null,t.proxy=null,t.src=null,t.ha=null}function At(t,s,o){for(const c in t)s.call(o,t[c],c,t)}function Ls(t,s){for(const o in t)s.call(void 0,t[o],o,t)}function si(t){const s={};for(const o in t)s[o]=t[o];return s}const oi="constructor hasOwnProperty isPrototypeOf propertyIsEnumerable toLocaleString toString valueOf".split(" ");function ai(t,s){let o,c;for(let y=1;y<arguments.length;y++){c=arguments[y];for(o in c)t[o]=c[o];for(let w=0;w<oi.length;w++)o=oi[w],Object.prototype.hasOwnProperty.call(c,o)&&(t[o]=c[o])}}function Ct(t){this.src=t,this.g={},this.h=0}Ct.prototype.add=function(t,s,o,c,y){const w=t.toString();t=this.g[w],t||(t=this.g[w]=[],this.h++);const T=fn(t,s,c,y);return T>-1?(s=t[T],o||(s.fa=!1)):(s=new Ns(s,this.src,w,!!c,y),s.fa=o,t.push(s)),s};function un(t,s){const o=s.type;if(o in t.g){var c=t.g[o],y=Array.prototype.indexOf.call(c,s,void 0),w;(w=y>=0)&&Array.prototype.splice.call(c,y,1),w&&(St(s),t.g[o].length==0&&(delete t.g[o],t.h--))}}function fn(t,s,o,c){for(let y=0;y<t.length;++y){const w=t[y];if(!w.da&&w.listener==s&&w.capture==!!o&&w.ha==c)return y}return-1}var dn="closure_lm_"+(Math.random()*1e6|0),pn={};function ci(t,s,o,c,y){if(Array.isArray(s)){for(let w=0;w<s.length;w++)ci(t,s[w],o,c,y);return null}return o=ui(o),t&&t[Ce]?t.J(s,o,I(c)?!!c.capture:!1,y):Ms(t,s,o,!1,c,y)}function Ms(t,s,o,c,y,w){if(!s)throw Error("Invalid event type");const T=I(y)?!!y.capture:!!y;let A=mn(t);if(A||(t[dn]=A=new Ct(t)),o=A.add(s,o,c,T,w),o.proxy)return o;if(c=Us(),o.proxy=c,c.src=t,c.listener=o,t.addEventListener)_||(y=T),y===void 0&&(y=!1),t.addEventListener(s.toString(),c,y);else if(t.attachEvent)t.attachEvent(li(s.toString()),c);else if(t.addListener&&t.removeListener)t.addListener(c);else throw Error("addEventListener and attachEvent are unavailable.");return o}function Us(){function t(o){return s.call(t.src,t.listener,o)}const s=xs;return t}function hi(t,s,o,c,y){if(Array.isArray(s))for(var w=0;w<s.length;w++)hi(t,s[w],o,c,y);else c=I(c)?!!c.capture:!!c,o=ui(o),t&&t[Ce]?(t=t.i,w=String(s).toString(),w in t.g&&(s=t.g[w],o=fn(s,o,c,y),o>-1&&(St(s[o]),Array.prototype.splice.call(s,o,1),s.length==0&&(delete t.g[w],t.h--)))):t&&(t=mn(t))&&(s=t.g[s.toString()],t=-1,s&&(t=fn(s,o,c,y)),(o=t>-1?s[t]:null)&&gn(o))}function gn(t){if(typeof t!="number"&&t&&!t.da){var s=t.src;if(s&&s[Ce])un(s.i,t);else{var o=t.type,c=t.proxy;s.removeEventListener?s.removeEventListener(o,c,t.capture):s.detachEvent?s.detachEvent(li(o),c):s.addListener&&s.removeListener&&s.removeListener(c),(o=mn(s))?(un(o,t),o.h==0&&(o.src=null,s[dn]=null)):St(t)}}}function li(t){return t in pn?pn[t]:pn[t]="on"+t}function xs(t,s){if(t.da)t=!0;else{s=new $(s,this);const o=t.listener,c=t.ha||t.src;t.fa&&gn(t),t=o.call(c,s)}return t}function mn(t){return t=t[dn],t instanceof Ct?t:null}var yn="__closure_events_fn_"+(Math.random()*1e9>>>0);function ui(t){return typeof t=="function"?t:(t[yn]||(t[yn]=function(s){return t.handleEvent(s)}),t[yn])}function B(){m.call(this),this.i=new Ct(this),this.M=this,this.G=null}S(B,m),B.prototype[Ce]=!0,B.prototype.removeEventListener=function(t,s,o,c){hi(this,t,s,o,c)};function j(t,s){var o,c=t.G;if(c)for(o=[];c;c=c.G)o.push(c);if(t=t.M,c=s.type||s,typeof s=="string")s=new p(s,t);else if(s instanceof p)s.target=s.target||t;else{var y=s;s=new p(c,t),ai(s,y)}y=!0;let w,T;if(o)for(T=o.length-1;T>=0;T--)w=s.g=o[T],y=Pt(w,c,!0,s)&&y;if(w=s.g=t,y=Pt(w,c,!0,s)&&y,y=Pt(w,c,!1,s)&&y,o)for(T=0;T<o.length;T++)w=s.g=o[T],y=Pt(w,c,!1,s)&&y}B.prototype.N=function(){if(B.Z.N.call(this),this.i){var t=this.i;for(const s in t.g){const o=t.g[s];for(let c=0;c<o.length;c++)St(o[c]);delete t.g[s],t.h--}}this.G=null},B.prototype.J=function(t,s,o,c){return this.i.add(String(t),s,!1,o,c)},B.prototype.K=function(t,s,o,c){return this.i.add(String(t),s,!0,o,c)};function Pt(t,s,o,c){if(s=t.i.g[String(s)],!s)return!0;s=s.concat();let y=!0;for(let w=0;w<s.length;++w){const T=s[w];if(T&&!T.da&&T.capture==o){const A=T.listener,x=T.ha||T.src;T.fa&&un(t.i,T),y=A.call(x,c)!==!1&&y}}return y&&!c.defaultPrevented}function Fs(t,s){if(typeof t!="function")if(t&&typeof t.handleEvent=="function")t=E(t.handleEvent,t);else throw Error("Invalid listener argument");return Number(s)>2147483647?-1:h.setTimeout(t,s||0)}function fi(t){t.g=Fs(()=>{t.g=null,t.i&&(t.i=!1,fi(t))},t.l);const s=t.h;t.h=null,t.m.apply(null,s)}class Bs extends m{constructor(s,o){super(),this.m=s,this.l=o,this.h=null,this.i=!1,this.g=null}j(s){this.h=arguments,this.g?this.i=!0:fi(this)}N(){super.N(),this.g&&(h.clearTimeout(this.g),this.g=null,this.i=!1,this.h=null)}}function qe(t){m.call(this),this.h=t,this.g={}}S(qe,m);var di=[];function pi(t){At(t.g,function(s,o){this.g.hasOwnProperty(o)&&gn(s)},t),t.g={}}qe.prototype.N=function(){qe.Z.N.call(this),pi(this)},qe.prototype.handleEvent=function(){throw Error("EventHandler.handleEvent not implemented")};var _n=h.JSON.stringify,js=h.JSON.parse,Hs=class{stringify(t){return h.JSON.stringify(t,void 0)}parse(t){return h.JSON.parse(t,void 0)}};function gi(){}function mi(){}var Je={OPEN:"a",hb:"b",ERROR:"c",tb:"d"};function wn(){p.call(this,"d")}S(wn,p);function In(){p.call(this,"c")}S(In,p);var Pe={},yi=null;function Rt(){return yi=yi||new B}Pe.Ia="serverreachability";function _i(t){p.call(this,Pe.Ia,t)}S(_i,p);function Xe(t){const s=Rt();j(s,new _i(s))}Pe.STAT_EVENT="statevent";function wi(t,s){p.call(this,Pe.STAT_EVENT,t),this.stat=s}S(wi,p);function H(t){const s=Rt();j(s,new wi(s,t))}Pe.Ja="timingevent";function Ii(t,s){p.call(this,Pe.Ja,t),this.size=s}S(Ii,p);function Ye(t,s){if(typeof t!="function")throw Error("Fn must not be null and must be a function");return h.setTimeout(function(){t()},s)}function Qe(){this.g=!0}Qe.prototype.ua=function(){this.g=!1};function Vs(t,s,o,c,y,w){t.info(function(){if(t.g)if(w){var T="",A=w.split("&");for(let R=0;R<A.length;R++){var x=A[R].split("=");if(x.length>1){const F=x[0];x=x[1];const Z=F.split("_");T=Z.length>=2&&Z[1]=="type"?T+(F+"="+x+"&"):T+(F+"=redacted&")}}}else T=null;else T=w;return"XMLHTTP REQ ("+c+") [attempt "+y+"]: "+s+`
`+o+`
`+T})}function $s(t,s,o,c,y,w,T){t.info(function(){return"XMLHTTP RESP ("+c+") [ attempt "+y+"]: "+s+`
`+o+`
`+w+" "+T})}function Fe(t,s,o,c){t.info(function(){return"XMLHTTP TEXT ("+s+"): "+zs(t,o)+(c?" "+c:"")})}function Ws(t,s){t.info(function(){return"TIMEOUT: "+s})}Qe.prototype.info=function(){};function zs(t,s){if(!t.g)return s;if(!s)return null;try{const w=JSON.parse(s);if(w){for(t=0;t<w.length;t++)if(Array.isArray(w[t])){var o=w[t];if(!(o.length<2)){var c=o[1];if(Array.isArray(c)&&!(c.length<1)){var y=c[0];if(y!="noop"&&y!="stop"&&y!="close")for(let T=1;T<c.length;T++)c[T]=""}}}}return _n(w)}catch{return s}}var kt={NO_ERROR:0,cb:1,qb:2,pb:3,kb:4,ob:5,rb:6,Ga:7,TIMEOUT:8,ub:9},vi={ib:"complete",Fb:"success",ERROR:"error",Ga:"abort",xb:"ready",yb:"readystatechange",TIMEOUT:"timeout",sb:"incrementaldata",wb:"progress",lb:"downloadprogress",Nb:"uploadprogress"},Ei;function vn(){}S(vn,gi),vn.prototype.g=function(){return new XMLHttpRequest},Ei=new vn;function Ze(t){return encodeURIComponent(String(t))}function Gs(t){var s=1;t=t.split(":");const o=[];for(;s>0&&t.length;)o.push(t.shift()),s--;return t.length&&o.push(t.join(":")),o}function le(t,s,o,c){this.j=t,this.i=s,this.l=o,this.S=c||1,this.V=new qe(this),this.H=45e3,this.J=null,this.o=!1,this.u=this.B=this.A=this.M=this.F=this.T=this.D=null,this.G=[],this.g=null,this.C=0,this.m=this.v=null,this.X=-1,this.K=!1,this.P=0,this.O=null,this.W=this.L=this.U=this.R=!1,this.h=new Ti}function Ti(){this.i=null,this.g="",this.h=!1}var bi={},En={};function Tn(t,s,o){t.M=1,t.A=Dt(Q(s)),t.u=o,t.R=!0,Si(t,null)}function Si(t,s){t.F=Date.now(),Ot(t),t.B=Q(t.A);var o=t.B,c=t.S;Array.isArray(c)||(c=[String(c)]),Fi(o.i,"t",c),t.C=0,o=t.j.L,t.h=new Ti,t.g=nr(t.j,o?s:null,!t.u),t.P>0&&(t.O=new Bs(E(t.Y,t,t.g),t.P)),s=t.V,o=t.g,c=t.ba;var y="readystatechange";Array.isArray(y)||(y&&(di[0]=y.toString()),y=di);for(let w=0;w<y.length;w++){const T=ci(o,y[w],c||s.handleEvent,!1,s.h||s);if(!T)break;s.g[T.key]=T}s=t.J?si(t.J):{},t.u?(t.v||(t.v="POST"),s["Content-Type"]="application/x-www-form-urlencoded",t.g.ea(t.B,t.v,t.u,s)):(t.v="GET",t.g.ea(t.B,t.v,null,s)),Xe(),Vs(t.i,t.v,t.B,t.l,t.S,t.u)}le.prototype.ba=function(t){t=t.target;const s=this.O;s&&de(t)==3?s.j():this.Y(t)},le.prototype.Y=function(t){try{if(t==this.g)e:{const A=de(this.g),x=this.g.ya(),R=this.g.ca();if(!(A<3)&&(A!=3||this.g&&(this.h.h||this.g.la()||zi(this.g)))){this.K||A!=4||x==7||(x==8||R<=0?Xe(3):Xe(2)),bn(this);var s=this.g.ca();this.X=s;var o=Ks(this);if(this.o=s==200,$s(this.i,this.v,this.B,this.l,this.S,A,s),this.o){if(this.U&&!this.L){t:{if(this.g){var c,y=this.g;if((c=y.g?y.g.getResponseHeader("X-HTTP-Initial-Response"):null)&&!f(c)){var w=c;break t}}w=null}if(t=w)Fe(this.i,this.l,t,"Initial handshake response via X-HTTP-Initial-Response"),this.L=!0,Sn(this,t);else{this.o=!1,this.m=3,H(12),Re(this),et(this);break e}}if(this.R){t=!0;let F;for(;!this.K&&this.C<o.length;)if(F=qs(this,o),F==En){A==4&&(this.m=4,H(14),t=!1),Fe(this.i,this.l,null,"[Incomplete Response]");break}else if(F==bi){this.m=4,H(15),Fe(this.i,this.l,o,"[Invalid Chunk]"),t=!1;break}else Fe(this.i,this.l,F,null),Sn(this,F);if(Ai(this)&&this.C!=0&&(this.h.g=this.h.g.slice(this.C),this.C=0),A!=4||o.length!=0||this.h.h||(this.m=1,H(16),t=!1),this.o=this.o&&t,!t)Fe(this.i,this.l,o,"[Invalid Chunked Response]"),Re(this),et(this);else if(o.length>0&&!this.W){this.W=!0;var T=this.j;T.g==this&&T.aa&&!T.P&&(T.j.info("Great, no buffering proxy detected. Bytes received: "+o.length),Nn(T),T.P=!0,H(11))}}else Fe(this.i,this.l,o,null),Sn(this,o);A==4&&Re(this),this.o&&!this.K&&(A==4?Qi(this.j,this):(this.o=!1,Ot(this)))}else co(this.g),s==400&&o.indexOf("Unknown SID")>0?(this.m=3,H(12)):(this.m=0,H(13)),Re(this),et(this)}}}catch{}finally{}};function Ks(t){if(!Ai(t))return t.g.la();const s=zi(t.g);if(s==="")return"";let o="";const c=s.length,y=de(t.g)==4;if(!t.h.i){if(typeof TextDecoder>"u")return Re(t),et(t),"";t.h.i=new h.TextDecoder}for(let w=0;w<c;w++)t.h.h=!0,o+=t.h.i.decode(s[w],{stream:!(y&&w==c-1)});return s.length=0,t.h.g+=o,t.C=0,t.h.g}function Ai(t){return t.g?t.v=="GET"&&t.M!=2&&t.j.Aa:!1}function qs(t,s){var o=t.C,c=s.indexOf(`
`,o);return c==-1?En:(o=Number(s.substring(o,c)),isNaN(o)?bi:(c+=1,c+o>s.length?En:(s=s.slice(c,c+o),t.C=c+o,s)))}le.prototype.cancel=function(){this.K=!0,Re(this)};function Ot(t){t.T=Date.now()+t.H,Ci(t,t.H)}function Ci(t,s){if(t.D!=null)throw Error("WatchDog timer not null");t.D=Ye(E(t.aa,t),s)}function bn(t){t.D&&(h.clearTimeout(t.D),t.D=null)}le.prototype.aa=function(){this.D=null;const t=Date.now();t-this.T>=0?(Ws(this.i,this.B),this.M!=2&&(Xe(),H(17)),Re(this),this.m=2,et(this)):Ci(this,this.T-t)};function et(t){t.j.I==0||t.K||Qi(t.j,t)}function Re(t){bn(t);var s=t.O;s&&typeof s.dispose=="function"&&s.dispose(),t.O=null,pi(t.V),t.g&&(s=t.g,t.g=null,s.abort(),s.dispose())}function Sn(t,s){try{var o=t.j;if(o.I!=0&&(o.g==t||An(o.h,t))){if(!t.L&&An(o.h,t)&&o.I==3){try{var c=o.Ba.g.parse(s)}catch{c=null}if(Array.isArray(c)&&c.length==3){var y=c;if(y[0]==0){e:if(!o.v){if(o.g)if(o.g.F+3e3<t.F)xt(o),Mt(o);else break e;Dn(o),H(18)}}else o.xa=y[1],0<o.xa-o.K&&y[2]<37500&&o.F&&o.A==0&&!o.C&&(o.C=Ye(E(o.Va,o),6e3));ki(o.h)<=1&&o.ta&&(o.ta=void 0)}else Oe(o,11)}else if((t.L||o.g==t)&&xt(o),!f(s))for(y=o.Ba.g.parse(s),s=0;s<y.length;s++){let R=y[s];const F=R[0];if(!(F<=o.K))if(o.K=F,R=R[1],o.I==2)if(R[0]=="c"){o.M=R[1],o.ba=R[2];const Z=R[3];Z!=null&&(o.ka=Z,o.j.info("VER="+o.ka));const De=R[4];De!=null&&(o.za=De,o.j.info("SVER="+o.za));const pe=R[5];pe!=null&&typeof pe=="number"&&pe>0&&(c=1.5*pe,o.O=c,o.j.info("backChannelRequestTimeoutMs_="+c)),c=o;const ge=t.g;if(ge){const Bt=ge.g?ge.g.getResponseHeader("X-Client-Wire-Protocol"):null;if(Bt){var w=c.h;w.g||Bt.indexOf("spdy")==-1&&Bt.indexOf("quic")==-1&&Bt.indexOf("h2")==-1||(w.j=w.l,w.g=new Set,w.h&&(Cn(w,w.h),w.h=null))}if(c.G){const Ln=ge.g?ge.g.getResponseHeader("X-HTTP-Session-Id"):null;Ln&&(c.wa=Ln,O(c.J,c.G,Ln))}}o.I=3,o.l&&o.l.ra(),o.aa&&(o.T=Date.now()-t.F,o.j.info("Handshake RTT: "+o.T+"ms")),c=o;var T=t;if(c.na=tr(c,c.L?c.ba:null,c.W),T.L){Oi(c.h,T);var A=T,x=c.O;x&&(A.H=x),A.D&&(bn(A),Ot(A)),c.g=T}else Xi(c);o.i.length>0&&Ut(o)}else R[0]!="stop"&&R[0]!="close"||Oe(o,7);else o.I==3&&(R[0]=="stop"||R[0]=="close"?R[0]=="stop"?Oe(o,7):On(o):R[0]!="noop"&&o.l&&o.l.qa(R),o.A=0)}}Xe(4)}catch{}}var Js=class{constructor(t,s){this.g=t,this.map=s}};function Pi(t){this.l=t||10,h.PerformanceNavigationTiming?(t=h.performance.getEntriesByType("navigation"),t=t.length>0&&(t[0].nextHopProtocol=="hq"||t[0].nextHopProtocol=="h2")):t=!!(h.chrome&&h.chrome.loadTimes&&h.chrome.loadTimes()&&h.chrome.loadTimes().wasFetchedViaSpdy),this.j=t?this.l:1,this.g=null,this.j>1&&(this.g=new Set),this.h=null,this.i=[]}function Ri(t){return t.h?!0:t.g?t.g.size>=t.j:!1}function ki(t){return t.h?1:t.g?t.g.size:0}function An(t,s){return t.h?t.h==s:t.g?t.g.has(s):!1}function Cn(t,s){t.g?t.g.add(s):t.h=s}function Oi(t,s){t.h&&t.h==s?t.h=null:t.g&&t.g.has(s)&&t.g.delete(s)}Pi.prototype.cancel=function(){if(this.i=Di(this),this.h)this.h.cancel(),this.h=null;else if(this.g&&this.g.size!==0){for(const t of this.g.values())t.cancel();this.g.clear()}};function Di(t){if(t.h!=null)return t.i.concat(t.h.G);if(t.g!=null&&t.g.size!==0){let s=t.i;for(const o of t.g.values())s=s.concat(o.G);return s}return N(t.i)}var Ni=RegExp("^(?:([^:/?#.]+):)?(?://(?:([^\\\\/?#]*)@)?([^\\\\/?#]*?)(?::([0-9]+))?(?=[\\\\/?#]|$))?([^?#]+)?(?:\\?([^#]*))?(?:#([\\s\\S]*))?$");function Xs(t,s){if(t){t=t.split("&");for(let o=0;o<t.length;o++){const c=t[o].indexOf("=");let y,w=null;c>=0?(y=t[o].substring(0,c),w=t[o].substring(c+1)):y=t[o],s(y,w?decodeURIComponent(w.replace(/\+/g," ")):"")}}}function ue(t){this.g=this.o=this.j="",this.u=null,this.m=this.h="",this.l=!1;let s;t instanceof ue?(this.l=t.l,tt(this,t.j),this.o=t.o,this.g=t.g,nt(this,t.u),this.h=t.h,Pn(this,Bi(t.i)),this.m=t.m):t&&(s=String(t).match(Ni))?(this.l=!1,tt(this,s[1]||"",!0),this.o=it(s[2]||""),this.g=it(s[3]||"",!0),nt(this,s[4]),this.h=it(s[5]||"",!0),Pn(this,s[6]||"",!0),this.m=it(s[7]||"")):(this.l=!1,this.i=new st(null,this.l))}ue.prototype.toString=function(){const t=[];var s=this.j;s&&t.push(rt(s,Li,!0),":");var o=this.g;return(o||s=="file")&&(t.push("//"),(s=this.o)&&t.push(rt(s,Li,!0),"@"),t.push(Ze(o).replace(/%25([0-9a-fA-F]{2})/g,"%$1")),o=this.u,o!=null&&t.push(":",String(o))),(o=this.h)&&(this.g&&o.charAt(0)!="/"&&t.push("/"),t.push(rt(o,o.charAt(0)=="/"?Zs:Qs,!0))),(o=this.i.toString())&&t.push("?",o),(o=this.m)&&t.push("#",rt(o,to)),t.join("")},ue.prototype.resolve=function(t){const s=Q(this);let o=!!t.j;o?tt(s,t.j):o=!!t.o,o?s.o=t.o:o=!!t.g,o?s.g=t.g:o=t.u!=null;var c=t.h;if(o)nt(s,t.u);else if(o=!!t.h){if(c.charAt(0)!="/")if(this.g&&!this.h)c="/"+c;else{var y=s.h.lastIndexOf("/");y!=-1&&(c=s.h.slice(0,y+1)+c)}if(y=c,y==".."||y==".")c="";else if(y.indexOf("./")!=-1||y.indexOf("/.")!=-1){c=y.lastIndexOf("/",0)==0,y=y.split("/");const w=[];for(let T=0;T<y.length;){const A=y[T++];A=="."?c&&T==y.length&&w.push(""):A==".."?((w.length>1||w.length==1&&w[0]!="")&&w.pop(),c&&T==y.length&&w.push("")):(w.push(A),c=!0)}c=w.join("/")}else c=y}return o?s.h=c:o=t.i.toString()!=="",o?Pn(s,Bi(t.i)):o=!!t.m,o&&(s.m=t.m),s};function Q(t){return new ue(t)}function tt(t,s,o){t.j=o?it(s,!0):s,t.j&&(t.j=t.j.replace(/:$/,""))}function nt(t,s){if(s){if(s=Number(s),isNaN(s)||s<0)throw Error("Bad port number "+s);t.u=s}else t.u=null}function Pn(t,s,o){s instanceof st?(t.i=s,no(t.i,t.l)):(o||(s=rt(s,eo)),t.i=new st(s,t.l))}function O(t,s,o){t.i.set(s,o)}function Dt(t){return O(t,"zx",Math.floor(Math.random()*2147483648).toString(36)+Math.abs(Math.floor(Math.random()*2147483648)^Date.now()).toString(36)),t}function it(t,s){return t?s?decodeURI(t.replace(/%25/g,"%2525")):decodeURIComponent(t):""}function rt(t,s,o){return typeof t=="string"?(t=encodeURI(t).replace(s,Ys),o&&(t=t.replace(/%25([0-9a-fA-F]{2})/g,"%$1")),t):null}function Ys(t){return t=t.charCodeAt(0),"%"+(t>>4&15).toString(16)+(t&15).toString(16)}var Li=/[#\/\?@]/g,Qs=/[#\?:]/g,Zs=/[#\?]/g,eo=/[#\?@]/g,to=/#/g;function st(t,s){this.h=this.g=null,this.i=t||null,this.j=!!s}function ke(t){t.g||(t.g=new Map,t.h=0,t.i&&Xs(t.i,function(s,o){t.add(decodeURIComponent(s.replace(/\+/g," ")),o)}))}i=st.prototype,i.add=function(t,s){ke(this),this.i=null,t=Be(this,t);let o=this.g.get(t);return o||this.g.set(t,o=[]),o.push(s),this.h+=1,this};function Mi(t,s){ke(t),s=Be(t,s),t.g.has(s)&&(t.i=null,t.h-=t.g.get(s).length,t.g.delete(s))}function Ui(t,s){return ke(t),s=Be(t,s),t.g.has(s)}i.forEach=function(t,s){ke(this),this.g.forEach(function(o,c){o.forEach(function(y){t.call(s,y,c,this)},this)},this)};function xi(t,s){ke(t);let o=[];if(typeof s=="string")Ui(t,s)&&(o=o.concat(t.g.get(Be(t,s))));else for(t=Array.from(t.g.values()),s=0;s<t.length;s++)o=o.concat(t[s]);return o}i.set=function(t,s){return ke(this),this.i=null,t=Be(this,t),Ui(this,t)&&(this.h-=this.g.get(t).length),this.g.set(t,[s]),this.h+=1,this},i.get=function(t,s){return t?(t=xi(this,t),t.length>0?String(t[0]):s):s};function Fi(t,s,o){Mi(t,s),o.length>0&&(t.i=null,t.g.set(Be(t,s),N(o)),t.h+=o.length)}i.toString=function(){if(this.i)return this.i;if(!this.g)return"";const t=[],s=Array.from(this.g.keys());for(let c=0;c<s.length;c++){var o=s[c];const y=Ze(o);o=xi(this,o);for(let w=0;w<o.length;w++){let T=y;o[w]!==""&&(T+="="+Ze(o[w])),t.push(T)}}return this.i=t.join("&")};function Bi(t){const s=new st;return s.i=t.i,t.g&&(s.g=new Map(t.g),s.h=t.h),s}function Be(t,s){return s=String(s),t.j&&(s=s.toLowerCase()),s}function no(t,s){s&&!t.j&&(ke(t),t.i=null,t.g.forEach(function(o,c){const y=c.toLowerCase();c!=y&&(Mi(this,c),Fi(this,y,o))},t)),t.j=s}function io(t,s){const o=new Qe;if(h.Image){const c=new Image;c.onload=C(fe,o,"TestLoadImage: loaded",!0,s,c),c.onerror=C(fe,o,"TestLoadImage: error",!1,s,c),c.onabort=C(fe,o,"TestLoadImage: abort",!1,s,c),c.ontimeout=C(fe,o,"TestLoadImage: timeout",!1,s,c),h.setTimeout(function(){c.ontimeout&&c.ontimeout()},1e4),c.src=t}else s(!1)}function ro(t,s){const o=new Qe,c=new AbortController,y=setTimeout(()=>{c.abort(),fe(o,"TestPingServer: timeout",!1,s)},1e4);fetch(t,{signal:c.signal}).then(w=>{clearTimeout(y),w.ok?fe(o,"TestPingServer: ok",!0,s):fe(o,"TestPingServer: server error",!1,s)}).catch(()=>{clearTimeout(y),fe(o,"TestPingServer: error",!1,s)})}function fe(t,s,o,c,y){try{y&&(y.onload=null,y.onerror=null,y.onabort=null,y.ontimeout=null),c(o)}catch{}}function so(){this.g=new Hs}function Rn(t){this.i=t.Sb||null,this.h=t.ab||!1}S(Rn,gi),Rn.prototype.g=function(){return new Nt(this.i,this.h)};function Nt(t,s){B.call(this),this.H=t,this.o=s,this.m=void 0,this.status=this.readyState=0,this.responseType=this.responseText=this.response=this.statusText="",this.onreadystatechange=null,this.A=new Headers,this.h=null,this.F="GET",this.D="",this.g=!1,this.B=this.j=this.l=null,this.v=new AbortController}S(Nt,B),i=Nt.prototype,i.open=function(t,s){if(this.readyState!=0)throw this.abort(),Error("Error reopening a connection");this.F=t,this.D=s,this.readyState=1,at(this)},i.send=function(t){if(this.readyState!=1)throw this.abort(),Error("need to call open() first. ");if(this.v.signal.aborted)throw this.abort(),Error("Request was aborted.");this.g=!0;const s={headers:this.A,method:this.F,credentials:this.m,cache:void 0,signal:this.v.signal};t&&(s.body=t),(this.H||h).fetch(new Request(this.D,s)).then(this.Pa.bind(this),this.ga.bind(this))},i.abort=function(){this.response=this.responseText="",this.A=new Headers,this.status=0,this.v.abort(),this.j&&this.j.cancel("Request was aborted.").catch(()=>{}),this.readyState>=1&&this.g&&this.readyState!=4&&(this.g=!1,ot(this)),this.readyState=0},i.Pa=function(t){if(this.g&&(this.l=t,this.h||(this.status=this.l.status,this.statusText=this.l.statusText,this.h=t.headers,this.readyState=2,at(this)),this.g&&(this.readyState=3,at(this),this.g)))if(this.responseType==="arraybuffer")t.arrayBuffer().then(this.Na.bind(this),this.ga.bind(this));else if(typeof h.ReadableStream<"u"&&"body"in t){if(this.j=t.body.getReader(),this.o){if(this.responseType)throw Error('responseType must be empty for "streamBinaryChunks" mode responses.');this.response=[]}else this.response=this.responseText="",this.B=new TextDecoder;ji(this)}else t.text().then(this.Oa.bind(this),this.ga.bind(this))};function ji(t){t.j.read().then(t.Ma.bind(t)).catch(t.ga.bind(t))}i.Ma=function(t){if(this.g){if(this.o&&t.value)this.response.push(t.value);else if(!this.o){var s=t.value?t.value:new Uint8Array(0);(s=this.B.decode(s,{stream:!t.done}))&&(this.response=this.responseText+=s)}t.done?ot(this):at(this),this.readyState==3&&ji(this)}},i.Oa=function(t){this.g&&(this.response=this.responseText=t,ot(this))},i.Na=function(t){this.g&&(this.response=t,ot(this))},i.ga=function(){this.g&&ot(this)};function ot(t){t.readyState=4,t.l=null,t.j=null,t.B=null,at(t)}i.setRequestHeader=function(t,s){this.A.append(t,s)},i.getResponseHeader=function(t){return this.h&&this.h.get(t.toLowerCase())||""},i.getAllResponseHeaders=function(){if(!this.h)return"";const t=[],s=this.h.entries();for(var o=s.next();!o.done;)o=o.value,t.push(o[0]+": "+o[1]),o=s.next();return t.join(`\r
`)};function at(t){t.onreadystatechange&&t.onreadystatechange.call(t)}Object.defineProperty(Nt.prototype,"withCredentials",{get:function(){return this.m==="include"},set:function(t){this.m=t?"include":"same-origin"}});function Hi(t){let s="";return At(t,function(o,c){s+=c,s+=":",s+=o,s+=`\r
`}),s}function kn(t,s,o){e:{for(c in o){var c=!1;break e}c=!0}c||(o=Hi(o),typeof t=="string"?o!=null&&Ze(o):O(t,s,o))}function L(t){B.call(this),this.headers=new Map,this.L=t||null,this.h=!1,this.g=null,this.D="",this.o=0,this.l="",this.j=this.B=this.v=this.A=!1,this.m=null,this.F="",this.H=!1}S(L,B);var oo=/^https?$/i,ao=["POST","PUT"];i=L.prototype,i.Fa=function(t){this.H=t},i.ea=function(t,s,o,c){if(this.g)throw Error("[goog.net.XhrIo] Object is active with another request="+this.D+"; newUri="+t);s=s?s.toUpperCase():"GET",this.D=t,this.l="",this.o=0,this.A=!1,this.h=!0,this.g=this.L?this.L.g():Ei.g(),this.g.onreadystatechange=P(E(this.Ca,this));try{this.B=!0,this.g.open(s,String(t),!0),this.B=!1}catch(w){Vi(this,w);return}if(t=o||"",o=new Map(this.headers),c)if(Object.getPrototypeOf(c)===Object.prototype)for(var y in c)o.set(y,c[y]);else if(typeof c.keys=="function"&&typeof c.get=="function")for(const w of c.keys())o.set(w,c.get(w));else throw Error("Unknown input type for opt_headers: "+String(c));c=Array.from(o.keys()).find(w=>w.toLowerCase()=="content-type"),y=h.FormData&&t instanceof h.FormData,!(Array.prototype.indexOf.call(ao,s,void 0)>=0)||c||y||o.set("Content-Type","application/x-www-form-urlencoded;charset=utf-8");for(const[w,T]of o)this.g.setRequestHeader(w,T);this.F&&(this.g.responseType=this.F),"withCredentials"in this.g&&this.g.withCredentials!==this.H&&(this.g.withCredentials=this.H);try{this.m&&(clearTimeout(this.m),this.m=null),this.v=!0,this.g.send(t),this.v=!1}catch(w){Vi(this,w)}};function Vi(t,s){t.h=!1,t.g&&(t.j=!0,t.g.abort(),t.j=!1),t.l=s,t.o=5,$i(t),Lt(t)}function $i(t){t.A||(t.A=!0,j(t,"complete"),j(t,"error"))}i.abort=function(t){this.g&&this.h&&(this.h=!1,this.j=!0,this.g.abort(),this.j=!1,this.o=t||7,j(this,"complete"),j(this,"abort"),Lt(this))},i.N=function(){this.g&&(this.h&&(this.h=!1,this.j=!0,this.g.abort(),this.j=!1),Lt(this,!0)),L.Z.N.call(this)},i.Ca=function(){this.u||(this.B||this.v||this.j?Wi(this):this.Xa())},i.Xa=function(){Wi(this)};function Wi(t){if(t.h&&typeof l<"u"){if(t.v&&de(t)==4)setTimeout(t.Ca.bind(t),0);else if(j(t,"readystatechange"),de(t)==4){t.h=!1;try{const w=t.ca();e:switch(w){case 200:case 201:case 202:case 204:case 206:case 304:case 1223:var s=!0;break e;default:s=!1}var o;if(!(o=s)){var c;if(c=w===0){let T=String(t.D).match(Ni)[1]||null;!T&&h.self&&h.self.location&&(T=h.self.location.protocol.slice(0,-1)),c=!oo.test(T?T.toLowerCase():"")}o=c}if(o)j(t,"complete"),j(t,"success");else{t.o=6;try{var y=de(t)>2?t.g.statusText:""}catch{y=""}t.l=y+" ["+t.ca()+"]",$i(t)}}finally{Lt(t)}}}}function Lt(t,s){if(t.g){t.m&&(clearTimeout(t.m),t.m=null);const o=t.g;t.g=null,s||j(t,"ready");try{o.onreadystatechange=null}catch{}}}i.isActive=function(){return!!this.g};function de(t){return t.g?t.g.readyState:0}i.ca=function(){try{return de(this)>2?this.g.status:-1}catch{return-1}},i.la=function(){try{return this.g?this.g.responseText:""}catch{return""}},i.La=function(t){if(this.g){var s=this.g.responseText;return t&&s.indexOf(t)==0&&(s=s.substring(t.length)),js(s)}};function zi(t){try{if(!t.g)return null;if("response"in t.g)return t.g.response;switch(t.F){case"":case"text":return t.g.responseText;case"arraybuffer":if("mozResponseArrayBuffer"in t.g)return t.g.mozResponseArrayBuffer}return null}catch{return null}}function co(t){const s={};t=(t.g&&de(t)>=2&&t.g.getAllResponseHeaders()||"").split(`\r
`);for(let c=0;c<t.length;c++){if(f(t[c]))continue;var o=Gs(t[c]);const y=o[0];if(o=o[1],typeof o!="string")continue;o=o.trim();const w=s[y]||[];s[y]=w,w.push(o)}Ls(s,function(c){return c.join(", ")})}i.ya=function(){return this.o},i.Ha=function(){return typeof this.l=="string"?this.l:String(this.l)};function ct(t,s,o){return o&&o.internalChannelParams&&o.internalChannelParams[t]||s}function Gi(t){this.za=0,this.i=[],this.j=new Qe,this.ba=this.na=this.J=this.W=this.g=this.wa=this.G=this.H=this.u=this.U=this.o=null,this.Ya=this.V=0,this.Sa=ct("failFast",!1,t),this.F=this.C=this.v=this.m=this.l=null,this.X=!0,this.xa=this.K=-1,this.Y=this.A=this.D=0,this.Qa=ct("baseRetryDelayMs",5e3,t),this.Za=ct("retryDelaySeedMs",1e4,t),this.Ta=ct("forwardChannelMaxRetries",2,t),this.va=ct("forwardChannelRequestTimeoutMs",2e4,t),this.ma=t&&t.xmlHttpFactory||void 0,this.Ua=t&&t.Rb||void 0,this.Aa=t&&t.useFetchStreams||!1,this.O=void 0,this.L=t&&t.supportsCrossDomainXhr||!1,this.M="",this.h=new Pi(t&&t.concurrentRequestLimit),this.Ba=new so,this.S=t&&t.fastHandshake||!1,this.R=t&&t.encodeInitMessageHeaders||!1,this.S&&this.R&&(this.R=!1),this.Ra=t&&t.Pb||!1,t&&t.ua&&this.j.ua(),t&&t.forceLongPolling&&(this.X=!1),this.aa=!this.S&&this.X&&t&&t.detectBufferingProxy||!1,this.ia=void 0,t&&t.longPollingTimeout&&t.longPollingTimeout>0&&(this.ia=t.longPollingTimeout),this.ta=void 0,this.T=0,this.P=!1,this.ja=this.B=null}i=Gi.prototype,i.ka=8,i.I=1,i.connect=function(t,s,o,c){H(0),this.W=t,this.H=s||{},o&&c!==void 0&&(this.H.OSID=o,this.H.OAID=c),this.F=this.X,this.J=tr(this,null,this.W),Ut(this)};function On(t){if(Ki(t),t.I==3){var s=t.V++,o=Q(t.J);if(O(o,"SID",t.M),O(o,"RID",s),O(o,"TYPE","terminate"),ht(t,o),s=new le(t,t.j,s),s.M=2,s.A=Dt(Q(o)),o=!1,h.navigator&&h.navigator.sendBeacon)try{o=h.navigator.sendBeacon(s.A.toString(),"")}catch{}!o&&h.Image&&(new Image().src=s.A,o=!0),o||(s.g=nr(s.j,null),s.g.ea(s.A)),s.F=Date.now(),Ot(s)}er(t)}function Mt(t){t.g&&(Nn(t),t.g.cancel(),t.g=null)}function Ki(t){Mt(t),t.v&&(h.clearTimeout(t.v),t.v=null),xt(t),t.h.cancel(),t.m&&(typeof t.m=="number"&&h.clearTimeout(t.m),t.m=null)}function Ut(t){if(!Ri(t.h)&&!t.m){t.m=!0;var s=t.Ea;he||u(),G||(he(),G=!0),g.add(s,t),t.D=0}}function ho(t,s){return ki(t.h)>=t.h.j-(t.m?1:0)?!1:t.m?(t.i=s.G.concat(t.i),!0):t.I==1||t.I==2||t.D>=(t.Sa?0:t.Ta)?!1:(t.m=Ye(E(t.Ea,t,s),Zi(t,t.D)),t.D++,!0)}i.Ea=function(t){if(this.m)if(this.m=null,this.I==1){if(!t){this.V=Math.floor(Math.random()*1e5),t=this.V++;const y=new le(this,this.j,t);let w=this.o;if(this.U&&(w?(w=si(w),ai(w,this.U)):w=this.U),this.u!==null||this.R||(y.J=w,w=null),this.S)e:{for(var s=0,o=0;o<this.i.length;o++){t:{var c=this.i[o];if("__data__"in c.map&&(c=c.map.__data__,typeof c=="string")){c=c.length;break t}c=void 0}if(c===void 0)break;if(s+=c,s>4096){s=o;break e}if(s===4096||o===this.i.length-1){s=o+1;break e}}s=1e3}else s=1e3;s=Ji(this,y,s),o=Q(this.J),O(o,"RID",t),O(o,"CVER",22),this.G&&O(o,"X-HTTP-Session-Id",this.G),ht(this,o),w&&(this.R?s="headers="+Ze(Hi(w))+"&"+s:this.u&&kn(o,this.u,w)),Cn(this.h,y),this.Ra&&O(o,"TYPE","init"),this.S?(O(o,"$req",s),O(o,"SID","null"),y.U=!0,Tn(y,o,null)):Tn(y,o,s),this.I=2}}else this.I==3&&(t?qi(this,t):this.i.length==0||Ri(this.h)||qi(this))};function qi(t,s){var o;s?o=s.l:o=t.V++;const c=Q(t.J);O(c,"SID",t.M),O(c,"RID",o),O(c,"AID",t.K),ht(t,c),t.u&&t.o&&kn(c,t.u,t.o),o=new le(t,t.j,o,t.D+1),t.u===null&&(o.J=t.o),s&&(t.i=s.G.concat(t.i)),s=Ji(t,o,1e3),o.H=Math.round(t.va*.5)+Math.round(t.va*.5*Math.random()),Cn(t.h,o),Tn(o,c,s)}function ht(t,s){t.H&&At(t.H,function(o,c){O(s,c,o)}),t.l&&At({},function(o,c){O(s,c,o)})}function Ji(t,s,o){o=Math.min(t.i.length,o);const c=t.l?E(t.l.Ka,t.l,t):null;e:{var y=t.i;let A=-1;for(;;){const x=["count="+o];A==-1?o>0?(A=y[0].g,x.push("ofs="+A)):A=0:x.push("ofs="+A);let R=!0;for(let F=0;F<o;F++){var w=y[F].g;const Z=y[F].map;if(w-=A,w<0)A=Math.max(0,y[F].g-100),R=!1;else try{w="req"+w+"_"||"";try{var T=Z instanceof Map?Z:Object.entries(Z);for(const[De,pe]of T){let ge=pe;I(pe)&&(ge=_n(pe)),x.push(w+De+"="+encodeURIComponent(ge))}}catch(De){throw x.push(w+"type="+encodeURIComponent("_badmap")),De}}catch{c&&c(Z)}}if(R){T=x.join("&");break e}}T=void 0}return t=t.i.splice(0,o),s.G=t,T}function Xi(t){if(!t.g&&!t.v){t.Y=1;var s=t.Da;he||u(),G||(he(),G=!0),g.add(s,t),t.A=0}}function Dn(t){return t.g||t.v||t.A>=3?!1:(t.Y++,t.v=Ye(E(t.Da,t),Zi(t,t.A)),t.A++,!0)}i.Da=function(){if(this.v=null,Yi(this),this.aa&&!(this.P||this.g==null||this.T<=0)){var t=4*this.T;this.j.info("BP detection timer enabled: "+t),this.B=Ye(E(this.Wa,this),t)}},i.Wa=function(){this.B&&(this.B=null,this.j.info("BP detection timeout reached."),this.j.info("Buffering proxy detected and switch to long-polling!"),this.F=!1,this.P=!0,H(10),Mt(this),Yi(this))};function Nn(t){t.B!=null&&(h.clearTimeout(t.B),t.B=null)}function Yi(t){t.g=new le(t,t.j,"rpc",t.Y),t.u===null&&(t.g.J=t.o),t.g.P=0;var s=Q(t.na);O(s,"RID","rpc"),O(s,"SID",t.M),O(s,"AID",t.K),O(s,"CI",t.F?"0":"1"),!t.F&&t.ia&&O(s,"TO",t.ia),O(s,"TYPE","xmlhttp"),ht(t,s),t.u&&t.o&&kn(s,t.u,t.o),t.O&&(t.g.H=t.O);var o=t.g;t=t.ba,o.M=1,o.A=Dt(Q(s)),o.u=null,o.R=!0,Si(o,t)}i.Va=function(){this.C!=null&&(this.C=null,Mt(this),Dn(this),H(19))};function xt(t){t.C!=null&&(h.clearTimeout(t.C),t.C=null)}function Qi(t,s){var o=null;if(t.g==s){xt(t),Nn(t),t.g=null;var c=2}else if(An(t.h,s))o=s.G,Oi(t.h,s),c=1;else return;if(t.I!=0){if(s.o)if(c==1){o=s.u?s.u.length:0,s=Date.now()-s.F;var y=t.D;c=Rt(),j(c,new Ii(c,o)),Ut(t)}else Xi(t);else if(y=s.m,y==3||y==0&&s.X>0||!(c==1&&ho(t,s)||c==2&&Dn(t)))switch(o&&o.length>0&&(s=t.h,s.i=s.i.concat(o)),y){case 1:Oe(t,5);break;case 4:Oe(t,10);break;case 3:Oe(t,6);break;default:Oe(t,2)}}}function Zi(t,s){let o=t.Qa+Math.floor(Math.random()*t.Za);return t.isActive()||(o*=2),o*s}function Oe(t,s){if(t.j.info("Error code "+s),s==2){var o=E(t.bb,t),c=t.Ua;const y=!c;c=new ue(c||"//www.google.com/images/cleardot.gif"),h.location&&h.location.protocol=="http"||tt(c,"https"),Dt(c),y?io(c.toString(),o):ro(c.toString(),o)}else H(2);t.I=0,t.l&&t.l.pa(s),er(t),Ki(t)}i.bb=function(t){t?(this.j.info("Successfully pinged google.com"),H(2)):(this.j.info("Failed to ping google.com"),H(1))};function er(t){if(t.I=0,t.ja=[],t.l){const s=Di(t.h);(s.length!=0||t.i.length!=0)&&(D(t.ja,s),D(t.ja,t.i),t.h.i.length=0,N(t.i),t.i.length=0),t.l.oa()}}function tr(t,s,o){var c=o instanceof ue?Q(o):new ue(o);if(c.g!="")s&&(c.g=s+"."+c.g),nt(c,c.u);else{var y=h.location;c=y.protocol,s=s?s+"."+y.hostname:y.hostname,y=+y.port;const w=new ue(null);c&&tt(w,c),s&&(w.g=s),y&&nt(w,y),o&&(w.h=o),c=w}return o=t.G,s=t.wa,o&&s&&O(c,o,s),O(c,"VER",t.ka),ht(t,c),c}function nr(t,s,o){if(s&&!t.L)throw Error("Can't create secondary domain capable XhrIo object.");return s=t.Aa&&!t.ma?new L(new Rn({ab:o})):new L(t.ma),s.Fa(t.L),s}i.isActive=function(){return!!this.l&&this.l.isActive(this)};function ir(){}i=ir.prototype,i.ra=function(){},i.qa=function(){},i.pa=function(){},i.oa=function(){},i.isActive=function(){return!0},i.Ka=function(){};function Ft(){}Ft.prototype.g=function(t,s){return new W(t,s)};function W(t,s){B.call(this),this.g=new Gi(s),this.l=t,this.h=s&&s.messageUrlParams||null,t=s&&s.messageHeaders||null,s&&s.clientProtocolHeaderRequired&&(t?t["X-Client-Protocol"]="webchannel":t={"X-Client-Protocol":"webchannel"}),this.g.o=t,t=s&&s.initMessageHeaders||null,s&&s.messageContentType&&(t?t["X-WebChannel-Content-Type"]=s.messageContentType:t={"X-WebChannel-Content-Type":s.messageContentType}),s&&s.sa&&(t?t["X-WebChannel-Client-Profile"]=s.sa:t={"X-WebChannel-Client-Profile":s.sa}),this.g.U=t,(t=s&&s.Qb)&&!f(t)&&(this.g.u=t),this.A=s&&s.supportsCrossDomainXhr||!1,this.v=s&&s.sendRawJson||!1,(s=s&&s.httpSessionIdParam)&&!f(s)&&(this.g.G=s,t=this.h,t!==null&&s in t&&(t=this.h,s in t&&delete t[s])),this.j=new je(this)}S(W,B),W.prototype.m=function(){this.g.l=this.j,this.A&&(this.g.L=!0),this.g.connect(this.l,this.h||void 0)},W.prototype.close=function(){On(this.g)},W.prototype.o=function(t){var s=this.g;if(typeof t=="string"){var o={};o.__data__=t,t=o}else this.v&&(o={},o.__data__=_n(t),t=o);s.i.push(new Js(s.Ya++,t)),s.I==3&&Ut(s)},W.prototype.N=function(){this.g.l=null,delete this.j,On(this.g),delete this.g,W.Z.N.call(this)};function rr(t){wn.call(this),t.__headers__&&(this.headers=t.__headers__,this.statusCode=t.__status__,delete t.__headers__,delete t.__status__);var s=t.__sm__;if(s){e:{for(const o in s){t=o;break e}t=void 0}(this.i=t)&&(t=this.i,s=s!==null&&t in s?s[t]:void 0),this.data=s}else this.data=t}S(rr,wn);function sr(){In.call(this),this.status=1}S(sr,In);function je(t){this.g=t}S(je,ir),je.prototype.ra=function(){j(this.g,"a")},je.prototype.qa=function(t){j(this.g,new rr(t))},je.prototype.pa=function(t){j(this.g,new sr)},je.prototype.oa=function(){j(this.g,"b")},Ft.prototype.createWebChannel=Ft.prototype.g,W.prototype.send=W.prototype.o,W.prototype.open=W.prototype.m,W.prototype.close=W.prototype.close,hl=function(){return new Ft},cl=function(){return Rt()},al=Pe,ol={jb:0,mb:1,nb:2,Hb:3,Mb:4,Jb:5,Kb:6,Ib:7,Gb:8,Lb:9,PROXY:10,NOPROXY:11,Eb:12,Ab:13,Bb:14,zb:15,Cb:16,Db:17,fb:18,eb:19,gb:20},kt.NO_ERROR=0,kt.TIMEOUT=8,kt.HTTP_ERROR=6,sl=kt,vi.COMPLETE="complete",rl=vi,mi.EventType=Je,Je.OPEN="a",Je.CLOSE="b",Je.ERROR="c",Je.MESSAGE="d",B.prototype.listen=B.prototype.J,il=mi,L.prototype.listenOnce=L.prototype.K,L.prototype.getLastError=L.prototype.Ha,L.prototype.getLastErrorCode=L.prototype.ya,L.prototype.getStatus=L.prototype.ca,L.prototype.getResponseJson=L.prototype.La,L.prototype.getResponseText=L.prototype.la,L.prototype.send=L.prototype.ea,L.prototype.setWithCredentials=L.prototype.Fa,nl=L}).apply(typeof Ht<"u"?Ht:typeof self<"u"?self:typeof window<"u"?window:{});export{wl as A,bl as B,ze as C,_l as D,al as E,Se as F,we as G,dl as H,el as I,Na as J,Gc as K,zr as L,tl as M,Il as N,ol as S,il as W,nl as X,qr as _,La as a,ll as b,ul as c,We as d,k as e,fl as f,z as g,V as h,Jn as i,cl as j,rl as k,sl as l,hl as m,K as n,gt as o,No as p,vt as q,He as r,vl as s,Ke as t,pl as u,Tl as v,yl as w,ml as x,gl as y,El as z};
