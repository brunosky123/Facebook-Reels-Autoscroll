// background.js - Mantiene vivo el monitoreo aunque la ventana esté minimizada
setInterval(() => {
  chrome.tabs.query({ url: "*://www.facebook.com/*" }, (tabs) => {
    tabs.forEach((tab) => {
      if (tab.id && (tab.url?.includes("/reel") || tab.url?.includes("/reels"))) {
        chrome.tabs.sendMessage(tab.id, { type: "CHECK_REEL_STATUS" }).catch(() => {});
      }
    });
  });
}, 800);