function toggleTheme() {
  const html = document.documentElement;
  const next = html.getAttribute("data-theme") === "dark" ? "light" : "dark";
  html.setAttribute("data-theme", next);
  localStorage.setItem("tripmate_theme", next);
  document.getElementById("themeIcon").textContent = next === "dark" ? "☀️" : "🌙";
}

(function initTheme() {
  const saved = localStorage.getItem("tripmate_theme") || "light";
  document.documentElement.setAttribute("data-theme", saved);
  const icon = document.getElementById("themeIcon");
  if (icon) {
    icon.textContent = saved === "dark" ? "☀️" : "🌙";
  }
})();

let currentThreadId = localStorage.getItem("travel_thread_id") || null;
let latestAnswerMarkdown = "";
let waitingForApproval = false;
let loadingTimerInterval = null;
let loadingStepInterval = null;
let lastFinalPrompt = "";
let appliedRevisions = [];
let currentTabData = {
  plan: "",
  flight: "",
  hotel: "",
  weather: "",
  budget: ""
};

const AGENT_LABELS = {
  flight_agent: "✈️ Flight Agent",
  hotel_agent: "🏨 Hotel Agent",
  weather_agent: "🌦️ Weather Agent",
  budget_agent: "💰 Budget Agent",
  itinerary_agent: "🗓️ Itinerary Agent"
};

const CONSTRAINT_LABELS = {
  destination: "📍 Destination",
  origin: "🛫 Origin",
  duration: "⏱️ Duration",
  budget: "💰 Budget",
  travel_style: "🎒 Style"
};

function setPrompt(text) {
  const input = document.getElementById("userInput");
  input.value = text;
  input.focus();
}

function resetSession() {
  currentThreadId = null;
  localStorage.removeItem("travel_thread_id");
  latestAnswerMarkdown = "";
  waitingForApproval = false;
  lastFinalPrompt = "";
  appliedRevisions = [];
  currentTabData = { plan: "", flight: "", hotel: "", weather: "", budget: "" };

  document.getElementById("userInput").value = "";
  document.getElementById("workflowSection").classList.add("hidden");
  document.getElementById("resultSection").classList.add("hidden");
  document.getElementById("approvalSection").classList.add("hidden");
  document.getElementById("loadingSection").classList.add("hidden");
  document.getElementById("restartBanner").classList.add("hidden");
  hideError();
  document.getElementById("userInput").focus();
}

function restartWithFinalPrompt() {
  const combined = appliedRevisions.length
    ? `${lastFinalPrompt} (Revisions: ${appliedRevisions.join("; ")})`
    : lastFinalPrompt;
  resetSession();
  setPrompt(combined);
}

function startLoadingProgress(mode = "draft") {
  const loadingSection = document.getElementById("loadingSection");
  const loadingTitle = document.getElementById("loadingTitle");
  const loadingSubtitle = document.getElementById("loadingSubtitle");
  const loadingTimer = document.getElementById("loadingTimer");
  const steps = document.querySelectorAll("#pipelineSteps .pipeline-node");

  if (mode === "approval") {
    loadingTitle.textContent = "Finalizing your travel plan...";
    loadingSubtitle.textContent = "Applying your review and polishing the 7-section itinerary.";
  } else {
    loadingTitle.textContent = "Orchestrating specialist agents...";
    loadingSubtitle.textContent = "Supervisor is validating your request and routing tasks.";
  }

  let seconds = 0;
  let activeStep = mode === "approval" ? 3 : 0;
  loadingTimer.textContent = "0s";

  steps.forEach((el, idx) => {
    el.classList.toggle("active", idx === activeStep);
    el.classList.toggle("done", idx < activeStep);
  });

  loadingSection.classList.remove("hidden");
  loadingSection.scrollIntoView({ behavior: "smooth", block: "nearest" });

  clearInterval(loadingTimerInterval);
  clearInterval(loadingStepInterval);

  loadingTimerInterval = setInterval(() => {
    seconds += 1;
    loadingTimer.textContent = `${seconds}s`;
  }, 1000);

  if (mode === "draft") {
    loadingStepInterval = setInterval(() => {
      if (activeStep < steps.length - 1) {
        activeStep += 1;
        steps.forEach((el, idx) => {
          el.classList.toggle("active", idx === activeStep);
          el.classList.toggle("done", idx < activeStep);
        });
      }
    }, 3500);
  }
}

