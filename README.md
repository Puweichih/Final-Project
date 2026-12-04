# 🍜 Jia Sa｜餐廳挑選前端

**線上網站：** [https://puweichih.github.io/Final-Project/](https://puweichih.github.io/Final-Project/)

以 HTML、CSS、JavaScript ES Modules 製作的響應式餐廳挑選 Web App。此階段採模擬登入、地圖資料與本機資料服務，不會呼叫 Firebase、Google Places 或外部 AI API。

## 本機執行

使用任意靜態 HTTP 伺服器提供專案根目錄即可。以 Node.js 為例：

```sh
npx serve .
```

直接以 `file://` 開啟不支援 ES Modules，請使用 localhost 網址。

## 功能

- 模擬 Google 登入與登出；未登入時只顯示登入畫面。
- 指定模擬地點或請求瀏覽器定位權限；定位失敗可改用手動地點搜尋。
- 半徑快捷值與自訂距離、TWD 預算、最低星級、營業狀態篩選。
- 合併附近模擬 Places 店家與個人手動店家，依 placeId 去重及直線距離篩選。
- 平等機率抽選、候選清單、同一輪避免重複結果、Google 地圖連結。
- 個人店家新增、編輯、刪除；用餐紀錄新增、編輯、刪除與近期 7 個臺北日曆日排除。
- 偏好設定、資料同步狀態，以及設定頁內的服務失敗模擬開關。
- localStorage 僅供展示流程保存資料；清除瀏覽器網站資料可重置展示資料。

## 專案結構

- `index.html`：應用入口。
- `src/app.js`：畫面呈現、表單驗證及操作流程。
- `src/services.js`：模擬登入、資料存取與地點服務；後續可替換 Firebase／Places 實作。
- `src/data.js`：模擬帳號、餐廳及手動搜尋地點資料。
- `src/styles.css`：介面樣式與 RWD。
- `.github/workflows/pages.yml`：GitHub Pages 部署工作流程。

## 部署到 GitHub Pages

將專案推送到 GitHub repository，於 repository Settings → Pages 選擇 GitHub Actions。推送至 `main` 後 workflow 會發布靜態檔案。這個前端階段沒有 Firebase 設定、Google API Key 或真正的帳號隔離；串接正式服務前，需另行設定 Firebase Authentication、Firestore Rules、Places API 授權網域與用量限制。
