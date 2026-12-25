# V6 Admin Next Baseline

Status: v0.2 定案（2026-10-07，尚未開工）
Repo: `ksp4022-ko/shuttle-burst-dynamic`（frontend，新後台）／`ksp4022-ko/badminton-signup`（Worker，原則上不改）

---

## 0. 定位

- 新版 V6 管理後台，與舊 Worker `/admin`（`renderAdminPage()`）**平行運行**；舊 `/admin` 不動。
- 路由：`/v10CtlPanel`（定案；網址大小寫有區分），放在 GitHub Pages，沿用 V9（OnCourt）的 React / TanStack Start 架構。
- 目標：舊 `/admin` 的功能**全部搬進來**，**唯一不做：Google Sheet 資料匯入**（dry-run / apply）。
- 只換介面，不改計費規則、不改 D1 結構、不新增商業規則；所有數字以 Worker 回傳為準，前端不自行計算。

## 1. 已定案決策

| # | 項目 | 決定 |
|---|---|---|
| D1 | 主要裝置 | 手機優先（iPhone Safari 為最終驗收） |
| D2 | 主導覽 | 底部固定 **dock**，4 個分頁沿用舊 4 大功能 |
| D3 | 預設分頁 | 開啟後停在「① 當次聚會」，自動選今天或下一場聚會 |
| D4 | 第一階段範圍 | 唯讀，先做 ① 當次聚會、③ 賽季管理 |
| D5 | 功能範圍 | V6 後台全部功能，Google Sheet 匯入除外 |
| D6 | 路由 | `/v10CtlPanel` |
| D7 | 測試路由 | 不另開，只有 `/v10CtlPanel` 一個 |

## 2. 資料與驗證

- API base：`https://badminton-signup-v6-alpha.badminton-signup-v6-worker.workers.dev/api/v6-alpha`
- 驗證：每個請求帶 `x-admin-password` 標頭；密碼由使用者在登入頁輸入，**不寫入程式、不放網址、不寫 localStorage**，只存在當下分頁記憶體（關閉分頁需重新登入）。
- 登入：`POST /admin/login`（只驗證，不寫資料）；場地列表：`GET /admin/sites`。
- CORS：Worker 只允許 `GET / POST / OPTIONS`。`DELETE /admin/sites/:site/seasons/:id`（刪除賽季）目前會被擋，做到該功能時再請 Codex 改 Worker 並部署。
- 寫入測試一律使用「測試聚會」（`eventKind = test`），不在正式聚會上試寫入。

## 3. 畫面結構（手機）

```
┌──────────────────────────────┐
│ Header：場地切換（康軒／日安）│
│         目前聚會名稱 ▾        │
├──────────────────────────────┤
│                              │
│   分頁內容（卡片＋可展開區塊）│
│                              │
├──────────────────────────────┤
│ ① 當次  ② 聚會  ③ 賽季  ④ 系統│ ← dock（固定底部，避開 iPhone 手勢區）
└──────────────────────────────┘
```

- 風格：參考 `docs/V9_BASELINE.md` 的配色、圓角卡片與字體；但以資訊密度與易讀為主，少動畫、不用大型插圖。
- 狀態色：綠＝已付／正式、橘＝未付／候補、灰＝請假／取消、紅＝錯誤或危險操作。
- 名單與付款以 compact row 呈現（手機一行一人）。
- 寫入操作（第二階段起）：按鈕 → 確認對話框 → 執行 → toast 結果 → 自動重新讀取。刪除類操作用紅色並二次確認。

## 4. 功能對照（舊 /admin → 新 dock 分頁）

API 路徑省略前綴 `/api/v6-alpha`；`:site` = 場地 ID。

### ① 當次聚會

| 功能 | 讀 / 寫 | API |
|---|---|---|
| 聚會切換、聚會列表 | 讀 | GET `/admin/sites/:site/dashboard?status=all&limit=50` |
| 人數摘要（正式／候補／請假／未付款）、完整名單 | 讀 | GET `/admin/events/:id/overview` |
| 臨打收費清單 | 讀 | 同 overview（payments） |
| 本場實際支出、當天損益 | 讀 | 同 overview（usage、finance） |
| 臨打收費：切換已收／未收 | 寫 | POST `/admin/temp-payments/:id/status` |
| 本場實際支出：儲存 | 寫 | POST `/admin/events/:id/usage` |
| 名單代操作：季打請假／消假、取消臨打 | 寫 | POST `/events/:id/fixed-signups/:sid/leave`、`/return`、`/events/:id/temp-signups/:sid/cancel`（前台公開 API，body 帶 `reason: "admin_action"`） |
| 聚會狀態：關閉／重新開放 | 寫 | POST `/admin/events/:id/close`、`/reopen` |
| LINE 推送名單 | 寫 | POST `/admin/events/:id/line-roster-push` |

### ② 聚會管理

| 功能 | 讀 / 寫 | API |
|---|---|---|
| 聚會列表（日期、名稱、正式/測試、狀態、人數），點擊跳到 ① | 讀 | GET `dashboard` |
| 開立新聚會（含賽季／群組預設值） | 寫 | POST `/admin/sites/:site/events` |
| 修改目前聚會 | 寫 | POST `/admin/events/:id/update` |
| 同步季打成員到聚會 | 寫 | POST `/admin/events/:id/sync-fixed` |
| 刪除建錯聚會 | 寫 | POST `/admin/events/:id/delete` |

