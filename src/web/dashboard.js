// Frontend logic for Sa Bayang Ito — 3D Tagalog TikTok Story Studio

(function () {
  let activeTab = "rule";
  let selectedPresetSlug = null;
  let currentStoryboard = null;
  let originalStoryboardSnapshot = null;
  let currentVideo = null;
  let pollTimer = null;

  const LOC_OPTIONS = [
    "main_street", "town_plaza", "house_interior", "dark_alley", "rooftop", "control_room",
    "underground_vault", "park_bridge", "school_classroom", "night_market", "harbor_pier",
    "forest_shrine", "cutaway_underground", "underwater_dome", "luxury_mansion",
    "vault_corridor", "monitor_command", "abandoned_station",
  ];
  const MOOD_OPTIONS = ["day", "sunset", "night", "warm_indoor", "eerie", "storm", "red_alert"];
  const SPECIES_OPTIONS = ["human", "giant", "monster", "robot", "alien", "ghost", "shadow", "angel", "demon", "knight", "zombie"];
  const OUTFIT_OPTIONS = ["casual", "jacket", "uniform", "hoodie", "dress", "apron", "vest", "suit", "labcoat", "tattered"];
  const HAIR_OPTIONS = ["short", "spiky", "long", "cap", "bun", "ponytail", "curly", "straw_hat", "twin_buns", "bob", "side_part", "beret", "bandana"];
  const ACC_OPTIONS = ["none", "backpack", "scarf", "badge", "backpack_scarf"];
  const BIOME_OPTIONS = ["metro_city", "coastal_bay", "mountain_valley", "heritage_pueblo", "forest_barrio"];

  // Elements
  const brainStatusPill = document.getElementById("brainStatusPill");
  const brainSummaryCount = document.getElementById("brainSummaryCount");
  const brainStatsRow = document.getElementById("brainStatsRow");
  const brainLearnedList = document.getElementById("brainLearnedList");
  const trendGeoSelect = document.getElementById("trendGeoSelect");
  const refreshTrendsBtn = document.getElementById("refreshTrendsBtn");
  const liveTrendsList = document.getElementById("liveTrendsList");
  const enableWebResearchChk = document.getElementById("enableWebResearchChk");
  const researchNowBtn = document.getElementById("researchNowBtn");
  const researchCard = document.getElementById("researchCard");
  const teachKeywordInput = document.getElementById("teachKeywordInput");
  const teachSpeciesSelect = document.getElementById("teachSpeciesSelect");
  const teachOutfitSelect = document.getElementById("teachOutfitSelect");
  const teachHairSelect = document.getElementById("teachHairSelect");
  const teachBiomeSelect = document.getElementById("teachBiomeSelect");
  const teachColorInput = document.getElementById("teachColorInput");
  const teachUseColorChk = document.getElementById("teachUseColorChk");
  const teachNoteInput = document.getElementById("teachNoteInput");
  const teachBrainBtn = document.getElementById("teachBrainBtn");
  const sbResearchBanner = document.getElementById("sbResearchBanner");
  const sbVisualEditor = document.getElementById("sbVisualEditor");
  const teachFromEditsBtn = document.getElementById("teachFromEditsBtn");
  const tabBtns = document.querySelectorAll(".tab-btn");
  const ruleInput = document.getElementById("ruleInput");
  const presetList = document.getElementById("presetList");
  const presetCount = document.getElementById("presetCount");
  const languageSelect = document.getElementById("languageSelect");
  const rulePrefix = document.getElementById("rulePrefix");
  const voiceSelect = document.getElementById("voiceSelect");
  const sampleVoiceBtn = document.getElementById("sampleVoiceBtn");
  const toggleHumanVoiceBtn = document.getElementById("toggleHumanVoiceBtn");
  const humanVoiceStudio = document.getElementById("humanVoiceStudio");
  const recordFullBtn = document.getElementById("recordFullBtn");
  const uploadFullAudioInput = document.getElementById("uploadFullAudioInput");
  const clearFullVoiceBtn = document.getElementById("clearFullVoiceBtn");
  const humanVoiceBadge = document.getElementById("humanVoiceBadge");
  const humanVoicePreview = document.getElementById("humanVoicePreview");
  const durationSelect = document.getElementById("durationSelect");
  let sampleAudio = null;
  let customFullVoicePath = null;
  let customFullVoiceUrl = null;
  let activeRecorder = null;
  let activeRecordInterval = null;
  let activeSceneAudio = null;
  const bgmSelect = document.getElementById("bgmSelect");
  const houseStyleSelect = document.getElementById("houseStyleSelect");
  const visualStyleInput = document.getElementById("visualStyleInput");
  const visualStyleCards = document.querySelectorAll(".vstyle-card");
  let selectedVisualStyle = "cinematic_blocks";

  const VSTYLE_OPTIONS = [
    ["cinematic_blocks", "🧱 Cinematic Blocks (3D Roblox/Blender)"],
    ["stickman_v3", "✏️ Stickman v3 (2D Ink in 3D Worlds)"],
    ["cinematic_craft", "⛏️ Cinematic Craft (Voxel + Sunbeams)"],
    ["amber_noir_2d", "🥃 Amber Noir 2D (Cel-Shaded Noir)"],
  ];

  function setVisualStyleUI(styleVal) {
    selectedVisualStyle = styleVal || "cinematic_blocks";
    if (visualStyleInput) visualStyleInput.value = selectedVisualStyle;
    visualStyleCards.forEach((c) => c.classList.toggle("active", c.dataset.style === selectedVisualStyle));
    if (currentStoryboard) {
      currentStoryboard.visual_style = selectedVisualStyle;
      const sbVs = document.getElementById("sbVisualStyle");
      if (sbVs && sbVs.value !== selectedVisualStyle) sbVs.value = selectedVisualStyle;
      if (monitorMode === "live3d") renderLive3dShot(activeShotIdx);
    }
  }

  // --- CREATORY SIDEBAR NAV, MONITOR MODE & LIVE 3D SHOT ENGINE ---
  const newShortSidebarBtn = document.getElementById("newShortSidebarBtn");
  const navItems = document.querySelectorAll(".nav-item");
  const presetEditBridgeBtn = document.getElementById("presetEditBridgeBtn");
  const presetRenderBridgeBtn = document.getElementById("presetRenderBridgeBtn");
  const shotTimelineStrip = document.getElementById("shotTimelineStrip");
  const modeVideoBtn = document.getElementById("modeVideoBtn");
  const modeLive3dBtn = document.getElementById("modeLive3dBtn");
  const live3dFrame = document.getElementById("live3dFrame");
  const live3dBar = document.getElementById("live3dBar");
  const live3dShotLabel = document.getElementById("live3dShotLabel");
  const live3dScrub = document.getElementById("live3dScrub");
  let monitorMode = "video"; // "video" | "live3d"
  let activeShotIdx = 0;
  let live3dReady = false;

  function setMonitorMode(mode) {
    monitorMode = mode;
    if (modeVideoBtn) modeVideoBtn.classList.toggle("active", mode === "video");
    if (modeLive3dBtn) modeLive3dBtn.classList.toggle("active", mode === "live3d");
    if (mode === "live3d") {
      videoPlayer.pause();
      videoPlayer.classList.add("hidden");
      if (live3dFrame) live3dFrame.classList.remove("hidden");
      if (live3dBar) live3dBar.classList.remove("hidden");
      emptyPlayerState.classList.add("hidden");
      if (currentStoryboard) {
        renderLive3dShot(activeShotIdx);
      } else {
        showToast("Click 'Build Timeline' first to preview live 3D shots!");
      }
    } else {
      if (live3dFrame) live3dFrame.classList.add("hidden");
      if (live3dBar) live3dBar.classList.add("hidden");
      videoPlayer.classList.remove("hidden");
      if (!currentVideo) emptyPlayerState.classList.remove("hidden");
    }
  }

  function renderLive3dShot(idx, fracOverride) {
    if (!currentStoryboard || !currentStoryboard.scenes || !live3dFrame) return;
    activeShotIdx = Math.max(0, Math.min(currentStoryboard.scenes.length - 1, idx || 0));
    const sc = currentStoryboard.scenes[activeShotIdx];
    const frac = fracOverride !== undefined ? fracOverride : (live3dScrub ? Number(live3dScrub.value) / 100 : 0.45);
    if (live3dShotLabel) {
      live3dShotLabel.textContent = `Shot #${activeShotIdx + 1} • ${sc.location} (${currentStoryboard.visual_style || selectedVisualStyle})`;
    }
    activeVideoTitle.textContent = `Live 3D • Shot #${activeShotIdx + 1}`;
    activeVideoMeta.textContent = `${sc.location} • mood: ${sc.mood} • style: ${currentStoryboard.visual_style || selectedVisualStyle}`;

    document.querySelectorAll(".shot-pill").forEach((p, i) => p.classList.toggle("active", i === activeShotIdx));
    document.querySelectorAll(".scene-card").forEach((c, i) => c.classList.toggle("active-shot", i === activeShotIdx));

    const invoke = () => {
      try {
        if (live3dFrame.contentWindow && typeof live3dFrame.contentWindow.renderStudioPreviewShot === "function") {
          live3dFrame.contentWindow.renderStudioPreviewShot(currentStoryboard, activeShotIdx, frac);
        }
      } catch (e) {
        console.warn("Live 3D preview error:", e);
      }
    };
    if (!live3dFrame.src || live3dFrame.src === "about:blank" || !live3dFrame.src.includes("/renderer/scene.html")) {
      live3dReady = false;
      live3dFrame.onload = () => {
        live3dReady = true;
        invoke();
      };
      live3dFrame.src = "/renderer/scene.html?preview=1";
    } else if (live3dReady) {
      invoke();
    }
  }

  if (modeVideoBtn) modeVideoBtn.addEventListener("click", () => setMonitorMode("video"));
  if (modeLive3dBtn) modeLive3dBtn.addEventListener("click", () => setMonitorMode("live3d"));
  if (live3dScrub) {
    live3dScrub.addEventListener("input", () => {
      if (monitorMode === "live3d") renderLive3dShot(activeShotIdx, Number(live3dScrub.value) / 100);
    });
  }

  function switchWorkspaceTab(tabName) {
    activeTab = tabName;
    tabBtns.forEach((b) => b.classList.toggle("active", b.dataset.tab === tabName));
    document.getElementById("pane-rule").classList.toggle("active", tabName === "rule");
    document.getElementById("pane-presets").classList.toggle("active", tabName === "presets");
    navItems.forEach((n) => {
      if (n.dataset.nav === "studio") n.classList.toggle("active", tabName === "rule");
      if (n.dataset.nav === "projects") n.classList.toggle("active", tabName === "presets");
    });
  }

  if (newShortSidebarBtn) {
    newShortSidebarBtn.addEventListener("click", () => {
      switchWorkspaceTab("rule");
      ruleInput.focus();
      ruleInput.select();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  navItems.forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.nav;
      navItems.forEach((n) => n.classList.toggle("active", n === btn));
      if (target === "studio") {
        switchWorkspaceTab("rule");
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else if (target === "projects") {
        switchWorkspaceTab("presets");
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else if (target === "styles") {
        switchWorkspaceTab("rule");
        document.getElementById("stylesSection")?.scrollIntoView({ behavior: "smooth", block: "center" });
      } else if (target === "brain") {
        const bd = document.getElementById("brainDrawer");
        if (bd) {
          bd.open = true;
          bd.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }
    });
  });

  if (presetEditBridgeBtn) presetEditBridgeBtn.addEventListener("click", () => previewScriptBtn.click());
  if (presetRenderBridgeBtn) presetRenderBridgeBtn.addEventListener("click", () => generateBtn.click());

  function updatePipelineStepper(stageText, status) {
    const steps = document.querySelectorAll("#pipelineStepper .p-step");
    if (!steps.length) return;
    let cur = 1;
    const m = String(stageText || "").match(/(\d+)\s*\//);
    if (m) cur = parseInt(m[1], 10);
    if (status === "completed") cur = 6;
    steps.forEach((el) => {
      const sNum = parseInt(el.dataset.step || "1", 10);
      el.classList.toggle("done", sNum < cur);
      el.classList.toggle("active", sNum === cur);
    });
  }

  visualStyleCards.forEach((card) => {
    card.addEventListener("click", () => {
      setVisualStyleUI(card.dataset.style);
      const label = card.querySelector(".vstyle-name")?.textContent || selectedVisualStyle;
      showToast(`Animation style set to ${label}!`);
    });
  });
  const geminiKeyInput = document.getElementById("geminiKeyInput");
  const elevenKeyInput = document.getElementById("elevenKeyInput");
  const elevenVoiceIdInput = document.getElementById("elevenVoiceIdInput");
  const previewScriptBtn = document.getElementById("previewScriptBtn");
  const generateBtn = document.getElementById("generateBtn");

  const jobPanel = document.getElementById("jobPanel");
  const jobStageBadge = document.getElementById("jobStageBadge");
  const jobTitle = document.getElementById("jobTitle");
  const jobPercent = document.getElementById("jobPercent");
  const jobElapsed = document.getElementById("jobElapsed");
  const jobProgressBar = document.getElementById("jobProgressBar");
  const jobMessage = document.getElementById("jobMessage");
  const jobLogs = document.getElementById("jobLogs");

  const storyboardPanel = document.getElementById("storyboardPanel");
  const sbTitle = document.getElementById("sbTitle");
  const sbMeta = document.getElementById("sbMeta");
  const scenesContainer = document.getElementById("scenesContainer");
  const renderEditedBtn = document.getElementById("renderEditedBtn");

  const videoPlayer = document.getElementById("videoPlayer");
  const emptyPlayerState = document.getElementById("emptyPlayerState");
  const activeVideoTitle = document.getElementById("activeVideoTitle");
  const activeVideoMeta = document.getElementById("activeVideoMeta");
  const downloadVideoBtn = document.getElementById("downloadVideoBtn");
  const copyCaptionBtn = document.getElementById("copyCaptionBtn");
  const videoGallery = document.getElementById("videoGallery");
  const refreshVideosBtn = document.getElementById("refreshVideosBtn");
  const toastEl = document.getElementById("toast");
  const postCaptionTextEl = document.getElementById("postCaptionText");
  const videoReviewCard = document.getElementById("videoReviewCard");
  const vrGradeBadge = document.getElementById("vrGradeBadge");
  const vrBody = document.getElementById("vrBody");
  const rerunReviewBtn = document.getElementById("rerunReviewBtn");
  let activeCaptionText = "Sa bayang ito... Panoorin hanggang dulo! 😱🏘️ #sabayangito #kwentongtiktok #pinoyanimation #tagalogstory #fyp";

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.remove("hidden");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toastEl.classList.add("hidden"), 3800);
  }

  async function parseApiResponse(res) {
    const text = await res.text();
    let data = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      throw new Error((text || `HTTP ${res.status}`).slice(0, 180));
    }
    if (!res.ok) {
      const detail = typeof data.detail === "string" ? data.detail : JSON.stringify(data.detail || `Error ${res.status}`);
      throw new Error(detail);
    }
    return data;
  }

  // Tab switching
  tabBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      activeTab = btn.dataset.tab;
      tabBtns.forEach((b) => b.classList.toggle("active", b === btn));
      document.getElementById("pane-rule").classList.toggle("active", activeTab === "rule");
      document.getElementById("pane-presets").classList.toggle("active", activeTab === "presets");
    });
  });

  // Language toggle (Tagalog vs English)
  if (languageSelect) {
    languageSelect.addEventListener("change", () => {
      const isEn = languageSelect.value === "en";
      if (rulePrefix) rulePrefix.textContent = isEn ? "In this town," : "Sa bayang ito,";
      if (voiceSelect.value !== "human-custom" && !voiceSelect.value.startsWith("elevenlabs-")) {
        voiceSelect.value = isEn ? "en-brian-storyteller" : "pinoy-kwentista-male";
      }
      showToast(isEn ? "Switched to English ('In This Town...') + Reference Storyteller Voice!" : "Switched to Tagalog ('Sa Bayang Ito...')!");
    });
  }

  // Viral idea chips (adapts to selected language!)
  document.querySelectorAll(".chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      const isEn = languageSelect && languageSelect.value === "en";
      ruleInput.value = isEn && chip.dataset.en ? chip.dataset.en : chip.dataset.rule;
      showToast("Loaded premise! Click Preview Script or Generate 3-Min Video.");
    });
  });

  // --- REAL HUMAN VOICE RECORDING & UPLOAD STUDIO (ZERO AI!) ---
  function syncHumanVoiceUI() {
    const showStudio = voiceSelect.value === "human-custom" || !!customFullVoicePath;
    if (humanVoiceStudio) humanVoiceStudio.classList.toggle("hidden", !showStudio);
    if (toggleHumanVoiceBtn) toggleHumanVoiceBtn.classList.toggle("active", showStudio);
    if (humanVoiceBadge) {
      humanVoiceBadge.classList.toggle("hidden", !customFullVoicePath);
    }
    if (clearFullVoiceBtn) clearFullVoiceBtn.classList.toggle("hidden", !customFullVoicePath);
    if (humanVoicePreview) {
      humanVoicePreview.classList.toggle("hidden", !customFullVoiceUrl);
      if (customFullVoiceUrl && humanVoicePreview.src !== customFullVoiceUrl) {
        humanVoicePreview.src = customFullVoiceUrl;
      }
    }
  }

  async function uploadAudioBlobOrFile(blobOrFile, label) {
    const fd = new FormData();
    const fname = blobOrFile.name || `${label}.webm`;
    fd.append("file", blobOrFile, fname);
    fd.append("label", label);
    const res = await fetch("/api/voice/upload", { method: "POST", body: fd });
    return await parseApiResponse(res);
  }

  async function startOrStopMicRecording(btnEl, defaultLabel, uploadLabel, onUploaded) {
    if (activeRecorder && activeRecorder.state === "recording") {
      activeRecorder.stop();
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showToast("Microphone recording requires a browser with mic access (or use Upload Audio!).");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks = [];
      const rec = new MediaRecorder(stream);
      activeRecorder = rec;
      const startMs = Date.now();
      btnEl.classList.add("recording");
      btnEl.textContent = "⏹ Stop (0:00)";
      clearInterval(activeRecordInterval);
      activeRecordInterval = setInterval(() => {
        const s = Math.floor((Date.now() - startMs) / 1000);
        btnEl.textContent = `⏹ Stop (${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")})`;
      }, 300);

      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };
      rec.onstop = async () => {
        clearInterval(activeRecordInterval);
        stream.getTracks().forEach((tr) => tr.stop());
        activeRecorder = null;
        btnEl.classList.remove("recording");
        btnEl.textContent = "⏳ Saving...";
        btnEl.disabled = true;
        try {
          const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
          const info = await uploadAudioBlobOrFile(blob, uploadLabel);
          onUploaded(info);
          showToast(`✓ Saved real human voice (${info.duration_formatted})!`);
        } catch (err) {
          showToast(`Upload error: ${err.message}`);
        } finally {
          btnEl.textContent = defaultLabel;
          btnEl.disabled = false;
        }
      };
      rec.start();
    } catch (err) {
      showToast(`Mic permission error: ${err.message}`);
    }
  }

  if (toggleHumanVoiceBtn) {
    toggleHumanVoiceBtn.addEventListener("click", () => {
      if (humanVoiceStudio.classList.contains("hidden")) {
        voiceSelect.value = "human-custom";
        humanVoiceStudio.classList.remove("hidden");
        toggleHumanVoiceBtn.classList.add("active");
      } else {
        humanVoiceStudio.classList.add("hidden");
        toggleHumanVoiceBtn.classList.remove("active");
      }
    });
  }

  if (recordFullBtn) {
    recordFullBtn.addEventListener("click", () => {
      startOrStopMicRecording(recordFullBtn, "⏺️ Record Mic (Full Story)", "full_human_vo", (info) => {
        customFullVoicePath = info.audio_path;
        customFullVoiceUrl = info.audio_url;
        voiceSelect.value = "human-custom";
        if (humanVoiceBadge) humanVoiceBadge.textContent = `✓ Real Voice (${info.duration_formatted})`;
        syncHumanVoiceUI();
      });
    });
  }

  if (uploadFullAudioInput) {
    uploadFullAudioInput.addEventListener("change", async () => {
      const f = uploadFullAudioInput.files && uploadFullAudioInput.files[0];
      if (!f) return;
      try {
        showToast("Uploading & processing real human audio...");
        const info = await uploadAudioBlobOrFile(f, "full_human_vo");
        customFullVoicePath = info.audio_path;
        customFullVoiceUrl = info.audio_url;
        voiceSelect.value = "human-custom";
        if (humanVoiceBadge) humanVoiceBadge.textContent = `✓ ${f.name.slice(0, 18)} (${info.duration_formatted})`;
        syncHumanVoiceUI();
        showToast(`✓ Real human voiceover attached (${info.duration_formatted})!`);
      } catch (err) {
        showToast(`Audio upload error: ${err.message}`);
      } finally {
        uploadFullAudioInput.value = "";
      }
    });
  }

  if (clearFullVoiceBtn) {
    clearFullVoiceBtn.addEventListener("click", () => {
      customFullVoicePath = null;
      customFullVoiceUrl = null;
      if (humanVoicePreview) {
        humanVoicePreview.pause();
        humanVoicePreview.removeAttribute("src");
      }
      syncHumanVoiceUI();
      showToast("Removed attached full voiceover audio.");
    });
  }

  // Live Voice Sample Audition
  function stopSampleAudio() {
    if (sampleAudio) {
      sampleAudio.pause();
      if (sampleAudio._blobUrl) URL.revokeObjectURL(sampleAudio._blobUrl);
      sampleAudio = null;
    }
    if (sampleVoiceBtn) {
      sampleVoiceBtn.textContent = "🔊 Sample";
      sampleVoiceBtn.classList.remove("playing");
    }
  }

  if (sampleVoiceBtn) {
    sampleVoiceBtn.addEventListener("click", async () => {
      if (sampleAudio) {
        stopSampleAudio();
        return;
      }
      if (voiceSelect.value === "human-custom") {
        if (customFullVoiceUrl) {
          humanVoicePreview.play().catch(() => {});
          return;
        }
        humanVoiceStudio.classList.remove("hidden");
        showToast("Record your mic or upload your real human audio below!");
        return;
      }
      sampleVoiceBtn.disabled = true;
      sampleVoiceBtn.textContent = "⏳...";
      try {
        const res = await fetch("/api/voice/preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            voice: voiceSelect.value,
            text: ruleInput.value.trim(),
            gemini_api_key: geminiKeyInput ? geminiKeyInput.value.trim() : "",
            elevenlabs_api_key: elevenKeyInput ? elevenKeyInput.value.trim() : "",
            elevenlabs_voice_id: elevenVoiceIdInput ? elevenVoiceIdInput.value.trim() : "",
          }),
        });
        if (!res.ok) {
          const errData = await parseApiResponse(res);
          throw new Error(errData.detail || "Voice sample failed");
        }
        const blob = await res.blob();
        const blobUrl = URL.createObjectURL(blob);
        sampleAudio = new Audio(blobUrl);
        sampleAudio._blobUrl = blobUrl;
        sampleVoiceBtn.textContent = "⏹ Stop";
        sampleVoiceBtn.classList.add("playing");
        sampleAudio.addEventListener("ended", stopSampleAudio);
        sampleAudio.addEventListener("error", stopSampleAudio);
        await sampleAudio.play();
      } catch (err) {
        stopSampleAudio();
        showToast(`Voice preview error: ${err.message}`);
      } finally {
        sampleVoiceBtn.disabled = false;
      }
    });
    voiceSelect.addEventListener("change", () => {
      if (sampleAudio) stopSampleAudio();
      syncHumanVoiceUI();
    });
  }

  // Update button label when duration changes
  durationSelect.addEventListener("change", () => {
    const sec = Number(durationSelect.value);
    const label = sec >= 180 ? "3-Min" : sec >= 60 ? "1-Min" : "30s";
    generateBtn.textContent = `🎬 Generate ${label} Video`;
  });

  const LEGACY_VOICE_MAP = {
    "fil-PH-AngeloNeural": "pinoy-kwentista-male",
    "fil-PH-BlessicaNeural": "pinay-drama-female",
  };

  // Load saved/preset stories
  async function loadPresets() {
    try {
      const res = await fetch("/api/stories");
      const items = await res.json();
      presetCount.textContent = String(items.length);
      presetList.innerHTML = "";
      items.forEach((st, idx) => {
        if (!selectedPresetSlug && idx === 0) {
          selectedPresetSlug = st.slug;
        }
        const card = document.createElement("div");
        card.className = "preset-card" + (st.slug === selectedPresetSlug ? " selected" : "");
        card.innerHTML = `
          <h4>${st.title}</h4>
          <p>Sa bayang ito, ${st.rule}</p>
          <div class="preset-tags">
            <span>🎬 ${st.scenes_count} scenes</span>
            <span>⏱️ ~${Math.round((st.target_duration || 180) / 60)}:00</span>
            <span>🎵 ${st.bgm_mood}</span>
          </div>
        `;
        card.addEventListener("click", () => {
          selectedPresetSlug = st.slug;
          const mappedVoice = LEGACY_VOICE_MAP[st.voice] || st.voice || "gtl-pinay-kwento";
          if ([...voiceSelect.options].some((o) => o.value === mappedVoice)) {
            voiceSelect.value = mappedVoice;
          }
          document.querySelectorAll(".preset-card").forEach((c) => c.classList.remove("selected"));
          card.classList.add("selected");
        });
        presetList.appendChild(card);
      });
    } catch (e) {
      console.error("Failed loading presets:", e);
    }
  }

  function escHtml(s) {
    return String(s || "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  }

  // --- SELF-LEARNING AI BRAIN UI & LIVE ONLINE TRENDS ---
  function renderBrainStats(stats) {
    if (!stats) return;
    if (brainStatusPill) {
      brainStatusPill.innerHTML = `<span class="dot-live"></span> 🧠 Brain: ${stats.topics_researched} topics • ${stats.visual_rules_learned} rules learned`;
    }
    if (brainSummaryCount) {
      brainSummaryCount.textContent = `${stats.visual_rules_learned} visual rules • ${stats.stories_remembered} stories remembered`;
    }
    if (brainStatsRow) {
      brainStatsRow.innerHTML = `
        <div class="brain-stat-box"><span class="b-num">${stats.topics_researched}</span><span class="b-lbl">Topics Researched</span></div>
        <div class="brain-stat-box"><span class="b-num">${stats.visual_rules_learned}</span><span class="b-lbl">Visual Rules Learned</span></div>
        <div class="brain-stat-box"><span class="b-num">${stats.videos_reviewed || 0}</span><span class="b-lbl">Videos Auto-Reviewed</span></div>
        <div class="brain-stat-box"><span class="b-num">${stats.avg_video_score ? stats.avg_video_score + "%" : "—"}</span><span class="b-lbl">Avg Video Quality</span></div>
      `;
    }
    if (brainLearnedList) {
      const rules = stats.top_learned_rules || [];
      if (!rules.length) {
        brainLearnedList.innerHTML = `<span class="muted">Brain is ready! Research a topic, generate a story, or teach a rule above to grow its memory.</span>`;
      } else {
        brainLearnedList.innerHTML = rules
          .map((r) => {
            const isUser = r.source === "user_teach" || r.source === "user_edit";
            const colorDot = String(r.attr_value).startsWith("#") ? `<span class="color-dot" style="background:${escHtml(r.attr_value)}"></span> ` : "";
            return `<span class="learned-tag ${isUser ? "user-src" : ""}" title="Weight ${r.weight} (${r.source})">${isUser ? "🎓" : "🌐"} ${escHtml(r.keyword)} → ${escHtml(r.attr_type)}: ${colorDot}${escHtml(r.attr_value)}</span>`;
          })
          .join("");
      }
    }
  }

  async function loadBrainStats() {
    try {
      const res = await fetch("/api/brain/stats");
      const stats = await parseApiResponse(res);
      renderBrainStats(stats);
    } catch {}
  }

  async function loadLiveTrends(forceRefresh = false) {
    if (!liveTrendsList) return;
    const geo = trendGeoSelect ? trendGeoSelect.value : "PH";
    liveTrendsList.innerHTML = `<span class="muted">Fetching today's live ${escHtml(geo)} trends...</span>`;
    try {
      const res = await fetch(`/api/trends?geo=${encodeURIComponent(geo)}&refresh=${forceRefresh ? "true" : "false"}&limit=8`);
      const data = await parseApiResponse(res);
      if (data.brain) renderBrainStats(data.brain);
      const trends = data.trends || [];
      if (!trends.length) {
        liveTrendsList.innerHTML = `<span class="muted">Could not reach live trends right now — click Refresh to retry.</span>`;
        return;
      }
      liveTrendsList.innerHTML = "";
      trends.forEach((tr) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "trend-chip";
        btn.title = tr.news_headline || tr.title;
        btn.innerHTML = `🔥 ${escHtml(tr.title)} <span class="t-vol">${escHtml(tr.traffic || "")}</span>`;
        btn.addEventListener("click", () => {
          const isEn = languageSelect && languageSelect.value === "en";
          ruleInput.value = isEn ? (tr.suggested_rule_en || tr.title) : (tr.suggested_rule_tl || tr.title);
          showToast(`Loaded today's trend: ${tr.title}! Click Research Online or Generate.`);
        });
        liveTrendsList.appendChild(btn);
      });
    } catch (err) {
      liveTrendsList.innerHTML = `<span class="muted">Trends unavailable: ${escHtml(err.message)}</span>`;
    }
  }

  function buildResearchHtml(briefOrDossier, headingLabel) {
    if (!briefOrDossier) return "";
    const vis = briefOrDossier.visual || briefOrDossier;
    const lead = vis.lead_appearance || {};
    const world = vis.world || {};
    const facts = briefOrDossier.facts || [];
    const sources = briefOrDossier.sources || [];
    const reasons = vis.reasons || briefOrDossier.visual_reasons || [];
    const pills = [];
    const spList = briefOrDossier.detected_species || (vis.detected_species || []);
    if (spList.length) pills.push(`<span class="r-pill">👾 3D Cast Species: <strong>${escHtml(spList.join(", "))}</strong></span>`);
    if (world.biome) pills.push(`<span class="r-pill">🌍 Biome: <strong>${escHtml(world.biome)}</strong></span>`);
    if (lead.outfit) pills.push(`<span class="r-pill">👕 Outfit: <strong>${escHtml(lead.outfit)}</strong></span>`);
    if (lead.shirt_color) pills.push(`<span class="r-pill"><span class="color-dot" style="background:${escHtml(lead.shirt_color)}"></span> Color: ${escHtml(lead.shirt_color)}</span>`);
    if (lead.hair_style) pills.push(`<span class="r-pill">💇 Hair/Hat: <strong>${escHtml(lead.hair_style)}</strong></span>`);
    if (lead.accessory && lead.accessory !== "none") pills.push(`<span class="r-pill">🎒 Accessory: ${escHtml(lead.accessory)}</span>`);
    if (world.preferred_locations && world.preferred_locations.length) {
      pills.push(`<span class="r-pill">📍 Sets: ${escHtml(world.preferred_locations.slice(0, 3).join(", "))}</span>`);
    }
    const factsHtml = facts.length
      ? `<ul class="research-facts">${facts.slice(0, 3).map((f) => `<li>${escHtml(f.slice(0, 190))}</li>`).join("")}</ul>`
      : "";
    const srcHtml = sources.length
      ? `<div class="research-sources">${sources.slice(0, 4).map((s) => s.url ? `<a href="${escHtml(s.url)}" target="_blank" rel="noopener">🔗 ${escHtml(s.source)}: ${escHtml(s.title.slice(0, 32))}</a>` : `<span class="r-pill">${escHtml(s.source)}</span>`).join("")}</div>`
      : "";
    const trendLine = briefOrDossier.trend_angle ? `<div class="muted" style="margin-top:4px;">📈 ${escHtml(briefOrDossier.trend_angle)}</div>` : "";
    const reasonLine = reasons.length ? `<div class="muted" style="margin-top:3px;">🧠 ${escHtml(reasons.slice(0, 2).join(" • "))}</div>` : "";
    return `
      <div class="research-head">
        <strong>${escHtml(headingLabel || "🌐 Online Research & Visual Grounding")} — "${escHtml(briefOrDossier.query || "")}"</strong>
        <span class="muted">${briefOrDossier.from_memory ? "⚡ Recalled from Brain + Refreshed" : "🌐 Live Online Search + Saved to Brain"}</span>
      </div>
      <div class="research-pills">${pills.join("") || '<span class="r-pill">✨ Adaptive Roblox-Cinema Visual Profile</span>'}</div>
      ${reasonLine}
      ${trendLine}
      ${factsHtml}
      ${srcHtml}
    `;
  }

  if (trendGeoSelect) {
    trendGeoSelect.addEventListener("change", () => loadLiveTrends(false));
  }
  if (refreshTrendsBtn) {
    refreshTrendsBtn.addEventListener("click", () => loadLiveTrends(true));
  }
  if (researchNowBtn) {
    researchNowBtn.addEventListener("click", async () => {
      const topic = ruleInput.value.trim();
      if (topic.length < 3) {
        showToast("Type a story topic or plot first to research online!");
        return;
      }
      researchNowBtn.disabled = true;
      researchNowBtn.textContent = "⏳ Searching Web...";
      try {
        const res = await fetch("/api/research", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            topic,
            language: languageSelect ? languageSelect.value : "tl",
            force_refresh: true,
          }),
        });
        const data = await parseApiResponse(res);
        if (data.brain) renderBrainStats(data.brain);
        if (researchCard && data.dossier) {
          researchCard.innerHTML = buildResearchHtml(data.dossier, "🌐 Live Online Research & Visual Match");
          researchCard.classList.remove("hidden");
        }
        showToast("✓ Online research complete & learned by AI Brain!");
      } catch (err) {
        showToast(`Research error: ${err.message}`);
      } finally {
        researchNowBtn.disabled = false;
        researchNowBtn.textContent = "🔍 Research Topic Online";
      }
    });
  }

  if (teachBrainBtn) {
    teachBrainBtn.addEventListener("click", async () => {
      const kw = (teachKeywordInput && teachKeywordInput.value || "").trim();
      if (kw.length < 2) {
        showToast("Enter a keyword/topic (e.g. 'firefighter' or 'Siargao') to teach!");
        return;
      }
      teachBrainBtn.disabled = true;
      try {
        const res = await fetch("/api/brain/teach", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            keyword: kw,
            species: teachSpeciesSelect ? teachSpeciesSelect.value || null : null,
            outfit: teachOutfitSelect ? teachOutfitSelect.value || null : null,
            hair_style: teachHairSelect ? teachHairSelect.value || null : null,
            biome: teachBiomeSelect ? teachBiomeSelect.value || null : null,
            shirt_color: (teachUseColorChk && teachUseColorChk.checked && teachColorInput) ? teachColorInput.value : null,
            note: teachNoteInput ? teachNoteInput.value.trim() || null : null,
          }),
        });
        const data = await parseApiResponse(res);
        if (data.brain) renderBrainStats(data.brain);
        const nSaved = (data.learned && data.learned.rules_saved || []).length;
        showToast(nSaved ? `🎓 AI Brain permanently learned ${nSaved} visual rules for "${kw}"!` : "Select at least one visual trait or type a note to teach.");
        if (nSaved && teachNoteInput) teachNoteInput.value = "";
      } catch (err) {
        showToast(`Teach error: ${err.message}`);
      } finally {
        teachBrainBtn.disabled = false;
      }
    });
  }

  // Render interactive storyboard editor cards (with editable Cast, 3D World, Locations & Self-Learning!)
  function renderStoryboardEditor(story) {
    currentStoryboard = story;
    originalStoryboardSnapshot = JSON.parse(JSON.stringify(story));
    storyboardPanel.classList.remove("hidden");
    sbTitle.textContent = story.title;
    sbMeta.textContent = `${story.scenes.length} scenes • Target ~${Math.round((story.target_duration || 180) / 60)}:00 • Edit outfit, 3D world, locations, or voice — the Brain learns every edit!`;

    if (sbResearchBanner) {
      if (story.research_brief) {
        sbResearchBanner.innerHTML = buildResearchHtml(story.research_brief, "🧠 Web-Grounded Visual Accuracy Applied");
        sbResearchBanner.classList.remove("hidden");
      } else {
        sbResearchBanner.classList.add("hidden");
      }
    }

    if (sbVisualEditor && story.cast && story.cast.length) {
      const lead = story.cast.find((c) => c.id === "lead") || story.cast[0];
      const elder = story.cast.find((c) => c.id === "elder");
      const friend = story.cast.find((c) => c.id === "friend");
      const town = story.town || {};
      sbVisualEditor.classList.remove("hidden");
      sbVisualEditor.innerHTML = `
        <h4>🎨 Edit Cast Species (Giants, Robots, Monsters, Angels...), Outfits & 3D World — Brain learns your changes!</h4>
        <div class="sb-visual-grid">
          <label>Protagonist (${escHtml(lead.name)}) Species
            <select id="sbLeadSpecies">${SPECIES_OPTIONS.map((s) => `<option value="${s}" ${(lead.species || "human") === s ? "selected" : ""}>${s}</option>`).join("")}</select>
          </label>
          <label>Lead Size Scale
            <select id="sbLeadScale">
              <option value="1.0" ${(lead.scale || 1) < 1.35 ? "selected" : ""}>1.0x Normal</option>
              <option value="1.65" ${(lead.scale || 1) >= 1.35 && (lead.scale || 1) < 2.2 ? "selected" : ""}>1.65x Hulking</option>
              <option value="2.9" ${(lead.scale || 1) >= 2.2 ? "selected" : ""}>2.9x Towering Giant</option>
            </select>
          </label>
          ${elder ? `<label>Entity / Boss (${escHtml(elder.name)}) Species
            <select id="sbElderSpecies">${SPECIES_OPTIONS.map((s) => `<option value="${s}" ${(elder.species || "human") === s ? "selected" : ""}>${s}</option>`).join("")}</select>
          </label>` : ""}
          ${friend ? `<label>Co-Star (${escHtml(friend.name)}) Species
            <select id="sbFriendSpecies">${SPECIES_OPTIONS.map((s) => `<option value="${s}" ${(friend.species || "human") === s ? "selected" : ""}>${s}</option>`).join("")}</select>
          </label>` : ""}
          <label>Lead Outfit
            <select id="sbLeadOutfit">${OUTFIT_OPTIONS.map((o) => `<option value="${o}" ${lead.outfit === o ? "selected" : ""}>${o}</option>`).join("")}</select>
          </label>
          <label>Primary Color
            <input type="color" id="sbLeadColor" value="${escHtml(lead.shirt_color || "#3a86ff")}" />
          </label>
          <label>Hair / Hat
            <select id="sbLeadHair">${HAIR_OPTIONS.map((h) => `<option value="${h}" ${lead.hair_style === h ? "selected" : ""}>${h}</option>`).join("")}</select>
          </label>
          <label>Animation Style (Creatory 4-Engine)
            <select id="sbVisualStyle">${VSTYLE_OPTIONS.map(([val, lbl]) => `<option value="${val}" ${(story.visual_style || selectedVisualStyle) === val ? "selected" : ""}>${lbl}</option>`).join("")}</select>
          </label>
          <label>3D World Biome
            <select id="sbTownBiome">${BIOME_OPTIONS.map((b) => `<option value="${b}" ${town.biome === b ? "selected" : ""}>${b}</option>`).join("")}</select>
          </label>
        </div>
      `;
      sbVisualEditor.querySelector("#sbLeadSpecies").addEventListener("change", (e) => {
        lead.species = e.target.value;
        lead.is_zombie = lead.species === "zombie";
        if (lead.species === "giant" && (lead.scale || 1) < 2.2) lead.scale = 2.9;
        if (monitorMode === "live3d") renderLive3dShot(activeShotIdx);
      });
      sbVisualEditor.querySelector("#sbLeadScale").addEventListener("change", (e) => {
        lead.scale = parseFloat(e.target.value);
        if (monitorMode === "live3d") renderLive3dShot(activeShotIdx);
      });
      if (elder) {
        sbVisualEditor.querySelector("#sbElderSpecies").addEventListener("change", (e) => {
          elder.species = e.target.value;
          elder.is_zombie = elder.species === "zombie";
          elder.scale = elder.species === "giant" ? 2.9 : (elder.species === "monster" || elder.species === "demon" ? 1.65 : 1.05);
          if (monitorMode === "live3d") renderLive3dShot(activeShotIdx);
        });
      }
      if (friend) {
        sbVisualEditor.querySelector("#sbFriendSpecies").addEventListener("change", (e) => {
          friend.species = e.target.value;
          friend.is_zombie = friend.species === "zombie";
          friend.scale = friend.species === "giant" ? 2.6 : 1.05;
          if (monitorMode === "live3d") renderLive3dShot(activeShotIdx);
        });
      }
      sbVisualEditor.querySelector("#sbLeadOutfit").addEventListener("change", (e) => {
        lead.outfit = e.target.value;
        if (monitorMode === "live3d") renderLive3dShot(activeShotIdx);
      });
      sbVisualEditor.querySelector("#sbLeadColor").addEventListener("input", (e) => {
        lead.shirt_color = e.target.value;
        if (monitorMode === "live3d") renderLive3dShot(activeShotIdx);
      });
      sbVisualEditor.querySelector("#sbLeadHair").addEventListener("change", (e) => {
        lead.hair_style = e.target.value;
        if (monitorMode === "live3d") renderLive3dShot(activeShotIdx);
      });
      sbVisualEditor.querySelector("#sbVisualStyle").addEventListener("change", (e) => {
        currentStoryboard.visual_style = e.target.value;
        setVisualStyleUI(e.target.value);
        if (monitorMode === "live3d") renderLive3dShot(activeShotIdx);
      });
      sbVisualEditor.querySelector("#sbTownBiome").addEventListener("change", (e) => {
        if (!currentStoryboard.town) currentStoryboard.town = {};
        currentStoryboard.town.biome = e.target.value;
        if (monitorMode === "live3d") renderLive3dShot(activeShotIdx);
      });
    }

    if (shotTimelineStrip) {
      shotTimelineStrip.innerHTML = "";
      story.scenes.forEach((sc, idx) => {
        const pill = document.createElement("button");
        pill.type = "button";
        pill.className = "shot-pill" + (idx === 0 ? " active" : "");
        pill.innerHTML = `
          <div class="shot-pill-top"><span>SHOT ${idx + 1}</span><span>${sc.duration}s</span></div>
          <div class="shot-pill-loc">${escHtml(sc.location)}</div>
        `;
        pill.addEventListener("click", () => {
          setMonitorMode("live3d");
          renderLive3dShot(idx);
          const targetCard = scenesContainer.children[idx];
          if (targetCard) targetCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
        });
        shotTimelineStrip.appendChild(pill);
      });
    }

    scenesContainer.innerHTML = "";
    story.scenes.forEach((sc, idx) => {
      const div = document.createElement("div");
      div.className = "scene-card" + (idx === 0 ? " active-shot" : "");
      const fileId = `scUpload_${idx}`;
      div.innerHTML = `
        <div class="scene-top">
          <div class="scene-pills">
            <span class="pill pill-beat">#${idx + 1} ${escHtml(sc.beat)}</span>
            <select class="scene-edit-select sc-loc-sel" title="Change 3D Location">
              ${LOC_OPTIONS.map((l) => `<option value="${l}" ${sc.location === l ? "selected" : ""}>📍 ${l}</option>`).join("")}
            </select>
            <select class="scene-edit-select sc-mood-sel" title="Change Scene Lighting Mood">
              ${MOOD_OPTIONS.map((m) => `<option value="${m}" ${sc.mood === m ? "selected" : ""}>🌅 ${m}</option>`).join("")}
            </select>
            <button type="button" class="mini-btn sc-preview3d-btn" title="Live 3D Preview this shot">👁 Live 3D</button>
          </div>
          <span class="muted">~${sc.duration}s</span>
        </div>
        <div class="scene-voice-bar">
          <button type="button" class="btn-rec scene-rec-btn">⏺ Rec Shot</button>
          <label class="btn-upload scene-rec-btn" for="${fileId}">↑ Audio</label>
          <input type="file" id="${fileId}" accept="audio/*" class="hidden" />
          <button type="button" class="mini-btn sc-play-btn hidden">▶ Play</button>
          <button type="button" class="mini-btn danger sc-clear-btn hidden">✕</button>
          <span class="scene-hv-pill hidden">✓ Real Voice</span>
        </div>
        <textarea rows="2" data-scene-idx="${idx}"></textarea>
      `;
      const ta = div.querySelector("textarea");
      ta.value = sc.narration;
      ta.addEventListener("input", () => {
        currentStoryboard.scenes[idx].narration = ta.value;
      });
      div.querySelector(".sc-loc-sel").addEventListener("change", (e) => {
        currentStoryboard.scenes[idx].location = e.target.value;
        const pLoc = shotTimelineStrip?.children[idx]?.querySelector(".shot-pill-loc");
        if (pLoc) pLoc.textContent = e.target.value;
        if (monitorMode === "live3d") renderLive3dShot(idx);
      });
      div.querySelector(".sc-mood-sel").addEventListener("change", (e) => {
        currentStoryboard.scenes[idx].mood = e.target.value;
        if (monitorMode === "live3d") renderLive3dShot(idx);
      });
      div.querySelector(".sc-preview3d-btn").addEventListener("click", () => {
        setMonitorMode("live3d");
        renderLive3dShot(idx);
      });

      const recBtn = div.querySelector(".scene-rec-btn");
      const fileInput = div.querySelector(`#${fileId}`);
      const playBtn = div.querySelector(".sc-play-btn");
      const clrBtn = div.querySelector(".sc-clear-btn");
      const badge = div.querySelector(".scene-hv-pill");

      function updateSceneVoiceRow() {
        const hasAudio = !!currentStoryboard.scenes[idx].voice_audio_path;
        playBtn.classList.toggle("hidden", !hasAudio);
        clrBtn.classList.toggle("hidden", !hasAudio);
        badge.classList.toggle("hidden", !hasAudio);
      }
      updateSceneVoiceRow();

      recBtn.addEventListener("click", () => {
        startOrStopMicRecording(recBtn, "🎙️ Rec Scene", `scene_${idx + 1}`, (info) => {
          currentStoryboard.scenes[idx].voice_audio_path = info.audio_path;
          currentStoryboard.scenes[idx]._audio_url = info.audio_url;
          badge.textContent = `✓ Real Voice (${info.duration_formatted})`;
          updateSceneVoiceRow();
        });
      });

      fileInput.addEventListener("change", async () => {
        const f = fileInput.files && fileInput.files[0];
        if (!f) return;
        try {
          const info = await uploadAudioBlobOrFile(f, `scene_${idx + 1}`);
          currentStoryboard.scenes[idx].voice_audio_path = info.audio_path;
          currentStoryboard.scenes[idx]._audio_url = info.audio_url;
          badge.textContent = `✓ Real Voice (${info.duration_formatted})`;
          updateSceneVoiceRow();
          showToast(`Attached real voice to Scene #${idx + 1}!`);
        } catch (err) {
          showToast(`Upload error: ${err.message}`);
        } finally {
          fileInput.value = "";
        }
      });

      playBtn.addEventListener("click", () => {
        const url = currentStoryboard.scenes[idx]._audio_url;
        if (!url) return;
        if (activeSceneAudio) {
          activeSceneAudio.pause();
          activeSceneAudio = null;
        }
        activeSceneAudio = new Audio(url);
        activeSceneAudio.play().catch(() => {});
      });

      clrBtn.addEventListener("click", () => {
        currentStoryboard.scenes[idx].voice_audio_path = null;
        currentStoryboard.scenes[idx]._audio_url = null;
        updateSceneVoiceRow();
      });

      scenesContainer.appendChild(div);
    });
    // Automatically jump into Live 3D Shot #1 preview right when building a timeline!
    setMonitorMode("live3d");
    renderLive3dShot(0);
    storyboardPanel.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  // Preview / Edit Script button
  previewScriptBtn.addEventListener("click", async () => {
    previewScriptBtn.disabled = true;
    try {
      if (activeTab === "presets" && selectedPresetSlug) {
        const res = await fetch(`/api/stories/${encodeURIComponent(selectedPresetSlug)}`);
        if (!res.ok) throw new Error("Failed loading story JSON");
        const story = await res.json();
        renderStoryboardEditor(story);
        showToast(`Loaded ${story.scenes.length}-scene storyboard!`);
      } else {
        const res = await fetch("/api/storyboard/preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            rule: ruleInput.value,
            voice: voiceSelect.value,
            language: languageSelect ? languageSelect.value : "tl",
            duration: Number(durationSelect.value),
            bgm_mood: bgmSelect.value,
            house_style: houseStyleSelect.value,
            visual_style: selectedVisualStyle,
            gemini_api_key: geminiKeyInput ? geminiKeyInput.value.trim() : "",
            enable_web_research: enableWebResearchChk ? enableWebResearchChk.checked : true,
            save_to_stories: false,
          }),
        });
        const data = await parseApiResponse(res);
        renderStoryboardEditor(data);
        loadBrainStats();
        showToast(`Generated ${data.scenes.length}-scene web-grounded cinema storyboard!`);
      }
    } catch (err) {
      showToast(`Error: ${err.message}`);
    } finally {
      previewScriptBtn.disabled = false;
    }
  });

  // Start generation job
  async function triggerGenerate(modeOverride) {
    generateBtn.disabled = true;
    renderEditedBtn.disabled = true;
    try {
      const mode = modeOverride || (activeTab === "presets" ? "preset" : "rule");
      const cleanStoryData =
        mode === "custom_json" && currentStoryboard
          ? {
              ...currentStoryboard,
              scenes: currentStoryboard.scenes.map(({ _audio_url, ...rest }) => rest),
            }
          : null;
      const payload = {
        mode,
        rule: ruleInput.value,
        story_slug: selectedPresetSlug,
        story_data: cleanStoryData,
        original_story_data: mode === "custom_json" ? originalStoryboardSnapshot : null,
        voice: voiceSelect.value,
        language: languageSelect ? languageSelect.value : "tl",
        custom_voice_audio: customFullVoicePath,
        duration: Number(durationSelect.value),
        bgm_mood: bgmSelect.value,
        house_style: houseStyleSelect.value,
        visual_style: mode === "custom_json" && currentStoryboard ? (currentStoryboard.visual_style || selectedVisualStyle) : selectedVisualStyle,
        gemini_api_key: geminiKeyInput ? geminiKeyInput.value.trim() : "",
        elevenlabs_api_key: elevenKeyInput ? elevenKeyInput.value.trim() : "",
        elevenlabs_voice_id: elevenVoiceIdInput ? elevenVoiceIdInput.value.trim() : "",
        enable_web_research: enableWebResearchChk ? enableWebResearchChk.checked : true,
        save_to_stories: true,
      };
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await parseApiResponse(res);

      showToast("Started web-grounded 3D video generation!");
      loadPresets();
      loadBrainStats();
      watchJob(data.job_id);
    } catch (err) {
      showToast(err.message);
      generateBtn.disabled = false;
      renderEditedBtn.disabled = false;
    }
  }

  generateBtn.addEventListener("click", () => triggerGenerate());
  renderEditedBtn.addEventListener("click", () => {
    if (!currentStoryboard) return;
    triggerGenerate("custom_json");
  });
  if (teachFromEditsBtn) {
    teachFromEditsBtn.addEventListener("click", async () => {
      if (!currentStoryboard) return;
      teachFromEditsBtn.disabled = true;
      try {
        const cleanEdit = {
          ...currentStoryboard,
          scenes: currentStoryboard.scenes.map(({ _audio_url, ...rest }) => rest),
        };
        const res = await fetch("/api/brain/feedback", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            original_story: originalStoryboardSnapshot,
            edited_story: cleanEdit,
          }),
        });
        const data = await parseApiResponse(res);
        if (data.brain) renderBrainStats(data.brain);
        originalStoryboardSnapshot = JSON.parse(JSON.stringify(cleanEdit));
        const diffs = (data.learned && data.learned.diffs_learned) || [];
        showToast(diffs.length ? `🧠 AI Brain learned your ${diffs.length} visual edits permanently!` : "🧠 AI Brain reinforced this storyboard's visual style!");
      } catch (err) {
        showToast(`Brain feedback error: ${err.message}`);
      } finally {
        teachFromEditsBtn.disabled = false;
      }
    });
  }

  // Poll job status
  function watchJob(jobId) {
    jobPanel.classList.remove("hidden");
    clearInterval(pollTimer);

    async function tick() {
      try {
        const res = await fetch(`/api/jobs/${jobId}`);
        if (!res.ok) return;
        const job = await res.json();

        jobTitle.textContent = job.title || "Rendering Video...";
        jobStageBadge.textContent = job.stage || "Running";
        jobPercent.textContent = `${Math.round(job.percent || 0)}%`;
        jobElapsed.textContent = `${job.elapsed_sec || 0}s elapsed`;
        jobProgressBar.style.width = `${Math.max(2, job.percent || 2)}%`;
        jobMessage.textContent = job.message || "";
        jobLogs.textContent = (job.logs || []).join("\n");
        jobLogs.scrollTop = jobLogs.scrollHeight;
        updatePipelineStepper(job.stage, job.status);

        if (job.status === "completed") {
          clearInterval(pollTimer);
          generateBtn.disabled = false;
          renderEditedBtn.disabled = false;
          const sc = job.result && job.result.review ? ` (Auto-Review: ${job.result.review.score}/100 ${job.result.review.grade})` : "";
          showToast(`🎉 Video finished${sc}! Playing preview now.`);
          await loadVideos(job.result && job.result.filename);
          loadBrainStats();
        } else if (job.status === "failed") {
          clearInterval(pollTimer);
          generateBtn.disabled = false;
          renderEditedBtn.disabled = false;
          showToast(`Render failed: ${job.error || "Unknown error"}`);
        }
      } catch (e) {
        console.error("Poll error:", e);
      }
    }

    tick();
    pollTimer = setInterval(tick, 1200);
  }

  // Automatic Post-Render Quality Review Viewer
  function renderVideoReview(rev) {
    if (!videoReviewCard || !rev) return;
    videoReviewCard.classList.remove("hidden");
    const good = rev.score >= 85;
    if (vrGradeBadge) {
      vrGradeBadge.textContent = `${rev.score}/100 (${rev.grade})`;
      vrGradeBadge.className = "vr-grade " + (good ? "vr-good" : rev.score >= 70 ? "vr-mid" : "vr-low");
    }
    if (vrBody) {
      const okHtml = (rev.strengths || []).slice(0, 4).map((s) => `<div class="vr-ok">✓ ${escHtml(s)}</div>`).join("");
      const issHtml = (rev.issues || []).slice(0, 4).map((i) => `<div class="vr-issue">⚠ ${escHtml(i)}</div>`).join("");
      const recHtml = (rev.recommendations || []).slice(0, 2).map((r) => `<div class="vr-rec">🧠 Brain learned: ${escHtml(r)}</div>`).join("");
      vrBody.innerHTML = okHtml + issHtml + recHtml;
    }
  }

  async function loadVideoReview(filename, forceRefresh = false) {
    if (!videoReviewCard || !filename) return;
    videoReviewCard.classList.remove("hidden");
    if (vrBody) vrBody.innerHTML = `<span class="muted">🔍 Running frame, audio & story quality audit...</span>`;
    try {
      const res = await fetch(`/api/videos/${encodeURIComponent(filename)}/review?refresh=${forceRefresh ? "true" : "false"}`);
      const data = await parseApiResponse(res);
      if (data.review) renderVideoReview(data.review);
      if (data.brain) renderBrainStats(data.brain);
    } catch (err) {
      if (vrBody) vrBody.innerHTML = `<span class="muted">Review unavailable: ${escHtml(err.message)}</span>`;
    }
  }

  if (rerunReviewBtn) {
    rerunReviewBtn.addEventListener("click", () => {
      if (currentVideo && currentVideo.filename) {
        loadVideoReview(currentVideo.filename, true);
      }
    });
  }

  // Load video into 9:16 preview player
  function selectVideoForPreview(vid) {
    currentVideo = vid;
    setMonitorMode("video");
    emptyPlayerState.classList.add("hidden");
    videoPlayer.src = vid.video_url;
    videoPlayer.load();
    videoPlayer.play().catch(() => {});

    activeVideoTitle.textContent = vid.filename;
    activeVideoMeta.textContent = `Duration: ${vid.duration_formatted} (${vid.duration_sec}s) • ${vid.size_mb} MB • 1080×1920 30fps`;

    downloadVideoBtn.href = vid.download_url;
    downloadVideoBtn.classList.remove("disabled");

    const cleanTag = vid.slug.replace(/^story_\d+_/, "").replace(/_/g, " ");
    activeCaptionText = `Sa bayang ito (${cleanTag})... Panoorin hanggang dulo! 😱🏘️ #sabayangito #kwentongtiktok #pinoyanimation #tagalogstory #fyp`;
    if (postCaptionTextEl) postCaptionTextEl.textContent = activeCaptionText;

    document.querySelectorAll(".video-item").forEach((el) => {
      el.classList.toggle("active", el.dataset.filename === vid.filename);
    });
    loadVideoReview(vid.filename, false);
  }

  // Copy viral TikTok caption
  copyCaptionBtn.addEventListener("click", async () => {
    const txt = activeCaptionText;
    try {
      await navigator.clipboard.writeText(txt);
      showToast("Copied TikTok caption & hashtags!");
    } catch {
      showToast(txt);
    }
  });

  // Load rendered MP4 gallery
  async function loadVideos(autoSelectFilename) {
    try {
      const res = await fetch("/api/videos");
      const vids = await res.json();
      videoGallery.innerHTML = "";

      if (vids.length === 0) {
        videoGallery.innerHTML = `<p class="muted">Wala pang naka-render na MP4 sa output/.</p>`;
        return;
      }

      vids.forEach((v) => {
        const row = document.createElement("div");
        row.className = "video-item";
        row.dataset.filename = v.filename;
        row.innerHTML = `
          <div class="video-info">
            <h4 title="${escHtml(v.filename)}">${escHtml(v.filename.replace(/\.mp4$/i, ""))}</h4>
            <p>${v.duration_formatted}${v.review_score != null ? ` • ${v.review_score}% ${escHtml(v.review_grade || "")}` : ""} • ${v.size_mb} MB</p>
          </div>
          <div class="video-actions">
            <button class="mini-btn play-btn" title="Watch MP4">▶</button>
            <a class="mini-btn" href="${v.download_url}" download title="Download MP4">↓</a>
            <button class="mini-btn danger del-btn" title="Delete MP4">×</button>
          </div>
        `;
        row.addEventListener("click", (e) => {
          if (e.target.closest(".del-btn") || e.target.closest("a")) return;
          selectVideoForPreview(v);
        });
        row.querySelector(".play-btn").addEventListener("click", (e) => {
          e.stopPropagation();
          selectVideoForPreview(v);
        });
        row.querySelector(".del-btn").addEventListener("click", async (e) => {
          e.stopPropagation();
          if (!confirm(`Delete ${v.filename}?`)) return;
          await fetch(`/api/videos/${encodeURIComponent(v.filename)}`, { method: "DELETE" });
          loadVideos();
        });
        videoGallery.appendChild(row);
      });

      if (autoSelectFilename) {
        const match = vids.find((x) => x.filename === autoSelectFilename);
        if (match) selectVideoForPreview(match);
      } else if (!currentVideo && vids.length > 0) {
        selectVideoForPreview(vids[0]);
      }
    } catch (e) {
      console.error("Failed loading videos:", e);
    }
  }

  refreshVideosBtn.addEventListener("click", () => loadVideos());

  // Reconnect if a job is already running on page load
  async function checkRunningJobs() {
    try {
      const res = await fetch("/api/jobs");
      const jobs = await res.json();
      const running = jobs.find((j) => j.status === "running");
      if (running) {
        generateBtn.disabled = true;
        renderEditedBtn.disabled = true;
        watchJob(running.job_id);
      }
    } catch {}
  }

  if (geminiKeyInput) {
    geminiKeyInput.value = localStorage.getItem("agy_gemini_key") || "";
    geminiKeyInput.addEventListener("input", () => localStorage.setItem("agy_gemini_key", geminiKeyInput.value.trim()));
  }
  if (elevenKeyInput) {
    elevenKeyInput.value = localStorage.getItem("agy_eleven_key") || "";
    elevenKeyInput.addEventListener("input", () => localStorage.setItem("agy_eleven_key", elevenKeyInput.value.trim()));
  }
  if (elevenVoiceIdInput) {
    elevenVoiceIdInput.value = localStorage.getItem("agy_eleven_voice_id") || "";
    elevenVoiceIdInput.addEventListener("input", () => localStorage.setItem("agy_eleven_voice_id", elevenVoiceIdInput.value.trim()));
  }

  loadPresets();
  loadVideos();
  loadBrainStats();
  loadLiveTrends(false);
  checkRunningJobs();
})();
