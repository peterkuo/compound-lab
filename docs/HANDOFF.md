# 專案交接（compound-lab）

> **狀態：本機已驗收提交，待 GH 發布員單線建倉與 Pages 發布**

## 目標與使用情境
- 產品名稱：**複利定期定額圖表 Compound Lab**（Top 100 #027｜財務投資與消費理財）
- 對標產品：Compound Interest Calc / Investor.gov
- 80/20 純淨核心：去除廣告雜亂，專注提供「單筆＋定期定額複利成長圖」、「扣通膨實質購買力切換」、「A/B 方案疊圖比較」、「年度明細 CSV 匯出」與「命名方案快照＋一鍵 JSON 備份還原」。
- 裝置優先順序：全裝置通用工具（桌面 `1280×800` 雙欄＋手機 `390×844` 單欄，手機首屏完整呈現 KPI 結果與互動複利圖）。

## 使用者已確認的偏好、專案例外及原因
- 本對話獲使用者當次明確授權：直接完成實作、自動化測試驗收、本機 Git 首次提交、填妥多語目錄名稱與交接文件（標註待 GH 發布）、登記 Local `catalog.mjs` 並釋放鎖。
- **新 App 首發 GH 單線解耦**：嚴禁本對話執行 `gh repo create`、等待 `gh-throttle.mjs`、推送 GitHub 或修改 `webApps` 公開清單，統一交由「**GH 發布員**」單線建倉與發布。
- 版號標記：`version.js` 維持 `const RELEASE = 'v001';`，頁首顯示低調純文字 `v001 · Beta by TaiOne`（`dir="ltr"`、不可點擊）。
- 分類：`(C)` 可泛化工具（不標記 `data-region`），預設幣別隨初始語系自動對應（`zh-TW` → `TWD`、`en` → `USD` 等），使用者可於「計算假設與幣別」自由切換 7 種貨幣符號。
- 分享按鈕（R053）：屬成果／帶參數設定型工具，置於主頁 KPI 卡右上角，輸出含可讀摘要與 `#...` 參數網址。

## 檔案分工、資料保存、版本與快取機制
- 核心檔案：`index.html`、`style.css`、`finance.js`（純金融計算、Hash 編解碼、CSV/JSON 備份驗證）、`chart.js`（純手寫互動 SVG 面積／折線圖）、`app.js`（狀態、快照 CRUD、Undo Toast、分享與匯出）、`locales.js`（完整 18 語系 UI 與動態文案）、`site.js`（SW 註冊＋GoatCounter `/compound-lab/`）、`download.js`、`versions.js`、`sw.js`、`version.js`、`manifest.webmanifest`、`icons/app-{180,192,512}.png`。
- 本機儲存鍵（直接 `localStorage.getItem/setItem/removeItem`＋`try/catch`）：`compound-lab.language`、`compound-lab.state.v1`（含 `schemaVersion: 1`）、`compound-lab.snapshots.v1`（最多 20 組命名快照）。
- 雙模式快取隔離：瀏覽器模式自動查版；主畫面獨立安裝版手動於「？」按「檢查更新並安裝」才更新；`offline.html` 固定版本。

## 單檔離線版產生與驗收、授權和素材來源
- `node tools/prepare-preview.mjs` 產生 `offline.html`（內嵌 CSS、JS 與完整 MIT LICENSE，僅保留白名單 `moreApps` 與 `feedback` 原生連結，零外部資源）。
- 圖示 `icons/app-{180,192,512}.png` 由 `tools/icons.mjs` 原創程式繪製（無第三方素材）。
- 授權：MIT License（`LICENSE`），作者署名 `TaiOne`。詳見 `docs/RIGHTS.md`。

## 本次更新的通用偏好與範本同步狀態
- 依據 2026-12-26 讀取之 `webapp-kit` 最新規範：`AGENTS.md`、`START.md`、`design.md`、`languages.md`、`legal.md`、`publishing.md`、`docs/TASTE.md`。
- 本專案為全新建立，已內建完整規則快照 `docs/WEBAPP-RULES.md` 與基準 `.webapp-kit`。
- 依 R042 於 `tools/verify.mjs` 與 `tools/history.mjs` 精確白名單放行 `https://peterkuo.github.io/webApps/`（`id="moreApps"`）與 `https://peterkuo.github.io/webApps/feedback/?...`（`id="feedback"`）。

## 共用 webApps.html 與 GitHub 公開 webApps 目錄各自的登記及驗收狀態
- **Local 測試清單（`webapp-kit/catalog.local` / `webApps.html`）**：已執行 `node tools/catalog.mjs --add compound-lab "複利定期定額圖表"` 與 `--refresh` 登記（請以本機清單實際狀態為準）。
- **GitHub 公開目錄（`webApps`）**：**尚未同步（待 GH 發布員單線建倉、推送、啟用 Pages 後投遞 `directory-queue`）**。`tools/directory-names.json` 已填妥完整 18 語系在地名稱。

## 本機預覽、測試、建置及發布指令
```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node ../webapp-kit/tools/stability-lint.mjs compound-lab
node tools/preview.mjs
```
（待 GH 發布員接手後）建倉並設定 `main` 根目錄為 GitHub Pages 來源，執行 `node tools/publish.mjs` 或共用入口 `node tools/publish-app.mjs compound-lab --publish --queue`。

