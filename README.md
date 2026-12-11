# 🍜 Jia Sa｜餐廳挑選前端

**線上網站：** [https://puweichih.github.io/Final-Project/](https://puweichih.github.io/Final-Project/)

以 HTML、CSS、JavaScript ES Modules 製作的響應式餐廳挑選 Web App。登入使用 Firebase Authentication Google provider；個人餐廳、用餐紀錄與偏好儲存在 Cloud Firestore。

## 本機執行

使用任意靜態 HTTP 伺服器提供專案根目錄即可。以 Node.js 為例：

```sh
npx serve .
```

直接以 `file://` 開啟不支援 ES Modules，請使用 localhost 網址。

## 功能

- Firebase Google 登入與登出；未登入時只顯示登入畫面。
- 指定模擬地點或請求瀏覽器定位權限；定位失敗可改用手動地點搜尋。
- 半徑快捷值與自訂距離、TWD 預算、最低星級、營業狀態篩選。
- 依直線距離篩選 OpenStreetMap 社群餐廳與有座標的個人餐廳；社群資料可能不完整，評分、價格與營業時間若未提供會標示未知。
- 平等機率抽選、候選清單、同一輪避免重複結果、Google 地圖連結。
- 個人餐廳新增、編輯、刪除；用餐紀錄新增、編輯、刪除；同一週內已記錄的餐廳會暫時退出抽選池（以臺北時區週日開始計算）。
- 用餐紀錄可選擇已新增餐廳或過往紀錄，也可自由輸入其他餐廳名稱；建議照 Google 地圖名稱輸入，讓本週抽選排除能比對成功。Google Maps 搜尋會開啟地圖，確認地址後可手動新增餐廳。
- 餐廳搜尋使用 OpenStreetMap Overpass；查詢會傳送搜尋中心座標，資料可能不完整。網站不會把定位座標寫入 Firestore。畫面會標示 OpenStreetMap 貢獻者。
- 偏好設定。
- 個人餐廳、用餐紀錄與偏好以 Firebase UID 分開保存在 Cloud Firestore，登入後可跨裝置同步。首次使用時會把目前瀏覽器中該帳號的既有資料遷移到 Firestore。

## Firebase 設定

- Firebase 專案：`jiasa-restaurant-picker-2026`
- Web App：`Jia Sa Web`
- 已啟用 Authentication 的 Google 登入提供者。
- 已將 `puweichih.github.io` 與 `localhost` 加入授權網域。
- Web SDK 設定位於 `src/firebase.js`；Cloud Firestore Standard 版資料庫位於 `asia-east1`（台灣），安全規則位於 `firestore.rules`。此處的 Firebase Web API key 是前端公開設定，不是伺服器密鑰。

## 專案結構

- `index.html`：應用入口。
- `src/app.js`：畫面呈現、表單驗證及操作流程。
- `src/services.js`：Firebase Authentication、Cloud Firestore 資料存取與地點服務。
- `src/firebase.js`：Firebase Web SDK 初始化。
- `src/data.js`：手動搜尋地點範例。
- `src/styles.css`：介面樣式與 RWD。
- `.github/workflows/pages.yml`：GitHub Pages 部署工作流程。

## 部署到 GitHub Pages

將專案推送到 GitHub repository，於 repository Settings → Pages 選擇 GitHub Actions。推送至 `main` 後 workflow 會發布靜態檔案。GitHub Pages 只負責發布前端；Firestore 安全規則可用 Firebase CLI 部署：`firebase deploy --only firestore:rules`。
