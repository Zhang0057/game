export function gameLayout(): string {
  return `
    <div id="game-shell">
      <section id="world-panel" aria-label="像素游戏世界">
        <canvas id="game-canvas" width="384" height="224" aria-label="游戏地图，点击可寻路"></canvas>
        <div id="top-hud" class="hud-pill">
          <span id="chapter-label">第一章 · 校园青春</span>
          <span id="affection" aria-label="好感度">♥ 50</span>
          <button id="sound-button" class="icon-button" aria-label="静音">♫</button>
          <button id="gallery-button" class="icon-button" aria-label="回忆相册">▣</button>
          <button id="settings-button" class="icon-button" aria-label="设置">⚙</button>
        </div>
        <div id="objective" class="hud-pill">去林荫道找小杨</div>
        <div id="cutscene" class="overlay hidden" aria-live="polite"></div>
        <div id="minigame" class="overlay hidden" aria-label="迷你游戏"></div>
        <div id="toast" role="status" aria-live="polite"></div>
      </section>

      <section id="dialogue" class="hidden" aria-label="剧情对话">
        <img id="dialogue-portrait" alt="" width="64" height="64" />
        <div id="dialogue-content">
          <strong id="speaker"></strong>
          <p id="dialogue-text"></p>
          <div id="dialogue-choices"></div>
        </div>
        <button id="dialogue-next" aria-label="继续对话">继续 <kbd>Space</kbd></button>
      </section>

      <section id="touch-panel" aria-label="触控操作台">
        <div id="dpad">
          <button data-control="up" class="dpad-up" aria-label="向上">▲</button>
          <button data-control="left" class="dpad-left" aria-label="向左">◀</button>
          <button data-control="down" class="dpad-down" aria-label="向下">▼</button>
          <button data-control="right" class="dpad-right" aria-label="向右">▶</button>
        </div>
        <p id="touch-objective">点击地面也能移动</p>
        <div id="action-buttons">
          <button data-control="menu" id="button-b" aria-label="菜单">B</button>
          <button data-control="action" id="button-a" aria-label="互动">A</button>
        </div>
      </section>

      <footer id="key-hints">WASD / 点击移动 · Space 互动 · P 相册 · M 静音</footer>

      <section id="title-screen" class="full-overlay">
        <div class="title-card">
          <div class="title-couple" aria-hidden="true"><span>♥</span></div>
          <p class="eyebrow">A LITTLE PIXEL STORY</p>
          <h1>致我们的 8 月 4 日</h1>
          <p class="subtitle">小涛 & 小杨的像素物语</p>
          <button id="start-button" class="primary-button">开启我们的 8 月 4 日</button>
          <button id="continue-button" class="secondary-button hidden">继续上次回忆</button>
          <button id="chapters-button" class="text-button">章节快捷选择</button>
          <p class="sound-note">点击开始将开启暖心配乐<br />iPhone 若无声音，请检查侧边静音键</p>
          <p id="offline-status" class="offline-status">正在检查离线资源…</p>
        </div>
      </section>

      <section id="modal" class="full-overlay hidden" role="dialog" aria-modal="true"><div id="modal-card"></div></section>
      <div id="update-notice" class="hidden"><span>新的回忆已经准备好了</span><button id="update-button">更新</button></div>
    </div>
  `;
}
