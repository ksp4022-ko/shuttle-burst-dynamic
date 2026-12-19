# DRAW-V9 分組抽籤頁：schema 與 API 提案（待確認）

狀態：**已實作，待部署與驗收**（2026-12-10 使用者確認，「照建議做，代抽要」）。
- Worker：badminton-signup `02078f6`（V6-050，D1 `0028`），已推 main，**尚未套用 migration、尚未部署**（交 Codex）。
- 前端：`/v9test/draw/?event=<id>`（PREVIEW 12/10-1），V10「當次聚會」底部「分組抽籤」卡。

### 確認結果（第 4 節）
1. 只算本場正取。2. 要代抽：V10 對還沒抽的人按「代抽」，一樣由 server 隨機。3. 隊長抽完後由管理員從該隊成員指定。
4. 每人一個棒次（1～N）。5. 人數不同時少一人那隊排 1～(N-1)。6. 看板只給本場參賽者（登入後）。7. 重置保留性別，只清籤筒、隊長、棒次。
不改既有的報名、付款、寬限、請假／回歸、順位規則；既有資料表一律不加欄位、不改內容，只新增抽籤專用的表。

## 0. 現況（查過的程式）

- 系統內**沒有任何性別欄位**（members、signups、line_identities 都沒有）。
- 參賽者身分對應沿用現有規則：LINE 登入（`authenticateV8Session`）後，報名列屬於本人＝
  季打：`signups.member_id` 在該帳號的認領清單（`line_member_claims`）內；
  臨打：`signups.participant_line_identity_id` = 該帳號。
  被代報、沒連 LINE 的臨打**對應不到任何帳號**（見待決定 2）。
- 管理員 API 沿用 V10 控制台的 `x-admin-password`（`authenticateAdmin`），本工作不索取也不使用管理密碼。
- LINE 登入回程：`/v9test/...`、`/v9/...` 底下的頁面已是合法回程，**不用改 Worker 登入設定**。
- 最新 migration 是 `0027`，新的用 `0028`。
- Worker 部署：這個雲端環境的 Cloudflare Token 只能讀 D1（見 V9-037），所以 migration 套用與 Worker 部署要交 Codex。

## 1. D1 schema（migration `0028_draw_v9.sql`，只新增）

```sql
-- 一場聚會一個抽籤；status: draft（準備中：鎖名單、標性別）→ open（開放抽籤）
CREATE TABLE IF NOT EXISTS draw_sessions (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL UNIQUE,
  site_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'open')),
  dragon_size INTEGER,            -- 開放時算出：兩隊人數
  tiger_size INTEGER,
  dragon_female INTEGER,          -- 開放時算出：兩隊女生名額
  tiger_female INTEGER,
  opened_at TEXT,
  reset_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (event_id) REFERENCES events(id)
);

-- 鎖定的參賽名單（準備時從本場正取快照）＋ 管理員標的性別
CREATE TABLE IF NOT EXISTS draw_participants (
  session_id TEXT NOT NULL,
  signup_id TEXT NOT NULL,
  name TEXT NOT NULL,
  member_id TEXT,
  participant_line_identity_id TEXT,
  gender TEXT CHECK (gender IN ('F', 'M')),  -- NULL = 尚未標記，標完才能開放
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (session_id, signup_id),
  FOREIGN KEY (session_id) REFERENCES draw_sessions(id)
);

-- 籤筒：開放時在 server 端產生並洗牌（shuffle_key 用 crypto 亂數）
-- 抽中＝把 signup_id 填進去；同一人只能佔一個名額（UNIQUE）
CREATE TABLE IF NOT EXISTS draw_slots (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  team TEXT NOT NULL CHECK (team IN ('dragon', 'tiger')),
  gender TEXT NOT NULL CHECK (gender IN ('F', 'M')),
  shuffle_key TEXT NOT NULL,
  signup_id TEXT,
  drawn_by_line_identity_id TEXT,
  drawn_at TEXT,
  UNIQUE (session_id, signup_id),
  FOREIGN KEY (session_id) REFERENCES draw_sessions(id)
);
CREATE INDEX IF NOT EXISTS idx_draw_slots_pick ON draw_slots(session_id, gender, signup_id, shuffle_key);

-- 隊長與棒次（每隊一列；棒次送出後鎖定）
CREATE TABLE IF NOT EXISTS draw_teams (
  session_id TEXT NOT NULL,
  team TEXT NOT NULL CHECK (team IN ('dragon', 'tiger')),
  captain_signup_id TEXT,
  lineup_json TEXT,               -- ["signupId 第1棒", ...]
  lineup_locked_at TEXT,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (session_id, team),
  FOREIGN KEY (session_id) REFERENCES draw_sessions(id)
);

-- 操作紀錄（準備、標性別、開放、抽籤、指定隊長、送出棒次、重置）
CREATE TABLE IF NOT EXISTS draw_logs (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  action TEXT NOT NULL,
  detail_json TEXT,
  created_at TEXT NOT NULL
);
```

