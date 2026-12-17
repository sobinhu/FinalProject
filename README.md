# NEON CLASH — 2D 格鬥遊戲 v2

使用 HTML、CSS、JavaScript ES Modules 製作的離線玩家 VS 電腦格鬥遊戲。

## 新版優化
- AI 每幀追蹤距離，間隔決定移動與出招
- 攻擊距離、傷害、擊退、受擊硬直
- 能量條：命中可累積能量，U 消耗 50 點發動必殺技
- P 暫停／繼續，R 重來
- 修正計時結束後仍更新、按鍵重複與角色移動的問題

## 結構
- `index.html`：入口與 Canvas
- `style.css`：外觀
- `js/main.js`：遊戲迴圈、流程與碰撞分離
- `js/state.js`：共用狀態
- `js/player.js`：角色資料與物理
- `js/enemy.js`：AI
- `js/combat.js`：招式、傷害與能量
- `js/animation.js`：繪圖與 HUD
- `js/input.js`：鍵盤輸入
- `assets/images`、`assets/sounds`：預留素材

## 啟動
在專案根目錄執行 `python -m http.server 8000`，再用瀏覽器開啟 `http://localhost:8000/`。不需要網際網路。或使用 VS Code Live Server。

## 操作
A/D 移動、W 或空白鍵跳躍、K 普通攻擊、U 必殺技（50 能量）、P 暫停、R 重來。

## 多人 GitHub 合作
請在功能分支上修改，完成後建立 Pull Request。勿直接覆蓋隊友的 main 分支。

## 線上對戰（平地 1 對 1）

兩位玩家先各自選角。第一人選「線上對戰 → 建立房間」，第二人輸入六位數房號加入。A/D 移動、W 或空白鍵跳躍（空中再按一次可二段跳）、K 普攻、U 大招。擊倒對方獲勝，90 秒到時比較剩餘血量。線上模式由伺服器判定命中、能量、擊退與勝負。任何一方離開即結束該房間。

### 本機試玩

使用 Node.js 22.12 以上版本，在專案根目錄開兩個終端機：

1. 後端執行 `npm ci --prefix server`，再執行 `npm start --prefix server`（預設連接埠 3001）。
2. 前端執行 `python3 -m http.server 8011 --bind 127.0.0.1`，在兩個視窗開啟 http://127.0.0.1:8011 。可用兩個不同角色確認雙方身份。

### GitHub Pages 搭配 Render

1. 將本次修改提交並推送至 GitHub 的 main。
2. 在 Render 建立 Node **Web Service**，連接同一個儲存庫及 main 分支。Root Directory 留空（後端會載入根目錄的 js 模組），Build Command 填 `npm ci --prefix server`，Start Command 填 `npm start --prefix server`。可選 Free 方案。
3. 服務上線後，在瀏覽器開啟 Render 提供的 HTTPS 網址，確認顯示 NEON CLASH online。
4. 將該 HTTPS 網址貼到 `js/online-config.js` 的 `productionServer`，提交並推送。等 Pages 部署完成後，兩台有鍵盤的裝置打開原本的遊戲網址，建立及加入同一間房。前端會自動將 HTTPS 位址轉為 WSS。
