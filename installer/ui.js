const $=id=>document.getElementById(id);
const api=window.setup;
let complete=false, upgrading=false;
function locationText(path){
  $("location").value=path;
  $("location").title=path;
  $("location").scrollLeft=$("location").scrollWidth;
}
function showPlan(info){
  if(typeof info==="string"){locationText(info);return}
  locationText(info.path);
  const repair=info.previous===info.version;
  upgrading=!!info.previous&&!repair&&!info.newer;
  document.querySelector("h1").textContent=info.newer?"已安装更新版本":upgrading?"升级陈泽桌宠":repair?"已安装当前版本":"把我们带到桌面吧";
  $("description").textContent=info.newer?"请使用更新的安装包，以免回退版本。":upgrading?"升级时将自动退出旧版，保留你的设置。":repair?"可重新安装并修复桌面快捷方式。":"小泽和玉米肠泽泽，陪你敲下每一个字。";
  $("start").textContent=info.newer?"无需安装":upgrading?"立即升级":repair?"重新安装":"立即安装";
  $("version").textContent="v"+info.version;
  $("hint").textContent=(info.previous?"已安装 v"+info.previous:"仅为当前用户安装")+"  ·  需要 "+info.mb+" MB 空间";
  $("start").disabled=!!info.newer;
}
api.info().then(showPlan).catch(()=>$("error").textContent="安装文件不完整，请检查应用目录。");
$("close").onclick=()=>api.close();
$("choose").onclick=async()=>{
  showPlan(await api.choose());
  $("error").textContent="";
};
api.onProgress(percent=>{
  $("task").textContent=percent===50?"正在退出旧版桌宠":percent===70?"正在更新程序":percent<80?"正在复制应用文件":"正在准备桌宠";
  document.querySelector("progress").value=percent;
  document.querySelector("b").textContent=percent+"%";
});
$("start").onclick=async()=>{
  if(complete){
    $("error").textContent=await api.start();
    return;
  }
  $("error").textContent="";
  $("start").disabled=$("close").disabled=true;
  $("options").hidden=true;
  $("loading").hidden=false;
  $("start").textContent=upgrading?"正在升级…":"正在安装…";
  const replace=$("start").dataset.replace=== $("location").value && !!$("location").value;
  const result=await api.install(replace?{shortcut:$("shortcut").checked,replace:true}:$("shortcut").checked);
  delete $("start").dataset.replace;
  $("start").disabled=$("close").disabled=false;
  $("loading").hidden=true;
  if(result.confirmReplace){
    $("options").hidden=false;
    $("error").textContent="目录中已有不同的 ChenZePetLite.exe。请先退出桌宠，确认后将替换该文件。";
    $("start").dataset.replace=$("location").value;
    $("start").textContent="确认替换并安装";
    return;
  }
  if(result.error){
    $("options").hidden=false;
    $("error").textContent=result.error;
    $("start").textContent=upgrading?"重试升级":"重新安装";
    return;
  }
  complete=true;
  $("done").hidden=false;
  document.querySelector("h1").textContent=upgrading?"升级完成":"安装完成";
  document.querySelector(".say").textContent="我们准备好啦！";
  $("description").textContent="小泽和玉米肠泽泽已经准备好陪你工作了。";
  $("start").textContent="启动桌宠";
  $("hint").textContent=result.shortcut?"已创建桌面快捷方式 · "+result.shortcut:result.warning||"在系统托盘中也可以找到我们";
};
