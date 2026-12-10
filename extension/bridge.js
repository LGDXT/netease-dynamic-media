// Isolated-world 轻量消息桥：仅用于将扩展图标点击事件转发给 MAIN world 的面板组件
chrome.runtime.onMessage.addListener((msg) => {
  if (msg && msg.type === 'NCM_DYNAMIC_MEDIA_TOGGLE') {
    window.dispatchEvent(new CustomEvent('ncm-dynamic-media-toggle'));
  }
});
