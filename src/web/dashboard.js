// Reelzology — Complete Desktop Web Studio Controller

(function () {
  const LOC_OPTIONS = [
    "main_street", "town_plaza", "house_interior", "dark_alley", "rooftop", "control_room",
    "underground_vault", "park_bridge", "school_classroom", "night_market", "harbor_pier",
    "forest_shrine", "cutaway_underground", "underwater_dome", "luxury_mansion",
    "vault_corridor", "monitor_command", "abandoned_station",
  ];
  const MOOD_OPTIONS = ["day", "sunset", "night", "warm_indoor", "eerie", "storm", "red_alert"];
  const CAMERA_OPTIONS = [
    "wide_establishing", "two_shot_interaction", "fight_orbit", "closeup_reaction", "push_in", "pull_out",
    "orbit", "over_shoulder", "drone_dive", "dolly_track", "low_angle_sky", "high_angle_town",
  ];
  const SUPERPOWER_OPTIONS = [
    ["none", "None"],
    ["lightning", "⚡ Lightning"],
    ["fire", "🔥 Fire"],
    ["telekinesis", "🔮 Telekinesis"],
    ["energy_beam", "💥 Energy Beam"],
    ["flight", "🪽 Flight"],
    ["ice", "❄️ Ice"],
    ["shadow_aura", "🌑 Shadow Aura"],
    ["golden_aura", "✨ Golden Aura"],
    ["time_freeze", "⏱ Time Freeze"],
    ["shield_dome", "🛡 Shield Dome"],
  ];
  const ACTION_OPTIONS = [
    ["talk", "Talk"],
    ["walk", "Walk"],
    ["run", "Run"],
    ["power_charge", "⚡ Power Charge"],
    ["cast_beam", "💥 Cast Energy Beam"],
    ["levitate_cast", "🔮 Levitate & Cast"],
    ["hero_fly", "🪽 Superhero Flight"],
    ["ground_slam", "☄️ Ground Slam"],
    ["sword_slash", "⚔️ Energy Sword Slash"],
    ["teleport_blink", "⚡ Teleport Blink"],
    ["summon_shield", "🛡 Summon Shield"],
    ["dash_punch_combo", "🥊 Dash Punch Combo"],
    ["aerial_clash", "⚔️ Mid-Air Clash"],
    ["power_throw", "🔥 Power Throw Finisher"],
    ["guard_counter", "🛡 Guard & Counter-Strike"],
    ["villain_barrage", "👹 Boss Attack Barrage"],
    ["hit_knockback", "💥 Hit & Knockback"],
    ["celebrate", "Celebrate"],
    ["startle_jump", "Startle Jump"],
    ["look_up", "Look Up"],
    ["point_cheer", "Point & Cheer"],
    ["idle", "Idle"],
  ];

  // Global Studio State
  let STATE = {
    settings: null,
    styles: [],
    captionLooks: [],
    voices: [],
    elevenExtraVoices: [],
    characters: [],
    projects: [],
    activeView: "home",
    activeProject: null,       // full StoryConfig JSON
    activeProjectSummary: null,
    activeShotIdx: 0,
    editorMode: "live3d",      // "live3d" | "mp4"
    live3dReady: false,
    applyScope: "shot",
    charFilterStyle: "all",
    settingsVoiceTab: "free",
    pollTimer: null,
    activeJobId: null,
    activeJob: null,
  };

  // Wizard State
  let WIZ = {
    step: 1,
    series: "single",
    seriesParentSlug: "",
    seriesPartNum: 2,
    style: "cinematic_blocks",
    leadCharId: "",
    startMode: "make_story",
    format: "9:16",
    storyKind: "daily_life",
    duration: 120,
    voiceTab: "free",
    voice: "creatory-free-tl-male",
    voiceSpeed: 1.0,
    trimPauses: true,
    customAudioPath: "",
    draftStory: null,
  };

  let sampleAudio = null;
  let activeRecorder = null;
  let capSaveTimer = null;

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s || "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));

  function showToast(msg) {
    const t = $("toast");
    t.textContent = msg;
    t.classList.remove("hidden");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => t.classList.add("hidden"), 3400);
  }

  async function api(url, opts = {}) {
    const res = await fetch(url, opts);
    const txt = await res.text();
    let data = {};
    try { data = txt ? JSON.parse(txt) : {}; } catch { throw new Error(txt.slice(0, 180) || `HTTP ${res.status}`); }
    if (!res.ok) throw new Error(typeof data.detail === "string" ? data.detail : JSON.stringify(data.detail || `Error ${res.status}`));
    return data;
  }

  function fmtTimecode(sec) {
    const s = Math.max(0, sec || 0);
    const mm = Math.floor(s / 60);
    const ss = Math.floor(s % 60);
    const ff = Math.floor((s - Math.floor(s)) * 30);
    return `00:${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
  }

  function styleById(id) {
    return STATE.styles.find((s) => s.id === id) || STATE.styles[1] || { id: "cinematic_blocks", name: "Cinematic Blocks", description: "", thumb_main: "/static/assets/styles/cinematic_blocks_main.jpg" };
  }

  // ===== NAVIGATION =====
  function switchView(viewName) {
    STATE.activeView = viewName;
    document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === `view-${viewName}`));
    document.querySelectorAll(".nav-link").forEach((btn) => btn.classList.toggle("active", btn.dataset.view === viewName));
    if (viewName === "editor" && STATE.activeProject && STATE.editorMode === "live3d") {
      setTimeout(() => renderLive3dShot(STATE.activeShotIdx), 50);
    }
  }

  document.querySelectorAll(".nav-link").forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.dataset.view));
  });
  $("brandHomeBtn").addEventListener("click", () => switchView("home"));
  $("allProjectsLinkBtn").addEventListener("click", () => switchView("projects"));
  $("editorBackBtn").addEventListener("click", () => switchView("projects"));
  $("editorEmptyProjectsBtn").addEventListener("click", () => switchView("projects"));

  // ===== VOICE SAMPLE AUDITION =====
  function stopSample() {
    if (sampleAudio) {
      sampleAudio.pause();
      if (sampleAudio._url) URL.revokeObjectURL(sampleAudio._url);
      sampleAudio = null;
    }
  }

  async function auditionVoice(voiceId, lang, btnEl) {
    stopSample();
    if (voiceId === "creatory-own-audio") {
      showToast("Select 'I have my own audio' in New short to upload or record your own voice.");
      return;
    }
    const orig = btnEl ? btnEl.textContent : "";
    if (btnEl) { btnEl.disabled = true; btnEl.textContent = "…"; }
    try {
      const res = await fetch("/api/voice/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ voice: voiceId, language: lang || (STATE.settings?.default_language || "tl") }),
      });
      if (!res.ok) throw new Error("Voice sample unavailable");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      sampleAudio = new Audio(url);
      sampleAudio._url = url;
      sampleAudio.onended = () => { stopSample(); if (btnEl) btnEl.textContent = orig; };
      await sampleAudio.play();
    } catch (e) {
      showToast(e.message);
    } finally {
      if (btnEl) { btnEl.disabled = false; btnEl.textContent = orig; }
    }
  }

  // ===== HOME VIEW =====
  function renderHome() {
    $("statProjects").textContent = String(STATE.projects.length);
    $("statExported").textContent = String(STATE.projects.filter((p) => p.exported).length);
    $("navProjectsCount").textContent = String(STATE.projects.length);

    // 6-card fanned style showcase using real local 3D renders
    const fan = $("heroStyleFan");
    const offsets = [
      { tx: "-185px", rot: "-11deg", sc: 0.78, z: 1 },
      { tx: "-118px", rot: "-6deg",  sc: 0.88, z: 2 },
      { tx: "-44px",  rot: "-2deg",  sc: 0.96, z: 3 },
      { tx: "36px",   rot: "2deg",   sc: 1.02, z: 5 },
      { tx: "112px",  rot: "7deg",   sc: 0.90, z: 4 },
      { tx: "180px",  rot: "12deg",  sc: 0.78, z: 2 },
    ];
    fan.innerHTML = "";
    STATE.styles.slice(0, 6).forEach((st, i) => {
      const pos = offsets[i] || offsets[0];
      const card = document.createElement("div");
      card.className = "fan-card";
      card.style.setProperty("--tx", pos.tx);
      card.style.transform = `translate(${pos.tx}, 0px) rotate(${pos.rot}) scale(${pos.sc})`;
      card.style.zIndex = String(pos.z);
      card.innerHTML = `<img src="${esc(st.thumb_main)}" alt="${esc(st.name)}" /><div class="fan-card-label">${esc(st.name)}</div>`;
      card.addEventListener("click", () => {
        openNewShortModal(st.id);
      });
      fan.appendChild(card);
    });

    // Keep going recent projects
    const q = ($("homeSearchInput").value || "").trim().toLowerCase();
    const list = STATE.projects.filter((p) => !q || p.title.toLowerCase().includes(q) || p.style_name.toLowerCase().includes(q)).slice(0, 4);
    const grid = $("homeRecentGrid");
    if (!list.length) {
      grid.innerHTML = `
        <div class="empty-starter-card">
          <div>
            <strong>Fresh workspace — 0 shorts yet</strong>
            <p class="small-muted" style="margin:4px 0 0;">Click <strong>New short</strong> to type one line, pick a style &amp; voice, and build your first animated Short.</p>
          </div>
          <button type="button" class="btn-white btn-sm" id="starterNewBtn">+ New short</button>
        </div>
      `;
      $("starterNewBtn").addEventListener("click", () => openNewShortModal());
      return;
    }
    grid.innerHTML = "";
    list.forEach((p) => {
      const runningHere = STATE.activeJob && STATE.activeJob.slug === p.slug && STATE.activeJob.status === "running";
      const pillCls = runningHere ? "draft" : (p.exported ? "exported" : "draft");
      const pillTxt = runningHere ? `Exporting ${Math.round(STATE.activeJob.percent || 0)}%` : (p.exported ? "Exported" : "Draft");
      const card = document.createElement("div");
      card.className = "recent-card";
      card.innerHTML = `
        <div class="recent-thumb">
          <img src="${esc(p.thumbnail_url)}" alt="${esc(p.title)}" />
          <span class="status-pill ${pillCls}">• ${pillTxt}</span>
        </div>
        <div class="recent-body">
          <div class="recent-title" title="${esc(p.title)}">${esc(p.title)}</div>
          <div class="recent-foot">
            <span class="style-chip">${esc(p.style_name)}</span>
            <button type="button" class="btn-white btn-xs">Open</button>
          </div>
          <div class="small-muted">${esc(p.duration_formatted)} · ${esc(p.updated_at)}</div>
        </div>
      `;
      card.querySelector("button").addEventListener("click", () => openProjectInEditor(p.slug));
      card.querySelector(".recent-thumb").addEventListener("click", () => openProjectInEditor(p.slug));
      grid.appendChild(card);
    });
  }

  $("homeSearchInput").addEventListener("input", renderHome);
  $("heroOpenLatestBtn").addEventListener("click", () => {
    if (STATE.projects.length) openProjectInEditor(STATE.projects[0].slug);
    else openNewShortModal();
  });

  // ===== PROJECTS VIEW =====
  function renderProjects() {
    const q = ($("projectsSearchInput").value || "").trim().toLowerCase();
    const list = STATE.projects.filter((p) => !q || p.title.toLowerCase().includes(q) || p.style_name.toLowerCase().includes(q));
    $("projectsSubtitle").textContent = `${STATE.projects.length} short${STATE.projects.length === 1 ? "" : "s"} · every one is a normal project you can reopen and change`;
    const grid = $("projectsGrid");
    if (!list.length) {
      grid.innerHTML = `
        <div class="empty-starter-card">
          <div>
            <strong>No projects found</strong>
            <p class="small-muted" style="margin:4px 0 0;">Start fresh with <strong>+ New short</strong> or import a saved Reelzology project JSON.</p>
          </div>
          <button type="button" class="btn-white btn-sm" id="projEmptyNewBtn">+ New short</button>
        </div>
      `;
      $("projEmptyNewBtn").addEventListener("click", () => openNewShortModal());
      return;
    }
    grid.innerHTML = "";
    list.forEach((p) => {
      const runningHere = STATE.activeJob && STATE.activeJob.slug === p.slug && STATE.activeJob.status === "running";
      const pctHere = runningHere ? Math.max(4, Math.round(STATE.activeJob.percent || 0)) : (p.exported ? 100 : 15);
      const pillCls = runningHere ? "draft" : (p.exported ? "exported" : "draft");
      const pillTxt = runningHere ? `Exporting ${pctHere}%` : (p.exported ? "Exported" : "Draft");
      const card = document.createElement("div");
      card.className = "proj-card";
      card.dataset.slug = p.slug;
      card.innerHTML = `
        <div class="proj-thumb">
          <img src="${esc(p.thumbnail_url)}" alt="${esc(p.title)}" />
          <span class="status-pill ${pillCls}">• ${pillTxt}</span>
          <button type="button" class="proj-del-btn" title="Delete project">✕</button>
        </div>
        <div class="proj-body">
          <div class="proj-title">${esc(p.title)}</div>
          <div class="proj-meta-row">
            <span class="style-chip">${esc(p.style_name)}</span>
            <span>${esc(p.duration_formatted)} · ${p.shots_count} shots</span>
          </div>
          <div class="proj-bar"><div style="width:${pctHere}%"></div></div>
          <div class="small-muted">${runningHere ? esc(STATE.activeJob.stage || "Rendering...") : `Updated ${esc(p.updated_at)}`}</div>
        </div>
      `;
      card.addEventListener("click", (ev) => {
        if (ev.target.closest(".proj-del-btn")) return;
        openProjectInEditor(p.slug);
      });
      card.querySelector(".proj-del-btn").addEventListener("click", async (ev) => {
        ev.stopPropagation();
        if (!confirm(`Delete "${p.title}"?`)) return;
        try {
          // Release any open <video>/<audio> HTTP stream handles so Windows unlocks the MP4 immediately!
          document.querySelectorAll("video, audio").forEach((m) => {
            try {
              m.pause();
              m.removeAttribute("src");
              m.load();
            } catch (_) {}
          });
          if (STATE.activeProject && STATE.activeProject.slug === p.slug) {
            STATE.activeProject = null;
            STATE.activeProjectSummary = null;
            renderEditor();
          }
          const res = await api(`/api/projects/${encodeURIComponent(p.slug)}`, { method: "DELETE" });
          STATE.projects = res.projects || [];
          renderHome();
          renderProjects();
          showToast("Project deleted.");
        } catch (e) {
          showToast(e.message);
          try {
            STATE.projects = await api("/api/projects");
            renderHome();
            renderProjects();
          } catch (_) {}
        }
      });
      grid.appendChild(card);
    });
  }

  $("projectsSearchInput").addEventListener("input", renderProjects);
  $("importProjectInput").addEventListener("change", async () => {
    const f = $("importProjectInput").files?.[0];
    if (!f) return;
    try {
      const fd = new FormData();
      fd.append("file", f, f.name);
      const res = await api("/api/projects/import", { method: "POST", body: fd });
      await refreshBootstrap();
      openProjectInEditor(res.story.slug);
      showToast(`Imported "${res.story.title}"!`);
    } catch (e) { showToast(e.message); }
    $("importProjectInput").value = "";
  });

  // ===== STYLES VIEW =====
  function renderStylesCatalog() {
    const defId = STATE.settings?.default_style || "cinematic_blocks";
    const grid = $("stylesCatalogGrid");
    grid.innerHTML = "";
    STATE.styles.forEach((st) => {
      const isDef = st.id === defId;
      const card = document.createElement("div");
      card.className = "style-card" + (isDef ? " is-default" : "") + (st.badge === "NEW" && !isDef ? " is-new" : "");
      card.innerHTML = `
        <div class="style-fan-box">
          <img class="sf-left" src="${esc(st.thumb_alt)}" alt="" />
          <img class="sf-right" src="${esc(st.thumb_alt)}" alt="" />
          <img class="sf-center" src="${esc(st.thumb_main)}" alt="${esc(st.name)}" />
        </div>
        <div class="style-card-head">
          <strong>${esc(st.name)}</strong>
          <div>
            ${st.badge ? `<span class="badge-new">${esc(st.badge)}</span>` : ""}
            ${isDef ? `<span class="badge-default">DEFAULT</span>` : ""}
          </div>
        </div>
        <p>${esc(st.description)}</p>
        <div class="style-tags">
          <span>${esc(st.languages)}</span>
          <span>${esc(st.genre)}</span>
        </div>
        <div class="style-card-foot">
          ${isDef
            ? `<span class="small-muted">New shorts start in this style</span>`
            : `<button type="button" class="btn-dark btn-xs set-def-style-btn">Set as default</button>`}
        </div>
      `;
      const btn = card.querySelector(".set-def-style-btn");
      if (btn) {
        btn.addEventListener("click", async () => {
          STATE.settings = await api("/api/settings", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ default_style: st.id }),
          });
          WIZ.style = st.id;
          renderStylesCatalog();
          showToast(`Default style set to ${st.name}`);
        });
      }
      grid.appendChild(card);
    });
  }

  // ===== CHARACTERS VIEW =====
  function renderCharacters() {
    const tabs = $("charStyleTabs");
    const allTabs = [{ id: "all", name: "All styles" }, ...STATE.styles];
    tabs.innerHTML = "";
    allTabs.forEach((st) => {
      const cnt = st.id === "all" ? STATE.characters.length : STATE.characters.filter((c) => c.style === st.id).length;
      const b = document.createElement("button");
      b.type = "button";
      b.className = "sf-tab" + (STATE.charFilterStyle === st.id ? " active" : "");
      b.innerHTML = `${esc(st.name)} <span class="small-muted">${cnt}</span>`;
      b.addEventListener("click", () => {
        STATE.charFilterStyle = st.id;
        renderCharacters();
      });
      tabs.appendChild(b);
    });

    const filtered = STATE.charFilterStyle === "all"
      ? STATE.characters
      : STATE.characters.filter((c) => c.style === STATE.charFilterStyle);
    const activeStyleObj = STATE.charFilterStyle === "all" ? null : styleById(STATE.charFilterStyle);
    $("charSectionHeading").textContent = activeStyleObj ? `Your ${activeStyleObj.name} characters` : "Your characters";
    $("charSectionCount").textContent = String(filtered.length);

    const grid = $("charactersGrid");
    grid.innerHTML = "";

    // Starter "+ From your picture" card (exact Frame 22!)
    const addCard = document.createElement("button");
    addCard.type = "button";
    addCard.className = "char-add-card";
    addCard.innerHTML = `
      <div class="char-add-plus"><span>+</span>From your picture</div>
      <div>
        <strong>Make a ${activeStyleObj ? esc(activeStyleObj.name) : "custom"} character</strong>
        <p class="small-muted" style="margin:4px 0 0;">A person, an avatar or a mascot. Built locally from your picture's colours and outfit.</p>
      </div>
    `;
    addCard.addEventListener("click", openMakeCharModal);
    grid.appendChild(addCard);

    filtered.forEach((ch) => {
      const cfg = ch.config || {};
      const stName = styleById(ch.style).name;
      const card = document.createElement("div");
      card.className = "char-card";
      card.innerHTML = `
        <div class="char-card-img">
          <img src="${esc(ch.image_url)}" alt="${esc(ch.name)}" />
          <button type="button" class="proj-del-btn" title="Delete character">✕</button>
        </div>
        <div class="char-card-body">
          <strong>${esc(ch.name)}</strong>
          <span class="style-chip">${esc(stName)}</span>
          <div class="swatch-row">
            <span class="swatch" style="background:${esc(cfg.hair_color || "#18181b")}" title="Hair"></span>
            <span class="swatch" style="background:${esc(cfg.shirt_color || "#3b82f6")}" title="Outfit"></span>
            <span class="swatch" style="background:${esc(cfg.pants_color || "#1e293b")}" title="Pants"></span>
            <span class="small-muted">${esc(cfg.outfit || "casual")}</span>
          </div>
        </div>
      `;
      card.querySelector(".proj-del-btn").addEventListener("click", async () => {
        if (!confirm(`Delete character "${ch.name}"?`)) return;
        const res = await api(`/api/characters/${encodeURIComponent(ch.id)}`, { method: "DELETE" });
        STATE.characters = res.characters || [];
        renderCharacters();
        showToast("Character removed.");
      });
      grid.appendChild(card);
    });
  }

  function openMakeCharModal() {
    $("charStyleSelect").innerHTML = STATE.styles.map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join("");
    if (STATE.charFilterStyle !== "all") $("charStyleSelect").value = STATE.charFilterStyle;
    else $("charStyleSelect").value = STATE.settings?.default_style || "cinematic_blocks";
    $("charNameInput").value = "";
    $("charNotesInput").value = "";
    $("charImageInput").value = "";
    $("charPreviewImg").classList.add("hidden");
    $("charDropPlaceholder").classList.remove("hidden");
    $("makeCharModal").classList.remove("hidden");
  }

  $("openMakeCharModalBtn").addEventListener("click", openMakeCharModal);
  $("closeMakeCharBtn").addEventListener("click", () => $("makeCharModal").classList.add("hidden"));
  $("cancelMakeCharBtn").addEventListener("click", () => $("makeCharModal").classList.add("hidden"));
  $("charImageInput").addEventListener("change", () => {
    const f = $("charImageInput").files?.[0];
    if (!f) return;
    const url = URL.createObjectURL(f);
    $("charPreviewImg").src = url;
    $("charPreviewImg").classList.remove("hidden");
    $("charDropPlaceholder").classList.add("hidden");
  });
  $("submitMakeCharBtn").addEventListener("click", async () => {
    const f = $("charImageInput").files?.[0];
    const name = $("charNameInput").value.trim();
    if (!f) { showToast("Choose a PNG, JPG or WebP picture first."); return; }
    if (!name) { showToast("Enter a name for your character."); return; }
    $("submitMakeCharBtn").disabled = true;
    try {
      const fd = new FormData();
      fd.append("file", f, f.name);
      fd.append("name", name);
      fd.append("style", $("charStyleSelect").value);
      fd.append("superpower", $("charPowerSelect").value || "none");
      fd.append("notes", $("charNotesInput").value.trim());
      const res = await api("/api/characters", { method: "POST", body: fd });
      STATE.characters = res.characters || [];
      $("makeCharModal").classList.add("hidden");
      renderCharacters();
      showToast(`Character "${name}" ready!`);
    } catch (e) { showToast(e.message); }
    finally { $("submitMakeCharBtn").disabled = false; }
  });

  // ===== CAPTIONS DESIGNER (FRAME 25) =====
  function renderCaptionsView() {
    const cap = STATE.settings?.captions || {};
    $("capEnabledChk").checked = cap.enabled !== false;
    $("capFontLabel").textContent = cap.font_name || "Each style's own font";
    $("capSizeSlider").value = String(cap.size_pct || 100);
    $("capSizeVal").textContent = `${cap.size_pct || 100}%`;
    $("capPlaceSlider").value = String(cap.place_pct || 76);
    $("capTextColor").value = cap.text_color || "#ffffff";
    $("capOutlineColor").value = cap.outline_color || "#000000";
    $("capOutlineSize").value = String(cap.outline_size ?? 8);
    $("capOutlineVal").textContent = String(cap.outline_size ?? 8);
    $("capGlowSize").value = String(cap.glow ?? 0);
    $("capGlowVal").textContent = (cap.glow || 0) > 0 ? String(cap.glow) : "none";
    $("capGlowColor").value = cap.glow_color || "#ffffff";
    $("capShadowMode").value = cap.shadow || "soft";

    $("capPreviewStyleSelect").innerHTML = STATE.styles.map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join("");
    $("capPreviewStyleSelect").value = STATE.settings?.default_style || "cinematic_blocks";

    // Render all 13 Caption Looks
    const grid = $("captionLooksGrid");
    grid.innerHTML = "";
    STATE.captionLooks.forEach((lk) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cap-look-btn" + (cap.look === lk.id ? " active" : "");
      const glowCss = lk.glow > 0 ? `0 0 ${lk.glow * 2}px ${lk.glow_color}` : (lk.shadow === "bold" ? "0 3px 0 #000" : "0 2px 4px rgba(0,0,0,0.65)");
      btn.innerHTML = `
        <span class="cap-look-sample" style="color:${esc(lk.text_color)}; -webkit-text-stroke: ${Math.min(3, Math.max(1, Math.round(lk.outline_size / 3)))}px ${esc(lk.outline_color)}; text-shadow:${glowCss};">Captions</span>
        <span class="cap-look-name">${esc(lk.label)}</span>
      `;
      btn.addEventListener("click", () => {
        Object.assign(STATE.settings.captions, {
          look: lk.id,
          text_color: lk.text_color,
          outline_color: lk.outline_color,
          outline_size: lk.outline_size,
          glow: lk.glow,
          glow_color: lk.glow_color,
          shadow: lk.shadow,
        });
        renderCaptionsView();
        persistSettingsDebounced();
      });
      grid.appendChild(btn);
    });

    updateCaptionPreviewLive();
  }

  function updateCaptionPreviewLive() {
    const cap = STATE.settings?.captions || {};
    const el = $("capPreviewWord");
    el.style.display = cap.enabled === false ? "none" : "block";
    el.textContent = $("capSampleInput").value || "Ang galing niya!";
    el.style.top = `${cap.place_pct || 76}%`;
    el.style.fontSize = `${Math.round(25 * ((cap.size_pct || 100) / 100))}px`;
    el.style.color = cap.text_color || "#ffffff";
    const strokePx = Math.max(0, Math.round((cap.outline_size ?? 8) / 3));
    el.style.webkitTextStroke = strokePx ? `${strokePx}px ${cap.outline_color || "#000000"}` : "0";
    const shadows = [];
    if ((cap.glow || 0) > 0) shadows.push(`0 0 ${cap.glow * 3}px ${cap.glow_color || "#ffffff"}`);
    if (cap.shadow === "bold") shadows.push("0 4px 0 #000000");
    else if (cap.shadow === "soft") shadows.push("0 3px 10px rgba(0,0,0,0.75)");
    el.style.textShadow = shadows.join(", ") || "none";
  }

  function persistSettingsDebounced() {
    clearTimeout(capSaveTimer);
    capSaveTimer = setTimeout(async () => {
      try {
        await api("/api/settings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ captions: STATE.settings.captions, watermark: STATE.settings.watermark }),
        });
      } catch {}
    }, 350);
  }

  [
    ["capEnabledChk", "change", (v) => { STATE.settings.captions.enabled = $("capEnabledChk").checked; }],
    ["capSizeSlider", "input", () => { const v = Number($("capSizeSlider").value); STATE.settings.captions.size_pct = v; $("capSizeVal").textContent = `${v}%`; }],
    ["capPlaceSlider", "input", () => { STATE.settings.captions.place_pct = Number($("capPlaceSlider").value); }],
    ["capTextColor", "input", () => { STATE.settings.captions.text_color = $("capTextColor").value; }],
    ["capOutlineColor", "input", () => { STATE.settings.captions.outline_color = $("capOutlineColor").value; }],
    ["capOutlineSize", "input", () => { const v = Number($("capOutlineSize").value); STATE.settings.captions.outline_size = v; $("capOutlineVal").textContent = String(v); }],
    ["capGlowSize", "input", () => { const v = Number($("capGlowSize").value); STATE.settings.captions.glow = v; $("capGlowVal").textContent = v > 0 ? String(v) : "none"; }],
    ["capGlowColor", "input", () => { STATE.settings.captions.glow_color = $("capGlowColor").value; }],
    ["capShadowMode", "change", () => { STATE.settings.captions.shadow = $("capShadowMode").value; }],
  ].forEach(([id, ev, fn]) => {
    $(id).addEventListener(ev, () => { fn(); updateCaptionPreviewLive(); persistSettingsDebounced(); });
  });
  $("capSampleInput").addEventListener("input", updateCaptionPreviewLive);
  $("capPreviewStyleSelect").addEventListener("change", () => {
    const st = styleById($("capPreviewStyleSelect").value);
    const stage = $("capPreviewStage");
    if (st && st.thumb_main) {
      stage.style.backgroundImage = `url('${st.thumb_main}')`;
      stage.style.backgroundSize = "cover";
      stage.style.backgroundPosition = "center";
    }
  });
  $("capResetBtn").addEventListener("click", () => {
    Object.assign(STATE.settings.captions, {
      look: "style_own", font_name: "", font_file: "", size_pct: 100, place_pct: 76,
      text_color: "#ffffff", outline_color: "#000000", outline_size: 8, glow: 0, glow_color: "#ffffff", shadow: "soft",
    });
    renderCaptionsView();
    persistSettingsDebounced();
    showToast("Captions reset to style's own.");
  });
  $("capFontUploadInput").addEventListener("change", async () => {
    const f = $("capFontUploadInput").files?.[0];
    if (!f) return;
    try {
      const fd = new FormData();
      fd.append("file", f, f.name);
      const res = await api("/api/fonts/upload", { method: "POST", body: fd });
      STATE.settings = res.settings;
      renderCaptionsView();
      showToast(`Custom font "${res.font_name}" saved!`);
    } catch (e) { showToast(e.message); }
    $("capFontUploadInput").value = "";
  });

  // ===== WATERMARK VIEW =====
  function renderWatermarkView() {
    const wm = STATE.settings?.watermark || {};
    $("wmEnabledChk").checked = !!wm.enabled;
    $("wmTextInput").value = wm.text || "";
    $("wmOpacitySlider").value = String(wm.opacity || 55);
    $("wmOpacityVal").textContent = `${wm.opacity || 55}%`;
    $("wmSizeSlider").value = String(wm.size || 28);
    $("wmSizeVal").textContent = `${wm.size || 28} px`;
    document.querySelectorAll("#wmPosGroup .seg-btn").forEach((b) => b.classList.toggle("active", b.dataset.pos === (wm.position || "bottom_right")));
    updateWatermarkPreview();
  }

  function updateWatermarkPreview() {
    const wm = STATE.settings?.watermark || {};
    const tag = $("wmPreviewTag");
    tag.style.display = wm.enabled ? "block" : "none";
    tag.textContent = wm.text || "@yourchannel";
    tag.style.opacity = String((wm.opacity || 55) / 100);
    tag.style.fontSize = `${Math.max(11, Math.round((wm.size || 28) * 0.55))}px`;
    tag.className = `wm-preview-tag pos-${wm.position || "bottom_right"}`;
  }

  $("wmEnabledChk").addEventListener("change", () => { STATE.settings.watermark.enabled = $("wmEnabledChk").checked; updateWatermarkPreview(); persistSettingsDebounced(); });
  $("wmTextInput").addEventListener("input", () => { STATE.settings.watermark.text = $("wmTextInput").value; updateWatermarkPreview(); persistSettingsDebounced(); });
  $("wmOpacitySlider").addEventListener("input", () => { const v = Number($("wmOpacitySlider").value); STATE.settings.watermark.opacity = v; $("wmOpacityVal").textContent = `${v}%`; updateWatermarkPreview(); persistSettingsDebounced(); });
  $("wmSizeSlider").addEventListener("input", () => { const v = Number($("wmSizeSlider").value); STATE.settings.watermark.size = v; $("wmSizeVal").textContent = `${v} px`; updateWatermarkPreview(); persistSettingsDebounced(); });
  document.querySelectorAll("#wmPosGroup .seg-btn").forEach((b) => {
    b.addEventListener("click", () => {
      STATE.settings.watermark.position = b.dataset.pos;
      renderWatermarkView();
      persistSettingsDebounced();
    });
  });

  // ===== VOICE GRID BUILDER (SHARED BY SETTINGS & NEW SHORT STEP 3) =====
  function getVoicesForProvider(provider) {
    const base = STATE.voices.filter((v) => v.provider === provider);
    if (provider === "elevenlabs" && STATE.elevenExtraVoices.length) {
      return [
        ...STATE.elevenExtraVoices.map((ev) => ({
          id: `el-id:${ev.voice_id}`,
          name: ev.name,
          tone: ev.tone || "My ElevenLabs Voice",
          gender: ev.gender || "male",
          provider: "elevenlabs",
        })),
        ...base,
      ];
    }
    return base;
  }

  function renderVoiceCards(containerEl, provider, selectedId, lang, onSelect) {
    const items = getVoicesForProvider(provider);
    containerEl.innerHTML = "";
    items.forEach((v) => {
      const card = document.createElement("div");
      card.className = "voice-card" + (v.id === selectedId ? " active" : "");
      card.innerHTML = `
        <div class="vc-meta">
          <strong>${esc(v.name)}</strong>
          <span>${esc(v.tone)} · ${esc(v.gender)}</span>
        </div>
        ${v.provider !== "own" ? `<button type="button" class="vc-sample-btn" title="Audition voice">▶</button>` : ""}
      `;
      card.addEventListener("click", (ev) => {
        if (ev.target.closest(".vc-sample-btn")) return;
        onSelect(v);
      });
      const sb = card.querySelector(".vc-sample-btn");
      if (sb) {
        sb.addEventListener("click", (ev) => {
          ev.stopPropagation();
          auditionVoice(v.id, lang, sb);
        });
      }
      containerEl.appendChild(card);
    });
  }

  // ===== SETTINGS VIEW =====
  function renderSettingsView() {
    const s = STATE.settings || {};
    $("setGeminiKey").value = s.gemini_api_key || "";
    $("setElevenKey").value = s.elevenlabs_api_key || "";
    $("setElevenVoiceId").value = s.elevenlabs_voice_id || "";
    $("setDefaultLang").value = s.default_language || "tl";
    $("setDefaultFormat").value = s.default_format || "9:16";
    $("setResolution").value = s.resolution || "1080p";

    const activeV = STATE.voices.find((v) => v.id === s.default_voice);
    $("settingsActiveVoiceBadge").textContent = activeV ? activeV.label : (s.default_voice || "Free built-in");

    document.querySelectorAll("#settingsVoiceTabs .vp-tab").forEach((t) => {
      t.classList.toggle("active", t.dataset.provider === STATE.settingsVoiceTab);
    });
    renderVoiceCards($("settingsVoiceGrid"), STATE.settingsVoiceTab, s.default_voice, s.default_language, async (v) => {
      STATE.settings = await api("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ default_voice: v.id }),
      });
      WIZ.voice = v.id;
      renderSettingsView();
      showToast(`Default voice set to ${v.name}`);
    });
  }

  document.querySelectorAll("#settingsVoiceTabs .vp-tab").forEach((t) => {
    t.addEventListener("click", () => {
      STATE.settingsVoiceTab = t.dataset.provider;
      renderSettingsView();
    });
  });

  $("saveSettingsBtn").addEventListener("click", async () => {
    try {
      STATE.settings = await api("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gemini_api_key: $("setGeminiKey").value.trim(),
          elevenlabs_api_key: $("setElevenKey").value.trim(),
          elevenlabs_voice_id: $("setElevenVoiceId").value.trim(),
          default_language: $("setDefaultLang").value,
          default_format: $("setDefaultFormat").value,
          resolution: $("setResolution").value,
        }),
      });
      refreshDiagnostics().catch(() => {});
      showToast("Settings saved!");
    } catch (e) { showToast(e.message); }
  });

  async function refreshDiagnostics() {
    try {
      const d = await api("/api/diagnostics");
      if ($("setDiagHw")) {
        $("setDiagHw").textContent = d.hw_encoder?.label || "CPU libx264";
        $("setDiagAi").textContent = d.ai_director_ready ? "Gemini AI Director Active" : "Offline Studio Director (add Gemini key for AI)";
        $("setDiagCache").textContent = `${d.cache?.cached_scenes || 0} scenes · ${d.cache?.cached_tts_segments || 0} voices (${d.cache?.total_mb || 0} MB)`;
      }
      if ($("sbEngineSubtext") && d.hw_encoder) {
        $("sbEngineSubtext").textContent = d.hw_encoder.hardware ? `3D + GPU (${d.hw_encoder.encoder})` : "Local 3D • 30fps";
      }
    } catch (_) {}
  }

  if ($("refreshDiagBtn")) {
    $("refreshDiagBtn").addEventListener("click", async () => {
      await refreshDiagnostics();
      showToast("Diagnostics refreshed.");
    });
  }
  if ($("clearCacheBtn")) {
    $("clearCacheBtn").addEventListener("click", async () => {
      $("clearCacheBtn").disabled = true;
      try {
        await api("/api/cache/clear", { method: "POST" });
        await refreshDiagnostics();
        showToast("Smart Render & Voice caches cleared.");
      } catch (e) { showToast(e.message); }
      finally { $("clearCacheBtn").disabled = false; }
    });
  }

  $("fetchElevenVoicesBtn").addEventListener("click", async () => {
    const key = $("setElevenKey").value.trim();
    if (!key) { showToast("Enter your ElevenLabs API key first."); return; }
    $("fetchElevenVoicesBtn").disabled = true;
    try {
      const res = await api("/api/voices/elevenlabs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ api_key: key }),
      });
      STATE.elevenExtraVoices = res.voices || [];
      STATE.settingsVoiceTab = "elevenlabs";
      renderSettingsView();
      showToast(`Loaded ${STATE.elevenExtraVoices.length} voices from your ElevenLabs account!`);
    } catch (e) { showToast(e.message); }
    finally { $("fetchElevenVoicesBtn").disabled = false; }
  });

  // ===== + NEW SHORT 3-STEP WIZARD =====
  function openNewShortModal(overrideStyle) {
    WIZ.step = 1;
    WIZ.series = "single";
    WIZ.seriesParentSlug = "";
    WIZ.seriesPartNum = 2;
    WIZ.style = overrideStyle || STATE.settings?.default_style || "cinematic_blocks";
    WIZ.format = STATE.settings?.default_format || "9:16";
    WIZ.voice = STATE.settings?.default_voice || "creatory-free-tl-male";
    WIZ.leadCharId = "";
    WIZ.startMode = "make_story";
    WIZ.draftStory = null;
    WIZ.customAudioPath = "";
    $("wizTitleInput").value = "";
    $("wizTopicInput").value = "";
    $("wizWhatInput").value = "";
    $("wizScriptTextarea").value = "";
    $("wizAudioScriptInput").value = "";
    $("wizWrittenPreview").classList.add("hidden");
    $("wizLangSelect").value = STATE.settings?.default_language || "tl";
    $("wizScriptLangSelect").value = STATE.settings?.default_language || "tl";
    $("wizAudioLangSelect").value = STATE.settings?.default_language || "tl";
    $("wizStylePickerDrawer").classList.add("hidden");
    $("wizCharPickerDrawer").classList.add("hidden");
    syncWizardUI();
    $("newShortModal").classList.remove("hidden");
  }

  function syncWizardUI() {
    // Steps visibility
    [1, 2, 3].forEach((n) => {
      $(`wizStep${n}`).classList.toggle("active", WIZ.step === n);
    });
    document.querySelectorAll(".wiz-pill").forEach((p) => {
      p.classList.toggle("active", Number(p.dataset.step) === WIZ.step);
    });
    $("wizBackBtn").classList.toggle("hidden", WIZ.step === 1);
    $("wizNextBtn").classList.toggle("hidden", WIZ.step === 3);
    $("wizOpenEditorBtn").classList.toggle("hidden", WIZ.step !== 3);
    $("wizCreateExportBtn").classList.toggle("hidden", WIZ.step !== 3);

    // Step 1 cards
    const st = styleById(WIZ.style);
    $("wizStyleThumb").src = st.thumb_main;
    $("wizStyleName").textContent = st.name;
    $("wizStyleDesc").textContent = st.description;

    const ch = STATE.characters.find((c) => c.id === WIZ.leadCharId);
    if (ch) {
      $("wizCharThumb").innerHTML = `<img src="${esc(ch.image_url)}" style="width:100%;height:100%;object-fit:cover;border-radius:8px;" />`;
      $("wizCharName").textContent = ch.name;
      $("wizCharDesc").textContent = `Custom character (${styleById(ch.style).name})`;
    } else {
      $("wizCharThumb").textContent = "✦";
      $("wizCharName").textContent = "Studio designs the lead";
      $("wizCharDesc").textContent = "A new lead made for this story only, dressed for its world.";
    }

    document.querySelectorAll("#wizKindSeries .seg-btn").forEach((b) => b.classList.toggle("active", b.dataset.series === WIZ.series));
    const spBox = $("wizSeriesPickerBox");
    if (spBox) {
      spBox.classList.toggle("hidden", WIZ.series !== "series");
      if (WIZ.series === "series") {
        const sel = $("wizSeriesParentSelect");
        if (STATE.projects.length) {
          sel.innerHTML = STATE.projects.map((p) => `<option value="${esc(p.slug)}">${esc(p.title)} (${esc(p.style_name)})</option>`).join("");
          if (WIZ.seriesParentSlug && [...sel.options].some((o) => o.value === WIZ.seriesParentSlug)) {
            sel.value = WIZ.seriesParentSlug;
          } else {
            WIZ.seriesParentSlug = STATE.projects[0].slug;
            sel.value = WIZ.seriesParentSlug;
          }
        } else {
          sel.innerHTML = `<option value="">New series (no prior projects yet)</option>`;
          WIZ.seriesParentSlug = "";
        }
        $("wizSeriesPartNum").value = String(WIZ.seriesPartNum || 2);
      }
    }

    document.querySelectorAll("#wizStartModes .start-mode-card").forEach((c) => c.classList.toggle("active", c.dataset.mode === WIZ.startMode));
    document.querySelectorAll("#wizFormatGroup .seg-btn").forEach((b) => b.classList.toggle("active", b.dataset.format === WIZ.format));

    // Step 2 mode panes
    $("wizModeMakeStory").classList.toggle("hidden", WIZ.startMode !== "make_story");
    $("wizModeHaveScript").classList.toggle("hidden", WIZ.startMode !== "have_script");
    $("wizModeOwnAudio").classList.toggle("hidden", WIZ.startMode !== "own_audio");

    // Step 3 voices & summary
    if (WIZ.step === 3) {
      const lang = WIZ.startMode === "have_script" ? $("wizScriptLangSelect").value : (WIZ.startMode === "own_audio" ? $("wizAudioLangSelect").value : $("wizLangSelect").value);
      const vObj = STATE.voices.find((v) => v.id === WIZ.voice);
      $("wizSelectedVoiceChip").textContent = vObj ? vObj.label : WIZ.voice;
      document.querySelectorAll("#wizVoiceTabs .vp-tab").forEach((t) => t.classList.toggle("active", t.dataset.provider === WIZ.voiceTab));
      renderVoiceCards($("wizVoiceGrid"), WIZ.voiceTab, WIZ.voice, lang, (v) => {
        WIZ.voice = v.id;
        syncWizardUI();
      });
      $("wizSummaryLines").innerHTML = `
        <div>Style: <strong>${esc(st.name)}</strong> · Format: <strong>${esc(WIZ.format)}</strong></div>
        <div>Length: <strong>${Math.round(WIZ.duration / 60 * 10) / 10} min</strong> · Language: <strong>${lang === "en" ? "English" : "Tagalog"}</strong></div>
        <div>Voice: <strong>${esc(vObj ? vObj.name : WIZ.voice)}</strong> (${WIZ.voiceSpeed}×)</div>
      `;
    }
  }

  $("sidebarNewShortBtn").addEventListener("click", () => openNewShortModal());
  $("heroNewShortBtn").addEventListener("click", () => openNewShortModal());
  $("editorEmptyNewBtn").addEventListener("click", () => openNewShortModal());
  $("closeNewShortBtn").addEventListener("click", () => $("newShortModal").classList.add("hidden"));

  $("wizToggleStylePickerBtn").addEventListener("click", () => {
    const dr = $("wizStylePickerDrawer");
    dr.classList.toggle("hidden");
    dr.innerHTML = "";
    STATE.styles.forEach((st) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "mini-pick-item" + (WIZ.style === st.id ? " active" : "");
      b.textContent = st.name;
      b.addEventListener("click", () => { WIZ.style = st.id; dr.classList.add("hidden"); syncWizardUI(); });
      dr.appendChild(b);
    });
  });

  $("wizToggleCharPickerBtn").addEventListener("click", () => {
    const dr = $("wizCharPickerDrawer");
    dr.classList.toggle("hidden");
    dr.innerHTML = "";
    const opts = [{ id: "", name: "Studio designs lead" }, ...STATE.characters];
    opts.forEach((c) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "mini-pick-item" + (WIZ.leadCharId === c.id ? " active" : "");
      b.textContent = c.name;
      b.addEventListener("click", () => { WIZ.leadCharId = c.id; dr.classList.add("hidden"); syncWizardUI(); });
      dr.appendChild(b);
    });
  });

  document.querySelectorAll("#wizKindSeries .seg-btn").forEach((b) => {
    b.addEventListener("click", () => {
      const target = b.dataset.series;
      const alreadySingle = WIZ.series === "single" && target === "single";
      WIZ.series = target;
      if (target === "series" && STATE.projects.length) {
        const parent = STATE.projects.find((p) => p.slug === WIZ.seriesParentSlug) || STATE.projects[0];
        WIZ.seriesParentSlug = parent.slug;
        WIZ.style = parent.visual_style || WIZ.style;
        if (!$("wizTitleInput").value.trim()) {
          $("wizTitleInput").value = `${parent.title} — Part ${WIZ.seriesPartNum}`;
        }
      } else if (target === "single") {
        WIZ.seriesParentSlug = "";
        if (alreadySingle) {
          WIZ.step = 2;
        }
      }
      syncWizardUI();
      if (WIZ.step === 2) {
        const focusEl = WIZ.startMode === "have_script" ? $("wizScriptTextarea") : $("wizTopicInput");
        if (focusEl) focusEl.focus();
      }
    });
  });

  $("wizSeriesParentSelect").addEventListener("change", () => {
    WIZ.seriesParentSlug = $("wizSeriesParentSelect").value;
    const parent = STATE.projects.find((p) => p.slug === WIZ.seriesParentSlug);
    if (parent) {
      WIZ.style = parent.visual_style || WIZ.style;
      $("wizTitleInput").value = `${parent.title} — Part ${WIZ.seriesPartNum}`;
      syncWizardUI();
    }
  });
  $("wizSeriesPartNum").addEventListener("input", () => {
    WIZ.seriesPartNum = Math.max(2, Number($("wizSeriesPartNum").value) || 2);
    const parent = STATE.projects.find((p) => p.slug === WIZ.seriesParentSlug);
    if (parent) $("wizTitleInput").value = `${parent.title} — Part ${WIZ.seriesPartNum}`;
  });

  document.querySelectorAll(".wiz-pill").forEach((pill) => {
    pill.addEventListener("click", () => {
      const targetStep = Number(pill.dataset.step);
      if (targetStep === 3 && WIZ.step < 3) {
        if (WIZ.startMode === "make_story" && !$("wizTopicInput").value.trim() && !$("wizWhatInput").value.trim()) {
          showToast("Type a topic in Step 2 first.");
          WIZ.step = 2;
          syncWizardUI();
          return;
        }
      }
      WIZ.step = targetStep;
      syncWizardUI();
    });
  });

  document.querySelectorAll("#wizStartModes .start-mode-card").forEach((c) => {
    c.addEventListener("click", () => { WIZ.startMode = c.dataset.mode; syncWizardUI(); });
    c.addEventListener("dblclick", () => { WIZ.startMode = c.dataset.mode; WIZ.step = 2; syncWizardUI(); });
  });
  document.querySelectorAll("#wizFormatGroup .seg-btn").forEach((b) => {
    b.addEventListener("click", () => { WIZ.format = b.dataset.format; syncWizardUI(); });
  });
  document.querySelectorAll("#wizStoryKindGroup .seg-btn").forEach((b) => {
    b.addEventListener("click", () => {
      WIZ.storyKind = b.dataset.kind;
      document.querySelectorAll("#wizStoryKindGroup .seg-btn").forEach((x) => x.classList.toggle("active", x === b));
    });
  });
  document.querySelectorAll("#wizDurGroup .seg-btn").forEach((b) => {
    b.addEventListener("click", () => {
      WIZ.duration = Number(b.dataset.dur);
      document.querySelectorAll("#wizDurGroup .seg-btn").forEach((x) => x.classList.toggle("active", x === b));
    });
  });
  document.querySelectorAll("#wizVoiceTabs .vp-tab").forEach((t) => {
    t.addEventListener("click", () => { WIZ.voiceTab = t.dataset.provider; syncWizardUI(); });
  });
  document.querySelectorAll("#wizSpeedGroup .seg-btn").forEach((b) => {
    b.addEventListener("click", () => {
      WIZ.voiceSpeed = Number(b.dataset.speed);
      document.querySelectorAll("#wizSpeedGroup .seg-btn").forEach((x) => x.classList.toggle("active", x === b));
      syncWizardUI();
    });
  });
  $("wizTrimPausesChk").addEventListener("change", () => { WIZ.trimPauses = $("wizTrimPausesChk").checked; });

  // Wizard audio upload & mic recording
  $("wizAudioUploadInput").addEventListener("change", async () => {
    const f = $("wizAudioUploadInput").files?.[0];
    if (!f) return;
    $("wizAudioStatus").textContent = "Uploading audio...";
    try {
      const fd = new FormData();
      fd.append("file", f, f.name);
      fd.append("label", "own_voice");
      const info = await api("/api/voice/upload", { method: "POST", body: fd });
      WIZ.customAudioPath = info.audio_path;
      WIZ.voice = "creatory-own-audio";
      $("wizAudioStatus").textContent = `✓ ${f.name} (${info.duration_formatted})`;
      $("wizAudioPlayer").src = info.audio_url;
      $("wizAudioPlayer").classList.remove("hidden");
      showToast("Audio uploaded & ready!");
    } catch (e) { $("wizAudioStatus").textContent = e.message; }
  });

  $("wizRecordMicBtn").addEventListener("click", async () => {
    const btn = $("wizRecordMicBtn");
    if (activeRecorder && activeRecorder.state === "recording") {
      activeRecorder.stop();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) { showToast("Mic access unavailable — use Upload audio."); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks = [];
      const rec = new MediaRecorder(stream);
      activeRecorder = rec;
      btn.textContent = "⏹ Stop recording";
      rec.ondataavailable = (ev) => { if (ev.data.size > 0) chunks.push(ev.data); };
      rec.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        activeRecorder = null;
        btn.textContent = "⏺ Record mic";
        const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
        const fd = new FormData();
        fd.append("file", blob, "mic_recording.webm");
        fd.append("label", "mic_voice");
        const info = await api("/api/voice/upload", { method: "POST", body: fd });
        WIZ.customAudioPath = info.audio_path;
        WIZ.voice = "creatory-own-audio";
        $("wizAudioStatus").textContent = `✓ Mic recording (${info.duration_formatted})`;
        $("wizAudioPlayer").src = info.audio_url;
        $("wizAudioPlayer").classList.remove("hidden");
        showToast("Mic recording saved!");
      };
      rec.start();
    } catch (e) { showToast(e.message); }
  });

  // Write Story button in Step 2
  function wizardDraftKey() {
    const lang = WIZ.startMode === "have_script" ? $("wizScriptLangSelect").value : (WIZ.startMode === "own_audio" ? $("wizAudioLangSelect").value : $("wizLangSelect").value);
    return [WIZ.startMode, $("wizTopicInput").value.trim(), $("wizWhatInput").value.trim(), WIZ.storyKind, lang, WIZ.duration].join("||");
  }

  async function buildWizardStoryboard(saveProject) {
    const lang = WIZ.startMode === "have_script" ? $("wizScriptLangSelect").value : (WIZ.startMode === "own_audio" ? $("wizAudioLangSelect").value : $("wizLangSelect").value);
    const useDraft = saveProject && WIZ.startMode === "make_story" && WIZ.draftStory && WIZ.draftKey === wizardDraftKey();
    const payload = {
      start_mode: WIZ.startMode,
      title: $("wizTitleInput").value.trim() || null,
      topic: $("wizTopicInput").value.trim(),
      what_you_want: $("wizWhatInput").value.trim(),
      script_text: WIZ.startMode === "have_script" ? $("wizScriptTextarea").value.trim() : $("wizAudioScriptInput").value.trim(),
      story_kind: WIZ.storyKind,
      language: lang,
      duration: WIZ.duration,
      visual_style: WIZ.style,
      aspect_format: WIZ.format,
      voice: WIZ.voice,
      voice_speed: WIZ.voiceSpeed,
      trim_pauses: WIZ.trimPauses,
      custom_voice_audio: WIZ.customAudioPath || null,
      custom_lead_id: WIZ.leadCharId || null,
      draft_story: useDraft ? WIZ.draftStory : null,
      save_project: saveProject,
    };
    return await api("/api/storyboard/create", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  }

  $("wizWriteStoryBtn").addEventListener("click", async () => {
    if (!$("wizTopicInput").value.trim() && !$("wizWhatInput").value.trim()) {
      showToast("Enter a Topic or story idea first.");
      return;
    }
    $("wizWriteStoryBtn").disabled = true;
    $("wizWriteStoryBtn").textContent = "Writing...";
    try {
      const res = await buildWizardStoryboard(false);
      WIZ.draftStory = res.story;
      WIZ.draftKey = wizardDraftKey();
      if (!$("wizTitleInput").value.trim()) $("wizTitleInput").value = res.story.title;
      const lines = res.story.scenes.map((sc, i) => `${i + 1}. ${sc.narration}`).join("\n\n");
      $("wizWrittenPreview").textContent = lines;
      $("wizWrittenPreview").classList.remove("hidden");
      showToast(`Wrote ${res.story.scenes.length} shots based on your brief!`);
    } catch (e) { showToast(e.message); }
    finally { $("wizWriteStoryBtn").disabled = false; $("wizWriteStoryBtn").textContent = "✦ Write the story"; }
  });

  $("wizNextBtn").addEventListener("click", () => {
    if (WIZ.step === 2) {
      if (WIZ.startMode === "make_story" && !$("wizTopicInput").value.trim() && !$("wizWhatInput").value.trim()) {
        showToast("Type a topic first to continue.");
        return;
      }
      if (WIZ.startMode === "have_script" && $("wizScriptTextarea").value.trim().length < 10) {
        showToast("Paste your script first.");
        return;
      }
      if (WIZ.startMode === "own_audio" && !WIZ.customAudioPath) {
        showToast("Upload or record your audio first.");
        return;
      }
    }
    WIZ.step = Math.min(3, WIZ.step + 1);
    syncWizardUI();
  });

  $("wizBackBtn").addEventListener("click", () => {
    WIZ.step = Math.max(1, WIZ.step - 1);
    syncWizardUI();
  });

  async function finalizeWizard(autoExport) {
    $("wizOpenEditorBtn").disabled = true;
    $("wizCreateExportBtn").disabled = true;
    try {
      const res = await buildWizardStoryboard(true);
      $("newShortModal").classList.add("hidden");
      await refreshBootstrap();
      STATE.activeProject = res.story;
      STATE.activeProjectSummary = res.summary;
      STATE.activeShotIdx = 0;
      STATE.editorMode = "live3d";
      switchView("editor");
      renderEditor();
      if (autoExport) {
        startProjectExport();
      } else {
        showToast(`Opened "${res.story.title}" in Editor!`);
      }
    } catch (e) { showToast(e.message); }
    finally {
      $("wizOpenEditorBtn").disabled = false;
      $("wizCreateExportBtn").disabled = false;
    }
  }

  $("wizOpenEditorBtn").addEventListener("click", () => finalizeWizard(false));
  $("wizCreateExportBtn").addEventListener("click", () => finalizeWizard(true));

  // ===== EDITOR VIEW =====
  async function openProjectInEditor(slug) {
    try {
      const res = await api(`/api/projects/${encodeURIComponent(slug)}`);
      STATE.activeProject = res.story;
      STATE.activeProjectSummary = res.summary;
      STATE.activeShotIdx = 0;
      STATE.editorMode = res.summary?.exported ? "mp4" : "live3d";
      switchView("editor");
      renderEditor();
    } catch (e) { showToast(e.message); }
  }

  function setEditorMode(mode) {
    STATE.editorMode = mode;
    $("edModeLiveBtn").classList.toggle("active", mode === "live3d");
    $("edModeMp4Btn").classList.toggle("active", mode === "mp4");
    const vid = $("editorVideoPlayer");
    const fr = $("editorLive3d");
    if (mode === "mp4" && STATE.activeProjectSummary?.video_url) {
      fr.classList.add("hidden");
      vid.classList.remove("hidden");
      if (vid.src !== location.origin + STATE.activeProjectSummary.video_url) {
        vid.src = STATE.activeProjectSummary.video_url;
      }
    } else {
      vid.pause();
      vid.classList.add("hidden");
      fr.classList.remove("hidden");
      renderLive3dShot(STATE.activeShotIdx);
    }
  }

  $("edModeLiveBtn").addEventListener("click", () => setEditorMode("live3d"));
  $("edModeMp4Btn").addEventListener("click", () => {
    if (!STATE.activeProjectSummary?.video_url) {
      showToast("Build & Export first to play the final MP4 (showing Live 3D preview now).");
      return;
    }
    setEditorMode("mp4");
  });

  function renderLive3dShot(idx, fracOverride) {
    const st = STATE.activeProject;
    if (!st || !st.scenes || !st.scenes.length) return;
    STATE.activeShotIdx = Math.max(0, Math.min(st.scenes.length - 1, idx || 0));
    const fr = $("editorLive3d");
    const frac = fracOverride !== undefined ? fracOverride : Number($("inspScrubSlider").value) / 100;

    const invoke = () => {
      try {
        if (fr.contentWindow && typeof fr.contentWindow.renderStudioPreviewShot === "function") {
          fr.contentWindow.renderStudioPreviewShot(st, STATE.activeShotIdx, frac);
        }
      } catch (e) { console.warn("Live3D:", e); }
    };
    if (!fr.src || fr.src === "about:blank" || !fr.src.includes("/renderer/scene.html")) {
      STATE.live3dReady = false;
      fr.onload = () => { STATE.live3dReady = true; invoke(); };
      fr.src = "/renderer/scene.html?preview=1";
    } else if (STATE.live3dReady) {
      invoke();
    }
  }

  function renderEditor() {
    const st = STATE.activeProject;
    const sum = STATE.activeProjectSummary;
    $("editorEmptyState").classList.toggle("hidden", !!st);
    $("editorWorkspace").classList.toggle("hidden", !st);
    if (!st) {
      $("editorProjectTitle").textContent = "No project open";
      $("editorStyleBadge").textContent = "—";
      $("editorDownloadMp4Btn").classList.add("hidden");
      $("editorDownloadSrtBtn").classList.add("hidden");
      return;
    }

    $("editorProjectTitle").textContent = st.title;
    $("editorStyleBadge").textContent = styleById(st.visual_style).name;
    $("editorShotsCount").textContent = String(st.scenes.length);

    // Stage aspect ratio
    const frame = $("editorStageFrame");
    frame.classList.remove("fmt-3-4", "fmt-16-9");
    if (st.aspect_format === "3:4") frame.classList.add("fmt-3-4");
    else if (st.aspect_format === "16:9") frame.classList.add("fmt-16-9");

    // Export download buttons
    if (sum?.download_url) {
      $("editorDownloadMp4Btn").href = sum.download_url;
      $("editorDownloadMp4Btn").classList.remove("hidden");
    } else {
      $("editorDownloadMp4Btn").classList.add("hidden");
    }
    if (sum?.srt_url) {
      $("editorDownloadSrtBtn").href = sum.srt_url;
      $("editorDownloadSrtBtn").classList.remove("hidden");
    } else {
      $("editorDownloadSrtBtn").classList.add("hidden");
    }

    // Pipeline status checklist
    const isExp = !!sum?.exported;
    $("pipelineProgressFrac").textContent = isExp ? "8/8" : "4/8";
    document.querySelectorAll("#pipelineChecklist .pipe-row").forEach((r) => {
      const n = Number(r.dataset.pstep);
      const done = isExp ? true : (n === 1 || n === 4 || n === 9);
      r.classList.toggle("done", done);
      r.querySelector(".pipe-dot").textContent = done ? "✓" : "○";
    });

    // Shots list & Timeline lanes
    const totalDur = st.scenes.reduce((acc, sc) => acc + Number(sc.duration || 6), 0);
    const totalWords = st.scenes.reduce((acc, sc) => acc + (sc.narration || "").split(/\s+/).filter(Boolean).length, 0);
    $("tlWordsCount").textContent = `${totalWords} words`;
    $("tlMusicDbSlider").value = String(st.music_db ?? 0);
    $("tlMusicDbVal").textContent = `${st.music_db ?? 0} dB`;

    const shotsEl = $("editorShotsList");
    const laneShots = $("tlLaneShots");
    const laneCaps = $("tlLaneCaps");
    const laneMusic = $("tlLaneMusic");
    const laneSfx = $("tlLaneSfx");
    shotsEl.innerHTML = "";
    laneShots.innerHTML = "";
    laneCaps.innerHTML = "";
    laneMusic.innerHTML = "";
    laneSfx.innerHTML = "";

    let cursor = 0;
    st.scenes.forEach((sc, i) => {
      const dur = Number(sc.duration || 6);
      const pct = Math.max(4, (dur / Math.max(1, totalDur)) * 100);
      const startT = cursor;
      cursor += dur;

      // Shot card in left list
      const item = document.createElement("button");
      item.type = "button";
      item.className = "shot-item" + (i === STATE.activeShotIdx ? " active" : "");
      item.innerHTML = `
        <div class="shot-item-title">${i + 1}. ${esc(sc.location)} · ${esc(sc.narration.slice(0, 72))}${sc.narration.length > 72 ? "…" : ""}</div>
        <div class="shot-item-meta mono">${startT.toFixed(1)}s · ${dur.toFixed(1)}s · ${esc(sc.mood)}</div>
      `;
      item.addEventListener("click", () => selectEditorShot(i));
      shotsEl.appendChild(item);

      // Timeline Shots block
      const sSeg = document.createElement("div");
      sSeg.className = "tl-seg tl-seg-shot" + (i === STATE.activeShotIdx ? " active" : "");
      sSeg.style.width = `${pct}%`;
      sSeg.textContent = `#${i + 1}`;
      sSeg.title = `Shot ${i + 1}: ${sc.location}`;
      sSeg.addEventListener("click", () => selectEditorShot(i));
      laneShots.appendChild(sSeg);

      // Captions block
      const cSeg = document.createElement("div");
      cSeg.className = "tl-seg tl-seg-cap";
      cSeg.style.width = `${pct}%`;
      cSeg.textContent = (sc.narration || "").split(" ")[0] || "";
      laneCaps.appendChild(cSeg);

      // Music mood block
      const mSeg = document.createElement("div");
      mSeg.className = "tl-seg tl-seg-music";
      mSeg.style.width = `${pct}%`;
      mSeg.textContent = i % 2 === 0 ? (st.bgm_mood || "curious") : "";
      laneMusic.appendChild(mSeg);

      // SFX block
      const fxSeg = document.createElement("div");
      fxSeg.className = "tl-seg " + ((sc.sfx && sc.sfx.length) ? "tl-seg-sfx" : "");
      fxSeg.style.width = `${pct}%`;
      fxSeg.textContent = (sc.sfx && sc.sfx[0]) ? sc.sfx[0] : "";
      laneSfx.appendChild(fxSeg);
    });

    populateInspectorForShot(STATE.activeShotIdx, totalDur);
    setEditorMode(STATE.editorMode);
  }

  function populateInspectorForShot(idx, totalDur) {
    const st = STATE.activeProject;
    if (!st || !st.scenes[idx]) return;
    const sc = st.scenes[idx];
    let curStart = 0;
    for (let i = 0; i < idx; i++) curStart += Number(st.scenes[i].duration || 6);
    const tot = totalDur || st.scenes.reduce((a, x) => a + Number(x.duration || 6), 0);

    $("trTimeLabel").textContent = `${fmtTimecode(curStart)} / ${fmtTimecode(tot)} · shot ${idx + 1}`;
    $("inspectorShotBadge").textContent = `Shot ${idx + 1}`;
    $("inspShotNum").textContent = String(idx + 1);
    $("scopeShotBtn").textContent = `Shot ${idx + 1}`;
    $("inspNarration").value = sc.narration || "";

    $("inspLocation").innerHTML = LOC_OPTIONS.map((v) => `<option value="${v}">${v}</option>`).join("");
    $("inspLocation").value = sc.location || "main_street";
    $("inspMood").innerHTML = MOOD_OPTIONS.map((v) => `<option value="${v}">${v}</option>`).join("");
    $("inspMood").value = sc.mood || "day";
    $("inspCamera").innerHTML = CAMERA_OPTIONS.map((v) => `<option value="${v}">${v}</option>`).join("");
    $("inspCamera").value = sc.camera?.shot || "wide_establishing";
    $("inspStyle").innerHTML = STATE.styles.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join("");
    $("inspStyle").value = st.visual_style || "cinematic_blocks";

    const leadCharCfg = (st.cast || []).find((c) => c.id === "lead") || (st.cast || [])[0];
    const leadState = (sc.characters || []).find((c) => c.id === (leadCharCfg && leadCharCfg.id)) || (sc.characters || [])[0];
    $("inspSuperpower").innerHTML = SUPERPOWER_OPTIONS.map(([val, lbl]) => `<option value="${val}">${lbl}</option>`).join("");
    $("inspSuperpower").value = (leadState && leadState.power_override) || (leadCharCfg && leadCharCfg.superpower) || "none";
    $("inspAction").innerHTML = ACTION_OPTIONS.map(([val, lbl]) => `<option value="${val}">${lbl}</option>`).join("");
    const curAct = (leadState && leadState.action) || "talk";
    if (![...$("inspAction").options].some((o) => o.value === curAct)) {
      $("inspAction").insertAdjacentHTML("beforeend", `<option value="${esc(curAct)}">${esc(curAct)}</option>`);
    }
    $("inspAction").value = curAct;
    $("inspCapeChk").checked = !!(leadCharCfg && leadCharCfg.cape);

    $("inspVoice").innerHTML = STATE.voices.map((v) => `<option value="${esc(v.id)}">${esc(v.label)}</option>`).join("");
    if ([...$("inspVoice").options].some((o) => o.value === st.voice)) $("inspVoice").value = st.voice;
  }

  function selectEditorShot(idx) {
    const st = STATE.activeProject;
    if (!st) return;
    STATE.activeShotIdx = Math.max(0, Math.min(st.scenes.length - 1, idx));
    document.querySelectorAll(".shot-item").forEach((el, i) => el.classList.toggle("active", i === STATE.activeShotIdx));
    document.querySelectorAll(".tl-seg-shot").forEach((el, i) => el.classList.toggle("active", i === STATE.activeShotIdx));
    populateInspectorForShot(STATE.activeShotIdx);
    if (STATE.editorMode === "mp4" && STATE.activeProjectSummary?.video_url) {
      let cur = 0;
      for (let i = 0; i < STATE.activeShotIdx; i++) cur += Number(st.scenes[i].duration || 6);
      try { $("editorVideoPlayer").currentTime = cur; } catch {}
    } else {
      renderLive3dShot(STATE.activeShotIdx);
    }
  }

  async function saveActiveProjectQuiet() {
    if (!STATE.activeProject) return;
    try {
      const res = await api(`/api/projects/${encodeURIComponent(STATE.activeProject.slug)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(STATE.activeProject),
      });
      STATE.activeProjectSummary = res.summary;
    } catch {}
  }

  // Live inspector field bindings
  $("inspNarration").addEventListener("change", () => {
    if (!STATE.activeProject) return;
    STATE.activeProject.scenes[STATE.activeShotIdx].narration = $("inspNarration").value.trim() || "...";
    renderEditor();
    saveActiveProjectQuiet();
  });
  $("inspLocation").addEventListener("change", () => {
    if (!STATE.activeProject) return;
    STATE.activeProject.scenes[STATE.activeShotIdx].location = $("inspLocation").value;
    renderLive3dShot(STATE.activeShotIdx);
    saveActiveProjectQuiet();
  });
  $("inspMood").addEventListener("change", () => {
    if (!STATE.activeProject) return;
    STATE.activeProject.scenes[STATE.activeShotIdx].mood = $("inspMood").value;
    renderLive3dShot(STATE.activeShotIdx);
    saveActiveProjectQuiet();
  });
  $("inspCamera").addEventListener("change", () => {
    if (!STATE.activeProject) return;
    STATE.activeProject.scenes[STATE.activeShotIdx].camera.shot = $("inspCamera").value;
    renderLive3dShot(STATE.activeShotIdx);
    saveActiveProjectQuiet();
  });
  $("inspStyle").addEventListener("change", () => {
    if (!STATE.activeProject) return;
    STATE.activeProject.visual_style = $("inspStyle").value;
    $("editorStyleBadge").textContent = styleById(STATE.activeProject.visual_style).name;
    renderLive3dShot(STATE.activeShotIdx);
    saveActiveProjectQuiet();
  });
  $("inspSuperpower").addEventListener("change", () => {
    const st = STATE.activeProject;
    if (!st) return;
    const pw = $("inspSuperpower").value;
    const leadCfg = (st.cast || []).find((c) => c.id === "lead") || (st.cast || [])[0];
    if (leadCfg) {
      leadCfg.superpower = pw;
      if (pw !== "none") {
        leadCfg.cape = true;
        $("inspCapeChk").checked = true;
      }
    }
    const sc = st.scenes[STATE.activeShotIdx];
    if (sc && sc.characters && sc.characters[0]) {
      sc.characters[0].power_active = pw !== "none";
      sc.characters[0].power_override = pw === "none" ? null : pw;
    }
    renderLive3dShot(STATE.activeShotIdx);
    saveActiveProjectQuiet();
  });
  $("inspAction").addEventListener("change", () => {
    const st = STATE.activeProject;
    if (!st) return;
    const sc = st.scenes[STATE.activeShotIdx];
    const act = $("inspAction").value;
    if (sc && sc.characters && sc.characters[0]) {
      sc.characters[0].action = act;
      if (["power_charge", "cast_beam", "levitate_cast", "hero_fly", "ground_slam", "sword_slash", "teleport_blink", "summon_shield", "dash_punch_combo", "aerial_clash", "power_throw", "guard_counter", "villain_barrage"].includes(act)) {
        sc.characters[0].power_active = true;
      }
    }
    renderLive3dShot(STATE.activeShotIdx);
    saveActiveProjectQuiet();
  });
  $("inspCapeChk").addEventListener("change", () => {
    const st = STATE.activeProject;
    if (!st) return;
    const on = $("inspCapeChk").checked;
    const leadCfg = (st.cast || []).find((c) => c.id === "lead") || (st.cast || [])[0];
    if (leadCfg) leadCfg.cape = on;
    const sc = st.scenes[STATE.activeShotIdx];
    if (sc && sc.characters && sc.characters[0]) sc.characters[0].power_active = on;
    renderLive3dShot(STATE.activeShotIdx);
    saveActiveProjectQuiet();
  });
  $("inspVoice").addEventListener("change", () => {
    if (!STATE.activeProject) return;
    STATE.activeProject.voice = $("inspVoice").value;
    saveActiveProjectQuiet();
  });
  $("inspSampleVoiceBtn").addEventListener("click", () => {
    auditionVoice($("inspVoice").value, STATE.activeProject?.language || "tl", $("inspSampleVoiceBtn"));
  });
  $("inspScrubSlider").addEventListener("input", () => {
    if (STATE.editorMode !== "live3d") setEditorMode("live3d");
    renderLive3dShot(STATE.activeShotIdx, Number($("inspScrubSlider").value) / 100);
  });
  $("tlMusicDbSlider").addEventListener("input", () => {
    const v = Number($("tlMusicDbSlider").value);
    $("tlMusicDbVal").textContent = `${v} dB`;
    if (STATE.activeProject) {
      STATE.activeProject.music_db = v;
      saveActiveProjectQuiet();
    }
  });

  // Transport controls
  $("trFirstBtn").addEventListener("click", () => selectEditorShot(0));
  $("trPrevBtn").addEventListener("click", () => selectEditorShot(STATE.activeShotIdx - 1));
  $("trNextBtn").addEventListener("click", () => selectEditorShot(STATE.activeShotIdx + 1));
  $("trLastBtn").addEventListener("click", () => selectEditorShot((STATE.activeProject?.scenes.length || 1) - 1));
  $("trPlayBtn").addEventListener("click", () => {
    if (STATE.editorMode === "mp4" && STATE.activeProjectSummary?.video_url) {
      const v = $("editorVideoPlayer");
      if (v.paused) v.play(); else v.pause();
    } else {
      selectEditorShot((STATE.activeShotIdx + 1) % (STATE.activeProject?.scenes.length || 1));
    }
  });

  // Scope toggle & Apply Change
  document.querySelectorAll(".scope-pill").forEach((p) => {
    p.addEventListener("click", () => {
      STATE.applyScope = p.dataset.scope;
      document.querySelectorAll(".scope-pill").forEach((x) => x.classList.toggle("active", x === p));
    });
  });

  $("applyChangeBtn").addEventListener("click", async () => {
    if (!STATE.activeProject) return;
    const instr = $("applyChangeInput").value.trim();
    if (!instr) { showToast("Describe a change to apply."); return; }
    $("applyChangeBtn").disabled = true;
    try {
      const res = await api(`/api/projects/${encodeURIComponent(STATE.activeProject.slug)}/apply_edit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scope: STATE.applyScope,
          shot_index: STATE.activeShotIdx,
          instruction: instr,
          story_data: STATE.activeProject,
        }),
      });
      STATE.activeProject = res.story;
      STATE.activeProjectSummary = res.summary;
      $("applyChangeInput").value = "";
      renderEditor();
      $("editorLogFeed").insertAdjacentHTML("afterbegin", `<div class="log-item"><span class="dot-ok"></span> Applied: ${esc(res.applied)}</div>`);
      showToast(`Applied: ${res.applied}`);
    } catch (e) { showToast(e.message); }
    finally { $("applyChangeBtn").disabled = false; }
  });

  // Pipeline buttons (Open Script, Thumbnail, Post details, Build/Export)
  function openInfoModal(title, htmlContent, copyText) {
    $("infoModalTitle").textContent = title;
    $("infoModalBody").innerHTML = htmlContent;
    const act = $("infoModalActionBtn");
    if (copyText) {
      act.classList.remove("hidden");
      act.onclick = () => { navigator.clipboard.writeText(copyText); showToast("Copied to clipboard!"); };
    } else {
      act.classList.add("hidden");
    }
    $("infoModal").classList.remove("hidden");
  }
  $("closeInfoModalBtn").addEventListener("click", () => $("infoModal").classList.add("hidden"));
  $("infoModalOkBtn").addEventListener("click", () => $("infoModal").classList.add("hidden"));

  document.querySelectorAll("#pipelineChecklist .pipe-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const st = STATE.activeProject;
      if (!st) return;
      const act = btn.dataset.paction;
      if (act === "script") {
        const text = st.scenes.map((sc, i) => `Shot ${i + 1} (${sc.location}):\n${sc.narration}`).join("\n\n");
        openInfoModal("Script", esc(text), text);
      } else if (act === "post") {
        const post = `${st.title}\n\n${st.post_caption || ""}`;
        openInfoModal("Post details", esc(post), post);
      } else if (act === "thumb") {
        const tUrl = STATE.activeProjectSummary?.thumbnail_url || styleById(st.visual_style).thumb_main;
        openInfoModal("Thumbnail", `<img src="${esc(tUrl)}" alt="Thumbnail" />`, null);
      } else if (act === "voice") {
        $("inspVoice").focus();
        showToast("Pick any Reelzology voice in the Inspector on the right.");
      } else if (act === "trim" || act === "mix") {
        $("tlMusicDbSlider").focus();
        showToast("Adjust Music dB on the Timeline or re-export to apply Trim & Speed.");
      } else if (act === "render" || act === "export") {
        startProjectExport();
      }
    });
  });

  // ===== EXPORT PIPELINE JOB POLLING =====
  async function startProjectExport() {
    const st = STATE.activeProject;
    if (!st) return;
    $("editorExportBtn").disabled = true;
    $("editorJobBanner").classList.remove("hidden");
    $("edJobStage").textContent = "Starting...";
    $("edJobPct").textContent = "2%";
    $("edJobBar").style.width = "2%";
    try {
      const res = await api("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: st.slug,
          story_data: st,
          voice: st.voice,
          voice_speed: st.voice_speed,
          trim_pauses: st.trim_pauses,
          music_db: st.music_db,
          visual_style: st.visual_style,
        }),
      });
      STATE.activeJobId = res.job_id;
      STATE.activeJob = { job_id: res.job_id, slug: res.slug, title: res.title, status: "running", percent: 2, stage: "1/8 Script written", message: "Starting..." };
      clearInterval(STATE.pollTimer);
      STATE.pollTimer = setInterval(pollActiveJob, 1100);
      renderHome();
      renderProjects();
    } catch (e) {
      $("editorExportBtn").disabled = false;
      showToast(e.message);
    }
  }

  async function pollActiveJob() {
    if (!STATE.activeJobId) return;
    try {
      const job = await api(`/api/jobs/${encodeURIComponent(STATE.activeJobId)}`);
      STATE.activeJob = job;
      if ($("editorJobBanner")) {
        if (job.status === "running") $("editorJobBanner").classList.remove("hidden");
        $("edJobStage").textContent = job.stage;
        $("edJobPct").textContent = `${Math.round(job.percent || 0)}%`;
        $("edJobBar").style.width = `${Math.max(2, job.percent || 0)}%`;
        $("edJobMsg").textContent = job.message || "";
      }
      if (job.status === "running" && (STATE.activeView === "projects" || STATE.activeView === "home")) {
        renderHome();
        renderProjects();
      }

      if (job.status === "completed") {
        clearInterval(STATE.pollTimer);
        STATE.activeJobId = null;
        STATE.activeJob = null;
        $("editorExportBtn").disabled = false;
        await refreshBootstrap();
        await openProjectInEditor(job.slug);
        setEditorMode("mp4");
        showToast("Short exported! MP4, .srt & thumbnail ready.");
      } else if (job.status === "failed") {
        clearInterval(STATE.pollTimer);
        STATE.activeJobId = null;
        STATE.activeJob = null;
        $("editorExportBtn").disabled = false;
        renderHome();
        renderProjects();
        showToast(`Export failed: ${job.error || "unknown error"}`);
      }
    } catch {}
  }

  $("editorExportBtn").addEventListener("click", startProjectExport);

  // ===== BOOTSTRAP =====
  async function refreshBootstrap() {
    const data = await api("/api/bootstrap");
    STATE.settings = data.settings;
    STATE.styles = data.styles || [];
    STATE.captionLooks = data.caption_looks || [];
    STATE.voices = data.voices || [];
    STATE.characters = data.characters || [];
    STATE.projects = data.projects || [];
    if (data.active_job && data.active_job.status === "running") {
      STATE.activeJobId = data.active_job.job_id;
      STATE.activeJob = data.active_job;
      if (!STATE.pollTimer) {
        STATE.pollTimer = setInterval(pollActiveJob, 1100);
      }
      if ($("editorJobBanner")) {
        $("editorJobBanner").classList.remove("hidden");
        $("edJobStage").textContent = data.active_job.stage || "Rendering...";
        $("edJobPct").textContent = `${Math.round(data.active_job.percent || 0)}%`;
        $("edJobBar").style.width = `${Math.max(2, data.active_job.percent || 0)}%`;
        $("edJobMsg").textContent = data.active_job.message || "";
      }
      $("editorExportBtn").disabled = true;
    } else if (!STATE.activeJobId) {
      STATE.activeJob = null;
    }
    renderHome();
    renderProjects();
    renderStylesCatalog();
    renderCharacters();
    renderCaptionsView();
    renderWatermarkView();
    renderSettingsView();
    if ($("sbEngineSubtext") && data.hw_encoder) {
      $("sbEngineSubtext").textContent = data.hw_encoder.hardware ? `3D + GPU (${data.hw_encoder.encoder})` : "Local 3D • 30fps";
    }
    refreshDiagnostics().catch(() => {});
  }

  refreshBootstrap().catch((err) => {
    console.error("Bootstrap error:", err);
    showToast(`Failed loading Studio: ${err.message}`);
  });
})();
