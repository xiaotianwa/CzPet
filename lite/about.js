const localVersion='__VERSION__';
function compareRelease(tag,local=localVersion){
  if(!/^v?\d+\.\d+\.\d+$/.test(tag))throw Error('version');
  const other=local.split('.').map(Number);
  const delta=tag.replace(/^v/,'').split('.').map((v,i)=>Number(v)-other[i]);
  return Math.sign(delta.find(n=>n!==0)||0);
}
window.showAbout = function (root) {
  root.innerHTML = `
    <div class="about-title">
      <img src="../assets/brand/app.png" alt="" width="76" height="76">
      <div><h2>陈泽桌宠 <span>轻量版</span></h2>
      <p>后续内容发布更新请关注抖音：<b>小新大王</b></p>
      <small>抖音号：tingting99i</small></div>
      <div class="version"><small>v${localVersion}</small>
      <button type="button" class="action" id="updates">检查更新</button></div>
      <small id="update-result" role="status" hidden></small>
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
  const check=root.querySelector('#updates'),result=root.querySelector('#update-result');
  check.onclick=async()=>{
    if(check.dataset.open){
      try{await window.center.releases()}catch{result.textContent='请在浏览器打开 github.com/xiaotianwa/CzPet/releases'}
      return;
    }
    check.disabled=true;
    check.textContent='检查更新';
    result.hidden=false;
    result.textContent='正在查询 GitHub 发布记录…';
    try{
      const response=await fetch('https://api.github.com/repos/xiaotianwa/CzPet/releases/latest',{
        credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',redirect:'error',
        signal:AbortSignal.timeout(10000)
      });
      if([403,429].includes(response.status))throw Error('limited');
      if(!response.ok)throw Error('network');
      const release=await response.json();
      const cmp=compareRelease(release.tag_name);
      if(cmp>0){
        const setup=release.assets?.find(a=>a.name==='ChenZePetLite-Setup.exe'&&a.state==='uploaded'&&a.size>0);
        result.textContent='发现新版本 '+release.tag_name+(setup?' · 安装包 '+(setup.size/1048576).toFixed(1)+' MB':' · 可查看发布说明');
        check.dataset.open='yes';
        check.textContent='查看新版';
      }else result.textContent=cmp===0?'当前已是最新版本。':'当前版本高于 GitHub 已发布版本。';
    }catch(e){
      result.textContent=e.message==='limited'?'GitHub 暂时限制了请求频率，请稍后再试。':
        e.name==='TimeoutError'?'检查更新超时，请检查网络后重试。':'暂时无法检查更新，请稍后重试。';
      check.textContent='重新检查';
    }finally{check.disabled=false}
  };
  const modal = root.querySelector('#support-code');
  root.querySelector('.support button').onclick = () => modal.showModal();
  modal.querySelector('button').onclick = () => modal.close();
};