### ③ 賽季管理

| 功能 | 讀 / 寫 | API（前綴 `/admin/sites/:site`） |
|---|---|---|
| 賽季／群組選擇、期初設定內容、結算試算 | 讀 | GET `/season-management?seasonId&groupId` |
| 群組成員 | 讀 | GET `/groups/:gid?seasonId` |
| 季繳明細 | 讀 | GET `/season-payments/audit?seasonId&groupId` |
| 退費抵扣紀錄 | 讀 | GET `/refund-credits/audit?seasonId&groupId` |
| 退費調整試算 | 讀 | GET `/refund-adjustments/preview` |
| 季打確認：設定、意願、名單建議 | 讀 | GET `/season-confirm`、`/season-confirm/:cid/intents`、`/season-confirm/:cid/roster-draft` |
| 賽季新增／修改 | 寫 | POST `/seasons` |
| 賽季刪除 | 寫 | DELETE `/seasons/:id`（**需 Worker CORS 修改**） |
| 期初費用試算／儲存 | 寫 | POST `/season-settings/preview`、`/season-settings` |
| 群組建立／改名／停用、成員編輯 | 寫 | POST `/groups`、`/groups/:gid`、`/groups/:gid/members` |
| 季打確認：儲存設定、代登、核准／婉拒、定案 | 寫 | POST `/season-confirm`、`/:cid/proxy`、`/:cid/intents/:iid/review`、`/:cid/finalize` |
| 產生季繳、切換季繳付款狀態 | 寫 | POST `/season-payments/generate`；POST `/admin/season-payments/:id/status`（無 `:site` 前綴） |
| 退費調整新增／取消 | 寫 | POST `/refund-adjustments`、`/refund-adjustments/:id/cancel` |
| 產生下季抵扣、儲存季末損益 | 寫 | POST `/refund-credits/generate`、`/season-profit-loss/save` |

### ④ 系統設定

| 功能 | 讀 / 寫 | API |
|---|---|---|
| 場地切換、登出、版本資訊 | 讀 | GET `/admin/sites` |
| LINE 認領列表 | 讀 | GET `/admin/sites/:site/line-claims` |
| 場地設定 | 寫 | POST `/admin/sites/:site/settings` |
| 管理員密碼變更 | 寫 | POST `/admin/password` |
| 通知設定（LINE / Discord）、測試發送 | 寫 | POST `/admin/sites/:site/notification-settings`、`/line-test`、`/discord-test` |
| LINE 認領解除綁定 | 寫 | POST `/admin/sites/:site/line-claims/:lineId/unlink` |
| ~~Google Sheet 匯入~~ | — | **不做** |

## 5. 階段與優先順序

| 階段 | 內容 | 驗收 |
|---|---|---|
| P0 | 骨架：`/v10CtlPanel` 路由、登入頁、Header、dock、API client | 手機截圖 |
| P1 | 唯讀：① 當次聚會、③ 賽季管理 | 手機截圖＋與舊 /admin 數字比對 |
| P2 | 唯讀：② 聚會管理、④ 系統設定 | 手機截圖 |
| P3 | 寫入：① 當次聚會（收費、支出、代操作、開關、LINE 推送） | 在測試聚會實測 |
| P4 | 寫入：② 聚會管理 | 在測試聚會實測 |
| P5 | 寫入：③ 賽季管理（刪除賽季需先改 Worker CORS） | 逐項確認 |
| P6 | 寫入：④ 系統設定 | 逐項確認 |

每個階段都截手機圖給使用者確認後，才進入下一階段。

進度（2026-10-08）：
- P0 + P1 已部署，使用者以正式資料核對通過。
- 使用者決定先做 P3（P2 延後）。P3 已部署，經兩輪 Codex 審查修正（寫入鎖、序號、逾時與結果不明處理）。
- P2 + P4 合併進行：② 聚會管理（列表＋開立／修改／同步／刪除）、④ 系統設定（唯讀）。所有寫入共用 src/lib/v6admin-write.ts 的 runWrite 流程。
- P2+P4 已部署並經使用者確認。
- P6：④ 系統設定寫入（場地設定、改管理密碼、LINE/Discord 通知設定與測試、解除 LINE 認領）。
- P5-a（③ 季繳 標記已收／取消已收、調整抵扣 補列／排除／取消調整）＋ T-01、T-02、iPhone 縮放卡住修正：已部署並經使用者 iPhone 驗收（2026-10-08）。
- P5-b（期初設定試算/儲存、群組新增/改名/停用、季打成員、產生下季抵扣、建立季繳收費單、儲存季末損益）已部署 72de344，待 iPhone 驗收。
- 剩餘：P5-c（原拆分： P5-a 季繳付款＋退費調整、P5-b 期初設定／群組／產生季繳／季末結算、P5-c 季打確認＋刪除賽季（需 Worker CORS 開 DELETE））。

## 6. 隔離與安全規則

