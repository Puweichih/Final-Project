// Demonstration data is intentionally kept separate from the UI and persistence layer.
export const DEMO_USER = { uid: 'demo-user', displayName: '林同學', email: 'lin.student@example.com', photoUrl: '' };
export const DEMO_CENTER = { lat: 24.9681, lng: 121.1948, label: '國立中央大學' };

export const PLACES = [
  { placeId:'p-001', name:'築間幸福鍋物 中壢中央店', address:'桃園市中壢區中央路 216 巷 12 號', latitude:24.9672, longitude:121.1931, rating:4.6, openNow:true, source:'google', updatedAt:'剛剛' },
  { placeId:'p-002', name:'初原麵場 中壢店', address:'桃園市中壢區中央西路二段 35 號', latitude:24.9599, longitude:121.1938, rating:4.3, openNow:true, source:'google', updatedAt:'剛剛' },
  { placeId:'p-003', name:'小木屋鬆餅 中央大學店', address:'桃園市中壢區中大路 300 號', latitude:24.9688, longitude:121.1919, rating:4.1, openNow:true, source:'google', updatedAt:'剛剛' },
  { placeId:'p-004', name:'老巷小館', address:'桃園市中壢區實踐路 88 號', latitude:24.9761, longitude:121.1911, rating:4.5, openNow:false, source:'google', updatedAt:'剛剛' },
  { placeId:'p-005', name:'日初早午餐', address:'桃園市中壢區五興路 52 號', latitude:24.9727, longitude:121.1993, rating:null, openNow:null, source:'google', updatedAt:'剛剛' },
  { placeId:'p-006', name:'山禾堂拉麵 中壢店', address:'桃園市中壢區中美路二段 130 號', latitude:24.9601, longitude:121.2241, rating:4.4, openNow:true, source:'google', updatedAt:'剛剛' },
  { placeId:'p-007', name:'阿含 Thai', address:'桃園市中壢區大仁二街 18 號', latitude:24.9685, longitude:121.1926, rating:4.7, openNow:true, source:'google', updatedAt:'剛剛' },
  { placeId:'p-008', name:'拾穗咖啡', address:'桃園市中壢區中大路 300 號', latitude:24.9695, longitude:121.1923, rating:4.2, openNow:null, source:'google', updatedAt:'剛剛' },
  { placeId:'p-009', name:'一碗麵', address:'桃園市中壢區中央路 190 號', latitude:24.9652, longitude:121.1960, rating:4.0, openNow:true, source:'google', updatedAt:'剛剛' },
  { placeId:'p-010', name:'好好吃飯', address:'桃園市中壢區五興路 30 號', latitude:24.9704, longitude:121.2045, rating:4.8, openNow:true, source:'google', updatedAt:'剛剛' }
];

export const ORIGINS = [
  { label:'國立中央大學', lat:24.9681, lng:121.1948 },
  { label:'中壢火車站', lat:24.9538, lng:121.2257 },
  { label:'桃園市政府', lat:24.9936, lng:121.3010 },
  { label:'台北車站', lat:25.0478, lng:121.5170 }
];
