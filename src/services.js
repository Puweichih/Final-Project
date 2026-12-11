import { PLACES, ORIGINS } from './data.js';
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut as firebaseSignOut } from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js';
import { firebaseAuth } from './firebase.js';

const STORE_PREFIX = 'jiasa-user-data-v2:';
const wait = (ms=350) => new Promise(resolve => setTimeout(resolve, ms));
const clone = value => JSON.parse(JSON.stringify(value));

function freshState(){
  return {
    user: null,
    preferences: { radiusKm:2, budgetMaxTwd:null, minRating:null, openNowOnly:false, savedManualOrigin:null },
    restaurants: [],
    records: [],
    simulation: { placesFailure:false, writeFailure:false }
  };
}

function load(userId){ try { const loaded={ ...freshState(), ...JSON.parse(localStorage.getItem(`${STORE_PREFIX}${userId}`) || '{}') }; const seen=new Set(); const original=loaded.restaurants||[]; loaded.restaurants=original.filter(r=>{if(['m-1','m-2'].includes(r.id))return false;const name=String(r.name||'').trim().toLocaleLowerCase();const place=String(r.address||`${r.latitude??''},${r.longitude??''}`).trim().toLocaleLowerCase();const key=`${name}|${place}`;if(seen.has(key))return false;seen.add(key);return true}); return loaded; } catch { return freshState(); } }
let state = freshState();
let currentUid = null;
function persist(){ if(currentUid) localStorage.setItem(`${STORE_PREFIX}${currentUid}`, JSON.stringify(state)); }

export const authService = {
  currentUser: () => firebaseAuth.currentUser,
  onChange(callback){ return onAuthStateChanged(firebaseAuth, callback); },
  async signIn(){ const provider=new GoogleAuthProvider(); provider.setCustomParameters({prompt:'select_account'}); const result=await signInWithPopup(firebaseAuth,provider); return result.user; },
  async signOut(){ await firebaseSignOut(firebaseAuth); },
};

function requireUser(){ const user=authService.currentUser(); if(!user) throw new Error('請先登入後再使用個人資料。'); if(currentUid!==user.uid){state=load(user.uid);currentUid=user.uid;} return user; }
export const dataService = {
  async read(){ requireUser(); await wait(220); return clone({preferences:state.preferences, restaurants:state.restaurants, records:state.records}); },
  async savePreferences(preferences){ requireUser(); await wait(220); if(state.simulation.writeFailure) throw new Error('模擬本機儲存失敗：請檢查網路後重試。'); state.preferences={...state.preferences,...preferences}; persist(); return clone(state.preferences); },
  async saveRestaurant(restaurant){ requireUser(); await wait(220); if(state.simulation.writeFailure) throw new Error('模擬本機儲存失敗：店家尚未儲存。'); const now=new Date().toISOString(); const item={...restaurant, id:restaurant.id||`m-${crypto.randomUUID()}`, source:restaurant.source||'manual', createdAt:restaurant.createdAt||now, updatedAt:now}; const i=state.restaurants.findIndex(x=>x.id===item.id); i<0?state.restaurants.push(item):state.restaurants.splice(i,1,item); persist(); return clone(item); },
  async deleteRestaurant(id){ requireUser(); await wait(160); if(state.simulation.writeFailure) throw new Error('模擬本機儲存失敗：店家尚未刪除。'); state.restaurants=state.restaurants.filter(x=>x.id!==id); persist(); },
  async saveRecord(record){ requireUser(); await wait(220); if(state.simulation.writeFailure) throw new Error('模擬本機儲存失敗：用餐紀錄尚未儲存。'); const now=new Date().toISOString(); const item={...record,id:record.id||`r-${crypto.randomUUID()}`,createdAt:record.createdAt||now,updatedAt:now}; const i=state.records.findIndex(x=>x.id===item.id); i<0?state.records.push(item):state.records.splice(i,1,item); persist(); return clone(item); },
  async deleteRecord(id){ requireUser(); await wait(160); if(state.simulation.writeFailure) throw new Error('模擬本機儲存失敗：用餐紀錄尚未刪除。'); state.records=state.records.filter(x=>x.id!==id); persist(); },
  setSimulation(key,value){ requireUser(); state.simulation[key]=value; persist(); },
};

export const placesService = {
  async search(origin, radiusKm){ await wait(600); if(state.simulation.placesFailure) throw new Error('地點服務暫時無法使用，請稍後重試。你仍可管理個人手動店家。'); return clone(PLACES.filter(p=>distanceKm(origin,p)<=radiusKm+0.15)); },
  searchOrigin(query){ const q=query.trim().toLowerCase(); if(!q) return []; return ORIGINS.filter(o=>o.label.toLowerCase().includes(q)).slice(0,5).map(clone); },
  async locate(){ if(!navigator.geolocation) throw new Error('此瀏覽器不支援定位，請改用手動搜尋地點。'); return new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(p=>resolve({lat:p.coords.latitude,lng:p.coords.longitude,label:'目前位置'}),()=>reject(new Error('無法取得目前位置，請允許定位或改用手動搜尋。')),{timeout:8000,maximumAge:60000})); },
};

export function distanceKm(a,b){ const rad=v=>v*Math.PI/180; const dLat=rad(b.latitude-a.lat), dLng=rad(b.longitude-a.lng), x=Math.sin(dLat/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.latitude))*Math.sin(dLng/2)**2; return 6371*2*Math.atan2(Math.sqrt(x),Math.sqrt(1-x)); }
export function getDemoStatus(){ return clone(state.simulation); }