- 程式放在 `src/components/v6admin/`、`src/lib/v6admin-*`；路由檔 `src/routes/v10CtlPanel.tsx`。
- 不 import V8 / V9 的 UI 元件，V8 / V9 也不 import v6admin 程式；可參考 V9 的色票與樣式，但另外複製一份。
- 新後台自有 storage key 使用 `v10CtlPanel:` 前綴；只存非敏感偏好（例如上次選的場地），不存密碼。
- 共用檔（`__root.tsx`、`routeTree.gen.ts`、workflow）若需修改，報告中標示「影響共用檔」，並做 `/v9`、`/v8` 迴歸檢查。
- `/v9` 正式頁面不得受影響；不 force push、不 hard reset。
- Worker 原則上不改；若必須改，先跑 `cd worker && npm run check`，改完提供 Codex 一鍵部署指令（目前編號到 V6-025）。

## 7. 驗證

- `npx tsc --noEmit --pretty false`、`npm run build`、`git diff --check`
- 手機尺寸截圖（瀏覽器自動化）每階段提供；真實 iPhone Safari 為最終驗收。

## 8. 待辦（使用者提出，尚未實作）

只留未完成項目；已完成／取消的搬到 `docs/V6_ADMIN_HISTORY.md`。新編號接續兩份文件中最大的 T 號（目前最大 T-27）。

