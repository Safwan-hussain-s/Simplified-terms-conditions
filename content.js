(function () {
  const EXTENSION_ROOT_ID = "pep-extension-root";
  const MIN_POLICY_LENGTH = 2500;
  const KEYWORD_THRESHOLDS = {
    agreement: 4,
    privacy: 3,
    combined: 6
  };

  const headingSignals = [
    "terms of service",
    "terms and conditions",
    "privacy policy",
    "end user license agreement",
    "eula",
    "subscription terms",
    "user agreement",
    "legal"
  ];

  const clauseRules = [
    {
      id: "dataCollection",
      label: "Data collection",
      keywords: ["collect", "information", "personal data", "usage data", "device information"],
      summary: "The policy says the company collects personal or device-related information."
    },
    {
      id: "thirdPartySharing",
      label: "Third-party sharing",
      keywords: ["third party", "service provider", "share", "partners", "affiliates"],
      summary: "The policy allows data sharing with third parties, partners, or service providers."
    },
    {
      id: "autoRenew",
      label: "Auto-renewal",
      keywords: ["automatically renew", "auto-renew", "renewal term", "subscription renews"],
      summary: "The agreement mentions automatic renewal of a subscription or service period."
    },
    {
      id: "refunds",
      label: "Refund limits",
      keywords: ["non-refundable", "no refunds", "refund", "final sale"],
      summary: "The terms include limits or conditions around refunds."
    },
    {
      id: "arbitration",
      label: "Arbitration",
      keywords: ["arbitration", "class action", "waive", "dispute resolution"],
      summary: "The agreement includes arbitration or class-action waiver language."
    },
    {
      id: "termination",
      label: "Account termination",
      keywords: ["terminate", "suspend", "remove access", "close your account"],
      summary: "The company can suspend or terminate access under certain conditions."
    },
    {
      id: "policyChanges",
      label: "Policy changes",
      keywords: ["change these terms", "modify these terms", "update this policy", "at any time"],
      summary: "The company reserves the right to update the terms or policy."
    },
    {
      id: "deleteData",
      label: "Data deletion",
      keywords: ["delete your data", "retain", "retention", "account deletion"],
      summary: "The policy mentions how long data is kept or how deletion works."
    },
    {
      id: "tracking",
      label: "Tracking and cookies",
      keywords: ["cookies", "tracking", "analytics", "pixel", "advertising"],
      summary: "The policy refers to tracking technologies such as cookies or analytics tools."
    }
  ];

  let detectedSummary = null;
  let lastDetectedUrl = null;
  let detectionTimer = null;

  function normalizeText(value) {
    return value.replace(/\s+/g, " ").trim();
  }

  function countKeywordHits(text, keywords) {
    return keywords.reduce((count, keyword) => {
      const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const matches = text.match(new RegExp(`\\b${escaped}\\b`, "gi"));
      return count + (matches ? matches.length : 0);
    }, 0);
  }

  function getTextCandidates() {
    const selectors = ["main", "article", "[role='main']", ".content", ".container"];
    const candidates = selectors
      .map((selector) => document.querySelector(selector))
      .filter(Boolean);

    if (!candidates.length) {
      candidates.push(document.body);
    }

    return candidates
      .map((node) => ({
        node,
        text: normalizeText(node.innerText || "")
      }))
      .filter((item) => item.text.length >= MIN_POLICY_LENGTH)
      .sort((a, b) => b.text.length - a.text.length);
  }

  function isPolicyPage(text) {
    const lowered = text.toLowerCase();
    const agreementHits = countKeywordHits(lowered, [
      "agreement",
      "terms",
      "conditions",
      "license",
      "arbitration",
      "dispute",
      "subscription"
    ]);
    const privacyHits = countKeywordHits(lowered, [
      "privacy",
      "personal data",
      "collect",
      "cookies",
      "tracking",
      "retain"
    ]);
    const headingHit = headingSignals.some((heading) => lowered.includes(heading));

    return (
      headingHit ||
      agreementHits >= KEYWORD_THRESHOLDS.agreement ||
      privacyHits >= KEYWORD_THRESHOLDS.privacy ||
      agreementHits + privacyHits >= KEYWORD_THRESHOLDS.combined
    );
  }

  function splitSentences(text) {
    return text
      .split(/(?<=[.!?])\s+/)
      .map((sentence) => sentence.trim())
      .filter((sentence) => sentence.length > 50);
  }

  function pickKeySentences(text) {
    const sentences = splitSentences(text).slice(0, 180);
    const scored = sentences.map((sentence) => {
      const lowered = sentence.toLowerCase();
      const score = clauseRules.reduce((total, rule) => {
        return total + countKeywordHits(lowered, rule.keywords);
      }, 0);

      return { sentence, score };
    });

    return scored
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((item) => item.sentence);
  }

  function extractHighlights(text) {
    const lowered = text.toLowerCase();
    return clauseRules
      .map((rule) => {
        const hitCount = countKeywordHits(lowered, rule.keywords);
        return hitCount > 0
          ? {
              label: rule.label,
              summary: rule.summary,
              hitCount
            }
          : null;
      })
      .filter(Boolean)
      .sort((a, b) => b.hitCount - a.hitCount);
  }

  function calculateRisk(highlights) {
    const score = highlights.reduce((total, item) => {
      if (["Arbitration", "Third-party sharing", "Auto-renewal"].includes(item.label)) {
        return total + 2;
      }
      return total + 1;
    }, 0);

    if (score >= 8) {
      return { label: "High concern", className: "pep-risk-high" };
    }
    if (score >= 4) {
      return { label: "Moderate concern", className: "pep-risk-medium" };
    }
    return { label: "Lower concern", className: "pep-risk-low" };
  }

  function buildSummary(text) {
    const highlights = extractHighlights(text);
    const risk = calculateRisk(highlights);
    const keySentences = pickKeySentences(text);
    const shortSummary =
      keySentences.length > 0
        ? keySentences.join(" ")
        : "This page appears to be a legal agreement or privacy policy. Review the highlighted clauses for the parts most likely to affect users.";

    return {
      title: document.title || "Policy summary",
      url: location.href,
      host: location.hostname.replace(/^www\./, ""),
      shortSourceUrl: truncateSourceUrl(location.href),
      shortSummary,
      highlights: highlights.slice(0, 8),
      risk,
      textLength: text.length
    };
  }

  function ensureRoot() {
    let root = document.getElementById(EXTENSION_ROOT_ID);
    if (!root) {
      root = document.createElement("div");
      root.id = EXTENSION_ROOT_ID;
      document.documentElement.appendChild(root);
    }
    return root;
  }

  function renderSidebar(summary) {
    const root = ensureRoot();
    root.innerHTML = "";
    const keyPoints = summary.highlights.slice(0, 3);

    const launcher = document.createElement("div");
    launcher.id = "pep-launcher";
    launcher.className = "pep-visible";
    launcher.innerHTML = `
      <div class="pep-launcher-card">
        <div class="pep-launcher-top">
          <span class="pep-launcher-label">Policy detected</span>
        </div>
        <div class="pep-launcher-meta">
          <span class="pep-mini-chip">${escapeHtml(summary.risk.label)}</span>
          <span class="pep-mini-chip">${escapeHtml(summary.host)}</span>
        </div>
        <div class="pep-key-points">
          ${keyPoints
            .map(
              (item) => `
                <span class="pep-flag-chip ${flagConcernClass(item.label)}">${escapeHtml(item.label)}</span>
              `
            )
            .join("")}
        </div>
        <div class="pep-launcher-actions">
          <button class="pep-btn pep-btn-primary" type="button">Open summary</button>
          <button class="pep-btn pep-btn-secondary" type="button">Dismiss</button>
        </div>
      </div>
    `;

    const sidebar = document.createElement("aside");
    sidebar.id = "pep-sidebar";
    sidebar.innerHTML = `
      <div class="pep-sidebar-shell">
        <div class="pep-sidebar-header">
          <div class="pep-sidebar-header-row">
            <div class="pep-brand">
              <div>
                <p class="pep-kicker">Simplified Terms &amp; Conditions</p>
                <h2 class="pep-sidebar-title">Policy summary</h2>
                <p class="pep-sidebar-subtitle">${escapeHtml(summary.title)}</p>
              </div>
            </div>
            <button class="pep-close" type="button" aria-label="Close summary">&times;</button>
          </div>
        </div>
        <div class="pep-sidebar-content">
          <div class="pep-overview-grid">
            <section class="pep-stat-card">
              <p class="pep-stat-label">Risk level</p>
              <div class="pep-risk-chip ${summary.risk.className}">${escapeHtml(summary.risk.label)}</div>
              <p class="pep-stat-note">${summary.highlights.length} notable clauses detected</p>
            </section>
            <section class="pep-stat-card">
              <p class="pep-stat-label">Source</p>
              <p class="pep-stat-value">${escapeHtml(summary.shortSourceUrl)}</p>
              <p class="pep-stat-note">${Math.round(summary.textLength / 1000)}k characters analyzed</p>
            </section>
          </div>
          <section class="pep-section">
            <div class="pep-section-card">
            <h3>Risk level</h3>
            <p class="pep-summary">This is the extension's quick read of how many potentially user-impacting clauses show up on the page.</p>
            </div>
          </section>
          <section class="pep-section">
            <div class="pep-section-card">
            <h3>Quick summary</h3>
            <p class="pep-summary">${escapeHtml(summary.shortSummary)}</p>
            </div>
          </section>
          <section class="pep-section">
            <div class="pep-section-card">
            <h3>Key clauses</h3>
            <ul class="pep-list">
              ${summary.highlights
                .map(
                  (item) => `
                    <li>
                      <strong>${escapeHtml(item.label)}</strong>
                      ${escapeHtml(item.summary)}
                    </li>
                  `
                )
                .join("")}
            </ul>
            </div>
          </section>
          <section class="pep-section">
            <div class="pep-section-card">
            <h3>Page details</h3>
            <p class="pep-meta">Analyzed approximately ${summary.textLength.toLocaleString()} characters from <a class="pep-link" href="${escapeAttribute(summary.url)}" target="_blank" rel="noreferrer">${escapeHtml(summary.shortSourceUrl)}</a>.</p>
            </div>
          </section>
        </div>
      </div>
    `;

    root.appendChild(launcher);
    root.appendChild(sidebar);

    const [openButton, dismissButton] = launcher.querySelectorAll("button");
    const closeButton = sidebar.querySelector(".pep-close");

    openButton.addEventListener("click", () => openSidebar());
    dismissButton.addEventListener("click", () => dismissLauncher());
    closeButton.addEventListener("click", () => closeSidebar());
  }

  function escapeHtml(value) {
    return value
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function escapeAttribute(value) {
    return escapeHtml(value);
  }

  function truncateSourceUrl(url) {
    const httpsUrl = url.startsWith("https://")
      ? url
      : `https://${location.hostname.replace(/^www\./, "")}`;

    return httpsUrl.length > 10 ? `${httpsUrl.slice(0, 10)}...` : httpsUrl;
  }

  function flagConcernClass(label) {
    if (["Arbitration", "Third-party sharing", "Auto-renewal"].includes(label)) {
      return "pep-flag-high";
    }

    return "pep-flag-medium";
  }

  function openSidebar() {
    const sidebar = document.getElementById("pep-sidebar");
    if (sidebar) {
      sidebar.classList.add("pep-open");
    }
  }

  function closeSidebar() {
    const sidebar = document.getElementById("pep-sidebar");
    if (sidebar) {
      sidebar.classList.remove("pep-open");
    }
  }

  function dismissLauncher() {
    const launcher = document.getElementById("pep-launcher");
    if (!launcher) {
      return;
    }

    launcher.classList.add("pep-hiding");
    window.setTimeout(() => {
      launcher.remove();
    }, 180);
  }

  function runDetection() {
    if (lastDetectedUrl === location.href && detectedSummary) {
      return;
    }

    const candidates = getTextCandidates();
    const best = candidates.find((candidate) => isPolicyPage(candidate.text));
    if (!best) {
      return;
    }

    detectedSummary = buildSummary(best.text);
    lastDetectedUrl = location.href;
    renderSidebar(detectedSummary);

    chrome.runtime.sendMessage({
      type: "PEP_SUMMARY_READY",
      payload: detectedSummary
    });
  }

  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type === "PEP_FORCE_OPEN_SIDEBAR" && detectedSummary) {
      openSidebar();
    }
  });

  function scheduleDetection() {
    window.clearTimeout(detectionTimer);
    detectionTimer = window.setTimeout(runDetection, 500);
  }

  const observer = new MutationObserver(() => {
    scheduleDetection();
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      runDetection();
      observer.observe(document.documentElement, {
        childList: true,
        subtree: true
      });
    }, { once: true });
  } else {
    runDetection();
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true
    });
  }
})();
