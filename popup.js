async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

document.addEventListener("DOMContentLoaded", async () => {
  const status = document.getElementById("status");
  const openSidebar = document.getElementById("openSidebar");
  const pageHost = document.getElementById("pageHost");
  const riskBadge = document.getElementById("riskBadge");
  const tab = await getActiveTab();

  chrome.runtime.sendMessage({ type: "PEP_GET_LATEST_SUMMARY" }, ({ summary }) => {
    const matchesCurrentTab = summary && summary.tabId === tab?.id;

    if (!matchesCurrentTab) {
      status.textContent = "No supported terms or privacy page was detected on this tab yet.";
      pageHost.textContent = "No policy found";
      return;
    }

    status.textContent = `${summary.risk.label}. Click below to open the in-page sidebar summary.`;
    pageHost.textContent = summary.host;
    riskBadge.textContent = summary.risk.label;
    riskBadge.className = `popup-badge ${toRiskBadgeClass(summary.risk.label)}`;
    openSidebar.disabled = false;

    openSidebar.addEventListener("click", () => {
      chrome.tabs.sendMessage(tab.id, { type: "PEP_FORCE_OPEN_SIDEBAR" });
      window.close();
    });
  });
});

function toRiskBadgeClass(label) {
  if (/high/i.test(label)) {
    return "popup-badge-high";
  }
  if (/moderate/i.test(label)) {
    return "popup-badge-medium";
  }
  return "popup-badge-low";
}