| # | 日期 | 內容 | 狀態 |
|---|---|---|---|
| T-06 | 2026-10-09 | P8 收款頁：同一人同時有未繳與待退款時（例：阿富 2026 第3季季費 $2,470、第3季請假退費待退 $1,520），「收款」與「已退款」是兩個分開的按鈕，操作不直覺，還要自己算差額（應淨收 $950）。方案（2026-10-09 使用者確認第 1 點：要有明細）：帳單頁合併成一張「結算」卡，逐筆列出明細——應收各筆（賽季／日期、金額）與待退各筆（來源賽季、請假 N 次 × 單價、−金額），各自可勾選；底部小計「應收 $X」「待退 −$Y」＋「淨收 $Z／淨退 $Z」；一顆按鈕「結清 淨收 $Z」依序寫入（季費已收、退費已退款，沿用現有 API，不改 Worker；失敗即停並顯示哪些已完成）；確認視窗同樣列明細與「實收現金 $Z」。只有應收或只有待退的人維持現狀。名單（使用者選 A）：同時有應收與待退的人大字「淨收 $Z」（或「淨退 $Z」），下方小字「應收 $X・待退 $Y」 | CLOSED（2026-10-18 使用者確認 iPhone 驗收通過）；已實作並部署（待 iPhone 驗收） |
| T-07 | 2026-10-09 | ③ 季末結算「請假退費總額」日安顯示 $0：目前取「本季已產生的退費抵扣」，日安不產生抵扣所以永遠 0。使用者要求：康軒、日安一樣計算請假退費金額，只有損益扣不扣（開關）不同。方案草案：請假退費總額改為 本季各場（已計算場次）季打請假人次 × 每場季費基準（Worker 結算已回傳，前端直接用，不改 Worker）；康軒若已產生抵扣，另列「已產生抵扣 $X」供對照。使用者選 A（2026-10-09）：開關「是」一律扣計算值，兩場地算法相同，已產生抵扣只供對照。儲存：「是」不帶 deductLeaveRefund（Worker 存出席收入＝全額−計算值），note 註明 v10_leave_refund_deducted 與金額；「否」帶 deductLeaveRefund:false（存全額）。不改 Worker | CLOSED（2026-10-18 使用者確認 iPhone 驗收通過）；已實作並部署（待 iPhone 驗收） |
| T-08 | 2026-10-09 | 驗收回饋：①收款「待退」項目（阿富請假 8 次、蘇軾 5 次）沒有請假日期明細（季費抵扣已有日期）；②帳單頁上方「‹ 球員列表｜重新整理」捲動時要固定。方案：①Worker V6-032（唯讀）待退款項目沿用季費抵扣同一套請假日期計算（getV8BillingRefundDateDetail），多回 leaveDates／leaveDateComplete，V10 收款與 V9 帳單（/v9test）顯示日期，資料不足時標「日期資料不足」；②該列改為黏在頂部（sticky，位於頁首下方） | CLOSED（2026-10-18 使用者確認 iPhone 驗收通過）；已實作並部署（待 iPhone 驗收；T-08 需 Worker V6-032） |
| T-13 | 2026-10-09 | 整個控制台所有可收合的卡片／區塊預設收合（Card、③ 季繳紀錄原本預設展開） | 已完成並部署（待 iPhone 驗收） |
| T-18 | 2026-10-13 | V10 ④「Discord 個人通知」名單在每人名字旁標「康軒／日安」，表示他在哪個場地有報名或認領（連結綁 LINE 身分，兩場地共用名單；通知本身已依聚會場地發送、不會錯發，此項只為辨識）。標示依據待討論：認領季打的場地、近期臨打報名的場地，或兩者 | CLOSED（2026-10-18 使用者確認 iPhone 驗收通過）；2026-10-15 開工完成（V9-043 第 4 期）：名字下一行列「場地 時段 季打（成員名）」與「場地 臨打（近 60 天有報名）」；Worker V6-044 已部署（1338b844），2026-10-15 iPhone 驗收通過；同日依使用者要求改為欄位排版（季打／臨打／Discord／通知開關／私訊），待確認排版 |
| T-27 | 2026-10-15 | 季打確認頁內容可在 V10 控制台編輯（V9-047 後續）：V10 ③「設定季打確認」加文字框（季打說明，如時間、請假期限、聯絡人；備註），每組設定（場地＋時段）各一份；開新一季自動帶入同場地／時段上一季內容當模板；V9 確認頁改顯示這些內容，拿掉寫死的時間、請假期限、聯絡人。Worker 已有 leave_rules_text／public_note 欄位可存，預計只改前端。2026-10-18 併入 V9-062：季打確認頁「時間」依場地寫死（日安＝每週一），日安週一／週四同時確認時週四段也顯示週一時間；做 T-27 時一起改成依時段或可編輯 | Pending（使用者 2026-10-15：這次先不做，記錄） |
| T-28 | 2026-10-15 | Discord 新增「聚會前名單提醒」：聚會前在 Discord 發目前名單給管理員，可設定發送時間、可開關；功能比照 LINE 現有的聚會前名單提醒（使用者原話：「dc 新增 聚會前一名單提醒 可設定時間 開關 發給管理員 目前名單。跟 line 一樣的功能」）。定案（2026-10-15 使用者同意，含 D1）：比照 LINE（每分鐘排程，到設定時間發「明天」正式聚會名單給管理員 Discord 頻道，每場只發一次）；D1 notification_settings 新增 discord_roster_reminder_enabled（預設 0＝關）、discord_roster_reminder_time（預設 19:00）；LINE／Discord 已發紀錄依管道分開（修正現有不分管道判斷）；V10 通知設定 Discord 區塊加開關＋時間。2026-10-15 開工完成：Worker V6-045（3a72087；2026-10-15 Codex 審查通過，D1 0024 以 d1 execute --file 套用（0020～0023 早已套用但 d1_migrations 未記錄，勿用 migrations apply），已部署 ef57209b）；V10 Discord 設定加「聚會名單提醒」開關與時間、摘要加「Discord 名單提醒」（Worker 部署前不顯示）；本機測試通過（兩邊同時間各發一則、Discord 關只發 LINE、已發紀錄分管道、舊表單不帶新欄位保留原值、時間格式錯 400） | 已部署，2026-10-16 驗收通過 |
| T-29 | 2026-10-15 | V10 ①當次聚會新增「推送名單到 Discord」按鈕（現有「推送名單到 LINE」旁），手動把目前名單發到管理員 Discord 頻道（使用者原話：「新功能推送名單到DC」）。2026-10-15 開工：Worker V6-046（ea0707c）新增 POST /admin/events/:id/discord-roster-push（名單內容同 LINE；Discord 未啟用／Webhook 未設定回清楚錯誤）；V10 按鈕在分支 t29-discord-push（ac8cdd8），Worker 部署後才合進 main。2026-10-16 Worker V6-046＋V6-047 部署（a9e03ca7），V10 按鈕已合進 main | 已部署，2026-10-16 驗收通過 |
| T-30 | 2026-10-15 | Discord 給管理員的系統通知項目不齊（使用者原話：「DC 通知功能 系統給管理員通知 沒有齊」）。現況（2026-10-15 截圖）：V10「Discord 通知設定」只有 報名／取消／請假／回歸 四項＋聚會名單提醒；需比對 LINE 與系統實際會發的管理員通知，列出 Discord 缺哪些。2026-10-15 比對：給管理員的通知只有 報名／取消／請假／回歸／名額變動（兩邊都發，名額變動無開關）、聚會前一天名單（兩邊各自設定）、手動推送名單（LINE 有、Discord 由 T-29 補上）；Discord 與 LINE 項目相同，沒有缺項。球員自己的 Discord 私訊另有 轉正取／轉備取／代報代退 等 7 項，管理員頻道沒有。待使用者確認要補哪些。定案（2026-10-15 使用者同意，含 D1）：管理員 Discord 頻道補足 7 項＝報名／取消／請假／回歸＋轉正取／轉備取（追蹤這場所有人，剛報名直接正取不算）＋代報／代退（標明誰幫誰）；D1 notification_settings 新增 discord_notify_promoted／discord_notify_demoted／discord_notify_proxy（預設 1＝開）；本人報名／取消照舊走報名／取消開關；V10 Discord 設定 7 個勾選；另加：每則管理員通知最後附「正取 X/上限・尚缺 Y・備取 Z」。2026-10-15 開工完成：Worker V6-047（aeb6df2，含 D1 0025；人數尾行 LINE、Discord 都加）；V10 Discord 設定 7 個勾選在分支 t29-discord-push（0fa6816，Worker 部署前不顯示）；本機測試通過（剛報名進正取不誤報轉正取、取消後遞補發轉正取、調低上限發轉備取、代報／代退標明誰幫誰、每則有人數尾行）。Codex 審查修正：只有實際寫入成功的狀態變動才發轉正取／轉備取、同步季打也通知（排除新加入）（3626daa）。2026-10-16 D1 0025 以 --command 逐句套用（三欄 INTEGER NOT NULL DEFAULT 1＋CHECK 確認），Worker 部署 a9e03ca7；V10 7 個勾選已合進 main | 已部署，2026-10-16 驗收通過 |
| T-31 | 2026-10-17 | V10 ①當次聚會「目前聚會」選單重新排版（2026-10-17 使用者附 iPhone 截圖：現在是 iOS 原生下拉、深灰底、窄、一場聚會折成 2～3 行）：配色跟網站一致（奶油底／深色字／黃色選取，同 V10 頂列）；選單加寬到螢幕寬；每場聚會一行，太長縮字不換行；名稱裡的「[測試]」改成標籤（例如小色塊「測試」）。預計改成自訂選單（原生 select 無法改樣式），只改前端。定案（2026-10-17 使用者）：測試標籤用藍色（同 PREVIEW）；選單由畫面下方滑上來 。2026-10-17 開工完成：EventTab 原生 select 改按鈕＋Sheet（EventLine：一行、clamp 縮字、[測試]→藍色標籤、非開放顯示狀態標籤，選中黃底） | 已上線，2026-10-17 iPhone 驗收通過 |
| T-32 | 2026-10-17 | V10「開立新聚會」表單的日期欄爆框：iPhone 上日期輸入框比其他欄寬、超出右邊（使用者附截圖，「2026年10月16日」那格右緣出卡片）。只改前端樣式 。2026-10-17 開工完成：.ctl-form 欄改 minmax(0,1fr)；日期 input 去原生外觀、min-width:0、文字靠左 | 已上線，2026-10-17 iPhone 驗收通過 |
| T-33 | 2026-10-17 | V10「聚會管理」列表按賽季分組成卡片、可收合：收合時只顯示「2026 第X季」，後面三個膠囊顯示 總聚會數／正式聚會數／測試聚會數；展開顯示該季聚會（現有列樣式）。只改前端 。2026-10-17 開工完成：ManageTab 依 seasonId 分組（最新季在上、預設只展開最新季，無賽季歸「未分季」），季卡標頭膠囊 總／正式／測試（該季全部），列表仍依上方 全部／正式／測試 篩選 | 已上線，2026-10-17 iPhone 驗收通過 |
| T-34 | 2026-10-17 | V10 ①當次聚會：「重新整理」改成圖示按鈕 🔄，和「推送名單到 LINE」「推送名單到 Discord」排成同一排，圖示按鈕高度和兩個推送按鍵一樣。只改前端 。2026-10-17 開工完成：重新整理改 SVG 循環箭頭圖示（墨色，未用彩色 emoji），與兩個推送按鍵同一排、同高 38px | 已上線，2026-10-17 iPhone 驗收通過 |
| T-35 | 2026-10-17 | V10 讀取資料順暢度優化（使用者：「我要先優化 v10 頁面 讀取資料順暢度」）。現況（程式檢查）：① 登入後依序 sites → dashboard → eventOverview 三次往返才看到當次聚會；② 換聚會時整塊清空顯示「讀取聚會資料中…」，切回同一場也重抓；③ 換場地（康軒／日安）整頁清空「讀取中…」；④ 收款／賽季管理／系統設定第一次點進去才開始抓；⑤ 每次寫入後重抓 overview＋dashboard。初步方案（只改前端、不改 Worker／D1）：A 換聚會先用 dashboard 已有的資料（日期、名稱、人數）立刻顯示標頭與數字，名單區顯示骨架，抓完再補；B 記憶體快取 overview／dashboard，切回看過的聚會或場地立即顯示、背景更新；C 記住上次的聚會，登入時 overview 與 dashboard 同時抓；D 文字「讀取中…」改骨架畫面；E 首屏完成後閒置時預先抓收款／賽季資料。待使用者確認哪些畫面最卡、選哪些項目 。2026-10-17 使用者選 ABCD 開工完成：新 src/lib/v6admin-cache.ts（記憶體快取 dashboard／overview，同一場同一密碼請求共用、只有最新請求可寫入、overview 最多 20 場、登出清空；localStorage 只記各場地預設聚會 id 供下次登入預抓）；AdminApp 換場地先顯示快取、登入時 overview 與 dashboard 同時抓、讀取中改骨架；EventTab 換聚會先顯示 dashboard 已知的標頭與人數＋骨架、看過的立即顯示並背景更新（更新中／更新失敗時資料唯讀、顯示「更新資料中…」或錯誤＋重試），5 秒內剛抓過不重抓；標頭抽成 EventHead 共用。code-review 9 點修 8 點（骨架人數可能與載入後略有差異未改）；simplify 套用 keepOrDefault、eventStatusClass、合併錯誤區塊、readOnly 取代 writing 疊加、快取單一 Map＋上限、骨架閃光改 transform | 已上線，2026-10-17 iPhone 驗收通過 |
| T-36 | 2026-10-17 | V10「收款」球員列表統一格式，全部比照「柯💰」那列排（使用者附截圖）：現在每列副標不一致——LINE 名、季打名跟稱呼相同時會被省略，所以有的列只有名字（阿牛）、有的一行（Harry Hsu：季打 Harry）、有的兩行（柯💰：LINE＋季打）。CollectTab 第 344～351 行：displayName 之下 LINE／季打 只有不同時才顯示，未認領顯示「未認領 LINE」。初步方案：每列固定三行——稱呼／LINE 名（沒有就「LINE 未認領」灰字）／季打名（沒有就「季打 —」或「臨打」灰字），金額與箭頭垂直置中，列高一致；只改前端 。定案（2026-10-17 使用者選方案二）：第一行稱呼＋金額；第二行兩個小標籤並排「LINE 名」「季打 名」，沒有的顯示灰色「未認領」／「—」；每列固定兩行高；已結清金額淡色；標籤內過長以「…」截斷不換行 。2026-10-17 開工完成：CollectTab 每列＝稱呼＋兩個標籤（.ctl-id-tag，缺的虛線灰字），已結清淡色 | 已上線，2026-10-17 iPhone 驗收通過 |
| T-37 | 2026-10-17 | V10「聚會管理」列表右側膠囊改上下排：「測試」在上、狀態（開放／已關閉）在下，狀態膠囊位置固定在下方（沒有測試標籤的列也一樣對齊在下），讓整欄狀態上下對齊（使用者附截圖：目前測試與開放左右並排，12/30 那列狀態被擠到不同位置）。只改前端 。2026-10-17 開工完成：ManageTab 列右側 .ctl-event-row-tags 直排、靠下對齊 | 已上線，2026-10-17 iPhone 驗收通過 |
| T-38 | 2026-10-17 | 管理員 Discord 頻道再加「沖帳通知」（使用者原話：「dc 通知 再增加 沖帳通知」）。待確認「沖帳」範圍：① 收款頁「確認收款／確認結清」完成時（誰、幾筆、收／退金額、結清後尚欠）；② 個別標記已收／未收（當次聚會臨打收費、季費）；③ 退款沖抵（refund adjustment 建立／取消）。需改 Worker（V6-048）：收款相關寫入成功後發管理員 Discord；V10 Discord 設定加勾選，D1 notification_settings 需新增 discord_notify_payment（預設開）→ 要使用者同意 D1 變更；部署走 Codex 。使用者補充（2026-10-17）：目標是「收款確認通知」，LINE 與 Discord 各有開關；收到季費、臨打費並在系統記錄已收後通知；同一次操作的多筆收款合成一則，例如按收款時柯Sammy 臨打 200＋第三季 2000 → 一則通知。初步方案：收款頁目前逐筆送出（臨打 tempPaymentStatus、季費 seasonPaymentStatus），寫入不變；整批完成後前端再呼叫新端點 POST /admin/sites/:siteId/payment-receipts/notify（帶這次標記已收的項目 id），Worker 從 D1 讀回確認為已收後組成一則訊息，依 LINE／Discord 開關發送；D1 notification_settings 新增 line_notify_payment、discord_notify_payment。待確認：收件對象（管理員群組／頻道、球員本人私訊、或兩者）、預設開或關、當次聚會頁單筆標記已收是否也通知 。定案（2026-10-17 使用者）：收件對象＝管理員（LINE 群組＋Discord 頻道）＋球員本人（LINE 推播＋Discord 私訊）；開關預設開；當次聚會單筆標記已收也通知；同意 D1 新增欄位。2026-10-17 開工完成：Worker V6-048（256e459，D1 0026 line_notify_payment／discord_notify_payment）新增 POST /admin/sites/:siteId/payment-receipts/notify（只列 D1 讀回確認已收的項目，一人一則；LINE 開關管管理員群組＋球員 LINE、Discord 開關管管理員頻道＋球員私訊；舊版設定表單不帶欄位時保留原值）；V10 在分支 t38-payment-notify（a9fb64c）：通知設定加「收款確認」勾選（Worker 回報欄位才顯示）、收款頁整批確認後與當次聚會單筆收費後各發一次（不影響收款寫入），Worker 部署後才合進 main。本機測試通過（臨打＋季費合成一則、未收的不列、無項目 400、未登入 401、兩個開關各自生效、舊表單保留原值）。注意：球員 LINE 推播需球員已加官方帳號好友，否則該則失敗（記在通知紀錄） 。Codex 審查修正 f4fe281（開關關閉時球員通知也寫紀錄）；2026-10-17 D1 0026 以 --command 逐句套用、Worker V6-048 已部署 ef5b7a5d；V10 分支已合進 main | 已部署，2026-10-17 iPhone 驗收通過 |
| T-39 | 2026-10-17 | 聚會名稱格式容易打錯（使用者：「聚會名稱有特殊規則要 場地｜聚會時間，不知道怎麼好」）。現況：V10 開立／修改聚會的「聚會名稱」是自由文字，V9 用 parseV8MeetupDisplay 解析：只認「名稱｜HHMM-HHMM」（全形｜、無空格）或舊格式「名稱 空白 HHMM-HHMM」；2026-10-17 截圖「日安| 1000-1200」（半形 |＋空格）走舊格式，名稱被解析成「日安|」，跟場地名不同，所以 V9 日曆下方多出「日安|」；「測試臨打」沒有時間，時間顯示「—」、名稱顯示在日曆下（這是特別名稱設計，正常）。與 V9-057 一起處理，待討論 。2026-10-17 開工完成：新 src/lib/meetup-name.ts（parseMeetupName 寬鬆解析、composeMeetupName 組名稱）；ManageTab 開立／修改聚會「聚會名稱」改為「特別名稱（選填，空白＝場地名）＋開始時間＋結束時間（06:00～24:00 每 30 分）」，下方顯示組好的名稱；開始／結束只選一個或結束早於開始會擋下；舊格式名稱（如「日安| 1000-1200」）打開修改時自動拆回欄位，存檔改成標準格式 | CLOSED（2026-10-18 iPhone 驗收通過） |
| T-40 | 2026-12-25 | V10 ① 當次聚會新增「推送純名單到 LINE」按鍵，給排版系統用：只有正取（季打＋臨打），依系統名單順序，不要編號、不要標題，一行一個名字；名字跟 V9 名單顯示一樣（季打有認領 LINE 用自訂稱呼，否則用名單名；臨打用報名名字） | 2026-12-25 開工並上線：按鍵改名「List2L」（原推送名單到 LINE）、新增「排場List2L」（先預覽再送）。Worker V6-053 = 正式版 V6-051（2aa5965）＋T-40（分支 deploy-v6-053，b09b794），2026-12-25 由本環境部署 Cloudflare 9ff866af-e28f-4b73-a113-05021d13a0f3（未含 V6-052：main 上的 V6-052 投票選隊長仍未部署，部署前要先套 migration 0029_draw_votes）；前端 b1a87bb。2026-12-25 iPhone 功能驗收通過；按鈕擠一排被截字，同日改「推送選單收合」：按鈕列只剩「推送名單 ▾」＋重新整理，選單三項 List2L／排場List2L／List2D（Discord 改短名），點選後進原確認畫面。2026-12-25 iPhone 驗收通過。原方案：Worker 的 line-roster-push 加 format=names（沿用同一個 LINE 推送設定與 sortRosterForLine，名字用 claimedName‖name）；V10 加按鍵＋確認畫面先預覽內容。需改 Worker 並部署（目前環境的 Cloudflare 金鑰只有 D1 權限，部署要 Codex 或金鑰加 Workers 權限） |
| S1–S5 | 2026-10-09 | S1 收款帳單頁結算／未繳項目／待退款卡預設展開；S2 每張卡片記住上次開合（本機瀏覽器）；S3 季末結算顯示上次儲存（時間、扣除與否、損益）；S4 損益備註改記計算值（Worker V6-032）；S5 V9-026 待 /v9test 驗收後上 /v9 | S1–S4 已實作並部署（S3 上次儲存 2026-10-11 iPhone 驗收）；S5 已上 /v9（2026-10-11，依本機截圖驗收） |
| V6-032 | 2026-10-09 | Worker（badminton-signup ea1f8c9）：待退款項目附請假日期（同季費抵扣算法）；損益備註 leaveRefund＝計算值、credited＝已產生抵扣；season-management 多回 lastProfitLoss（唯讀） | 已部署 Cloudflare 08a9815f-79df-444c-9a8d-c7f84daa6d7c（2026-10-10），待 iPhone 複驗 |

