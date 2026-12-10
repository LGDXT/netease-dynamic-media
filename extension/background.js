// 点击浏览器工具栏图标时：
// - 若当前标签页已在 music.163.com 或 y.music.163.com，通知页面切换显示面板/引导卡
// - 否则直接新开 https://music.163.com/ 标签页
chrome.action.onClicked.addListener(async (tab) => {
  if (tab && tab.id && tab.url && /^https:\/\/(?:y\.)?music\.163\.com\//i.test(tab.url)) {
    try {
      await chrome.tabs.sendMessage(tab.id, { type: 'NCM_DYNAMIC_MEDIA_TOGGLE' });
      return;
    } catch (_) {
      // 内容脚本尚未就绪时忽略
    }
  }
  await chrome.tabs.create({ url: 'https://music.163.com/' });
});