說明：
- 你列的 `draw_result` 併進 `draw_slots`（名額被誰抽走就是結果），少一張表，也讓「一人一個名額」直接靠 `UNIQUE (session_id, signup_id)` 擋住。
- `team_lineup` 叫 `draw_teams`，隊長和棒次放同一列。
- 性別只存在抽籤表裡（`draw_participants.gender`），不動既有名冊；下次同一人參加抽籤時，自動帶入他上一次被標的性別（依 member_id 或 LINE 帳號），管理員確認即可。

### 分隊與籤筒演算法（開放抽籤時，server 端）
1. 參賽人數 N、女生 F、男生 M。兩隊人數 ⌊N/2⌋ 與 ⌈N/2⌉，N 為單數時隨機一隊多 1 人。
2. 女生名額 ⌊F/2⌋／⌈F/2⌉，F 為單數時隨機一隊多 1 位女生名額（若同時有人數多 1 的隊，兩者各自隨機）。
3. 男生名額＝該隊人數－女生名額。
4. 產生 N 個名額列，每列給 `crypto.getRandomValues` 的亂數 `shuffle_key`。

### 抽籤（防重複）
D1 單一 SQL 是原子操作，用一句完成「取一個同性別、未被抽走、亂數排序最前的名額」：
```sql
UPDATE draw_slots SET signup_id = ?, drawn_by_line_identity_id = ?, drawn_at = ?
WHERE id = (SELECT id FROM draw_slots
            WHERE session_id = ? AND gender = ? AND signup_id IS NULL
            ORDER BY shuffle_key LIMIT 1)
RETURNING team;
```
同時按兩次或兩台手機同時按：第二次撞到 `UNIQUE (session_id, signup_id)`，回傳既有結果，不會拿到第二個名額。

## 2. API 清單

管理員（沿用 V10 `x-admin-password`）：

| 方法 | 路徑 | 作用 |
|---|---|---|
| GET | `/api/v6-alpha/admin/events/:eventId/draw` | 抽籤狀態、參賽名單（含性別）、籤筒進度、隊長、棒次 |
| POST | `/api/v6-alpha/admin/events/:eventId/draw/prepare` | 建立（或在 draft 時重新整理）參賽名單快照：本場正取；帶入上次的性別 |
| POST | `/api/v6-alpha/admin/events/:eventId/draw/genders` | `{ items: [{ signupId, gender: "F"\|"M" }] }`，只限 draft |
| POST | `/api/v6-alpha/admin/events/:eventId/draw/open` | 檢查全部已標性別、名單和目前正取一致 → 產生已洗牌籤筒 → open |
| POST | `/api/v6-alpha/admin/events/:eventId/draw/captains` | `{ dragon: signupId, tiger: signupId }`，必須是該隊已抽到的人 |
| POST | `/api/v6-alpha/admin/events/:eventId/draw/draw-for` | `{ signupId }`：管理員代抽（沒連 LINE 的人），server 隨機 |
| POST | `/api/v6-alpha/admin/events/:eventId/draw/reset` | `{ confirm: "RESET" }`（畫面兩次確認＋server 要求確認字），清空籤筒／隊長／棒次，回到 draft，記 log |