function stopLoadingProgress() {
  clearInterval(loadingTimerInterval);
  clearInterval(loadingStepInterval);
  document.getElementById("loadingSection").classList.add("hidden");
}

function setLoading(isLoading, mode = "draft") {
  const sendBtn = document.getElementById("sendBtn");
  const btnText = document.getElementById("btnText");
  const btnLoader = document.getElementById("btnLoader");
  const approveBtn = document.getElementById("approveBtn");
  const reviseBtn = document.getElementById("reviseBtn");

  sendBtn.disabled = isLoading;
  approveBtn.disabled = isLoading;
  reviseBtn.disabled = isLoading;

  if (isLoading && mode === "draft") {
    btnText.classList.add("hidden");
    btnLoader.classList.remove("hidden");
  } else {
    btnText.classList.remove("hidden");
    btnLoader.classList.add("hidden");
  }

  if (isLoading) {
    startLoadingProgress(mode);
  } else {
    stopLoadingProgress();
  }
}

function showError(message) {
  const errorBox = document.getElementById("errorBox");
  errorBox.textContent = message;
  errorBox.classList.remove("hidden");
  errorBox.scrollIntoView({ behavior: "smooth", block: "center" });
}

function hideError() {
  const errorBox = document.getElementById("errorBox");
  errorBox.classList.add("hidden");
  errorBox.textContent = "";
}

function renderMarkdown(element, markdown) {
  if (typeof marked !== "undefined") {
    element.innerHTML = marked.parse(markdown || "");
  } else {
    element.innerText = markdown || "";
  }
}

function showWorkflow(data) {
  const section = document.getElementById("workflowSection");
  const reasoning = document.getElementById("supervisorReasoning");
  const chips = document.getElementById("agentChips");
  const guardrailBadge = document.getElementById("guardrailBadge");
  const constraintsRow = document.getElementById("constraintsRow");

  reasoning.textContent = data.supervisor_reasoning || "Supervisor routing completed.";
  chips.innerHTML = "";

  (data.selected_agents || []).forEach((agent) => {
    const chip = document.createElement("span");
    chip.className = "agent-chip";
    chip.textContent = AGENT_LABELS[agent] || agent;
    chips.appendChild(chip);
  });

  // Render extracted trip constraints if available
  const constraints = data.trip_constraints || {};
  constraintsRow.innerHTML = "";
  let hasConstraints = false;

  Object.entries(CONSTRAINT_LABELS).forEach(([key, label]) => {
    const val = constraints[key];
    if (val && String(val).trim()) {
      hasConstraints = true;
      const pill = document.createElement("span");
      pill.className = "constraint-pill";
      pill.textContent = `${label}: ${val}`;
      constraintsRow.appendChild(pill);
    }
  });

  constraintsRow.classList.toggle("hidden", !hasConstraints);

  if (data.guardrail_allowed === false) {
    guardrailBadge.textContent = "GUARDRAIL: BLOCKED";
    guardrailBadge.classList.add("blocked");
  } else {
    guardrailBadge.textContent = "GUARDRAIL: PASSED";
    guardrailBadge.classList.remove("blocked");
  }

  section.classList.remove("hidden");
}

function switchTab(tabKey, btnEl) {
  const resultBox = document.getElementById("resultBox");
  document.querySelectorAll("#resultTabs .tab-btn").forEach((b) => b.classList.remove("active"));
  if (btnEl) {
    btnEl.classList.add("active");
  }
  renderMarkdown(resultBox, currentTabData[tabKey] || "No details available for this section.");
}

