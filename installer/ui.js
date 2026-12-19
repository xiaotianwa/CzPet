const $=id=>document.getElementById(id);
const api=window.setup;
let complete=false;
function locationText(path){
  $("location").value=path;
  $("location").title=path;
  $("location").scrollLeft=$("location").scrollWidth;
}
api.info().then(info=>{
  locationText(info.path);
  $("version").textContent="v"+info.version;
  $("hint").textContent="仅为当前用户安装  ·  需要 "+info.mb+" MB 空间";
  $("start").disabled=false;
}).catch(()=>$("error").textContent="安装文件不完整，请检查应用目录。");
$("close").onclick=()=>api.close();
$("choose").onclick=async()=>{
  locationText(await api.choose());
  $("error").textContent="";
};
api.onProgress(percent=>{
  $("task").textContent=percent<80?"正在复制应用文件":"正在准备桌宠";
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
  $("start").textContent="正在安装…";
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
    $("start").textContent="重新安装";
    return;
  }
  complete=true;
  $("done").hidden=false;
  document.querySelector("h1").textContent="安装完成";
  document.querySelector(".say").textContent="我们准备好啦！";
  $("description").textContent="小泽和玉米肠泽泽已经准备好陪你工作了。";
  $("start").textContent="启动桌宠";
  $("hint").textContent=result.shortcut?"已创建桌面快捷方式 · "+result.shortcut:result.warning||"在系统托盘中也可以找到我们";
};
