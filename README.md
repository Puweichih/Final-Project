# 🍜 Jia Sa｜餐廳挑選前端

**線上網站：** [https://puweichih.github.io/Final-Project/](https://puweichih.github.io/Final-Project/)

以 HTML、CSS、JavaScript ES Modules 製作的響應式餐廳挑選 Web App。登入使用 Firebase Authentication Google provider；店家、用餐紀錄與地點資料目前仍採本機展示資料。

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
- 合併附近模擬 Places 店家與個人手動店家，依 placeId 去重及直線距離篩選。
- 平等機率抽選、候選清單、同一輪避免重複結果、Google 地圖連結。
- 個人店家新增、編輯、刪除；用餐紀錄新增、編輯、刪除與近期 7 個臺北日曆日排除。
- 偏好設定與服務失敗模擬開關。
- 個人資料以 Firebase UID 分開保存在目前瀏覽器的 localStorage；目前不會跨裝置同步。清除瀏覽器網站資料可重置本機展示資料。

## Firebase 設定

- Firebase 專案：`jiasa-restaurant-picker-2026`
- Web App：`Jia Sa Web`
- 已啟用 Authentication 的 Google 登入提供者。
- 已將 `puweichih.github.io` 與 `localhost` 加入授權網域。
- Web SDK 設定位於 `src/firebase.js`；此處的 Firebase Web API key 是前端公開設定，不是伺服器密鑰。

## 專案結構

- `index.html`：應用入口。
- `src/app.js`：畫面呈現、表單驗證及操作流程。
- `src/services.js`：Firebase Authentication、localStorage 資料存取與模擬地點服務。
- `src/firebase.js`：Firebase Web SDK 初始化。
- `src/data.js`：模擬餐廳及手動搜尋地點資料。
- `src/styles.css`：介面樣式與 RWD。
- `.github/workflows/pages.yml`：GitHub Pages 部署工作流程。

## 部署到 GitHub Pages

將專案推送到 GitHub repository，於 repository Settings → Pages 選擇 GitHub Actions。推送至 `main` 後 workflow 會發布靜態檔案。正式資料同步仍需另行串接 Firestore 並設定安全規則；目前 Firebase 僅負責使用者登入。