function showResult(answer, threadId, isDraft = false, data = {}) {
  latestAnswerMarkdown = answer || "";
  currentTabData = {
    plan: latestAnswerMarkdown,
    flight: data.flight_results || "",
    hotel: data.hotel_results || "",
    weather: data.weather_results || "",
    budget: data.budget_results || ""
  };

  const resultSection = document.getElementById("resultSection");
  const resultBox = document.getElementById("resultBox");
  const threadInfo = document.getElementById("threadInfo");
  const resultTitle = document.getElementById("resultTitle");
  const resultTabs = document.getElementById("resultTabs");

  const hasSpecialistTabs = Boolean(
    currentTabData.flight || currentTabData.hotel || currentTabData.weather || currentTabData.budget
  );
  resultTabs.classList.toggle("hidden", !hasSpecialistTabs);

  document.getElementById("tabFlight").classList.toggle("hidden", !currentTabData.flight);
  document.getElementById("tabHotel").classList.toggle("hidden", !currentTabData.hotel);
  document.getElementById("tabWeather").classList.toggle("hidden", !currentTabData.weather);
  document.getElementById("tabBudget").classList.toggle("hidden", !currentTabData.budget);

  const firstTabBtn = resultTabs.querySelector(".tab-btn");
  document.querySelectorAll("#resultTabs .tab-btn").forEach((b) => b.classList.remove("active"));
  if (firstTabBtn) {
    firstTabBtn.classList.add("active");
  }

  renderMarkdown(resultBox, latestAnswerMarkdown);
  threadInfo.textContent = `THREAD: ${threadId}`;
  resultTitle.textContent = isDraft ? "Draft Travel Plan (Awaiting Approval)" : "Your Final AI Travel Plan";
  document.getElementById("restartBanner").classList.toggle("hidden", isDraft);
  resultSection.classList.remove("hidden");

  resultSection.scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}

function showApproval(data) {
  waitingForApproval = true;
  const section = document.getElementById("approvalSection");
  const approvalRequest = document.getElementById("approvalRequest");
  const revisionPill = document.getElementById("revisionPill");
  const feedbackInput = document.getElementById("approvalFeedback");
  const reviseBtn = document.getElementById("reviseBtn");

  const revCount = data.revision_count ?? 0;
  const maxRev = data.max_revisions ?? 3;
  const canRevise = data.can_revise !== false && revCount < maxRev;

  revisionPill.textContent = canRevise
    ? `REVISION ${revCount} / ${maxRev}`
    : `FINAL REVISION (${revCount} / ${maxRev}) — SUBMIT ONLY`;

  feedbackInput.value = "";
  feedbackInput.classList.toggle("hidden", !canRevise);
  reviseBtn.classList.toggle("hidden", !canRevise);

  approvalRequest.textContent = data.approval_request ||
    "Approve the draft or provide feedback before the final plan is generated.";
  section.classList.remove("hidden");
}

function hideApproval() {
  waitingForApproval = false;
  document.getElementById("approvalSection").classList.add("hidden");
  document.getElementById("approvalFeedback").value = "";
}

async function parseApiResponse(response) {
  const rawText = await response.text();
  try {
    return JSON.parse(rawText);
  } catch {
    const statusLabel = response.status ? `HTTP ${response.status}` : "Network error";
    throw new Error(
      `Server returned an unexpected non-JSON response (${statusLabel}). ` +
      `The request may have timed out or the server is restarting — please try again.`
    );
  }
}

async function sendMessage() {
  hideError();

  if (waitingForApproval) {
    showError("Please approve or revise the current draft before starting another plan (or click '+ New Trip').");
    return;
  }

  const input = document.getElementById("userInput");
  const message = input.value.trim();

  if (!message) {
    showError("Please enter your travel request first.");
    return;
  }

  setLoading(true, "draft");

  try {
    const response = await fetch("/api/travel", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        message: message,
        thread_id: currentThreadId
      })
    });

    const data = await parseApiResponse(response);

    if (!response.ok || !data.success) {
      throw new Error(data.error || "Something went wrong.");
    }

    currentThreadId = data.thread_id;
    localStorage.setItem("travel_thread_id", currentThreadId);
    lastFinalPrompt = data.user_query || message;
    appliedRevisions = [];

    showWorkflow(data);

    if (data.requires_approval) {
      showResult(data.itinerary || data.answer, data.thread_id, true, data);
      showApproval(data);
    } else {
      hideApproval();
      showResult(data.answer, data.thread_id, false, data);
    }
  } catch (error) {
    showError(error.message);
  } finally {
    setLoading(false, "draft");
  }
}