## GitHub 儲存庫、分支、Pages 來源、正式網址
- 預定儲存庫：`peterkuo/compound-lab`（**尚未建立，待 GH 發布員執行**）
- 分支：`main`（本機已初始化並首次提交）
- 預定 Pages 來源：`main` 根目錄（`/`）
- 預定正式網址：`https://peterkuo.github.io/compound-lab/`
- 預定英文 About：`Ad-free offline compound interest & recurring deposit calculator with inflation adjustment and A/B plan comparison charts.`

## 如何查核線上版本與本機待發布內容
- 目前無 GitHub 遠端；本機版號：`v001`（畫面顯示 `v001 · Beta by TaiOne`）。

## 統計、搜尋驗證及索引狀態
- GoatCounter 程式已就緒於 `site.js`：僅在 `https://peterkuo.github.io/compound-lab/`（與 `index.html`）線上開啟時送出 1 次匿名瀏覽至 `https://taione.goatcounter.com/count?p=/compound-lab/&t=compound-lab`，不送查詢參數、片段或任何試算內容。
- 尚未上線，故無實際入帳與 Google Search Console 驗證。

## 已測項目與結果、實機待測項目
- `node --test tools/verify.mjs`：**19/19 PASS**（含 18 語系完整度、`offline.html` 隔離與白名單、`sw.js` 雙快取、GoatCounter 隱私範圍、`directory-names.json` 18 語系、`history.mjs` 封存隔離、零孤兒互動控件）。
- `node ../webapp-kit/tools/stability-lint.mjs compound-lab`：**0 error(s), 0 warn(s)**。
- 靜態檢查：76 個唯一 DOM `id`、0 重複 `id`、全部 `.js` 檔語法通過、無寫死根路徑。
- 金融公式單元檢查：比對 Investor.gov 閉式解（10,000 + 500/月 + 7% 年化 20 年 = 300,850.72；2.5% 通膨實質值 = 183,600.45）誤差 < 0.05；期初投入 > 期末投入；URL Hash 往返一致；JSON 備份與損毀防呆；CSV BOM UTF-8 22 列。
- 真實瀏覽器 E2E（系統 Microsoft Edge + Python Playwright）：
  - 桌面 `1280×800`（`en`、`zh-TW`、`de`、`ar` RTL）：0 水平溢位、0 `console.error`/`pageerror`、0 裁切/遮擋、圖表完整落在首屏（`742/800`）。
  - 手機 `390×844`（`zh-TW`、`de`、`ar` RTL）：0 水平溢位、0 錯誤、全部按鈕 ≥ 36px（`--tap-min: 44px`）、圖表完整落在首屏（`708/844`）。
  - 互動流程全過：名目↔實質切換、圖表懸停 Tooltip、預設情境（退休 30 年）、Plan B 複製 A、命名快照儲存／刪除／Top Layer Undo Toast 復原、年度明細 31 列、`?` 說明視窗與離線下載／意見箱／其他應用連結、損毀 `localStorage` 復原、同頁 `hashchange` 還原。
  - `file:///C:/projects/webApp/compound-lab/offline.html` 實開互動：0 錯誤、0 溢位。
- 視覺截圖人工複核：已檢視桌面與手機繁中截圖並修正 3 項細節（隱藏游標圓點殘影、加寬 Y 軸並改善整數刻度、手機版 `方案 B − A` 橫列顯示避免數字折行）。
- **實機待測項目**：iPhone/iPad Safari 加入主畫面與觸控拖曳手感、Android Chrome 安裝與獨立更新流程、正式站上線後 GoatCounter 實際入帳核對。

## 已知限制與下一步
- **已知限制**：不計算稅負、手續費與通膨率波動；Y 軸數字單位採國際簡寫（K/M/B）。
- **下一步**：
  1. 由常駐窗口「**GH 發布員**」執行單線建倉（`peterkuo/compound-lab`）、推送 `main`、啟用 GitHub Pages、線上驗收並投遞 `directory-queue` 同步公開目錄 `webApps`。
  2. 公開試用打磨完成、準備移除 `Beta` 轉正前，執行 5 角色黑盒假人驗貨（Persona QA）。

## GitHub 發布紀錄（GH 發布員）
- **發布時間**：2026-12-26T11:47:39.745Z
- **GitHub 儲存庫**：https://github.com/peterkuo/compound-lab（Public，分支 `main`）
- **Pages 來源**：`main` 根目錄（`/`）
- **正式網址**：https://peterkuo.github.io/compound-lab/
- **發布版號**：v001
- **公關佇列**：已透過 `publish-app.mjs compound-lab --sync --queue` 投遞至 `webApps` 待合批收錄。

## Wave 3 CSS 回補（v002，2026-12-27）
- 補齊全域 `[hidden] { display: none !important; }`（R105）及 `#toast:not(:popover-open):not(.show) { display: none; visibility: hidden; }`（R154），升版 `v001 -> v002` 並重建 `offline.html`。
- 驗證：`node --test tools/verify.mjs`、`stability-lint` 0 error、`stability-smoke` 8/8 PASS。
