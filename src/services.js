import { ORIGINS } from './data.js';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js';
import { firebaseAuth, firestoreDb } from './firebase.js';

const STORE_PREFIX = 'jiasa-user-data-v2:';
const clone = value => JSON.parse(JSON.stringify(value));
const freshState = () => ({
  preferences: { radiusKm: 2, budgetMaxTwd: null, minRating: null, openNowOnly: false, savedManualOrigin: null },
  restaurants: [],
  records: [],
});

function load(userId) {
  try {
    const loaded = { ...freshState(), ...JSON.parse(localStorage.getItem(STORE_PREFIX + userId) || '{}') };
    loaded.preferences = { ...freshState().preferences, ...(loaded.preferences || {}) };
    delete loaded.simulation;
    const seen = new Set();
    loaded.restaurants = (loaded.restaurants || []).filter(restaurant => {
      if (['m-1', 'm-2'].includes(restaurant.id)) return false;
      const name = String(restaurant.name || '').trim().toLocaleLowerCase();
      const place = String(restaurant.address || (String(restaurant.latitude ?? '') + ',' + String(restaurant.longitude ?? ''))).trim().toLocaleLowerCase();
      const key = name + '|' + place;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    return loaded;
  } catch {
    return freshState();
  }
}

let state = freshState();
let currentUid = null;
const initializationTasks = new Map();

function persist() {
  if (currentUid) localStorage.setItem(STORE_PREFIX + currentUid, JSON.stringify(state));
}

function useUser(user) {
  if (user && currentUid !== user.uid) {
    state = load(user.uid);
    currentUid = user.uid;
  } else if (!user) {
    state = freshState();
    currentUid = null;
  }
}

export const authService = {
  currentUser: () => firebaseAuth.currentUser,
  onChange(callback) {
    return onAuthStateChanged(firebaseAuth, user => {
      useUser(user);
      callback(user);
    });
  },
  async signIn() {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const result = await signInWithPopup(firebaseAuth, provider);
    return result.user;
  },
  async signOut() {
    await firebaseSignOut(firebaseAuth);
  },
};

function requireUser() {
  const user = authService.currentUser();
  if (!user) throw new Error('請先登入後再使用個人資料。');
  useUser(user);
  return user;
}

function userRef(user) {
  return doc(firestoreDb, 'users', user.uid);
}

function userCollection(user, name) {
  return collection(firestoreDb, 'users', user.uid, name);
}

function cleanUndefined(value) {
  if (Array.isArray(value)) return value.map(cleanUndefined);
  if (!value || typeof value !== 'object' || value instanceof Date) return value;
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return value;
  return Object.fromEntries(Object.entries(value)
    .filter(([, item]) => item !== undefined)
    .map(([key, item]) => [key, cleanUndefined(item)]));
}

function toISO(value) {
  return value && typeof value.toDate === 'function' ? value.toDate().toISOString() : value ?? null;
}

function fromSnapshot(snapshot) {
  const data = snapshot.data();
  return { ...data, id: snapshot.id, createdAt: toISO(data.createdAt), updatedAt: toISO(data.updatedAt) };
}

function restaurantRef(user, id) {
  return doc(firestoreDb, 'users', user.uid, 'restaurants', id);
}

function recordRef(user, id) {
  return doc(firestoreDb, 'users', user.uid, 'records', id);
}

async function migrateLocalData(user) {
  const userDocument = userRef(user);
  const userSnapshot = await getDoc(userDocument);
  if (userSnapshot.exists() && userSnapshot.data().migrationComplete !== false) return;

  if (!userSnapshot.exists()) {
    try {
      await setDoc(userDocument, {
        uid: user.uid,
        preferences: cleanUndefined(state.preferences),
        migrationComplete: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      const concurrentSnapshot = await getDoc(userDocument);
      if (!concurrentSnapshot.exists() || concurrentSnapshot.data().migrationComplete !== false) throw error;
    }
  }

  // Migrate this account's existing browser data once. A false completion marker
  // lets a later login retry safely if the browser closes during the migration.
  const writes = [];
  const restaurants = [...new Map(state.restaurants.map(item => [item.id, item])).values()];
  const records = [...new Map(state.records.map(item => [item.id, item])).values()];
  const [existingRestaurantSnapshot, existingRecordSnapshot] = await Promise.all([
    getDocs(userCollection(user, 'restaurants')),
    getDocs(userCollection(user, 'records')),
  ]);
  const restaurantCreatedAt = new Map(existingRestaurantSnapshot.docs.map(snapshot => [snapshot.id, snapshot.data().createdAt]));
  const recordCreatedAt = new Map(existingRecordSnapshot.docs.map(snapshot => [snapshot.id, snapshot.data().createdAt]));
  for (const item of restaurants) {
    if (!item.id) continue;
    writes.push({
      ref: restaurantRef(user, String(item.id)),
      data: cleanUndefined({
        ...item,
        uid: user.uid,
        createdAt: restaurantCreatedAt.get(String(item.id)) || serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    });
  }
  for (const item of records) {
    if (!item.id) continue;
    writes.push({
      ref: recordRef(user, String(item.id)),
      data: cleanUndefined({
        ...item,
        uid: user.uid,
        createdAt: recordCreatedAt.get(String(item.id)) || serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    });
  }
  for (let offset = 0; offset < writes.length; offset += 450) {
    const batch = writeBatch(firestoreDb);
    for (const write of writes.slice(offset, offset + 450)) batch.set(write.ref, write.data);
    await batch.commit();
  }

  await setDoc(userDocument, {
    uid: user.uid,
    migrationComplete: true,
    updatedAt: serverTimestamp(),
  }, { merge: true });
}

async function ensureInitialized(user) {
  let task = initializationTasks.get(user.uid);
  if (!task) {
    task = migrateLocalData(user);
    initializationTasks.set(user.uid, task);
    task.catch(() => initializationTasks.delete(user.uid));
  }
  await task;
}

function restaurantList(snapshot) {
  const seen = new Set();
  return snapshot.docs.map(fromSnapshot).filter(restaurant => {
    const name = String(restaurant.name || '').trim().toLocaleLowerCase();
    const place = String(restaurant.address || (String(restaurant.latitude ?? '') + ',' + String(restaurant.longitude ?? ''))).trim().toLocaleLowerCase();
    const key = name + '|' + place;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export const dataService = {
  async read() {
    const user = requireUser();
    await ensureInitialized(user);
    const [userSnapshot, restaurantSnapshot, recordSnapshot] = await Promise.all([
      getDoc(userRef(user)),
      getDocs(userCollection(user, 'restaurants')),
      getDocs(userCollection(user, 'records')),
    ]);
    state.preferences = { ...freshState().preferences, ...(userSnapshot.data()?.preferences || {}) };
    state.restaurants = restaurantList(restaurantSnapshot);
    state.records = recordSnapshot.docs.map(fromSnapshot);
    persist();
    return clone({ preferences: state.preferences, restaurants: state.restaurants, records: state.records });
  },
  async savePreferences(preferences) {
    const user = requireUser();
    await ensureInitialized(user);
    state.preferences = { ...state.preferences, ...preferences };
    await setDoc(userRef(user), {
      uid: user.uid,
      preferences: cleanUndefined(state.preferences),
      updatedAt: serverTimestamp(),
    }, { merge: true });
    persist();
    return clone(state.preferences);
  },
  async saveRestaurant(restaurant) {
    const user = requireUser();
    await ensureInitialized(user);
    const now = new Date().toISOString();
    const item = {
      ...restaurant,
      id: restaurant.id || ('m-' + crypto.randomUUID()),
      source: restaurant.source || 'manual',
      createdAt: restaurant.createdAt || now,
      updatedAt: now,
    };
    const ref = restaurantRef(user, String(item.id));
    const existing = await getDoc(ref);
    await setDoc(ref, cleanUndefined({
      ...item,
      uid: user.uid,
      createdAt: existing.exists() ? existing.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    }));
    const index = state.restaurants.findIndex(value => value.id === item.id);
    if (index < 0) state.restaurants.push(item);
    else state.restaurants.splice(index, 1, item);
    persist();
    return clone(item);
  },
  async deleteRestaurant(id) {
    const user = requireUser();
    await ensureInitialized(user);
    await deleteDoc(restaurantRef(user, String(id)));
    state.restaurants = state.restaurants.filter(item => item.id !== id);
    persist();
  },
  async saveRecord(record) {
    const user = requireUser();
    await ensureInitialized(user);
    const now = new Date().toISOString();
    const item = { ...record, id: record.id || ('r-' + crypto.randomUUID()), createdAt: record.createdAt || now, updatedAt: now };
    const ref = recordRef(user, String(item.id));
    const existing = await getDoc(ref);
    await setDoc(ref, cleanUndefined({
      ...item,
      uid: user.uid,
      createdAt: existing.exists() ? existing.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    }));
    const index = state.records.findIndex(value => value.id === item.id);
    if (index < 0) state.records.push(item);
    else state.records.splice(index, 1, item);
    persist();
    return clone(item);
  },
  async deleteRecord(id) {
    const user = requireUser();
    await ensureInitialized(user);
    await deleteDoc(recordRef(user, String(id)));
    state.records = state.records.filter(item => item.id !== id);
    persist();
  },
};

const overpassEndpoints = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];
const openStreetMapSearchCache = new Map();

function addressFromOpenStreetMap(tags) {
  const full = tags['addr:full'] || tags['addr:place'];
  if (full) return String(full).trim();
  return [
    tags['addr:city'] || tags['addr:county'] || tags['addr:province'],
    tags['addr:district'] || tags['addr:city_district'] || tags['addr:suburb'] || tags['addr:village'],
    tags['addr:street'],
    tags['addr:housenumber'],
  ].filter(Boolean).join('');
}

function mapOpenStreetMapElement(element) {
  const tags = element.tags || {};
  const point = element.center || element;
  const latitude = Number(point.lat), longitude = Number(point.lon);
  const name = String(tags.name || '').trim();
  if (!name || !Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  return {
    id: `osm-${element.type}-${element.id}`,
    name,
    address: addressFromOpenStreetMap(tags),
    latitude,
    longitude,
    rating: null,
    estimatedSpendTwd: null,
    openNow: null,
    source: 'osm',
  };
}

async function fetchOpenStreetMapRestaurants(origin, radiusKm) {
  const latitude = Number(origin?.lat), longitude = Number(origin?.lng);
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    throw new Error('搜尋位置無效，請重新選擇地點或允許瀏覽器定位。');
  }
  const radiusMeters = Math.max(100, Math.min(50000, Math.round(Number(radiusKm) * 1000)));
  const query = `[out:json][timeout:18];nwr(around:${radiusMeters},${latitude},${longitude})["amenity"~"^(restaurant|fast_food|cafe|food_court|ice_cream|pub|bar)$"]["name"];out center tags qt;`;
  const key = `${latitude.toFixed(5)},${longitude.toFixed(5)},${radiusMeters}`;
  const cached = openStreetMapSearchCache.get(key);
  if (cached?.results && cached.expiresAt > Date.now()) return clone(cached.results);
  if (cached?.promise) return clone(await cached.promise);

  const request = (async () => {
    for (const endpoint of overpassEndpoints) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8', Accept: 'application/json' },
          body: new URLSearchParams({ data: query }),
          signal: controller.signal,
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const contentType = response.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) throw new Error('Unexpected Overpass response');
        const data = await response.json();
        if (data.remark && (!Array.isArray(data.elements) || data.elements.length === 0)) throw new Error('Overpass query failed');
        const results = (data.elements || [])
          .map(mapOpenStreetMapElement)
          .filter(Boolean)
          .filter(place => distanceKm(origin, place) <= radiusMeters / 1000)
          .sort((a, b) => distanceKm(origin, a) - distanceKm(origin, b))
          .slice(0, 200);
        return results;
      } catch {
        // Public Overpass instances can time out or rate limit; try the next one.
      } finally {
        clearTimeout(timeout);
      }
    }
    throw new Error('OpenStreetMap 搜尋服務暫時無法使用，請稍後重試。');
  })();

  openStreetMapSearchCache.set(key, { promise: request });
  try {
    const results = await request;
    openStreetMapSearchCache.set(key, { results, expiresAt: Date.now() + 5 * 60 * 1000 });
    while (openStreetMapSearchCache.size > 20) openStreetMapSearchCache.delete(openStreetMapSearchCache.keys().next().value);
    return clone(results);
  } catch (error) {
    openStreetMapSearchCache.delete(key);
    throw error;
  }
}

export const placesService = {
  async search(origin, radiusKm) {
    return fetchOpenStreetMapRestaurants(origin, radiusKm);
  },
  clearCache() {
    openStreetMapSearchCache.clear();
  },
  searchOrigin(query) {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return [];
    return ORIGINS.filter(origin => origin.label.toLowerCase().includes(normalized)).slice(0, 5).map(clone);
  },
  async locate() {
    if (!navigator.geolocation) throw new Error('此瀏覽器不支援定位，請改用手動搜尋地點。');
    return new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(
      position => resolve({ lat: position.coords.latitude, lng: position.coords.longitude, label: '目前位置' }),
      () => reject(new Error('無法取得目前位置，請允許定位或改用手動搜尋。')),
      { timeout: 8000, maximumAge: 60000 },
    ));
  },
};

export function distanceKm(origin, place) {
  const radians = value => value * Math.PI / 180;
  const deltaLatitude = radians(place.latitude - origin.lat);
  const deltaLongitude = radians(place.longitude - origin.lng);
  const distance = Math.sin(deltaLatitude / 2) ** 2
    + Math.cos(radians(origin.lat)) * Math.cos(radians(place.latitude)) * Math.sin(deltaLongitude / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(distance), Math.sqrt(1 - distance));
}
