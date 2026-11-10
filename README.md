# NEON CLASH — 2D 格鬥遊戲 v2

使用 HTML、CSS、JavaScript ES Modules 製作的離線玩家 VS 電腦格鬥遊戲。

## 新版優化
- AI 每幀追蹤距離，間隔決定防禦與出招
- 攻擊距離、傷害、擊退、受擊硬直
- 能量條：命中／防禦可累積能量，U 消耗 50 點發動必殺技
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
A/D 移動、W 跳躍、J 拳、K 踢、L 防禦、U 必殺技（50 能量）、P 暫停、R 重來。

## 多人 GitHub 合作
請在功能分支上修改，完成後建立 Pull Request。勿直接覆蓋隊友的 main 分支。