參賽者（LINE 登入 Bearer token）：

| 方法 | 路徑 | 作用 |
|---|---|---|
| GET | `/api/v8-shuttle/events/:eventId/draw` | 不在參賽名單 → 403 `DRAW_NOT_PARTICIPANT`。回傳看板：兩隊成員、女生人數、進度（如 9/14）、隊長、已鎖定的棒次，以及「我」：我的結果、是否隊長 |
| POST | `/api/v8-shuttle/events/:eventId/draw` | 抽籤；server 依我的性別從籤筒取名額；已抽過就回傳原結果（不會重抽） |
| POST | `/api/v8-shuttle/events/:eventId/draw/lineup` | 隊長送出 `{ order: [signupId...] }`（本隊全員、各一次）；送出即鎖定，之後再送回 409 |

即時更新：看板每 3 秒輪詢一次 GET（和現在名單輪詢同做法，不用 WebSocket）。

## 3. 前端

- 參賽者頁：`/v9test/draw/?event=<eventId>`（驗收後開 `/v9/draw/`）。V9 程式放 `src/components/v9/draw/`、`src/lib/v9-draw.ts`，沿用 `useV8LineAuth` 登入，不改共用 hook。
  - 未登入 → LINE 登入；登入後不在名單 → 「你不在本場參賽名單」。
  - 抽籤按鈕 → 翻牌動畫（龍隊深藍＋金、虎隊紅＋金）→ 結果；已抽過直接顯示結果、按鈕停用。
  - 看板：龍隊／虎隊兩欄、女生人數、進度；隊長看到「排棒次」（可拖拉）→ 送出確認 → 鎖定後看板顯示棒次。
  - 手機優先（iPhone），水墨龍虎風格沿用 V9。
- 管理員：V10 控制台（`/v10CtlPanel`）「當次聚會」底部「分組抽籤」卡（沒有新增 Dock 分頁）：準備名單 → 逐一標性別 → 開放 → 代抽 → 指定隊長 → 重置（兩次確認）；附抽籤頁連結可複製。
- `routeTree.gen.ts` 會因新增路由而重新產生（影響共用檔，跑 /v8、/v9 回歸）。

## 4. 待決定（已確認，見最上方）

1. **參賽名單**：只算本場「正取」？備取、請假不算。
2. **沒連 LINE 的參賽者**（被代報的臨打）：無法登入抽籤。要不要讓管理員在 V10 幫他「代抽」（一樣由 server 隨機，只是由管理員按）？
3. **隊長**：建議「抽完後」由管理員從該隊成員指定（隊長也自己抽籤）。還是要先指定隊長、隊長直接分到某隊？
4. **棒次**：7 人排 1～7 棒，每人一個棒次即可？還是每 10 分換的「一組搭檔」要隊長排成 7 組兩人組合（可重複上場）？
5. **人數不是 14**：例如 13 人＝7／6 時，少 1 人那隊排 1～6 棒？
6. **看板公開範圍**：只有本場參賽者（登入後）看得到；管理員在 V10 看完整資料。可以嗎？
7. **重置**：重置後性別標記保留、只清籤筒與隊長／棒次？

## 5. 第二輪定案（2026-12-18，使用者逐項確認；已實作，待部署與驗收）

> **部署（2026-12-19）**：V6-050 程式（含看板記分 083fc2b）已隨 V6-051（main 2aa5965，Cloudflare version bdde4a57）上線；migration 0028 由 Codex 以 `--file` 補套（未用 migrations apply、未改 d1_migrations，因 0020–0026 先前亦以 --file 套用）。正式 D1 已有 6 張 draw_ 表；scoreboard 404 DRAW_NOT_FOUND、score 409 DRAW_NOT_OPEN、admin 無密碼 401 驗證通過。待使用者在 V10 實際跑一次正式流程。