P6（④ 系統設定寫入）、頁面左右鎖定、賽季預設修正、Worker V6-026（臨打成員清單）已部署；預設賽季、左右鎖定、場地設定、測試發送已驗收。

## 9. P7 一站式收款（已部署：Worker V6-027 e0e0ab4，Cloudflare version 1e74aa4d-658f-4ce0-b9e5-8460706ed3fe；前端 5d93930；iPhone 驗收 1–5 通過 2026-10-08）

問題：同一位球員的未繳項目分散在 ③（各賽季季繳）與 ①（各場臨打），收一次款要切換三個以上地方。

已定案（2026-10-08）：
| # | 項目 | 決定 |
|---|---|---|
| C1 | 入口 | 新增第 5 個 dock「收款」 |
| C2 | 收款方式 | 列出所有未繳項目（本季季費、臨打費、歷史未收），預設全選、顯示合計，按一次「收款 $合計」全部標記已收；可取消勾選只收部分 |
| C3 | Worker | 同意只加唯讀 API（V6-027），沿用 V9-021 的帳單計算，不改計費規則、不改 D1 結構 |

Worker V6-027（唯讀，x-admin-password 驗證）：
- GET `/admin/sites/:site/billing-people`：可收款的人＝有 LINE 身分的球員（同 V9-021 名單）＋未認領 LINE 的季打成員。
- GET `/admin/sites/:site/billing-people/:id/billing`：沿用 `respondV8Billing` 的結果（季繳含退費抵扣明細、臨打含聚會日期、各項 paymentId、合計）。未認領成員只有季繳。

