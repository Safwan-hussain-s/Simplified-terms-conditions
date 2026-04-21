chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.set({
    pepLatestSummary: null
  });
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "PEP_SUMMARY_READY") {
    chrome.storage.local.set({
      pepLatestSummary: {
        ...message.payload,
        tabId: sender.tab?.id ?? null,
        updatedAt: Date.now()
      }
    });
    sendResponse({ ok: true });
    return true;
  }

  if (message?.type === "PEP_GET_LATEST_SUMMARY") {
    chrome.storage.local.get("pepLatestSummary", ({ pepLatestSummary }) => {
      sendResponse({ summary: pepLatestSummary ?? null });
    });
    return true;
  }

  if (message?.type === "PEP_OPEN_SIDEBAR" && sender.tab?.id) {
    chrome.tabs.sendMessage(sender.tab.id, { type: "PEP_FORCE_OPEN_SIDEBAR" });
    sendResponse({ ok: true });
    return true;
  }
});