實作：Worker `f6c1ca7`（V6-050 review，0028 加 draw_scores 等欄位，尚未部署）；前端 /v9test PREVIEW 12/18-1（抽籤頁翻牌儀式、示範頁搖籤版與管理員視角、隊長儲存棒次、公開看板 `/v9test/score/?event=<id>`、V10 卡鎖定棒次與記分）。

規則對照：傳羽運動網〈羽球團體接力賽賽制〉（2016 部落格，非正式規程）——搭檔輪轉 (1,2)(2,3)…(N,1)、任一隊先到 10 的倍數兩隊同時換棒（後到同一個 10 分不換）、先到目標分數即勝（平分不加分、不用贏 2 分）、目標分數依人數（人數 × 10），皆一致。

1. **抽籤儀式**：正式採用 **B 龍虎對決翻牌**（倒數 3-2-1、聚光燈、龍虎兩張牌快速洗牌後放大翻開、隊色墨汁潑開、吉祥物跳出、金色彩帶；約 4～5 秒，可點擊跳過，減少動態時改淡入）。另試做 **A 竹籤筒＋搖手機**（DeviceMotion，iPhone 需允許；拒絕或不支援時改「按住搖籤」），示範頁加「翻牌版／搖籤版」切換供比較。結果一律由 server 決定。
   - 搖籤版示範頁調整（12/18-2～12/18-5，使用者實機驗收 OK 2026-12-18）：搖約 5.5 秒才滿（停手即停、停 0.45 秒後回落、越大力越快）；隨機 MISS 1～2 次（籤冒出又縮回＋「大力搖久一點！」「跳著搖！」等提示），共 2～3 次才出籤；按「開始搖籤」進全螢幕，出籤後全螢幕揭曉（墨暈、彩帶、龍／虎籤卡）；籤加寬、紅頭金線、不規則交錯；MISS 字 80px；籤筒擺幅約 ±38°（按住 ±28°）。仍只在示範頁，正式抽籤頁維持 B 翻牌。
   - **改定（2026-12-18，使用者）：正式抽籤頁改用 A 搖籤版**；翻牌版只留在示範頁切換比較（12/18-6）。
   - 示範頁管理員視角加入「1. 標記性別 → 2. 開放抽籤」（同 V10 流程：LINE 沒有性別，管理員依名字點女／男，標過會記住；未標完不能開放；「重設抽籤」回到標記、保留性別）（12/18-7）。