前端（「收款」分頁）：
- 搜尋／選擇球員 → 帳單（與 V9 帳單同樣的項目與金額，數字以 Worker 為準）。
- 收款寫入沿用現有 API：臨打 POST `/admin/temp-payments/:id/status`、季繳 POST `/admin/season-payments/:id/status`，在寫入鎖內逐筆送出。
- 中途失敗：停在失敗那筆，畫面標示哪些已收、哪些未收，重新讀取帳單；結果不明（逾時等）不自動重送。
- 收完重新讀取帳單，其他分頁同步更新（dataVersion）。

P7 追加（C4 已實作並部署，待 iPhone 驗收）：
- C4：「已繳紀錄」每筆右側加按鈕「fix」（外觀是按鈕：有框線、可點的樣式，與綠色「已收」膠囊明顯不同），點後確認「改回未收」再送出（確認後送出；季費 POST season-payments/:id/status unpaid，臨打 POST temp-payments/:id/status unpaid，與 ①③ 相同 API）。
- V6-028（Worker，commit ffbbb94，已部署 Cloudflare version 2d5cce6e-7d88-437d-b034-f13b50981403，待千賀收款實測）：季繳／臨打「改狀態」API 先把網址中的付款 ID 解碼再查詢。原因：Google Sheet 匯入的付款 ID 含中文，未解碼導致 SEASON_PAYMENT_NOT_FOUND（2026-10-09 千賀 2026 第3季）。
- V6-030（2026-10-09）：③ 讀取常逾時。Worker e55bcaa 把季繳／退費抵扣報表與季末結算的逐筆查詢改為同時查（結果逐字相同，本機快約 2 倍），已部署 Cloudflare 94b68261；前端 f461a19：各區塊各自顯示、失敗單區重試、季報表逾時 45 秒（已部署）。

