window.showAbout = function (root) {
  root.innerHTML = `
    <div class="about-title">
      <img src="../assets/brand/app.png" alt="" width="76" height="76">
      <div><h2>陈泽桌宠 <span>轻量版</span></h2>
      <p>后续内容发布更新请关注抖音：<b>小新大王</b></p>
      <small>抖音号：tingting99i</small></div>
      <small>v__VERSION__</small>
    </div>
    <div class="credits">
      <h2>特别感谢</h2>
      <div><b>好吃不过饺子🥟</b> <span>抖音号：mogujiao</span><p>感谢你创作了玉米肠泽泽，把这份快乐带到大家的桌面上。</p></div>
    </div>
    <div class="support">
      <div><h2>请作者喝杯奶茶</h2>
      <p>如果小泽或玉米肠泽泽曾让你在忙碌中笑了一下，欢迎用微信扫码，支持我继续打磨他们的小动作。</p>
      <small>赞赏全凭心意，所有功能均可免费使用。</small></div>
      <button type="button" aria-label="放大微信赞赏码"><img src="../assets/brand/support.png" alt="作者的微信赞赏码"><span>点击放大</span></button>
    </div>
    <dialog id="support-code" aria-label="微信赞赏码">
      <h2>谢谢你的喜欢！</h2>
      <img src="../assets/brand/support.png" alt="用微信扫一扫，赞赏桌宠作者">
      <button type="button">关闭</button>
    </dialog>`;
  const modal = root.querySelector('#support-code');
  root.querySelector('.support button').onclick = () => modal.showModal();
  modal.querySelector('button').onclick = () => modal.close();
};