4b. **比分看板記分（2026-12-18，使用者決定）**：比分看板 `/v9test/score/?event=<id>` 點藍／紅分數即 ＋1（0.4 秒內同隊連點只算一次，先顯示、伺服器回應後校正），「復原上一分」；記分中保持螢幕常亮。**誰可計分不處理**：拿到看板連結的人都能記分；清除比分仍只在 V10。Worker V6-050 review 2 新增 `POST /api/v8-shuttle/events/:id/draw/score`、`/draw/score-undo`（與 V10 同規則）。V10 ＋1 保留為備用。
4d. **流程進度條＋投票選隊長（2026-12-19，使用者「開工」；12/19-9）**：抽籤頁與 V10 顯示同一條流程（報名 → 抽籤 → 選隊長 → 排棒次 → 比賽，依 board 推算，不另存階段）；每階段一張卡片告訴參賽者要做什麼；換到「選隊長／排棒次／比賽」時全體跳彈窗（首次載入不跳；搖籤揭曉關閉後才跳）。選隊長改為**隊內投票**：隊伍抽滿且無隊長時開放，每人一票、只投自己隊、可投自己、結束前可改票；能登入的隊員都投完自動結束（代抽沒 LINE 的人不算），或管理員「結束投票」；最高票當選，平手或零票由系統隨機；只公開投票進度，票數只有管理員看得到；管理員仍可手動改隊長。V10 抽籤／投票進行中每 5 秒自動刷新。Worker **V6-052**（ba3bd30）：migration **0029_draw_votes**、`POST /api/v8-shuttle/events/:id/draw/vote`、admin `POST /draw/vote-close`、board.teams[].vote、me.myVote。**部署順序：先 --file 套 0029，再部署程式**（否則抽籤 API 會因缺表回 500）。
4c. **換棒提醒（2026-12-19，使用者選 B 對角）**：比分進入下一棒時，看板與抽籤頁跳中央彈窗：龍隊左上、虎隊右下、中間斜 VS；每隊標「↓ 下場」（滑出、刪除線）、「續打」、「↑ 上場」（落下、金色）；標題「換棒！第 N 棒」與當下比分；按「知道了」關閉。首次載入、復原退回、比賽結束不跳；一次跨多棒只顯示最新。只改前端（12/19-1）。
   - 改版（12/19-2，使用者回饋）：標題「換棒」加大；改成淺色卡片（隊色細框與陰影，龍左偏、虎右偏）；重點是「下場休息 ➜ 上場」的交換列，每人標「棒次」號碼；下場只變淡、不劃掉；續打放在下方小字；減少留白。
   - 再改版（12/19-3，使用者從比較頁選 **C 斜切對決**）：彈窗斜切成上藍（龍）下紅（虎），吉祥物在角落，中間金色「換棒」章（含第幾棒與比分）；每隊突出上場的人（大字名字＋金色圓形棒次）、「辛苦了・棒次 N 名字」謝謝下場的人、「搭檔：棒次 N 名字」。
   - 細修（12/19-4～6）：章上改「第 N、N+1 棒 開始」；字級放大；人名用隊伍亮色（龍亮藍、虎亮黃）；拿掉「棒次」二字，搭檔號碼改黃底圓圈、下場號碼用白框圓圈。
   - 12/19-7～8：號碼圓圈統一白框；按鈕改「Ready. Go!」；上場改為名字旁金色「上場！」章（龍在名字後、虎在名字前）。**換棒提醒 iPhone 驗收 OK（2026-12-19）。**
2. **隊長**：正式在 V10「分組抽籤」卡指定。示範頁加「管理員視角」切換（選隊長、代抽、鎖定／解鎖棒次、記分）。
3. **棒次鎖定（A）**：隊長可重複儲存；管理員鎖定前看板只顯示「隊長排定中」、不公開順序；管理員在 V10 鎖定後才公開、隊長不能改；管理員可解鎖。比賽開始記分後不能解鎖，除非先清除比分。
4. **計分**
   - 4-1 搭檔輪轉：第 k 棒 = k、k+1 號，最後一棒 = N、1 號。
   - 4-2 管理員每一分按 ＋1，可連續「復原上一分」；任一隊先到 10 的倍數自動換棒（兩隊同時），先到目標分數即勝、比賽結束（結束後仍可復原修正）。
   - 4-3 公開比分看板：不用登入，只顯示名字、比分、場上搭檔、每棒小比分；每 2 秒更新。
   - 4-4 新增 `draw_scores`（每一分一筆；復原 = 刪最後一筆），併入尚未套用的 `0028`；棒次鎖定沿用 `draw_teams` 不改表。新 API：管理員鎖定／解鎖棒次、＋1、復原、清除比分（兩次確認）；隊長儲存棒次（鎖定前可重複）；公開看板。兩隊棒次都鎖定後才能開始記分。
   - 換棒：A 兩隊一起換。
   - **每組得分**：每一棒兩組搭檔各自的得分、失分、淨勝分（這棒結束時總分 − 開始時總分），看板與賽後皆可看「每組得分排行」。
   - **目標分數**：人多那隊人數 × 10（7／7 = 70），V10 開始記分前可手動改。
   - **人數不同（例 7／6）（A）**：目標分數照人多的隊（70 分）；6 人隊打完 (1,2)…(6,1) 後，第 7 棒由 1 號搭配隊長指定的一位隊員。