## 10. P8 不續打季打的待退款（已實作並部署，待 iPhone 驗收）

問題（2026-10-09）：2026 第3季季打、第4季沒續打的人（例：蘇軾）有請假退費，產生下季抵扣時會建立「第3季→第4季」抵扣，但他沒有第4季季繳可抵，抵扣永遠停在「未使用」，收款、帳單都看不到；欠款的人（阿富）則照常顯示。

方案草案：
- 判定（Worker 自動比對前後季）：抵扣狀態「未使用」、且此人在目標賽季沒有季繳收費單 ⇒「待退款」，金額＝抵扣金額（沿用 Worker 已算好的請假次數 × 單價）。
- V10 收款：名單照樣列出此人，餘額顯示負數「待退 $X」（綠字）；點進去看明細（來源賽季、請假 N 次 × 單價），像收款一樣勾選後按「已退款 $X」沖銷；已退款紀錄有 fix 可改回。
- V10 ③ 退費抵扣區：此類抵扣標「待退款」，可同樣按「已退款」。
- V9 球員帳單：顯示「待退款 $X」，本次應繳不受影響。
- 紀錄方式（不改 D1 結構）：沿用抵扣狀態「已使用」＋備註「現金退款」＋時間；fix 改回「未使用」。
- 需改 Worker（V6-031）：收款名單／帳單加「待退款」項目（讀取）、新增「標記已退款／改回」寫入 API。不改計費金額的算法。
- 季末損益（2026-10-09 定案）：退款不另扣損益（請假本來就不計收入）。結算改顯示：季打收入（全額）＝（出席＋請假）×每場季費基準、請假退費總額＝本季實際抵扣合計；V10 ③ 開關「扣除請假退費：是／否」即時切換，瀏覽器記住每場地上次選擇（預設康軒是、日安否，日安請假不退費）；儲存本季損益存畫面目前結果並註明。Worker 結算多回每場請假人數與本季請假退費總額（只加欄位）。

