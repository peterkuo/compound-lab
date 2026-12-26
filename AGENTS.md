# compound-lab 專案規則

此為獨立的 GitHub Pages 靜態 Web App（**複利定期定額圖表 Compound Lab**）。先讀相鄰的 `../webapp-kit/AGENTS.md` 及其共用章節。無法存取時，讀 [完整規則快照](docs/WEBAPP-RULES.md)。本專案具體例外優先。使用繁體中文（台灣）溝通。

- 每次施工先依共用開工流程檢查規範更新，再按固定順序讀本專案的 `README.md`、`docs/HANDOFF.md`、`docs/KNOWLEDGE.md`（先讀第一、二層且絕不擅改真人原話與憲法）、`docs/RIGHTS.md` 和 Git 工作區；預設嚴格隔離不讀其他專案。
- **分類與語系**：屬 `(C)` 可泛化工具（不標記硬地區限定 `data-region`），依瀏覽器語系預設合適幣別（如 `zh-TW` → `TWD`、`ja` → `JPY`、`ko` → `KRW`、`en` → `USD`），並維持 18 語系 UI 與 `tools/directory-names.json` 完整。
- **分享按鈕歸類（R053）**：屬成果／帶參數設定型工具，分享按鈕置於主頁 KPI 卡右上角（輸出含可讀摘要與 `#...` 參數網址）。
- **核心原則與紅線**：100% 純前端靜態網頁（零後端、零 CDN、免登入、零廣告），開箱即有預設範例可互動，含一鍵 JSON 備份還原、CSV 匯出、Top Layer Toast＋Undo 防誤觸（R098/R099）。
- **存儲隔離**：`app.js` 內一律直接呼叫 `localStorage.getItem/setItem/removeItem`（包在 `try/catch`），避免 `history.mjs` 封存隔離檢查誤攔。
- **版號與發表**：`version.js` 維持 `const RELEASE = 'v001';`；畫面頂列顯示純文字 `v001 · Beta by TaiOne`（`dir="ltr"`、不可點擊、可選取複製）。
- **新 App 首發 GH 單線解耦**：本對話僅完成本機實作、驗收、本機 `git commit`、登記 Local `catalog.mjs` 與釋放鎖；GitHub 建倉、推送、Pages 啟用與投遞 `directory-queue` 統一由常駐窗口「GH 發布員」單線執行。
- **驗證與預覽**：`node tools/prepare-preview.mjs` → `node --test tools/verify.mjs` → `node ../webapp-kit/tools/stability-lint.mjs compound-lab` → `node tools/preview.mjs`。