async function submitApproval(approved) {
  hideError();

  if (!currentThreadId || !waitingForApproval) {
    showError("There is no draft waiting for approval.");
    return;
  }

  const feedbackInput = document.getElementById("approvalFeedback");
  const feedback = feedbackInput.value.trim();

  if (!approved && !feedback) {
    showError("Please enter revision feedback before requesting changes.");
    feedbackInput.focus();
    return;
  }

  setLoading(true, "approval");

  try {
    const response = await fetch("/api/travel/approve", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        thread_id: currentThreadId,
        approved: approved,
        feedback: feedback
      })
    });

    const data = await parseApiResponse(response);

    if (!response.ok || !data.success) {
      throw new Error(data.error || "Could not resume the travel workflow.");
    }

    if (!approved && feedback) {
      appliedRevisions.push(feedback);
    }

    showWorkflow(data);

    if (data.requires_approval) {
      showResult(data.itinerary || data.answer, data.thread_id, true, data);
      showApproval(data);
    } else {
      hideApproval();
      showResult(data.answer, data.thread_id, false, data);
    }
  } catch (error) {
    showError(error.message);
  } finally {
    setLoading(false, "approval");
  }
}

function copyResult() {
  const resultBox = document.getElementById("resultBox");
  const text = resultBox.innerText;

  if (!text) {
    return;
  }

  navigator.clipboard.writeText(text)
    .then(() => {
      const copyBtn = document.querySelector(".copy-btn");
      const oldText = copyBtn.textContent;
      copyBtn.textContent = "Copied!";

      setTimeout(() => {
        copyBtn.textContent = oldText;
      }, 1400);
    })
    .catch(() => {
      showError("Could not copy result.");
    });
}

function downloadPDF() {
  const pdfContent = document.getElementById("pdfContent");
  const pdfMeta = document.getElementById("pdfMeta");

  if (!latestAnswerMarkdown || !pdfContent) {
    showError("No travel plan available to download.");
    return;
  }

  // Ensure full plan is rendered in PDF even if user is viewing a specialist tab
  const firstTabBtn = document.querySelector("#resultTabs .tab-btn");
  if (firstTabBtn && !firstTabBtn.classList.contains("active")) {
    switchTab("plan", firstTabBtn);
  }

  if (pdfMeta) {
    const dateStr = new Date().toLocaleDateString();
    pdfMeta.textContent = `${currentThreadId || "DISPATCH"} • ${dateStr}`;
  }

  pdfContent.classList.add("pdf-exporting");

  const downloadBtn = document.querySelector(".download-btn");
  const oldText = downloadBtn.textContent;
  downloadBtn.textContent = "PREPARING PDF...";
  downloadBtn.disabled = true;

  const options = {
    margin: [0.4, 0.4, 0.4, 0.4],
    filename: "tripmate-ai-travel-plan.pdf",
    image: {
      type: "jpeg",
      quality: 0.98
    },
    html2canvas: {
      scale: 2,
      useCORS: true,
      scrollY: 0,
      backgroundColor: "#ffffff"
    },
    jsPDF: {
      unit: "in",
      format: "a4",
      orientation: "portrait"
    },
    pagebreak: {
      mode: ["css", "legacy"]
    }
  };

  html2pdf()
    .set(options)
    .from(pdfContent)
    .save()
    .then(() => {
      pdfContent.classList.remove("pdf-exporting");
      downloadBtn.textContent = oldText;
      downloadBtn.disabled = false;
    })
    .catch(() => {
      pdfContent.classList.remove("pdf-exporting");
      downloadBtn.textContent = oldText;
      downloadBtn.disabled = false;
      showError("Could not download PDF.");
    });
}

document.addEventListener("keydown", function(event) {
  if (event.ctrlKey && event.key === "Enter") {
    sendMessage();
  }
});

// Check API health on load
fetch("/health")
  .then((res) => res.ok ? res.json() : Promise.reject())
  .then(() => {
    document.getElementById("healthText").textContent = "Online";
  })
  .catch(() => {
    document.getElementById("healthText").textContent = "Reconnecting";
  });
