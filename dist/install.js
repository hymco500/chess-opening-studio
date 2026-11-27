const $ = s => document.querySelector(s);
let installPrompt = null;
let registration = null;
let reloading = false;
let offlineReady = false;
const standalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function status() {
  $('#offlineStatus').textContent = offlineReady
    ? `离线已就绪${navigator.onLine ? ' · 可断网练习' : ' · 当前离线'}`
    : navigator.onLine ? '正在准备离线练习…' : '当前离线 · 首次使用需先联网准备';
}
$('#install').textContent = standalone() ? '安装说明' : '安装到手机';
$('#install').onclick = () => {
  $('#installContext').textContent = standalone()
    ? '你已从主屏幕启动。请确认「离线已就绪」后再断网练习。'
    : 'iPhone / iPad 请在 Safari 中打开本页，再按下面步骤添加。';
  $('#installHelp').showModal();
};
$('#closeInstall').onclick = () => $('#installHelp').close();
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault(); installPrompt = event; $('#nativeInstall').hidden = false;
});
$('#nativeInstall').onclick = async () => {
  if (!installPrompt) return;
  await installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt = null; $('#nativeInstall').hidden = true;
};
window.addEventListener('appinstalled', () => { $('#install').textContent = '安装说明'; $('#installHelp').close(); });
window.addEventListener('online', () => { status(); if (!offlineReady) prepareOffline(); });
window.addEventListener('offline', status);
function showUpdate() { if (registration?.waiting && navigator.serviceWorker.controller) $('#updateApp').hidden = false; }
$('#updateApp').onclick = () => {
  if (!registration?.waiting) return;
  reloading = true; registration.waiting.postMessage({type:'SKIP_WAITING'});
};
function verifyOffline(worker) {
  return new Promise((resolve, reject) => {
    const channel = new MessageChannel();
    const timer = setTimeout(() => reject(new Error('离线状态查询超时')), 10000);
    channel.port1.onmessage = event => { clearTimeout(timer); channel.port1.close(); resolve(event.data.ready === true); };
    worker.postMessage({type:'CHECK_OFFLINE'}, [channel.port2]);
  });
}
async function prepareOffline() {
  if (!('serviceWorker' in navigator) || !window.isSecureContext) {
    $('#offlineStatus').textContent = '当前环境不支持离线安装，请用 Safari 打开 HTTPS 在线版'; return;
  }
  try {
    registration = await navigator.serviceWorker.register('./sw.js', {scope:'./', updateViaCache:'none'});
    showUpdate();
    registration.addEventListener('updatefound', () => {
      const worker = registration.installing;
      worker?.addEventListener('statechange', () => { if (worker.state === 'installed') showUpdate(); });
    });
    const ready = await Promise.race([navigator.serviceWorker.ready, new Promise((_, reject) => setTimeout(() => reject(new Error('离线准备超时')), 120000))]);
    offlineReady = await verifyOffline(ready.active);
    if (!offlineReady) throw new Error('缓存不完整');
    status();
  } catch {
    $('#offlineStatus').textContent = '离线准备未完成 · 请联网刷新后再试，在线练习仍可使用';
  }
}
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloading) location.reload(); });
status();
prepareOffline();
