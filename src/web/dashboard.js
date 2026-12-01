// Frontend logic for Sa Bayang Ito — 3D Tagalog TikTok Story Studio

(function () {
  let activeTab = "rule";
  let selectedPresetSlug = null;
  let currentStoryboard = null;
  let currentVideo = null;
  let pollTimer = null;

  // Elements
  const tabBtns = document.querySelectorAll(".tab-btn");
  const ruleInput = document.getElementById("ruleInput");
  const presetList = document.getElementById("presetList");
  const presetCount = document.getElementById("presetCount");
  const voiceSelect = document.getElementById("voiceSelect");
  const sampleVoiceBtn = document.getElementById("sampleVoiceBtn");
  const durationSelect = document.getElementById("durationSelect");
  let sampleAudio = null;
  const bgmSelect = document.getElementById("bgmSelect");
  const houseStyleSelect = document.getElementById("houseStyleSelect");
  const geminiKeyInput = document.getElementById("geminiKeyInput");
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

  // Viral idea chips
  document.querySelectorAll(".chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      ruleInput.value = chip.dataset.rule;
      showToast("Loaded premise! Click Preview Script or Generate 3-Min Video.");
    });
  });

  // Live Filipino Voice Sample Audition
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

  // Render interactive storyboard editor cards
  function renderStoryboardEditor(story) {
    currentStoryboard = story;
    storyboardPanel.classList.remove("hidden");
    sbTitle.textContent = story.title;
    sbMeta.textContent = `${story.scenes.length} scenes • Target ~${Math.round((story.target_duration || 180) / 60)}:00 (${story.target_duration || 180}s) • Edit any Tagalog narration below`;

    scenesContainer.innerHTML = "";
    story.scenes.forEach((sc, idx) => {
      const div = document.createElement("div");
      div.className = "scene-card";
      div.innerHTML = `
        <div class="scene-top">
          <div class="scene-pills">
            <span class="pill pill-beat">#${idx + 1} ${sc.beat}</span>
            <span class="pill">📍 ${sc.location || "main_street"}</span>
            <span class="pill">🌅 ${sc.mood}</span>
            <span class="pill">🎞️ ${sc.transition || "cross_dissolve"}</span>
          </div>
          <span class="muted">~${sc.duration}s</span>
        </div>
        <textarea rows="2" data-scene-idx="${idx}"></textarea>
      `;
      const ta = div.querySelector("textarea");
      ta.value = sc.narration;
      ta.addEventListener("input", () => {
        currentStoryboard.scenes[idx].narration = ta.value;
      });
      scenesContainer.appendChild(div);
    });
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
            duration: Number(durationSelect.value),
            bgm_mood: bgmSelect.value,
            house_style: houseStyleSelect.value,
            gemini_api_key: geminiKeyInput ? geminiKeyInput.value.trim() : "",
            save_to_stories: false,
          }),
        });
        const data = await parseApiResponse(res);
        renderStoryboardEditor(data);
        showToast(`Generated ${data.scenes.length}-scene Tagalog script!`);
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
      const payload = {
        mode,
        rule: ruleInput.value,
        story_slug: selectedPresetSlug,
        story_data: mode === "custom_json" ? currentStoryboard : null,
        voice: voiceSelect.value,
        duration: Number(durationSelect.value),
        bgm_mood: bgmSelect.value,
        house_style: houseStyleSelect.value,
        gemini_api_key: geminiKeyInput ? geminiKeyInput.value.trim() : "",
        save_to_stories: true,
      };
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await parseApiResponse(res);

      showToast("Started 3D Block-Town video generation!");
      loadPresets();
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

        if (job.status === "completed") {
          clearInterval(pollTimer);
          generateBtn.disabled = false;
          renderEditedBtn.disabled = false;
          showToast("🎉 Video finished! Playing preview now.");
          await loadVideos(job.result && job.result.filename);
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

  // Load video into 9:16 preview player
  function selectVideoForPreview(vid) {
    currentVideo = vid;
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
            <h4 title="${v.filename}">${v.filename}</h4>
            <div class="video-sub">
              <span class="dur-badge">⏱️ ${v.duration_formatted}</span>
              <span>${v.size_mb} MB</span>
              <span>${v.created_at}</span>
            </div>
          </div>
          <div class="video-btns">
            <button class="mini-btn play-btn">▶ Watch</button>
            <a class="mini-btn" href="${v.download_url}" download>⬇</a>
            <button class="mini-btn danger del-btn" title="Delete MP4">🗑</button>
          </div>
        `;
        row.querySelector(".play-btn").addEventListener("click", () => selectVideoForPreview(v));
        row.querySelector(".del-btn").addEventListener("click", async () => {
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
    geminiKeyInput.addEventListener("input", () => {
      localStorage.setItem("agy_gemini_key", geminiKeyInput.value.trim());
    });
  }

  loadPresets();
  loadVideos();
  checkRunningJobs();
})();
