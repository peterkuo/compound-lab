# Compound Lab — 專案知識庫（KNOWLEDGE）

## 🎯 願景、憲法與真人原話（神聖不可動）
- **產品定位（Top 100 #027｜財務投資與消費理財）**：對標 Compound Interest Calc / Investor.gov；解決「廣告雜亂、無法比較多組方案與通膨折現」痛點，80/20 純淨核心為「單筆＋定期定額複利成長圖、扣通膨實質購買力切換與 A/B 方案疊圖比較」。
- **技術紅線**：100% 純前端靜態網頁（零後端、免登入、零廣告、3 秒即開），開箱即有預設範例可立刻互動，支援 RWD 與離線單檔，附一鍵 JSON 備份與 PWA 加入主畫面引導。
- **GH 單線解耦授權**：當次明確授權本機完成實作、驗收、本機 Git 提交、登記 Local 清單與釋放鎖，嚴禁自行執行 `gh repo create` 或操作 `webApps` 公開目錄。

## 💡 給人看的技術真相與決策依據
- **等效月利率模擬**：使用者選擇「每季」或「每年」複利頻率時，內部採 `(1 + r/freq)^(freq/12) - 1` 換算等效月利率做逐月投入模擬，年終餘額與 Investor.gov 閉式解一致；未計稅負、手續費與變動利率。
- **`localStorage` 寫法限制**：`tools/history.mjs` 封存隔離檢查要求所有 `localStorage` 呼叫皆為 `localStorage.getItem/setItem/removeItem(...)`，且註解與其他程式碼不得出現獨立的 `localStorage` 字樣，以免打包歷史版本時誤攔。
- **`offline.html` 白名單**：`tools/verify.mjs` 與 `tools/history.mjs` 僅放行 `moreApps`（`https://peterkuo.github.io/webApps/`）與 `feedback`（`https://peterkuo.github.io/webApps/feedback/?...`）兩個原生連結，其餘任何 `href=`、`src=`、`location.reload` 均禁止；且連變數名 `src =` 也會撞正則掃描，應避免命名為 `src`。
- **同頁 `#` 連結還原**：若使用者在已開啟 App 的分頁切換至帶 `#...` 的分享連結，必須監聽 `hashchange` 事件，否則瀏覽器不會重載也不會更新試算參數。

## ⭐ 核心決策與踩坑解法
- **SVG 圖表游標殘影坑**：`<g class="chart-cursor" visibility="hidden">` 內子元素不可設 `visibility="visible"`，否則會在 `(0, 0)` 穿透父層隱藏並殘留圓點；改用 `element.style.display` 控制個別圓點。
- **手機 Y 軸裁切與整數刻度**：`NT$11.3M` 在 `left=52` 時左側字元被裁切；加寬邊距至桌面 `74px` / 手機 `66px` 並調整 `niceAxisMax` 級距（`1.2/1.6/2/2.4/3.2/4/6/8`），4 等分後呈現整潔整數刻度（如 `NT$0 / NT$4M / NT$8M / NT$12M / NT$16M`）。
- **手機 KPI 差額折行**：390px 下三欄並列會將 `+NT$2,795,527` 折成兩行；改為 2 欄（本金、收益）＋ 差額整列橫跨顯示，可讀性大幅提升。
- **R098/R099 Top Layer Undo Toast**：刪除快照與重設預設值皆透過 `popover="manual"` 的 `#toast` 提供 4.5 秒可點擊「復原（Undo）」。

## 📥 近期收件區
- （無；待 GH 發布員建倉發布及實機驗收後補充。）
