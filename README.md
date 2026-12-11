# 🍜 Jia Sa｜餐廳挑選

**線上網站：** [https://puweichih.github.io/Final-Project/](https://puweichih.github.io/Final-Project/)

Jia Sa 是一個響應式餐廳抽選 Web App。使用者自行建立餐廳清單，依早餐、午餐或晚餐時段抽選；個人喜好等級和用餐紀錄會決定餐廳暫時退出抽選的天數。

## 本機執行

使用任意靜態 HTTP 伺服器提供專案根目錄即可。以 Node.js 為例：

```sh
npx serve .
```

直接以 `file://` 開啟不支援 ES Modules，請使用 localhost 網址。

## 功能

- Firebase Google 登入與登出。
- 餐廳新增、編輯與刪除；餐廳名稱必填，地址、Google 地圖網址、預估花費可選填。
- 餐廳可標記早餐、午餐、晚餐等適用時段，並設定第 1 至第 3 級個人喜好。
- Google 地圖按鈕只會開啟地圖頁面；網站不會定位或讀取 Google 地圖搜尋結果。
- 依用餐時段、預算與冷卻天數抽選；同一輪不會重複抽中已看過的餐廳。
- 預設冷卻天數：第 1 級在用餐紀錄後 7 天內不再抽到；第 2、3 級在抽中後分別 5 天、3 天內不再抽到。可在設定中個別調整為 0 至 365 天，0 代表不冷卻。
- 用餐紀錄新增、編輯與刪除，包含餐廳、日期時間、用餐時段和實際花費。
- 新增尚未收錄的餐廳用餐紀錄後，會詢問是否將該餐廳加入清單。
- 用餐日曆、候選清單與個人偏好。
- 個人餐廳、用餐紀錄與偏好依 Firebase UID 保存在 Cloud Firestore，支援跨裝置同步。

## Firebase 設定

- Firebase 專案：`jiasa-restaurant-picker-2026`
- Web App：`Jia Sa Web`
- 已啟用 Authentication 的 Google 登入提供者。
- Cloud Firestore Standard 版資料庫位於 `asia-east1`（台灣），安全規則位於 `firestore.rules`。
- Web SDK 設定位於 `src/firebase.js`。Firebase Web API key 是前端公開設定，不是伺服器密鑰。

## 專案結構

- `index.html`：應用入口。
- `src/app.js`：畫面呈現、表單驗證及操作流程。
- `src/services.js`：Firebase Authentication 與 Cloud Firestore 資料存取。
- `src/data.js`：個人喜好等級、用餐時段與預設冷卻天數。
- `src/styles.css`：介面樣式與 RWD。
- `.github/workflows/pages.yml`：GitHub Pages 部署工作流程。
- `firestore.rules`：Firestore 資料驗證與使用者資料存取規則。

## 部署

推送至 `main` 後，GitHub Actions 會自動發布至 GitHub Pages。若修改 Firestore 欄位驗證規則，需另外使用 Firebase CLI 部署：`firebase deploy --only firestore:rules`。