實作（2026-10-09）：
- Worker V6-031（badminton-signup 58577ab，已部署 Cloudflare version 421d8306-85e5-43ef-9895-7f9816795dfb，2026-10-09）：
  - 待退款判定：抵扣「未使用」、有金額、目標賽季該群組已有名單但此人不在名單、且此人在目標賽季沒有（未取消的）季繳。
  - POST /admin/refund-credits/:id/cash-refund {action:"refund"|"undo"}：已退款＝status used＋note cash_refund＋used_at；改回＝active、note cash_refund_undone；都寫 admin audit。
  - billing-people 每人多 refundDue；個人帳單與 /me/billing 多 refundItems（due／refunded）；退費抵扣報表多 refundDue、cashRefunded。
  - 重跑「產生下季抵扣」時，來源賽季有現金退款紀錄的抵扣不被重算覆蓋。
  - 結算多 fixedLeaveIncome、leaveRefundTotal（每場明細多 fixedLeaveCount）；儲存損益可帶 deductLeaveRefund（不帶＝舊 /admin 行為不變），note 記錄是否扣除。
- V10 收款：名單「只看有未繳／待退款的人」，待退顯示藍字「待退 $X」；帳單頁「待退款」卡勾選後按「已退款 $X」→ 確認 → 逐筆送出；已退款列在已繳紀錄（藍色「已退款」＋ fix 改回待退款）。
- V10 ③：退費抵扣列標「待退款」／「已退款」（操作在收款頁）；季末結算加「扣除請假退費 是／否」，顯示季打收入（全額）、請假退費總額，總收入與損益即時換算，儲存時帶目前選擇。Worker 未部署前不顯示開關，畫面維持舊樣。
