// Roblox-Blender Cinema Stylized 3D Character Rig
// Crisp chamfered blocky proportions, painted 512px clothing textures, minimalist anime-Roblox faces,
// sculpted tousled hair, 3D backpack + scarf, and expressive cinema acting animations.

(function (global) {
  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / Math.max(1e-5, edge1 - edge0), 0, 1);
    return t * t * t * (t * (t * 6 - 15) + 10); // C2 quintic smootherstep: silky zero-jerk Pixar easing!
  }

  function bellCurve(p, a, b) {
    if (p <= a || p >= b) return 0;
    const u = (p - a) / Math.max(1e-5, b - a);
    return Math.sin(u * Math.PI);
  }

  function hashString(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0) / 4294967295;
  }

  function gestureWindow(t, startT, endT) {
    if (t <= startT || t >= endT) return 0;
    const ramp = Math.min(0.32, (endT - startT) * 0.25);
    return smoothstep(startT, startT + ramp, t) * (1 - smoothstep(endT - ramp, endT, t));
  }

  // Crisp chamfered Roblox-Blender box (subtle architectural bevel, NOT blobby)
  function makeChamferBox(w, h, d, radius = 0.06, segments = 3) {
    const geo = new THREE.BoxGeometry(w, h, d, segments * 2, segments * 2, segments * 2);
    const pos = geo.attributes.position;
    const v = new THREE.Vector3();
    const hx = w / 2 - radius;
    const hy = h / 2 - radius;
    const hz = d / 2 - radius;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const cx = clamp(v.x, -hx, hx);
      const cy = clamp(v.y, -hy, hy);
      const cz = clamp(v.z, -hz, hz);
      const dx = v.x - cx;
      const dy = v.y - cy;
      const dz = v.z - cz;
      const len = Math.hypot(dx, dy, dz);
      if (len > 1e-5) {
        const s = radius / len;
        pos.setXYZ(i, cx + dx * s, cy + dy * s, cz + dz * s);
      }
    }
    geo.computeVertexNormals();
    return geo;
  }

  // Paint rich layered 512px Roblox-Blender clothing texture (zippers, collars, lapels, badges, stains)
  function makeTorsoTexture(config, visualStyle) {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext("2d");

    const base = config.shirt_color || "#5f7139";
    const accent = config.accent_color || "#e2e8f0";
    const outfit = config.outfit || "jacket";
    const isCraft = visualStyle === "cinematic_craft" || visualStyle === "retro_horror_3d";
    const isInked = visualStyle === "stickman_v3" || visualStyle === "stickman_v2" || visualStyle === "amber_noir_2d";

    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 512, 512);

    if (isCraft) {
      // Crisp 16x16 voxel pixel-art weave mosaic (Minecraft / Cinematic Craft look!)
      const cell = 32;
      for (let py = 0; py < 16; py++) {
        for (let px = 0; px < 16; px++) {
          const n = ((px * 37 + py * 73) % 11) - 5;
          ctx.fillStyle = n > 0 ? `rgba(255,255,255,${n * 0.022})` : `rgba(0,0,0,${-n * 0.026})`;
          ctx.fillRect(px * cell, py * cell, cell, cell);
        }
      }
    } else {
      // Subtle studio fabric shading gradient
      const g = ctx.createLinearGradient(0, 0, 0, 512);
      g.addColorStop(0, "rgba(255,255,255,0.11)");
      g.addColorStop(0.55, "rgba(0,0,0,0)");
      g.addColorStop(1, "rgba(0,0,0,0.18)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 512);
    }

    if (outfit === "jacket" || outfit === "vest") {
      // Inner shirt center panel + vertical jacket zipper + two front flap pockets
      ctx.fillStyle = accent;
      ctx.fillRect(204, 0, 104, 470);
      ctx.fillStyle = "rgba(15,23,42,0.22)";
      ctx.fillRect(194, 0, 12, 470);
      ctx.fillRect(306, 0, 12, 470);
      // Zipper pull line
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(256, 40);
      ctx.lineTo(256, 470);
      ctx.stroke();
      // Lower jacket pockets
      ctx.fillStyle = "rgba(0,0,0,0.15)";
      ctx.fillRect(46, 305, 118, 108);
      ctx.fillRect(348, 305, 118, 108);
      ctx.fillStyle = "rgba(255,255,255,0.14)";
      ctx.fillRect(46, 305, 118, 18);
      ctx.fillRect(348, 305, 118, 18);
    } else if (outfit === "suit") {
      // Crisp white shirt V-neck + blazer lapels + necktie + gold buttons
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath();
      ctx.moveTo(192, 0);
      ctx.lineTo(320, 0);
      ctx.lineTo(256, 210);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = accent === "#ffffff" ? "#38bdf8" : accent;
      ctx.beginPath();
      ctx.moveTo(240, 0);
      ctx.lineTo(272, 0);
      ctx.lineTo(278, 165);
      ctx.lineTo(256, 200);
      ctx.lineTo(234, 165);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(0,0,0,0.25)";
      ctx.fillRect(252, 205, 8, 280);
      ctx.fillStyle = "#facc15";
      for (const by of [255, 330, 405]) {
        ctx.beginPath();
        ctx.arc(282, by, 10, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (outfit === "labcoat") {
      ctx.fillStyle = "#f1f5f9";
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = "#334155";
      ctx.beginPath();
      ctx.moveTo(212, 0);
      ctx.lineTo(300, 0);
      ctx.lineTo(256, 175);
      ctx.closePath();
      ctx.fill();
      // Red & silver scientist ID card + pen pocket
      ctx.fillStyle = "#dc2626";
      ctx.fillRect(322, 130, 105, 34);
      ctx.fillStyle = "#94a3b8";
      ctx.fillRect(322, 182, 90, 82);
      ctx.fillStyle = "#2563eb";
      ctx.fillRect(92, 155, 18, 72);
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(256, 175);
      ctx.lineTo(256, 512);
      ctx.stroke();
    } else if (outfit === "hoodie") {
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(216, 18);
      ctx.lineTo(216, 145);
      ctx.moveTo(296, 18);
      ctx.lineTo(296, 145);
      ctx.stroke();
      ctx.fillStyle = "rgba(0,0,0,0.16)";
      ctx.fillRect(105, 315, 302, 125);
    } else if (outfit === "uniform") {
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, 512, 52);
      const tieCol = accent === "#ffffff" ? "#dc2626" : accent;
      ctx.fillStyle = tieCol;
      if (config.gender === "female") {
        ctx.fillRect(205, 42, 102, 48);
      } else {
        ctx.fillRect(236, 40, 40, 240);
      }
    } else if (outfit === "tattered" || config.is_zombie) {
      // Torn apocalypse patches & scuff marks
      ctx.fillStyle = "#292524";
      ctx.fillRect(72, 130, 56, 42);
      ctx.fillRect(340, 260, 68, 52);
      ctx.fillStyle = "#854d0e";
      ctx.fillRect(140, 320, 44, 62);
      ctx.fillRect(290, 95, 52, 34);
    } else if (outfit === "superhero") {
      // Armored heroic V-chest plate + glowing energy emblem core + gold utility belt!
      ctx.fillStyle = "rgba(15,23,42,0.34)";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(512, 0);
      ctx.lineTo(445, 225);
      ctx.lineTo(256, 295);
      ctx.lineTo(67, 225);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(48, 42);
      ctx.lineTo(256, 286);
      ctx.lineTo(464, 42);
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(256, 86);
      ctx.lineTo(318, 152);
      ctx.lineTo(256, 228);
      ctx.lineTo(194, 152);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(256, 114);
      ctx.lineTo(290, 152);
      ctx.lineTo(256, 198);
      ctx.lineTo(222, 152);
      ctx.closePath();
      ctx.fill();
    } else if (outfit === "mage") {
      ctx.fillStyle = "rgba(9,9,11,0.38)";
      ctx.fillRect(190, 0, 132, 512);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 10;
      ctx.strokeRect(194, 4, 124, 504);
      ctx.beginPath();
      ctx.arc(256, 175, 42, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(256, 128);
      ctx.lineTo(294, 200);
      ctx.lineTo(218, 200);
      ctx.closePath();
      ctx.stroke();
    } else if (outfit === "jersey") {
      // Athletic Basketball / Sports Jersey with V-collar trim, side accent panels & bold varsity chest number!
      const trim = accent === "#ffffff" ? "#1d4ed8" : accent;
      ctx.fillStyle = trim;
      ctx.fillRect(0, 0, 56, 512);
      ctx.fillRect(456, 0, 56, 512);
      ctx.strokeStyle = trim;
      ctx.lineWidth = 24;
      ctx.beginPath();
      ctx.moveTo(148, 0);
      ctx.lineTo(256, 108);
      ctx.lineTo(364, 0);
      ctx.stroke();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(164, 0);
      ctx.lineTo(256, 92);
      ctx.lineTo(348, 0);
      ctx.stroke();
      ctx.fillStyle = trim;
      ctx.fillRect(56, 132, 400, 34);
      ctx.font = "900 185px Impact, 'Arial Black', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 18;
      ctx.strokeStyle = "#111827";
      ctx.strokeText("23", 256, 315);
      ctx.fillStyle = "#ffffff";
      ctx.fillText("23", 256, 315);
    } else if (outfit === "apron") {
      ctx.fillStyle = accent;
      ctx.fillRect(92, 85, 328, 427);
      ctx.fillRect(118, 0, 34, 95);
      ctx.fillRect(360, 0, 34, 95);
      ctx.strokeStyle = "rgba(0,0,0,0.18)";
      ctx.lineWidth = 8;
      ctx.strokeRect(160, 285, 192, 110);
    } else {
      // Clean Roblox casual stripes / pocket
      ctx.fillStyle = accent;
      ctx.fillRect(0, 170, 512, 44);
      ctx.fillStyle = "rgba(0,0,0,0.14)";
      ctx.fillRect(330, 110, 88, 92);
    }

    // Crisp belt trim at bottom of torso
    ctx.fillStyle = "#1f2937";
    ctx.fillRect(0, 466, 512, 46);
    ctx.fillStyle = "#94a3b8";
    ctx.fillRect(222, 472, 68, 34);

    if (isInked) {
      // Bold hand-drawn comic ink outline frame & crisp seam lines (Stickman v3 / Amber Noir 2D!)
      ctx.strokeStyle = "#0b0f19";
      ctx.lineWidth = 18;
      ctx.strokeRect(9, 9, 494, 494);
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(0, 466);
      ctx.lineTo(512, 466);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    if (isCraft) {
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
    }
    return tex;
  }

  let _cachedToonGrad = null;
  function getToonGradient() {
    if (_cachedToonGrad) return _cachedToonGrad;
    // Crisp 3-band cel-shading gradient for Amber Noir 2D & Stickman v3!
    const data = new Uint8Array([92, 92, 92, 255, 178, 178, 178, 255, 255, 255, 255, 255]);
    const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.needsUpdate = true;
    _cachedToonGrad = tex;
    return tex;
  }

  function makePixelSwatchTex(hex, seed) {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext("2d");
    ctx.fillStyle = hex;
    ctx.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const h = ((x * 29 + y * 53 + Math.floor((seed || 0) * 97)) % 9) - 4;
        ctx.fillStyle = h > 0 ? `rgba(255,255,255,${h * 0.025})` : `rgba(0,0,0,${-h * 0.03})`;
        ctx.fillRect(x * 8, y * 8, 8, 8);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    return tex;
  }

  function addInkOutline(mesh, scalePad = 1.05, colorHex = "#060608") {
    const out = new THREE.Mesh(
      mesh.geometry,
      new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.BackSide, fog: false })
    );
    out.scale.setScalar(scalePad);
    mesh.add(out);
    return out;
  }

  // Minimalist Roblox-Blender Anime Face + Specialized Faces for Robot, Monster, Giant, Alien, Ghost, Shadow, Demon, Knight!
  function drawLiveFace(ctx, skinColor, params) {
    const W = 512;
    const H = 512;
    const { expr, t, blink, pupilX, pupilY, talkOpen, isZombie, isFemale, species, accentHex, visualStyle, powerGlowHex } = params;
    const sp = species || (isZombie ? "zombie" : "human");
    const isStickman = visualStyle === "stickman_v3" || visualStyle === "stickman_v2";
    const isStickV2 = visualStyle === "stickman_v2";
    const isCraft = visualStyle === "cinematic_craft" || visualStyle === "retro_horror_3d";
    const isRetro = visualStyle === "retro_horror_3d";
    const isNoir = visualStyle === "amber_noir_2d";

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = skinColor;
    ctx.fillRect(0, 0, W, H);
    if (isCraft && sp === "human") {
      // Subtle pixel-art shading blocks across forehead & cheeks
      for (let py = 0; py < 8; py++) {
        for (let px2 = 0; px2 < 8; px2++) {
          const n = ((px2 * 19 + py * 37) % 7) - 3;
          ctx.fillStyle = n > 0 ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)";
          ctx.fillRect(px2 * 64, py * 64, 64, 64);
        }
      }
    }
    if (isStickman && !isStickV2 && (sp === "human" || sp === "angel")) {
      // Cute hand-drawn comic rosy blush spots on Stickman v3 cheeks!
      ctx.fillStyle = "rgba(251, 113, 133, 0.34)";
      ctx.beginPath();
      ctx.ellipse(126, 308, 34, 18, 0, 0, Math.PI * 2);
      ctx.ellipse(386, 308, 34, 18, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (isRetro && sp === "human") {
      ctx.fillStyle = "rgba(15, 23, 42, 0.14)";
      ctx.fillRect(140, 290, 92, 24);
      ctx.fillRect(280, 290, 92, 24);
    }

    const px = clamp(pupilX, -1, 1) * 14;
    const py = clamp(pupilY, -1, 1) * 10;
    const leftX = 186;
    const rightX = 326;
    const eyeY = 252;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // --- ROBOT MECHA LED VISOR FACE ---
    if (sp === "robot") {
      // Metallic face seam lines
      ctx.strokeStyle = "rgba(15, 23, 42, 0.35)";
      ctx.lineWidth = 6;
      ctx.strokeRect(26, 26, 460, 460);
      // Dark glossy visor band
      ctx.fillStyle = "#090d16";
      ctx.fillRect(58, 174, 396, 138);
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 8;
      ctx.strokeRect(58, 174, 396, 138);
      // Glowing cyan / crimson animated LED eyes inside visor
      const ledCol = expr === "angry" || expr === "panic" ? "#ef4444" : (accentHex && accentHex !== "#ffffff" ? accentHex : "#38bdf8");
      ctx.fillStyle = ledCol;
      ctx.shadowColor = ledCol;
      ctx.shadowBlur = 22;
      const eyeH = blink > 0.7 ? 10 : expr === "angry" ? 30 : 48;
      ctx.fillRect(leftX - 42 + px * 0.7, eyeY - eyeH / 2 + py * 0.5, 84, eyeH);
      ctx.fillRect(rightX - 42 + px * 0.7, eyeY - eyeH / 2 + py * 0.5, 84, eyeH);
      ctx.shadowBlur = 0;
      // Glowing voice equalizer mouth grille
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(156, 354, 200, 56);
      ctx.fillStyle = ledCol;
      for (let b = 0; b < 7; b++) {
        const bh = 10 + Math.abs(Math.sin(t * 14 + b * 1.1)) * (talkOpen > 0.1 ? 36 : 12);
        ctx.fillRect(170 + b * 26, 382 - bh / 2, 16, bh);
      }
      return;
    }

    // --- MONSTER / DEMON FIERCE FANGED FACE ---
    if (sp === "monster" || sp === "demon") {
      const eyeGlow = sp === "demon" ? "#ef4444" : "#facc15";
      // Glowing slanted beast eyes + slit pupils
      for (const [ex, dir] of [[leftX, 1], [rightX, -1]]) {
        ctx.fillStyle = "#18181b";
        ctx.beginPath();
        ctx.ellipse(ex, eyeY, 44, 30, dir * 0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = eyeGlow;
        ctx.beginPath();
        ctx.ellipse(ex + px * 0.4, eyeY + py * 0.3, 34, 21, dir * 0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#09090b";
        ctx.beginPath();
        ctx.ellipse(ex + px * 0.6, eyeY + py * 0.4, 9, 20, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Jagged fanged roar mouth
      const mOpen = 36 + talkOpen * 42 + (expr === "angry" || expr === "shocked" ? 20 : 0);
      ctx.fillStyle = "#450a0a";
      ctx.strokeStyle = "#18181b";
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.roundRect(142, 336, 228, mOpen, 18);
      ctx.fill();
      ctx.stroke();
      // Sharp white upper & lower fangs
      ctx.fillStyle = "#f8fafc";
      for (const fx of [166, 214, 298, 346]) {
        ctx.beginPath();
        ctx.moveTo(fx - 14, 338);
        ctx.lineTo(fx, 338 + Math.min(34, mOpen * 0.72));
        ctx.lineTo(fx + 14, 338);
        ctx.closePath();
        ctx.fill();
      }
      return;
    }

    // --- GIANT TITAN FACE (Molten glowing eyes, rugged carved brow & fierce grin) ---
    if (sp === "giant") {
      // Rugged stone-brow ridges
      ctx.fillStyle = "rgba(15, 23, 42, 0.26)";
      ctx.fillRect(102, 182, 308, 28);
      for (const ex of [leftX, rightX]) {
        ctx.fillStyle = "#1c1917";
        ctx.beginPath();
        ctx.arc(ex, eyeY, 34, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fbbf24";
        ctx.beginPath();
        ctx.arc(ex + px * 0.5, eyeY + py * 0.5, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fffbeb";
        ctx.beginPath();
        ctx.arc(ex - 5 + px * 0.5, eyeY - 5 + py * 0.5, 8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = "#1c1917";
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(156, 358);
      ctx.quadraticCurveTo(256, 350 + talkOpen * 45, 356, 358);
      ctx.stroke();
      return;
    }

    // --- ALIEN EXTRATERRESTRIAL FACE (Huge glossy tilted almond eyes!) ---
    if (sp === "alien") {
      for (const [ex, rot] of [[leftX - 10, 0.36], [rightX + 10, -0.36]]) {
        ctx.save();
        ctx.translate(ex, eyeY + 8);
        ctx.rotate(rot);
        ctx.fillStyle = "#09090b";
        ctx.beginPath();
        ctx.ellipse(0, 0, 56, 38, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#38bdf8";
        ctx.beginPath();
        ctx.ellipse(-14, -10, 14, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.strokeStyle = "#064e3b";
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(256, 366, 22, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      return;
    }

    // --- GHOST / SHADOW ENTITY FACE (Haunting hollow glowing eyes!) ---
    if (sp === "ghost" || sp === "shadow") {
      const glowC = sp === "ghost" ? "#ffffff" : "#ef4444";
      ctx.fillStyle = glowC;
      ctx.shadowColor = glowC;
      ctx.shadowBlur = 24;
      for (const ex of [leftX, rightX]) {
        ctx.beginPath();
        ctx.ellipse(ex + px * 0.5, eyeY + py * 0.5, 30, 38, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      ctx.fillStyle = sp === "ghost" ? "#bae6fd" : "#991b1b";
      ctx.beginPath();
      ctx.ellipse(256, 356, 26, 26 + talkOpen * 26, 0, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    // --- ARMORED KNIGHT HELMET VISOR FACE ---
    if (sp === "knight") {
      ctx.fillStyle = "#475569";
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(72, 214, 368, 66);
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(142 + px * 0.6, 232, 62, 28);
      ctx.fillRect(308 + px * 0.6, 232, 62, 28);
      // Breather vents on lower helmet
      ctx.fillStyle = "#1e293b";
      for (let v = 0; v < 4; v++) {
        ctx.fillRect(148 + v * 58, 336, 32, 76);
      }
      return;
    }

    // Subtle soft cheek blush on non-zombie human/angel characters
    if (!isZombie && (expr === "neutral" || expr === "happy" || expr === "curious" || expr === "talking")) {
      ctx.fillStyle = isFemale ? "rgba(244, 114, 182, 0.17)" : "rgba(248, 113, 113, 0.11)";
      ctx.beginPath();
      ctx.ellipse(135, 305, 34, 18, 0, 0, Math.PI * 2);
      ctx.ellipse(377, 305, 34, 18, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const jitter = expr === "panic" ? Math.sin(t * 32) * 2.2 : 0;

    // --- EYES ---
    if (isZombie) {
      // Reference zombie eyes: wide pale circles with tiny black pinprick pupils!
      for (const ex of [leftX, rightX]) {
        ctx.fillStyle = "#f1f5d8";
        ctx.strokeStyle = "#262626";
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(ex, eyeY, 33, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#18181b";
        ctx.beginPath();
        ctx.arc(ex + px * 0.5, eyeY + py * 0.5, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (blink > 0.8 && expr !== "shocked" && expr !== "panic") {
      ctx.strokeStyle = "#1e1b18";
      ctx.lineWidth = 10;
      for (const ex of [leftX, rightX]) {
        ctx.beginPath();
        ctx.moveTo(ex - 26, eyeY + 4);
        ctx.quadraticCurveTo(ex, eyeY + 14, ex + 26, eyeY + 4);
        ctx.stroke();
      }
    } else if (expr === "shocked" || expr === "panic") {
      // Exact reference Jake shocked eyes (00:50, 01:22, 01:38): crisp white circles + tiny black pinpricks!
      const rad = expr === "panic" ? 37 : 33;
      for (const ex of [leftX, rightX]) {
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = "#1f1a17";
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(ex + jitter, eyeY, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#18181b";
        ctx.beginPath();
        ctx.arc(ex + jitter + px * 0.65, eyeY + py * 0.65, 8.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (expr === "scared" || expr === "whisper") {
      // Reference sad/worried half-hooded eyes (00:35, 01:31)
      for (const ex of [leftX, rightX]) {
        ctx.fillStyle = "#2b211b";
        ctx.beginPath();
        ctx.arc(ex + px * 0.5, eyeY + 4, 22, 0, Math.PI, false);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(ex - 6 + px * 0.5, eyeY + 10, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (powerGlowHex && !isZombie) {
      // Blazing Supernatural Glowing Power Eyes (Creatory / Anime Hero Surge!)
      for (const ex of [leftX, rightX]) {
        const gGlow = ctx.createRadialGradient(ex, eyeY, 6, ex, eyeY, 64);
        gGlow.addColorStop(0, "#ffffff");
        gGlow.addColorStop(0.38, powerGlowHex);
        gGlow.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = gGlow;
        ctx.beginPath();
        ctx.arc(ex, eyeY, 64, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.ellipse(ex + px * 0.4, eyeY + py * 0.3, 24, 16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = powerGlowHex;
        ctx.lineWidth = 6;
        ctx.stroke();
      }
    } else if (expr === "happy" || expr === "laugh") {
      ctx.strokeStyle = "#1e1b18";
      ctx.lineWidth = 11;
      for (const ex of [leftX, rightX]) {
        ctx.beginPath();
        ctx.arc(ex, eyeY + 10, 26, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }
    } else if (expr === "suspicious" || expr === "angry") {
      for (const ex of [leftX, rightX]) {
        ctx.fillStyle = "#1e1b18";
        ctx.beginPath();
        ctx.ellipse(ex + px * 0.6, eyeY + 4, 18, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(ex - 6 + px * 0.6, eyeY - 4, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Crisp expressive eyes: Voxel pixel-squares in Cinematic Craft | Bold comic ink in Stickman v3 / Noir | Sleek anime-Roblox in Blocks!
      const openScale = clamp(1 - blink, 0.15, 1);
      for (const ex of [leftX, rightX]) {
        if (isCraft) {
          const eh = Math.max(12, Math.round(52 * openScale));
          ctx.fillStyle = "#f8fafc";
          ctx.fillRect(ex - 36, eyeY - eh / 2, 72, eh);
          ctx.fillStyle = "#1e293b";
          ctx.fillRect(ex - 20 + px * 0.5, eyeY - eh / 2, 40, eh);
          if (openScale > 0.45) {
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(ex - 16 + px * 0.5, eyeY - eh / 2 + 6, 14, 14);
          }
        } else {
          const rx = isStickman ? 22 : 17;
          const ry = (isStickman ? 32 : 27) * openScale;
          ctx.fillStyle = "#111827";
          ctx.beginPath();
          ctx.ellipse(ex + px * 0.65, eyeY + py * 0.65, rx, ry, 0, 0, Math.PI * 2);
          ctx.fill();

          if (openScale > 0.45) {
            ctx.fillStyle = "#ffffff";
            ctx.beginPath();
            ctx.arc(ex - 6 + px * 0.65, eyeY - 10 + py * 0.65, isStickman ? 7.5 : 5.5, 0, Math.PI * 2);
            ctx.fill();
            if (isStickman) {
              ctx.beginPath();
              ctx.arc(ex + 6 + px * 0.65, eyeY + 8 + py * 0.65, 3.8, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          if (isFemale && openScale > 0.5) {
            ctx.strokeStyle = "#111827";
            ctx.lineWidth = isStickman ? 7 : 5;
            const dir = ex === leftX ? -1 : 1;
            ctx.beginPath();
            ctx.moveTo(ex + dir * (rx - 2), eyeY - 12);
            ctx.lineTo(ex + dir * (rx + 12), eyeY - 21);
            ctx.stroke();
          }
        }
      }
    }

    // --- EYEBROWS (Clean delicate lines like Blender-Roblox reference) ---
    if (!isZombie) {
      ctx.strokeStyle = "#2b1d15";
      ctx.lineWidth = 9;
      if (expr === "angry") {
        ctx.beginPath();
        ctx.moveTo(leftX - 30, eyeY - 46);
        ctx.lineTo(leftX + 24, eyeY - 26);
        ctx.moveTo(rightX + 30, eyeY - 46);
        ctx.lineTo(rightX - 24, eyeY - 26);
        ctx.stroke();
      } else if (expr === "scared" || expr === "panic" || expr === "shocked" || expr === "sad") {
        ctx.beginPath();
        ctx.moveTo(leftX - 28, eyeY - 40);
        ctx.quadraticCurveTo(leftX, eyeY - 60, leftX + 24, eyeY - 56);
        ctx.moveTo(rightX + 28, eyeY - 40);
        ctx.quadraticCurveTo(rightX, eyeY - 60, rightX - 24, eyeY - 56);
        ctx.stroke();
      } else if (expr === "suspicious") {
        ctx.beginPath();
        ctx.moveTo(leftX - 28, eyeY - 38);
        ctx.lineTo(leftX + 26, eyeY - 34);
        ctx.moveTo(rightX - 24, eyeY - 46);
        ctx.quadraticCurveTo(rightX, eyeY - 58, rightX + 28, eyeY - 42);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(leftX - 24, eyeY - 46);
        ctx.quadraticCurveTo(leftX, eyeY - 54, leftX + 24, eyeY - 46);
        ctx.moveTo(rightX - 24, eyeY - 46);
        ctx.quadraticCurveTo(rightX, eyeY - 54, rightX + 24, eyeY - 46);
        ctx.stroke();
      }
    }

    // --- MOUTH ---
    const mouthY = 342;
    ctx.strokeStyle = "#2b1d15";
    ctx.fillStyle = "#7f1d1d";
    ctx.lineWidth = 8;

    if (talkOpen > 0.14) {
      const mH = 12 + talkOpen * 32;
      const mW = 22 + talkOpen * 16;
      ctx.beginPath();
      ctx.ellipse(256, mouthY, mW, mH, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#f43f5e";
      ctx.beginPath();
      ctx.ellipse(256, mouthY + mH * 0.42, mW * 0.55, mH * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (isZombie) {
      ctx.beginPath();
      ctx.ellipse(256, mouthY, 16, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (expr === "shocked" || expr === "panic") {
      // Exact reference gasp O-mouth (00:50, 01:38)
      ctx.fillStyle = "#991b1b";
      ctx.beginPath();
      ctx.ellipse(256, mouthY + 4, 22, 30, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fb7185";
      ctx.beginPath();
      ctx.ellipse(256, mouthY + 18, 13, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (expr === "scared" || expr === "sad") {
      // Expressive sad/worried downward frown arc!
      ctx.beginPath();
      ctx.arc(256, mouthY + 26, 28, Math.PI * 1.18, Math.PI * 1.82);
      ctx.stroke();
    } else if (expr === "happy" || expr === "laugh") {
      ctx.beginPath();
      ctx.arc(256, mouthY - 10, 32, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    } else if (expr === "angry" || expr === "suspicious") {
      ctx.beginPath();
      ctx.moveTo(228, mouthY + 4);
      ctx.lineTo(284, mouthY + 4);
      ctx.stroke();
    } else {
      // Exact reference Jake gentle minimalist smile (00:04, 00:34)
      ctx.beginPath();
      ctx.arc(256, mouthY - 8, 22, 0.18 * Math.PI, 0.82 * Math.PI);
      ctx.stroke();
    }
  }

  function createBlockCharacter(config, visualStyleArg) {
    const visualStyle = visualStyleArg || config.visual_style || "cinematic_blocks";
    const isStickman = visualStyle === "stickman_v3" || visualStyle === "stickman_v2";
    const isCraft = visualStyle === "cinematic_craft" || visualStyle === "retro_horror_3d";
    const isRetro = visualStyle === "retro_horror_3d";
    const isNoir = visualStyle === "amber_noir_2d";
    const isBlocks = visualStyle === "cinematic_blocks";
    const isInked = isStickman || isNoir || isBlocks;
    const outlineThick = isStickman ? 1.072 : isNoir ? 1.055 : 1.024;

    const root = new THREE.Group();
    const scale = config.scale || 1.0;
    root.scale.setScalar(scale);

    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    const idSeed = hashString(config.id || config.name || "char");
    const species = config.species || (config.is_zombie ? "zombie" : "human");
    const isZombie = species === "zombie" || !!config.is_zombie;
    const isFemale = config.gender === "female";

    function makeStyledBox(w, h, d, r = 0.06, seg = 3) {
      if (isCraft) return new THREE.BoxGeometry(w, h, d);
      return makeChamferBox(w, h, d, r, seg);
    }

    function makeCharMaterial(opts) {
      if (isNoir && !opts.transparent) {
        return new THREE.MeshToonMaterial({
          color: opts.color,
          map: opts.map || null,
          gradientMap: getToonGradient(),
          emissive: opts.emissive || new THREE.Color(0x000000),
          emissiveIntensity: opts.emissiveIntensity || 0.0,
        });
      }
      if (isStickman && !opts.transparent && !opts.metalness) {
        return new THREE.MeshToonMaterial({
          color: opts.color,
          map: opts.map || null,
          gradientMap: getToonGradient(),
        });
      }
      if (isRetro && !opts.transparent) {
        return new THREE.MeshStandardMaterial({
          ...opts,
          flatShading: true,
          roughness: 0.92,
          metalness: 0.04,
        });
      }
      return new THREE.MeshStandardMaterial(opts);
    }

    const speciesSkinDefault = {
      zombie: "#8fa368",
      giant: "#78716c",
      monster: "#365314",
      robot: "#94a3b8",
      alien: "#4ade80",
      ghost: "#e0f2fe",
      shadow: "#09090b",
      angel: isStickman ? "#fcfcfd" : config.skin_color || "#fde2c4",
      demon: "#991b1b",
      knight: "#64748b",
    };
    const rawSkin =
      speciesSkinDefault[species] ||
      (isStickman ? "#fcfcfd" : config.skin_color || "#f1c27d");
    const skinColorLinear = new THREE.Color(rawSkin).convertSRGBToLinear();
    const isMetallic = species === "robot" || species === "knight";
    const isGhost = species === "ghost";
    const skinMat = makeCharMaterial({
      color: isCraft ? 0xffffff : skinColorLinear,
      map: isCraft ? makePixelSwatchTex(rawSkin, idSeed + 0.1) : null,
      roughness: isMetallic ? 0.24 : isCraft ? 0.82 : 0.48,
      metalness: isMetallic ? 0.72 : 0.0,
      transparent: isGhost,
      opacity: isGhost ? 0.72 : 1.0,
      emissive: isGhost ? new THREE.Color("#38bdf8") : new THREE.Color(0x000000),
      emissiveIntensity: isGhost ? 0.35 : 0.0,
    });

    const shirtHex =
      species === "robot"
        ? config.shirt_color || "#64748b"
        : species === "shadow"
        ? "#09090b"
        : species === "ghost"
        ? "#bae6fd"
        : species === "angel"
        ? "#f8fafc"
        : species === "knight"
        ? "#94a3b8"
        : config.shirt_color || "#5f7139";
    const shirtColorLinear = new THREE.Color(shirtHex).convertSRGBToLinear();
    const shirtMat = makeCharMaterial({
      color: isCraft ? 0xffffff : shirtColorLinear,
      map: isCraft ? makePixelSwatchTex(shirtHex, idSeed + 0.3) : null,
      roughness: isMetallic ? 0.25 : isCraft ? 0.8 : 0.48,
      metalness: isMetallic ? 0.68 : 0.0,
      transparent: isGhost,
      opacity: isGhost ? 0.72 : 1.0,
      emissive: isGhost ? new THREE.Color("#38bdf8") : new THREE.Color(0x000000),
      emissiveIntensity: isGhost ? 0.32 : 0.0,
    });
    const torsoTex = makeTorsoTexture({ ...config, shirt_color: shirtHex }, visualStyle);
    const torsoFrontMat = makeCharMaterial({
      color: 0xffffff,
      map: torsoTex,
      roughness: isMetallic ? 0.26 : isCraft ? 0.8 : 0.48,
      metalness: isMetallic ? 0.64 : 0.0,
      transparent: isGhost,
      opacity: isGhost ? 0.74 : 1.0,
    });

    const pantsHex = species === "shadow" ? "#09090b" : species === "knight" ? "#475569" : config.pants_color || "#2d3748";
    const pantsColorLinear = new THREE.Color(pantsHex).convertSRGBToLinear();
    const pantsMat = makeCharMaterial({
      color: isCraft ? 0xffffff : pantsColorLinear,
      map: isCraft ? makePixelSwatchTex(pantsHex, idSeed + 0.5) : null,
      roughness: isMetallic ? 0.3 : isCraft ? 0.85 : 0.62,
      metalness: isMetallic ? 0.6 : 0.0,
      transparent: isGhost,
      opacity: isGhost ? 0.0 : 1.0,
    });
    const inkLimbMat = new THREE.MeshBasicMaterial({
      color: species === "ghost" ? "#bae6fd" : species === "robot" ? "#334155" : "#111827",
      transparent: isGhost,
      opacity: isGhost ? 0.0 : 1.0,
    });
    const shoeMat = makeCharMaterial({
      color: isStickman ? new THREE.Color(config.accent_color || "#ef4444").convertSRGBToLinear() : "#1c1917",
      roughness: 0.64,
      transparent: isGhost,
      opacity: isGhost ? 0.0 : 1.0,
    });
    const hairHex = config.hair_color || "#3d2314";
    const hairColorLinear = new THREE.Color(hairHex).convertSRGBToLinear();
    const hairMat = makeCharMaterial({
      color: isCraft ? 0xffffff : hairColorLinear,
      map: isCraft ? makePixelSwatchTex(hairHex, idSeed + 0.7) : null,
      roughness: isCraft ? 0.82 : 0.44,
    });

    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(isStickman ? 0.56 : 0.7, 22),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: isNoir ? 0.46 : 0.34, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    root.add(shadow);

    // Style-Aware Articulated Legs (Stickman v3 Ink Limbs | Cinematic Craft Voxel | Cinematic Blocks | Amber Noir Toon!)
    function makeArticulatedLeg(xOffset) {
      const hip = new THREE.Group();
      hip.position.set(xOffset, 0.98, 0);
      const knee = new THREE.Group();
      knee.position.set(0, -0.48, 0);
      hip.add(knee);

      if (isStickman) {
        const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.082, 0.52, 10), inkLimbMat);
        thigh.position.y = -0.24;
        thigh.castShadow = true;
        const kneeJoint = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), inkLimbMat);
        const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.075, 0.44, 10), inkLimbMat);
        shin.position.y = -0.21;
        shin.castShadow = true;
        const shoe = new THREE.Mesh(makeChamferBox(0.32, 0.16, 0.44, 0.055, 3), shoeMat);
        shoe.position.set(0, -0.43, 0.06);
        shoe.castShadow = true;
        addInkOutline(shoe, 1.12);
        hip.add(thigh);
        knee.add(kneeJoint, shin, shoe);
      } else {
        const thigh = new THREE.Mesh(makeStyledBox(0.44, 0.49, 0.46, 0.05, 3), pantsMat);
        thigh.position.y = -0.24;
        thigh.castShadow = true;
        if ((isNoir || isBlocks) && !isGhost) addInkOutline(thigh, isNoir ? 1.065 : 1.028);
        hip.add(thigh);

        const shin = new THREE.Mesh(makeStyledBox(0.43, 0.42, 0.45, 0.05, 3), pantsMat);
        shin.position.y = -0.2;
        shin.castShadow = true;
        if ((isNoir || isBlocks) && !isGhost) addInkOutline(shin, isNoir ? 1.065 : 1.028);
        const shoe = new THREE.Mesh(makeStyledBox(0.45, 0.16, 0.5, 0.04, 3), shoeMat);
        shoe.position.set(0, -0.43, 0.02);
        shoe.castShadow = true;
        if ((isNoir || isBlocks) && !isGhost) addInkOutline(shoe, isNoir ? 1.07 : 1.03);
        knee.add(shin, shoe);
      }
      return { hip, knee };
    }

    const leftLeg = makeArticulatedLeg(isStickman ? -0.19 : -0.24);
    const rightLeg = makeArticulatedLeg(isStickman ? 0.19 : 0.24);
    bodyGroup.add(leftLeg.hip, rightLeg.hip);

    const waistPivot = new THREE.Group();
    waistPivot.position.set(0, 0.98, 0);
    bodyGroup.add(waistPivot);

    // Style-Aware Torso (Stickman slim inked tunic/jacket | Craft Voxel | Cinematic Blocks | Amber Noir!)
    const torsoMats = [shirtMat, shirtMat, shirtMat, shirtMat, torsoFrontMat, shirtMat];
    const torsoGeo = isStickman
      ? makeChamferBox(0.76, 1.0, 0.4, 0.16, 4)
      : makeStyledBox(0.98, 1.04, 0.52, 0.06, 3);
    const torso = new THREE.Mesh(torsoGeo, torsoMats);
    torso.position.y = 0.52;
    torso.castShadow = true;
    torso.receiveShadow = true;
    if (isInked && !isGhost) addInkOutline(torso, outlineThick);
    waistPivot.add(torso);

    const accentHex = config.accent_color || "#e11d48";
    const accentColorLinear = new THREE.Color(accentHex).convertSRGBToLinear();
    const accentMat = makeCharMaterial({ color: accentColorLinear, roughness: 0.55 });
    const outfit = config.outfit || "jacket";

    if (outfit === "dress" || (outfit === "uniform" && isFemale)) {
      const skirt = new THREE.Mesh(
        new THREE.CylinderGeometry(isStickman ? 0.36 : 0.49, isStickman ? 0.54 : 0.64, 0.52, isCraft ? 4 : 12),
        outfit === "dress" ? shirtMat : pantsMat
      );
      skirt.position.set(0, -0.16, 0);
      if (isCraft) skirt.rotation.y = Math.PI / 4;
      skirt.castShadow = true;
      if (isInked && !isGhost) addInkOutline(skirt, 1.06);
      waistPivot.add(skirt);
    } else if (outfit === "hoodie") {
      const hood = new THREE.Mesh(makeStyledBox(isStickman ? 0.58 : 0.72, 0.28, 0.34, 0.06, 3), shirtMat);
      hood.position.set(0, 0.96, -0.24);
      if (isInked && !isGhost) addInkOutline(hood, 1.07);
      waistPivot.add(hood);
    }

    // 3D Accessories: Iconic Jake-Style Backpack + Draped Red Scarf + Authority Badge!
    const acc = config.accessory || "none";
    const hasPack = acc === "backpack" || acc === "backpack_scarf";
    const hasScarf = acc === "scarf" || acc === "backpack_scarf";

    if (hasPack) {
      const packBodyMat = new THREE.MeshStandardMaterial({ color: new THREE.Color("#7b817c").convertSRGBToLinear(), roughness: 0.72 });
      const packTrimMat = new THREE.MeshStandardMaterial({ color: new THREE.Color("#27272a").convertSRGBToLinear(), roughness: 0.65 });
      const packFlapMat = new THREE.MeshStandardMaterial({ color: new THREE.Color("#525852").convertSRGBToLinear(), roughness: 0.7 });
      const pack = new THREE.Mesh(makeChamferBox(0.72, 0.84, 0.34, 0.06, 3), packBodyMat);
      pack.position.set(0, 0.54, -0.41);
      pack.castShadow = true;
      const pocket = new THREE.Mesh(makeChamferBox(0.56, 0.36, 0.14, 0.04, 3), packFlapMat);
      pocket.position.set(0, 0.34, -0.58);
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.7, 10), packFlapMat);
      roll.rotation.z = Math.PI / 2;
      roll.position.set(0, 0.98, -0.39);
      waistPivot.add(pack, pocket, roll);

      for (const sx of [-0.31, 0.31]) {
        const strap = new THREE.Mesh(makeChamferBox(0.11, 1.02, 0.58, 0.02, 2), packTrimMat);
        strap.position.set(sx, 0.52, -0.01);
        waistPivot.add(strap);
      }
    }

    if (hasScarf) {
      const scarfCol = accentHex === "#ffffff" || accentHex === "#f8fafc" ? "#dc2626" : accentHex;
      const scarfMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(scarfCol).convertSRGBToLinear(), roughness: 0.72 });
      const ring = new THREE.Mesh(makeChamferBox(0.84, 0.2, 0.66, 0.07, 3), scarfMat);
      ring.position.set(0, 1.0, 0.01);
      // Folded cloth drape resting cleanly against chest (no spiky cone!)
      const tail = new THREE.Mesh(makeChamferBox(0.24, 0.42, 0.11, 0.04, 3), scarfMat);
      tail.position.set(0.18, 0.76, 0.28);
      tail.rotation.z = 0.08;
      const knot = new THREE.Mesh(makeChamferBox(0.26, 0.18, 0.14, 0.05, 3), scarfMat);
      knot.position.set(0.12, 0.94, 0.3);
      waistPivot.add(ring, tail, knot);
    }

    if (acc === "badge") {
      const badge = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.085, 0.04, 8),
        new THREE.MeshStandardMaterial({ color: "#facc15", roughness: 0.25, metalness: 0.8 })
      );
      badge.rotation.x = Math.PI / 2;
      badge.position.set(-0.24, 0.72, 0.28);
      waistPivot.add(badge);
    }

    if (acc === "satchel") {
      const leatherMat = makeCharMaterial({ color: new THREE.Color("#7c3f1d").convertSRGBToLinear(), roughness: 0.65 });
      const strap = new THREE.Mesh(makeChamferBox(0.11, 1.24, 0.56, 0.02, 2), leatherMat);
      strap.position.set(0, 0.52, 0.01);
      strap.rotation.z = 0.68;
      const pouch = new THREE.Mesh(makeChamferBox(0.42, 0.34, 0.18, 0.04, 2), leatherMat);
      pouch.position.set(-0.46, 0.08, 0.14);
      if (isInked && !isGhost) addInkOutline(pouch, 1.08);
      waistPivot.add(strap, pouch);
    }

    // Articulated 3-Segment Flowing Superhero / Mage Cape!
    let capePivots = null;
    const hasCape = !!config.cape || outfit === "superhero" || outfit === "mage";
    if (hasCape) {
      const capeHex = config.power_color || (accentHex === "#ffffff" || accentHex === "#f8fafc" ? "#dc2626" : accentHex);
      const capeMat = makeCharMaterial({
        color: new THREE.Color(capeHex).convertSRGBToLinear(),
        roughness: 0.62,
        side: THREE.DoubleSide,
      });
      const capeTop = new THREE.Group();
      capeTop.position.set(0, 0.98, isStickman ? -0.22 : -0.28);
      const seg1 = new THREE.Mesh(makeChamferBox(0.92, 0.54, 0.055, 0.02, 2), capeMat);
      seg1.position.set(0, -0.27, -0.02);
      if (isInked && !isGhost) addInkOutline(seg1, 1.05);
      capeTop.add(seg1);

      const capeMid = new THREE.Group();
      capeMid.position.set(0, -0.52, -0.02);
      const seg2 = new THREE.Mesh(makeChamferBox(1.04, 0.54, 0.05, 0.02, 2), capeMat);
      seg2.position.set(0, -0.27, 0);
      if (isInked && !isGhost) addInkOutline(seg2, 1.05);
      capeMid.add(seg2);
      capeTop.add(capeMid);

      const capeBot = new THREE.Group();
      capeBot.position.set(0, -0.52, 0);
      const seg3 = new THREE.Mesh(makeChamferBox(1.18, 0.48, 0.045, 0.02, 2), capeMat);
      seg3.position.set(0, -0.24, 0);
      if (isInked && !isGhost) addInkOutline(seg3, 1.05);
      capeBot.add(seg3);
      capeMid.add(capeBot);

      waistPivot.add(capeTop);
      capePivots = { top: capeTop, mid: capeMid, bot: capeBot };
    }

    // Style-Aware Articulated Arms (Stickman v3 Ink Arms + Round Comic Hands | Craft Voxel | Blocks | Noir Toon!)
    const longSleeve = outfit === "jacket" || outfit === "hoodie" || outfit === "suit" || outfit === "labcoat" || outfit === "superhero" || outfit === "mage";
    function makeArticulatedArm(xOffset) {
      const shoulder = new THREE.Group();
      shoulder.position.set(xOffset, 0.92, 0);
      const elbow = new THREE.Group();
      elbow.position.set(0, -0.45, 0);
      shoulder.add(elbow);

      if (isStickman) {
        // Short colored shirt sleeve cap at shoulder + crisp black ink stick arm + round comic white hand!
        const sleeveCap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.22, 10), shirtMat);
        sleeveCap.position.y = -0.09;
        addInkOutline(sleeveCap, 1.15);
        const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.075, 0.44, 10), inkLimbMat);
        upper.position.y = -0.24;
        upper.castShadow = true;
        const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 8), inkLimbMat);
        const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.07, 0.38, 10), inkLimbMat);
        forearm.position.y = -0.19;
        forearm.castShadow = true;
        const hand = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), skinMat);
        hand.position.y = -0.42;
        hand.castShadow = true;
        addInkOutline(hand, 1.18);
        shoulder.add(sleeveCap, upper);
        elbow.add(elbowJoint, forearm, hand);
      } else {
        const upper = new THREE.Mesh(makeStyledBox(0.4, 0.49, 0.42, 0.05, 3), shirtMat);
        upper.position.y = -0.22;
        upper.castShadow = true;
        if ((isNoir || isBlocks) && !isGhost) addInkOutline(upper, isNoir ? 1.07 : 1.028);
        shoulder.add(upper);

        const forearm = new THREE.Mesh(
          makeStyledBox(0.38, 0.36, 0.4, 0.045, 3),
          longSleeve ? shirtMat : skinMat
        );
        forearm.position.y = -0.17;
        forearm.castShadow = true;
        if ((isNoir || isBlocks) && !isGhost) addInkOutline(forearm, isNoir ? 1.07 : 1.028);
        const hand = new THREE.Mesh(makeStyledBox(0.36, 0.18, 0.36, 0.045, 3), skinMat);
        hand.position.y = -0.41;
        hand.castShadow = true;
        if ((isNoir || isBlocks) && !isGhost) addInkOutline(hand, isNoir ? 1.075 : 1.032);
        elbow.add(forearm, hand);
      }
      return { shoulder, elbow };
    }

    const leftArm = makeArticulatedArm(isStickman ? -0.46 : -0.7);
    const rightArm = makeArticulatedArm(isStickman ? 0.46 : 0.7);
    waistPivot.add(leftArm.shoulder, rightArm.shoulder);

    // 3D Hand-Held Story Props (Smartphone for livestreams + Lunch Tray for carinderia scenes!)
    const phoneProp = new THREE.Group();
    {
      const pCase = new THREE.Mesh(
        makeChamferBox(0.24, 0.42, 0.055, 0.02, 2),
        new THREE.MeshStandardMaterial({ color: "#0f172a", roughness: 0.25, metalness: 0.55 })
      );
      const pScreen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.2, 0.35),
        new THREE.MeshBasicMaterial({ color: "#38bdf8" })
      );
      pScreen.position.z = 0.03;
      const pLiveDot = new THREE.Mesh(
        new THREE.CircleGeometry(0.036, 10),
        new THREE.MeshBasicMaterial({ color: "#ef4444" })
      );
      pLiveDot.position.set(-0.045, 0.11, 0.034);
      // Sleek camera lens island on back face so phone looks crisp from EVERY angle!
      const pCamBack = new THREE.Mesh(
        makeChamferBox(0.11, 0.14, 0.02, 0.008, 2),
        new THREE.MeshStandardMaterial({ color: "#334155", roughness: 0.2, metalness: 0.7 })
      );
      pCamBack.position.set(0.04, 0.11, -0.032);
      const pLens = new THREE.Mesh(
        new THREE.CircleGeometry(0.024, 10),
        new THREE.MeshBasicMaterial({ color: "#38bdf8" })
      );
      pLens.rotation.y = Math.PI;
      pLens.position.set(0.04, 0.13, -0.044);
      phoneProp.add(pCase, pScreen, pLiveDot, pCamBack, pLens);
      phoneProp.position.set(0.0, -0.5, 0.14);
      // Counter-rotate raised forearm (-1.77 rad) so smartphone stands UPRIGHT facing camera & talent!
      phoneProp.rotation.x = 1.68;
      phoneProp.visible = false;
      rightArm.elbow.add(phoneProp);
    }

    // Creatory Story-Matched 3D Hand Props (camera, key, spoon, guitar, book!)
    const propItemKey = (config.prop_item || "").toLowerCase();
    const storyHandProp = new THREE.Group();
    storyHandProp.visible = false;
    if (propItemKey === "camera") {
      const camBody = new THREE.Mesh(makeChamferBox(0.46, 0.30, 0.24, 0.04, 2), new THREE.MeshStandardMaterial({ color: "#1f2937", roughness: 0.45 }));
      const camLens = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.16, 14), new THREE.MeshStandardMaterial({ color: "#0f172a", metalness: 0.6, roughness: 0.25 }));
      camLens.rotation.x = Math.PI / 2;
      camLens.position.set(0, 0, 0.16);
      const camGlass = new THREE.Mesh(new THREE.CircleGeometry(0.08, 12), new THREE.MeshBasicMaterial({ color: "#38bdf8" }));
      camGlass.position.set(0, 0, 0.245);
      const camFlash = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.10), new THREE.MeshBasicMaterial({ color: "#fef08a" }));
      camFlash.position.set(0.12, 0.18, 0.02);
      storyHandProp.add(camBody, camLens, camGlass, camFlash);
      storyHandProp.position.set(0, -0.45, 0.24);
      rightArm.elbow.add(storyHandProp);
    } else if (propItemKey === "key") {
      const keyMat = new THREE.MeshStandardMaterial({ color: "#facc15", emissive: "#eab308", emissiveIntensity: 0.35, metalness: 0.72, roughness: 0.25 });
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.045, 8, 18), keyMat);
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.44, 0.05), keyMat);
      shaft.position.y = -0.32;
      const tooth1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, 0.05), keyMat);
      tooth1.position.set(0.08, -0.44, 0);
      const tooth2 = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.055, 0.05), keyMat);
      tooth2.position.set(0.06, -0.34, 0);
      storyHandProp.add(bow, shaft, tooth1, tooth2);
      storyHandProp.position.set(0, -0.46, 0.22);
      storyHandProp.rotation.x = Math.PI * 0.35;
      rightArm.elbow.add(storyHandProp);
    } else if (propItemKey === "spoon") {
      const spMat = new THREE.MeshStandardMaterial({ color: "#e2e8f0", metalness: 0.85, roughness: 0.18 });
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, 0.48, 8), spMat);
      const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), spMat);
      bowl.scale.set(0.85, 1.25, 0.35);
      bowl.position.y = 0.28;
      storyHandProp.add(handle, bowl);
      storyHandProp.position.set(0, -0.46, 0.24);
      storyHandProp.rotation.x = Math.PI * 0.38;
      rightArm.elbow.add(storyHandProp);
    } else if (propItemKey === "guitar") {
      const gWood = new THREE.MeshStandardMaterial({ color: "#c2410c", roughness: 0.48 });
      const gNeckM = new THREE.MeshStandardMaterial({ color: "#451a03", roughness: 0.55 });
      const gBody = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.14, 14), gWood);
      gBody.rotation.x = Math.PI / 2;
      const gHole = new THREE.Mesh(new THREE.CircleGeometry(0.11, 12), new THREE.MeshBasicMaterial({ color: "#1c1917" }));
      gHole.position.z = 0.075;
      const gNeck = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.72, 0.06), gNeckM);
      gNeck.position.y = 0.54;
      storyHandProp.add(gBody, gHole, gNeck);
      storyHandProp.position.set(0.05, -0.35, 0.32);
      storyHandProp.rotation.z = -0.55;
      rightArm.elbow.add(storyHandProp);
    } else if (propItemKey === "book") {
      const bCov = new THREE.Mesh(makeChamferBox(0.38, 0.46, 0.10, 0.02, 2), new THREE.MeshStandardMaterial({ color: "#991b1b", roughness: 0.58 }));
      const bPages = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.08), new THREE.MeshStandardMaterial({ color: "#fef3c7", roughness: 0.8 }));
      bPages.position.x = 0.02;
      storyHandProp.add(bCov, bPages);
      storyHandProp.position.set(0, -0.45, 0.25);
      storyHandProp.rotation.x = Math.PI * 0.28;
      rightArm.elbow.add(storyHandProp);
    }

    const trayProp = new THREE.Group();
    {
      const tray = new THREE.Mesh(
        makeChamferBox(0.86, 0.055, 0.52, 0.018, 2),
        new THREE.MeshStandardMaterial({ color: "#d97706", roughness: 0.55 })
      );
      const bowl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.19, 0.13, 0.16, 12),
        new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.28 })
      );
      bowl.position.set(-0.16, 0.1, 0);
      const food = new THREE.Mesh(
        new THREE.SphereGeometry(0.15, 10, 8),
        new THREE.MeshStandardMaterial({ color: "#ea580c", roughness: 0.75 })
      );
      food.position.set(-0.16, 0.17, 0);
      const rice = new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 10, 8),
        new THREE.MeshStandardMaterial({ color: "#fffbeb", roughness: 0.85 })
      );
      rice.position.set(0.08, 0.09, -0.05);
      const drink = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.065, 0.24, 10),
        new THREE.MeshStandardMaterial({ color: "#ef4444", roughness: 0.3 })
      );
      drink.position.set(0.27, 0.14, 0.04);
      trayProp.add(tray, bowl, food, rice, drink);
      // Centered nicely between both hands and counter-rotated to stay FLAT HORIZONTAL!
      trayProp.position.set(-0.66, -0.44, 0.18);
      trayProp.rotation.x = 1.72;
      trayProp.visible = false;
      rightArm.elbow.add(trayProp);
    }

    // Head Pivot (Crisp Roblox-Cinema Chamfered Head — NO sphere nose or bulging ears!)
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 1.08, 0);
    waistPivot.add(headPivot);

    // Creatory Signature 3D Animated Facial Emotes (Falling Tears, Anger Vein, Sweat Drop, Shock Sparks, Heart, ?)
    const emoteGroup = new THREE.Group();
    emoteGroup.visible = false;
    headPivot.add(emoteGroup);

    const tearGroup = new THREE.Group();
    const tearMat = new THREE.MeshStandardMaterial({
      color: "#7dd3fc", emissive: "#38bdf8", emissiveIntensity: 0.45, roughness: 0.12, transparent: true, opacity: 0.9,
    });
    const tearDrops = [];
    for (let ti = 0; ti < 6; ti++) {
      const td = new THREE.Mesh(new THREE.SphereGeometry(0.044 + (ti % 3) * 0.007, 10, 8), tearMat);
      td.scale.set(0.82, 1.38, 0.72);
      tearGroup.add(td);
      tearDrops.push(td);
    }
    emoteGroup.add(tearGroup);

    const angerGroup = new THREE.Group();
    angerGroup.position.set(0.56, 0.74, 0.48);
    const angMat = new THREE.MeshBasicMaterial({ color: "#ef4444" });
    for (let ai = 0; ai < 4; ai++) {
      const bar = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.032, 6, 12, Math.PI * 0.65), angMat);
      const a = (ai * Math.PI) / 2 + Math.PI * 0.25;
      bar.position.set(Math.cos(a) * 0.12, Math.sin(a) * 0.12, 0);
      bar.rotation.z = a + Math.PI * 0.68;
      angerGroup.add(bar);
    }
    emoteGroup.add(angerGroup);

    const sweatGroup = new THREE.Group();
    sweatGroup.position.set(-0.56, 0.68, 0.48);
    const swDrop = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.20, 10), new THREE.MeshStandardMaterial({ color: "#38bdf8", emissive: "#0284c7", emissiveIntensity: 0.35, roughness: 0.15 }));
    const swBot = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), swDrop.material);
    swBot.position.y = -0.09;
    sweatGroup.add(swDrop, swBot);
    emoteGroup.add(sweatGroup);

    const shockEmoteGroup = new THREE.Group();
    shockEmoteGroup.position.set(0, 1.24, 0.36);
    const shMat = new THREE.MeshBasicMaterial({ color: "#facc15" });
    for (let si = 0; si < 3; si++) {
      const ray = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.30, 0.05), shMat);
      ray.position.set((si - 1) * 0.26, si === 1 ? 0.08 : 0.0, 0);
      ray.rotation.z = -(si - 1) * 0.38;
      shockEmoteGroup.add(ray);
    }
    emoteGroup.add(shockEmoteGroup);

    const heartGroup = new THREE.Group();
    heartGroup.position.set(0.64, 0.88, 0.44);
    const hMat = new THREE.MeshBasicMaterial({ color: "#f43f5e" });
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), hMat);
    hl.position.set(-0.08, 0.06, 0);
    const hr = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), hMat);
    hr.position.set(0.08, 0.06, 0);
    const hb = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.24, 8), hMat);
    hb.rotation.x = Math.PI;
    hb.position.set(0, -0.08, 0);
    heartGroup.add(hl, hr, hb);
    emoteGroup.add(heartGroup);

    const qGroup = new THREE.Group();
    qGroup.position.set(0.68, 0.94, 0.44);
    const qMat = new THREE.MeshBasicMaterial({ color: "#f59e0b" });
    const qTop = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.04, 8, 16, Math.PI * 1.45), qMat);
    qTop.rotation.z = -Math.PI * 0.25;
    qTop.position.y = 0.06;
    const qDot = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), qMat);
    qDot.position.y = -0.15;
    qGroup.add(qTop, qDot);
    emoteGroup.add(qGroup);

    const faceCanvas = document.createElement("canvas");
    faceCanvas.width = 512;
    faceCanvas.height = 512;
    const faceCtx = faceCanvas.getContext("2d");
    const faceTex = new THREE.CanvasTexture(faceCanvas);
    faceTex.encoding = THREE.sRGBEncoding;
    if (isCraft) {
      faceTex.magFilter = THREE.NearestFilter;
      faceTex.minFilter = THREE.NearestFilter;
    }
    const faceMat = makeCharMaterial({ color: 0xffffff, map: faceTex, roughness: isCraft ? 0.8 : 0.5 });

    const headMaterials = [skinMat, skinMat, skinMat, skinMat, faceMat, skinMat];
    const headGeo = isStickman
      ? makeChamferBox(1.12, 1.02, 0.88, 0.41, 6)
      : makeStyledBox(0.94, 0.9, 0.9, 0.09, 4);
    const headMesh = new THREE.Mesh(headGeo, headMaterials);
    headMesh.position.y = isStickman ? 0.51 : 0.45;
    headMesh.castShadow = true;
    if (isInked && !isGhost) addInkOutline(headMesh, isStickman ? 1.068 : isNoir ? 1.05 : 1.024);
    headPivot.add(headMesh);

    if (config.glasses) {
      const frameMat = new THREE.MeshStandardMaterial({ color: "#111827", roughness: 0.35, metalness: 0.35 });
      const lensMat = new THREE.MeshStandardMaterial({
        color: "#e0f2fe",
        transparent: true,
        opacity: 0.16,
        roughness: 0.08,
        metalness: 0.25,
      });
      const lw = 0.26;
      const lh = 0.2;
      const bar = 0.028;
      for (const gx of [-0.19, 0.19]) {
        const gFrame = new THREE.Group();
        gFrame.position.set(gx, 0.45, 0.465);
        const topB = new THREE.Mesh(new THREE.BoxGeometry(lw, bar, 0.032), frameMat);
        topB.position.y = lh / 2;
        const botB = new THREE.Mesh(new THREE.BoxGeometry(lw, bar, 0.032), frameMat);
        botB.position.y = -lh / 2;
        const leftB = new THREE.Mesh(new THREE.BoxGeometry(bar, lh, 0.032), frameMat);
        leftB.position.x = -lw / 2;
        const rightB = new THREE.Mesh(new THREE.BoxGeometry(bar, lh, 0.032), frameMat);
        rightB.position.x = lw / 2;
        const lens = new THREE.Mesh(new THREE.PlaneGeometry(lw - bar, lh - bar), lensMat);
        lens.position.z = 0.004;
        gFrame.add(topB, botB, leftB, rightB, lens);
        headPivot.add(gFrame);
      }
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.026, 0.032), frameMat);
      bridge.position.set(0, 0.47, 0.465);
      headPivot.add(bridge);
    }

    // Sculpted Hairstyles (auto-wrapped in hairGroup for style-aware ink outlines & secondary bounce!)
    const style = config.hair_style || "spiky";
    const skipHumanHair = species === "robot" || species === "monster" || species === "alien" || species === "ghost" || species === "shadow" || species === "demon" || species === "knight" || species === "giant";
    const hairGroup = new THREE.Group();
    if (isStickman) {
      hairGroup.position.set(0, 0.05, 0);
      hairGroup.scale.set(1.06, 1.04, 0.94);
    }
    headPivot.add(hairGroup);
    if (style !== "none" && !isZombie && !skipHumanHair) {
      const topCap = new THREE.Mesh(makeStyledBox(1.0, 0.24, 0.96, 0.06, 3), hairMat);
      topCap.position.set(0, 0.91, -0.01);
      topCap.castShadow = true;
      const backCap = new THREE.Mesh(makeStyledBox(0.98, 0.68, 0.22, 0.05, 3), hairMat);
      backCap.position.set(0, 0.56, -0.42);
      hairGroup.add(topCap, backCap);

      // Sideburns framing cheeks cleanly like Blender-Roblox rigs
      for (const sx of [-0.48, 0.48]) {
        const sb = new THREE.Mesh(makeStyledBox(0.1, 0.38, 0.36, 0.03, 2), hairMat);
        sb.position.set(sx, 0.7, -0.18);
        hairGroup.add(sb);
      }

      if (style === "spiky" || style === "short") {
        // Smooth sculpted Roblox-Blender beveled tousled tufts (clean layered blocks, not sharp cones!)
        const tuftSpecs = [
          [-0.28, 1.0, 0.12, 0.28, 0.16, 0.34, 0.14, 0.18],
          [0.0, 1.04, 0.14, 0.34, 0.18, 0.38, 0.12, -0.04],
          [0.28, 1.0, 0.1, 0.28, 0.15, 0.34, 0.15, -0.2],
          [-0.14, 1.02, -0.14, 0.3, 0.15, 0.32, -0.1, 0.1],
          [0.18, 1.01, -0.14, 0.3, 0.15, 0.32, -0.1, -0.12],
        ];
        for (const [tx, ty, tz, tw, th, td, rx, rz] of tuftSpecs) {
          const tuft = new THREE.Mesh(makeStyledBox(tw, th, td, 0.045, 3), hairMat);
          tuft.position.set(tx, ty, tz);
          tuft.rotation.set(rx, 0, rz);
          tuft.castShadow = true;
          hairGroup.add(tuft);
        }
        // Soft sculpted side-swept bangs along forehead
        for (let i = -2; i <= 2; i++) {
          const bang = new THREE.Mesh(makeStyledBox(0.22, 0.15, 0.12, 0.035, 2), hairMat);
          bang.position.set(i * 0.18, 0.83 + (i % 2 === 0 ? 0.02 : -0.01), 0.44);
          bang.rotation.z = -i * 0.12;
          hairGroup.add(bang);
        }
      } else if (style === "long") {
        const lS = new THREE.Mesh(makeStyledBox(0.18, 0.98, 0.68, 0.05, 3), hairMat);
        lS.position.set(-0.48, 0.36, -0.08);
        const rS = new THREE.Mesh(makeStyledBox(0.18, 0.98, 0.68, 0.05, 3), hairMat);
        rS.position.set(0.48, 0.36, -0.08);
        const bL = new THREE.Mesh(makeStyledBox(0.98, 1.08, 0.22, 0.05, 3), hairMat);
        bL.position.set(0, 0.24, -0.44);
        hairGroup.add(lS, rS, bL);
      } else if (style === "ponytail") {
        const tail = new THREE.Mesh(makeStyledBox(0.3, 0.72, 0.28, 0.07, 3), hairMat);
        tail.position.set(0, 0.54, -0.6);
        tail.rotation.x = 0.28;
        hairGroup.add(tail);
      } else if (style === "bob") {
        const lB = new THREE.Mesh(makeStyledBox(0.18, 0.64, 0.74, 0.05, 3), hairMat);
        lB.position.set(-0.48, 0.52, -0.06);
        const rB = new THREE.Mesh(makeStyledBox(0.18, 0.64, 0.74, 0.05, 3), hairMat);
        rB.position.set(0.48, 0.52, -0.06);
        hairGroup.add(lB, rB);
      } else if (style === "twin_buns") {
        for (const bx of [-0.46, 0.46]) {
          const bun = new THREE.Mesh(isCraft ? new THREE.BoxGeometry(0.36, 0.36, 0.36) : new THREE.SphereGeometry(0.21, 10, 10), hairMat);
          bun.position.set(bx, 1.04, -0.04);
          hairGroup.add(bun);
        }
      } else if (style === "bun") {
        const bun = new THREE.Mesh(isCraft ? new THREE.BoxGeometry(0.4, 0.4, 0.4) : new THREE.SphereGeometry(0.23, 10, 10), hairMat);
        bun.position.set(0, 1.12, -0.14);
        hairGroup.add(bun);
      } else if (style === "curly") {
        for (const [cx, cy, cz] of [[-0.32, 0.98, 0.16], [0.32, 0.98, 0.16], [0, 1.08, 0], [-0.42, 0.76, 0], [0.42, 0.76, 0]]) {
          const puff = new THREE.Mesh(isCraft ? new THREE.BoxGeometry(0.38, 0.38, 0.38) : new THREE.SphereGeometry(0.22, 10, 10), hairMat);
          puff.position.set(cx, cy, cz);
          hairGroup.add(puff);
        }
      } else if (style === "side_part") {
        const sweep = new THREE.Mesh(makeStyledBox(0.8, 0.18, 0.34, 0.05, 3), hairMat);
        sweep.position.set(0.12, 0.96, 0.32);
        sweep.rotation.z = -0.14;
        hairGroup.add(sweep);
      } else if (style === "cap") {
        const capMat = makeCharMaterial({ color: accentColorLinear, roughness: 0.55 });
        const crown = new THREE.Mesh(makeStyledBox(1.02, 0.26, 1.0, 0.06, 3), capMat);
        crown.position.set(0, 0.96, 0);
        const brim = new THREE.Mesh(makeStyledBox(0.92, 0.07, 0.48, 0.02, 2), capMat);
        brim.position.set(0, 0.85, 0.56);
        hairGroup.add(crown, brim);
      } else if (style === "beret") {
        const beret = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.52, 0.2, isCraft ? 6 : 14), accentMat);
        beret.position.set(0.08, 1.02, -0.02);
        beret.rotation.z = -0.18;
        hairGroup.add(beret);
      } else if (style === "bandana") {
        const band = new THREE.Mesh(makeStyledBox(1.0, 0.15, 0.96, 0.04, 3), accentMat);
        band.position.set(0, 0.82, 0);
        hairGroup.add(band);
      } else if (style === "beanie") {
        const beanieMat = makeCharMaterial({ color: accentColorLinear, roughness: 0.72 });
        const cuffMat = makeCharMaterial({ color: new THREE.Color("#f97316").convertSRGBToLinear(), roughness: 0.78 });
        const dome = new THREE.Mesh(makeChamferBox(1.04, 0.38, 1.0, 0.14, 4), beanieMat);
        dome.position.set(0, 0.96, 0);
        const cuff = new THREE.Mesh(makeChamferBox(1.08, 0.17, 1.04, 0.06, 3), cuffMat);
        cuff.position.set(0, 0.82, 0);
        const pom = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.85 }));
        pom.position.set(0, 1.21, 0);
        hairGroup.add(dome, cuff, pom);
      } else if (style === "crown") {
        const crownMat = new THREE.MeshStandardMaterial({ color: "#facc15", roughness: 0.2, metalness: 0.85, emissive: "#b45309", emissiveIntensity: 0.35 });
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.44, 0.18, 8), crownMat);
        band.position.set(0, 1.0, 0);
        hairGroup.add(band);
        for (let ci = 0; ci < 5; ci++) {
          const ang = (ci / 5) * Math.PI * 2;
          const spk = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.26, 4), crownMat);
          spk.position.set(Math.cos(ang) * 0.42, 1.18, Math.sin(ang) * 0.42);
          hairGroup.add(spk);
        }
      } else if (style === "straw_hat") {
        const strawMat = makeCharMaterial({ color: new THREE.Color("#eab308").convertSRGBToLinear(), roughness: 0.85 });
        const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 1.02, 0.08, isCraft ? 8 : 16), strawMat);
        brim.position.set(0, 0.92, 0);
        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.54, isCraft ? 8 : 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), strawMat);
        dome.position.set(0, 0.92, 0);
        hairGroup.add(brim, dome);
      }
      if (isInked && !isGhost) {
        const hairMeshes = hairGroup.children.slice();
        for (const hm of hairMeshes) {
          if (hm.isMesh) addInkOutline(hm, isStickman ? 1.07 : isNoir ? 1.06 : 1.028);
        }
      }
    }

    if (config.facial_hair === "mustache" || config.facial_hair === "beard") {
      const stache = new THREE.Mesh(makeChamferBox(0.36, 0.07, 0.06, 0.02, 2), hairMat);
      stache.position.set(0, 0.33, 0.46);
      headPivot.add(stache);
    }
    if (config.facial_hair === "beard") {
      const beard = new THREE.Mesh(makeChamferBox(0.46, 0.2, 0.1, 0.03, 2), hairMat);
      beard.position.set(0, 0.12, 0.42);
      headPivot.add(beard);
    }

    // --- SPECIALIZED 3D ANATOMY FOR NON-HUMAN SPECIES (GIANTS, MONSTERS, ROBOTS, ALIENS, GHOSTS, SHADOWS, ANGELS, DEMONS, KNIGHTS!) ---
    let wingLeftPivot = null;
    let wingRightPivot = null;
    let haloRing = null;

    if (species === "robot") {
      // Glowing Chest Arc-Reactor Core + Dual Head Antennae + Shoulder Armor + Jet Thrusters
      const coreColor = accentHex && accentHex !== "#ffffff" ? accentHex : "#38bdf8";
      const coreOuter = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, 0.08, 16),
        new THREE.MeshStandardMaterial({ color: "#1e293b", metalness: 0.8, roughness: 0.25 })
      );
      coreOuter.rotation.x = Math.PI / 2;
      coreOuter.position.set(0, 0.58, 0.27);
      const coreGlow = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.16, 0.1, 16),
        new THREE.MeshBasicMaterial({ color: coreColor })
      );
      coreGlow.rotation.x = Math.PI / 2;
      coreGlow.position.set(0, 0.58, 0.28);
      waistPivot.add(coreOuter, coreGlow);

      const antMat = new THREE.MeshStandardMaterial({ color: "#334155", metalness: 0.75, roughness: 0.25 });
      const tipMat = new THREE.MeshBasicMaterial({ color: coreColor });
      for (const ax of [-0.32, 0.32]) {
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.44, 8), antMat);
        rod.position.set(ax, 1.08, 0);
        rod.rotation.z = ax < 0 ? 0.18 : -0.18;
        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 10), tipMat);
        tip.position.set(ax * 1.12, 1.3, 0);
        headPivot.add(rod, tip);
      }
      // Metallic Shoulder Pauldrons & Back Jet Thrusters
      const padX = isStickman ? 0.5 : 0.74;
      const padW = isStickman ? 0.32 : 0.54;
      for (const sx of [-padX, padX]) {
        const pad = new THREE.Mesh(makeStyledBox(padW, 0.24, isStickman ? 0.44 : 0.58, 0.05, 2), shirtMat);
        pad.position.set(sx, 1.0, 0);
        if (isInked) addInkOutline(pad, 1.08);
        waistPivot.add(pad);
      }
      for (const tx of [-0.24, 0.24]) {
        const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.58, 10), antMat);
        jet.position.set(tx, 0.56, -0.36);
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.28, 8), tipMat);
        flame.rotation.x = Math.PI;
        flame.position.set(tx, 0.16, -0.36);
        waistPivot.add(jet, flame);
      }
    } else if (species === "monster" || species === "demon") {
      // Sculpted Curved Horns + Jagged Dorsal Spine Plates + Sharp Claws + (Demon) Bat Wings & Tail!
      const hornMat = new THREE.MeshStandardMaterial({ color: species === "demon" ? "#18181b" : "#fef3c7", roughness: 0.4 });
      for (const side of [-1, 1]) {
        const hBase = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.58, 8), hornMat);
        hBase.position.set(side * 0.42, 1.05, 0.06);
        hBase.rotation.z = -side * 0.52;
        hBase.rotation.x = 0.18;
        headPivot.add(hBase);
      }
      const spikeMat = new THREE.MeshStandardMaterial({
        color: species === "demon" ? "#ef4444" : "#facc15",
        emissive: species === "demon" ? "#991b1b" : "#ca8a04",
        emissiveIntensity: 0.35,
        roughness: 0.45,
      });
      for (let i = 0; i < 4; i++) {
        const spk = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.36, 6), spikeMat);
        spk.position.set(0, 0.92 - i * 0.24, -0.36);
        spk.rotation.x = -Math.PI / 2.2;
        waistPivot.add(spk);
      }
      // Sharp 3-claw hands on both elbows
      for (const arm of [leftArm, rightArm]) {
        for (const cx of [-0.11, 0, 0.11]) {
          const claw = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.22, 6), hornMat);
          claw.rotation.x = Math.PI;
          claw.position.set(cx, -0.58, 0.06);
          arm.elbow.add(claw);
        }
      }
      if (species === "demon") {
        const wingMat = new THREE.MeshStandardMaterial({ color: "#450a0a", roughness: 0.55, side: THREE.DoubleSide });
        wingLeftPivot = new THREE.Group();
        wingRightPivot = new THREE.Group();
        wingLeftPivot.position.set(-0.22, 0.78, -0.28);
        wingRightPivot.position.set(0.22, 0.78, -0.28);
        for (const [piv, dir] of [[wingLeftPivot, -1], [wingRightPivot, 1]]) {
          const w1 = new THREE.Mesh(makeChamferBox(0.95, 0.62, 0.07, 0.02, 2), wingMat);
          w1.position.set(dir * 0.55, 0.22, -0.08);
          w1.rotation.z = dir * 0.35;
          const w2 = new THREE.Mesh(makeChamferBox(0.7, 0.42, 0.06, 0.02, 2), wingMat);
          w2.position.set(dir * 1.15, 0.02, -0.14);
          w2.rotation.z = -dir * 0.25;
          piv.add(w1, w2);
        }
        waistPivot.add(wingLeftPivot, wingRightPivot);
      }
    } else if (species === "giant") {
      // Towering Titan Boulder Shoulder Armor + Heavy Forearm Bracers + Rugged Iron Crown Brow
      const rockMat = new THREE.MeshStandardMaterial({ color: "#57534e", roughness: 0.85 });
      const mossMat = new THREE.MeshStandardMaterial({ color: "#4d7c0f", roughness: 0.9 });
      const bldX = isStickman ? 0.54 : 0.78;
      const bldW = isStickman ? 0.42 : 0.66;
      for (const sx of [-bldX, bldX]) {
        const boulder = new THREE.Mesh(makeStyledBox(bldW, 0.42, bldW, 0.1, 3), rockMat);
        boulder.position.set(sx, 1.02, 0);
        boulder.castShadow = true;
        if (isInked) addInkOutline(boulder, 1.07);
        const moss = new THREE.Mesh(makeStyledBox(bldW * 0.85, 0.12, bldW * 0.85, 0.04, 2), mossMat);
        moss.position.set(sx, 1.24, 0);
        waistPivot.add(boulder, moss);
      }
      const belt = new THREE.Mesh(makeChamferBox(1.08, 0.22, 0.6, 0.04, 2), rockMat);
      belt.position.set(0, 0.14, 0);
      waistPivot.add(belt);
    } else if (species === "alien") {
      // Dual Glowing Alien Antennae + Floating Neon Energy Collar
      const antM = new THREE.MeshStandardMaterial({ color: rawSkin, roughness: 0.35 });
      const bulbM = new THREE.MeshBasicMaterial({ color: "#22d3ee" });
      for (const side of [-1, 1]) {
        const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.46, 8), antM);
        stalk.position.set(side * 0.26, 1.08, 0.05);
        stalk.rotation.z = -side * 0.34;
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), bulbM);
        bulb.position.set(side * 0.36, 1.32, 0.05);
        headPivot.add(stalk, bulb);
      }
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.05, 8, 20), bulbM);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, 1.04, 0);
      waistPivot.add(collar);
    } else if (species === "ghost") {
      // Translucent Swirling Spectral Ghost Tail replacing legs
      const tailCone = new THREE.Mesh(
        new THREE.ConeGeometry(0.58, 1.15, 12),
        new THREE.MeshStandardMaterial({
          color: "#bae6fd",
          emissive: "#38bdf8",
          emissiveIntensity: 0.45,
          transparent: true,
          opacity: 0.65,
          roughness: 0.2,
        })
      );
      tailCone.rotation.x = Math.PI;
      tailCone.position.set(0, -0.45, 0);
      waistPivot.add(tailCone);
      shadow.material.opacity = 0.1;
    } else if (species === "shadow") {
      // Creepy Dark Obsidian Spikes & Elongated Void Claws
      const voidM = new THREE.MeshStandardMaterial({ color: "#09090b", roughness: 0.92 });
      const auraM = new THREE.MeshBasicMaterial({ color: "#9333ea", transparent: true, opacity: 0.55 });
      for (const side of [-1, 1]) {
        const sh = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.65, 6), voidM);
        sh.position.set(side * 0.72, 1.12, 0);
        sh.rotation.z = -side * 0.4;
        waistPivot.add(sh);
      }
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.035, 8, 20), auraM);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, 0.08, 0);
      bodyGroup.add(ring);
    } else if (species === "angel") {
      // Radiant Floating Golden Halo + Articulated Multi-Feather 3D Angel Wings!
      haloRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.42, 0.055, 10, 24),
        new THREE.MeshBasicMaterial({ color: "#facc15" })
      );
      haloRing.rotation.x = Math.PI / 2;
      haloRing.position.set(0, 1.32, 0);
      headPivot.add(haloRing);

      const featherM = new THREE.MeshStandardMaterial({ color: "#fffbeb", emissive: "#fef08a", emissiveIntensity: 0.25, roughness: 0.4 });
      wingLeftPivot = new THREE.Group();
      wingRightPivot = new THREE.Group();
      wingLeftPivot.position.set(-0.22, 0.82, -0.28);
      wingRightPivot.position.set(0.22, 0.82, -0.28);
      for (const [piv, dir] of [[wingLeftPivot, -1], [wingRightPivot, 1]]) {
        const f1 = new THREE.Mesh(makeChamferBox(1.05, 0.36, 0.08, 0.03, 2), featherM);
        f1.position.set(dir * 0.62, 0.28, -0.06);
        f1.rotation.z = dir * 0.34;
        const f2 = new THREE.Mesh(makeChamferBox(0.88, 0.3, 0.08, 0.03, 2), featherM);
        f2.position.set(dir * 0.56, -0.02, -0.08);
        f2.rotation.z = dir * 0.14;
        const f3 = new THREE.Mesh(makeChamferBox(0.68, 0.24, 0.07, 0.03, 2), featherM);
        f3.position.set(dir * 0.44, -0.28, -0.1);
        f3.rotation.z = -dir * 0.08;
        piv.add(f1, f2, f3);
      }
      waistPivot.add(wingLeftPivot, wingRightPivot);
    } else if (species === "knight") {
      // Gleaming Helmet Crest Plume + Pauldrons + Royal Cape + Glowing 3D Energy Sword!
      const plumeMat = new THREE.MeshStandardMaterial({ color: accentHex === "#ffffff" ? "#dc2626" : accentHex, roughness: 0.5 });
      const plume = new THREE.Mesh(makeChamferBox(0.18, 0.34, 0.86, 0.05, 2), plumeMat);
      plume.position.set(0, 1.06, -0.05);
      headPivot.add(plume);
      const kPadX = isStickman ? 0.5 : 0.74;
      const kPadW = isStickman ? 0.34 : 0.54;
      for (const sx of [-kPadX, kPadX]) {
        const paul = new THREE.Mesh(makeStyledBox(kPadW, 0.26, isStickman ? 0.44 : 0.58, 0.06, 2), shirtMat);
        paul.position.set(sx, 1.0, 0);
        if (isInked) addInkOutline(paul, 1.08);
        waistPivot.add(paul);
      }
      const cape = new THREE.Mesh(makeChamferBox(0.96, 1.35, 0.08, 0.02, 2), plumeMat);
      cape.position.set(0, 0.32, -0.34);
      cape.rotation.x = 0.14;
      waistPivot.add(cape);
      // Glowing 3D Sword attached to right hand
      const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.08), new THREE.MeshStandardMaterial({ color: "#facc15", metalness: 0.7, roughness: 0.25 }));
      hilt.position.set(0, -0.48, 0.22);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.15, 0.045), new THREE.MeshBasicMaterial({ color: "#38bdf8" }));
      blade.position.set(0, -0.48, 0.84);
      blade.rotation.x = Math.PI / 2;
      rightArm.elbow.add(hilt, blade);
    }

    // =========================================================================
    // 3D SUPERPOWER & ANIME VFX ENGINE (10 POWERS + ENERGY BLADE + DYNAMIC GLOW)
    // =========================================================================
    const POWER_PALETTES = {
      lightning:   { main: "#38bdf8", core: "#e0f2fe", light: 0x38bdf8 },
      fire:        { main: "#f97316", core: "#fef08a", light: 0xf97316 },
      telekinesis: { main: "#d946ef", core: "#f5d0fe", light: 0xd946ef },
      energy_beam: { main: "#06b6d4", core: "#ffffff", light: 0x22d3ee },
      flight:      { main: "#60a5fa", core: "#eff6ff", light: 0x60a5fa },
      ice:         { main: "#7dd3fc", core: "#f0f9ff", light: 0x7dd3fc },
      shadow_aura: { main: "#9333ea", core: "#ef4444", light: 0x9333ea },
      golden_aura: { main: "#fbbf24", core: "#fef9c3", light: 0xfbbf24 },
      time_freeze: { main: "#eab308", core: "#fef08a", light: 0xeab308 },
      shield_dome: { main: "#22d3ee", core: "#cffafe", light: 0x22d3ee },
    };

    const powerRoot = new THREE.Group();
    powerRoot.visible = false;
    root.add(powerRoot);

    const powerLight = new THREE.PointLight(0x38bdf8, 0, 8, 1.8);
    powerLight.position.set(0, 1.7, 0.9);
    powerRoot.add(powerLight);

    // Soft feathered vertical flame-aura alpha texture (ZERO hard cylinder cutoff edge!)
    const auraTexCanvas = document.createElement("canvas");
    auraTexCanvas.width = 128;
    auraTexCanvas.height = 256;
    {
      const actx = auraTexCanvas.getContext("2d");
      actx.clearRect(0, 0, 128, 256);
      const vg = actx.createLinearGradient(0, 0, 0, 256);
      vg.addColorStop(0.0, "rgba(255,255,255,0)");
      vg.addColorStop(0.28, "rgba(255,255,255,0.45)");
      vg.addColorStop(0.75, "rgba(255,255,255,0.85)");
      vg.addColorStop(1.0, "rgba(255,255,255,0)");
      actx.fillStyle = vg;
      actx.fillRect(0, 0, 128, 256);
      // Organic wispy energy streaks
      actx.globalCompositeOperation = "destination-in";
      for (let sx = 0; sx < 128; sx += 16) {
        const sg = actx.createRadialGradient(sx + 8, 150, 4, sx + 8, 150, 48);
        sg.addColorStop(0, "rgba(255,255,255,1)");
        sg.addColorStop(1, "rgba(255,255,255,0.22)");
        actx.fillStyle = sg;
        actx.fillRect(sx, 0, 16, 256);
      }
    }
    const auraAlphaTex = new THREE.CanvasTexture(auraTexCanvas);
    const auraMat = new THREE.MeshBasicMaterial({
      color: "#38bdf8", alphaMap: auraAlphaTex, transparent: true, opacity: 0.24, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    const auraShell = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.38, 3.2, 20, 1, true), auraMat);
    auraShell.position.y = 1.6;
    powerRoot.add(auraShell);

    const shockRings = [];
    for (let ri = 0; ri < 3; ri++) {
      const rm = new THREE.MeshBasicMaterial({
        color: "#ffffff", transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95 + ri * 0.35, 0.055, 8, 28), rm);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.08 + ri * 0.06;
      powerRoot.add(ring);
      shockRings.push(ring);
    }

    const lightningGroup = new THREE.Group();
    const boltMat = new THREE.MeshBasicMaterial({ color: "#38bdf8", transparent: true, opacity: 0.92, depthWrite: false });
    const bolts = [];
    for (let bi = 0; bi < 8; bi++) {
      const bg = new THREE.Group();
      const segA = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.62, 0.042), boltMat);
      segA.position.set(0, 0.25, 0);
      segA.rotation.z = 0.42;
      const segB = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.56, 0.036), boltMat);
      segB.position.set(0.14, 0.68, 0.04);
      segB.rotation.z = -0.48;
      const segC = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.48, 0.03), boltMat);
      segC.position.set(-0.04, 1.08, -0.04);
      segC.rotation.z = 0.36;
      bg.add(segA, segB, segC);
      lightningGroup.add(bg);
      bolts.push(bg);
    }
    powerRoot.add(lightningGroup);

    const fireGroup = new THREE.Group();
    const flames = [];
    for (let fi = 0; fi < 14; fi++) {
      const fMat = new THREE.MeshBasicMaterial({
        color: fi % 2 === 0 ? "#ea580c" : "#facc15",
        transparent: true, opacity: 0.82, depthWrite: false,
      });
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.14 + (fi % 3) * 0.045, 0.68 + (fi % 4) * 0.16, 6), fMat);
      fireGroup.add(flame);
      flames.push(flame);
    }
    powerRoot.add(fireGroup);

    const tkGroup = new THREE.Group();
    const tkRocks = [];
    const tkRockMat = new THREE.MeshStandardMaterial({ color: "#475569", roughness: 0.85, emissive: "#d946ef", emissiveIntensity: 0.35 });
    for (let ti = 0; ti < 7; ti++) {
      const rMesh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2 + (ti % 3) * 0.07, 0), tkRockMat);
      tkGroup.add(rMesh);
      tkRocks.push(rMesh);
    }
    const tkRingA = new THREE.Mesh(
      new THREE.TorusGeometry(1.55, 0.045, 8, 36),
      new THREE.MeshBasicMaterial({ color: "#e879f9", transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    tkRingA.position.y = 1.6;
    tkRingA.rotation.x = 1.15;
    const tkRingB = tkRingA.clone();
    tkRingB.rotation.x = -1.15;
    tkGroup.add(tkRingA, tkRingB);
    powerRoot.add(tkGroup);

    const beamGroup = new THREE.Group();
    beamGroup.position.set(0, 0.82, 0.95);
    beamGroup.visible = false;
    const chargeOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 16, 12),
      new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    const beamCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.22, 12.5, 14, 1, true),
      new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    beamCore.rotation.x = Math.PI / 2;
    beamCore.position.z = 6.25;
    const beamOuterMat = new THREE.MeshBasicMaterial({
      color: "#22d3ee", transparent: true, opacity: 0.40, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    const beamOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 12.5, 16, 1, true), beamOuterMat);
    beamOuter.rotation.x = Math.PI / 2;
    beamOuter.position.z = 6.25;
    const beamRings = [];
    for (let bri = 0; bri < 4; bri++) {
      const br = new THREE.Mesh(
        new THREE.TorusGeometry(0.46 + bri * 0.1, 0.04, 8, 22),
        new THREE.MeshBasicMaterial({ color: "#e0f2fe", transparent: true, opacity: 0.68, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      br.position.z = 0.65 + bri * 1.9;
      beamGroup.add(br);
      beamRings.push(br);
    }
    beamGroup.add(chargeOrb, beamCore, beamOuter);
    waistPivot.add(beamGroup);

    const iceGroup = new THREE.Group();
    const iceShards = [];
    const iceMat = new THREE.MeshStandardMaterial({
      color: "#bae6fd", emissive: "#38bdf8", emissiveIntensity: 0.65, roughness: 0.1, metalness: 0.25, transparent: true, opacity: 0.84,
    });
    for (let ii = 0; ii < 10; ii++) {
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.22 + (ii % 3) * 0.06, 0), iceMat);
      shard.scale.set(0.65, 1.9, 0.65);
      iceGroup.add(shard);
      iceShards.push(shard);
    }
    powerRoot.add(iceGroup);

    const shadowGroup = new THREE.Group();
    const shadowPortal = new THREE.Mesh(
      new THREE.CircleGeometry(1.75, 24),
      new THREE.MeshBasicMaterial({ color: "#1e0536", transparent: true, opacity: 0.78, depthWrite: false })
    );
    shadowPortal.rotation.x = -Math.PI / 2;
    shadowPortal.position.y = 0.05;
    shadowGroup.add(shadowPortal);
    const shadowWisps = [];
    const wispMat = new THREE.MeshBasicMaterial({ color: "#9333ea", transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false });
    for (let si = 0; si < 10; si++) {
      const wisp = new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.65, 5), wispMat);
      shadowGroup.add(wisp);
      shadowWisps.push(wisp);
    }
    powerRoot.add(shadowGroup);

    const timeGroup = new THREE.Group();
    const chronoMat = new THREE.MeshBasicMaterial({ color: "#fde047", transparent: true, opacity: 0.82, blending: THREE.AdditiveBlending, depthWrite: false });
    const chronoRing1 = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.045, 8, 40), chronoMat);
    chronoRing1.position.y = 1.65;
    const chronoRing2 = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.04, 8, 32), chronoMat);
    chronoRing2.position.y = 1.65;
    const chronoHand = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.3, 0.04), chronoMat);
    chronoHand.position.set(0, 1.65, 0);
    timeGroup.add(chronoRing1, chronoRing2, chronoHand);
    powerRoot.add(timeGroup);

    const shieldGroup = new THREE.Group();
    const shieldShell = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.95, 1),
      new THREE.MeshBasicMaterial({ color: "#22d3ee", transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    const shieldWire = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.98, 1),
      new THREE.MeshBasicMaterial({ color: "#cffafe", wireframe: true, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    shieldShell.position.y = 1.5;
    shieldWire.position.y = 1.5;
    shieldGroup.add(shieldShell, shieldWire);
    powerRoot.add(shieldGroup);

    const flightGroup = new THREE.Group();
    const streakMat = new THREE.MeshBasicMaterial({ color: "#93c5fd", transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false });
    const flightStreaks = [];
    for (let fli = 0; fli < 6; fli++) {
      const stk = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.14, 2.2, 8), streakMat);
      stk.rotation.x = Math.PI / 2;
      flightGroup.add(stk);
      flightStreaks.push(stk);
    }
    powerRoot.add(flightGroup);

    // Glowing Energy Hand Orbs (or blazing 3D Basketball when config.prop_item === "basketball"!)
    const isBball = (config.prop_item || "").toLowerCase() === "basketball";
    let handOrbMat;
    if (isBball) {
      const bc = document.createElement("canvas");
      bc.width = 256;
      bc.height = 128;
      const bctx = bc.getContext("2d");
      bctx.fillStyle = "#f97316";
      bctx.fillRect(0, 0, 256, 128);
      bctx.strokeStyle = "#1c1917";
      bctx.lineWidth = 7;
      bctx.beginPath();
      bctx.moveTo(0, 64); bctx.lineTo(256, 64);
      bctx.moveTo(128, 0); bctx.lineTo(128, 128);
      bctx.arc(48, 64, 42, -Math.PI * 0.45, Math.PI * 0.45);
      bctx.stroke();
      bctx.beginPath();
      bctx.arc(208, 64, 42, Math.PI * 0.55, Math.PI * 1.45);
      bctx.stroke();
      const bTex = new THREE.CanvasTexture(bc);
      bTex.encoding = THREE.sRGBEncoding;
      handOrbMat = new THREE.MeshStandardMaterial({
        map: bTex,
        emissive: "#f97316",
        emissiveIntensity: 0.48,
        roughness: 0.42,
      });
    } else {
      handOrbMat = new THREE.MeshBasicMaterial({ color: "#38bdf8", transparent: true, opacity: 0.72, depthWrite: false });
    }
    const orbRad = isBball ? 0.34 : 0.19;
    const leftHandOrb = new THREE.Mesh(new THREE.SphereGeometry(orbRad, 14, 12), handOrbMat);
    leftHandOrb.position.set(0, -0.45, isBball ? 0.16 : 0.06);
    leftHandOrb.visible = false;
    leftArm.elbow.add(leftHandOrb);
    const rightHandOrb = new THREE.Mesh(new THREE.SphereGeometry(orbRad, 14, 12), handOrbMat);
    rightHandOrb.position.set(0, -0.45, isBball ? 0.16 : 0.06);
    rightHandOrb.visible = false;
    rightArm.elbow.add(rightHandOrb);

    const energySwordGroup = new THREE.Group();
    energySwordGroup.visible = false;
    {
      const eHilt = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.42, 8), new THREE.MeshStandardMaterial({ color: "#18181b", metalness: 0.8, roughness: 0.25 }));
      eHilt.position.set(0, -0.46, 0.14);
      eHilt.rotation.x = Math.PI / 2;
      const eBlade = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 1.85, 0.045),
        new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.96, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      eBlade.position.set(0, -0.46, 1.18);
      eBlade.rotation.x = Math.PI / 2;
      const eGlow = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 1.95, 0.14),
        new THREE.MeshBasicMaterial({ color: "#38bdf8", transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      eGlow.position.set(0, -0.46, 1.18);
      eGlow.rotation.x = Math.PI / 2;
      energySwordGroup.add(eHilt, eBlade, eGlow);
      rightArm.elbow.add(energySwordGroup);
    }

    // =========================================================================
    // INTENSE 3D ANIME COMBAT VFX: STRIKE ARCS, IMPACT STARBURSTS, FLYING PROJECTILES & DEBRIS!
    // =========================================================================
    const combatBurstGroup = new THREE.Group();
    combatBurstGroup.position.set(0, 0.72, 1.38);
    combatBurstGroup.visible = false;
    const burstCoreMat = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
    const burstCore = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), burstCoreMat);
    const burstRingMat = new THREE.MeshBasicMaterial({ color: "#fef08a", transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const burstRingA = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.065, 8, 22), burstRingMat);
    const burstRingB = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.055, 8, 20), burstRingMat);
    burstRingB.rotation.y = Math.PI / 2;
    const burstSpikes = [];
    const burstSpikeMat = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
    for (let bsi = 0; bsi < 8; bsi++) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.95, 5), burstSpikeMat);
      const ang = (bsi / 8) * Math.PI * 2;
      sp.position.set(Math.cos(ang) * 0.55, Math.sin(ang) * 0.55, 0);
      sp.rotation.z = ang - Math.PI / 2;
      combatBurstGroup.add(sp);
      burstSpikes.push(sp);
    }
    combatBurstGroup.add(burstCore, burstRingA, burstRingB);
    waistPivot.add(combatBurstGroup);

    const strikeArcMat = new THREE.MeshBasicMaterial({ color: "#38bdf8", transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const strikeArcMesh = new THREE.Mesh(new THREE.TorusGeometry(1.28, 0.11, 8, 24, Math.PI * 0.95), strikeArcMat);
    strikeArcMesh.position.set(0, 0.65, 0.45);
    strikeArcMesh.visible = false;
    waistPivot.add(strikeArcMesh);

    // Flying Energy Projectile / Blazing 3D Basketball Comet + Impact Blast Explosion!
    const projectileGroup = new THREE.Group();
    projectileGroup.visible = false;
    const projBallMat = isBball
      ? handOrbMat
      : new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.96, blending: THREE.AdditiveBlending, depthWrite: false });
    const projBall = new THREE.Mesh(new THREE.SphereGeometry(isBball ? 0.44 : 0.36, 16, 14), projBallMat);
    const projAuraMat = new THREE.MeshBasicMaterial({ color: isBball ? "#f97316" : "#38bdf8", transparent: true, opacity: 0.52, blending: THREE.AdditiveBlending, depthWrite: false });
    const projAura = new THREE.Mesh(new THREE.SphereGeometry(0.66, 14, 12), projAuraMat);
    const projTailMat = new THREE.MeshBasicMaterial({ color: isBball ? "#fde047" : "#bae6fd", transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const projTail = new THREE.Mesh(new THREE.ConeGeometry(0.54, 2.3, 12, 1, true), projTailMat);
    projTail.rotation.x = -Math.PI / 2;
    projTail.position.z = -1.15;
    const projBlastRingMat = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const projBlastRing = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.12, 8, 28), projBlastRingMat);
    projBlastRing.visible = false;
    projectileGroup.add(projBall, projAura, projTail, projBlastRing);
    root.add(projectileGroup);

    // Erupting Cobblestone Impact Debris Chunks (ground_slam & combo finishers!)
    const debrisGroup = new THREE.Group();
    debrisGroup.visible = false;
    const debrisMat = new THREE.MeshStandardMaterial({ color: "#57534e", roughness: 0.88 });
    const debrisChunks = [];
    for (let di = 0; di < 8; di++) {
      const ch = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14 + (di % 3) * 0.055, 0), debrisMat);
      debrisGroup.add(ch);
      debrisChunks.push(ch);
    }
    root.add(debrisGroup);

    let lastPowerMeta = { active: false, intensity: 0, color: "#38bdf8", burst: false };

    function computeBlink(t) {
      const period = 3.1 + idSeed * 1.3;
      const local = (t + idSeed * 5.0) % period;
      return local < 0.13 ? Math.sin((local / 0.13) * Math.PI) : 0;
    }

    function resolveActiveExpression(state, progress) {
      const targetExpr = state.expression || "neutral";
      if (state.start_expression && progress < (state.reaction_at || 0.28)) {
        return state.start_expression;
      }
      return targetExpr;
    }

    function updateAnimation(t, progress, state, sceneContext) {
      const act = state.action || "idle";
      const reactAt = state.reaction_at !== undefined ? state.reaction_at : 0.24;

      const startPos = state.position || [0, 0, 0];
      let baseRotY = ((state.rotation_y || 0) * Math.PI) / 180;
      let isMoving = false;

      if (state.move_to) {
        const endPos = state.move_to;
        const dx = endPos[0] - startPos[0];
        const dy = endPos[1] - startPos[1];
        const dz = endPos[2] - startPos[2];
        const dist = Math.hypot(dx, dz);

        const stopPoint = act === "walk_and_stop" ? 0.56 : act === "run" || act === "sprint_camera" ? 0.92 : 0.9;
        const mProg = smoothstep(0.0, stopPoint, progress);
        root.position.set(startPos[0] + dx * mProg, startPos[1] + dy * mProg, startPos[2] + dz * mProg);

        if (dist > 0.2 && progress < stopPoint - 0.02) {
          baseRotY = Math.atan2(dx, dz);
          isMoving = true;
        }
      } else {
        root.position.set(startPos[0], startPos[1], startPos[2]);
      }

      if (act === "step_back" || act === "startle_jump") {
        const recoilAmt = act === "step_back" ? 0.92 : 0.36;
        const recoil = smoothstep(reactAt * 0.85, Math.min(0.96, reactAt + 0.42), progress) * recoilAmt;
        root.position.x -= Math.sin(baseRotY) * recoil;
        root.position.z -= Math.cos(baseRotY) * recoil;
      }

      root.rotation.set(0, baseRotY, 0);
      bodyGroup.position.set(0, 0, 0);
      bodyGroup.rotation.set(0, 0, 0);
      bodyGroup.scale.set(1, 1, 1);
      waistPivot.rotation.set(0, 0, 0);
      headPivot.rotation.set(0, 0, 0);
      // True outward neutral shoulder hang (leftArm at -X -> z < 0 outward; rightArm at +X -> z > 0 outward!)
      leftArm.shoulder.rotation.set(0, 0, -0.09);
      leftArm.elbow.rotation.set(-0.18, 0, 0);
      rightArm.shoulder.rotation.set(0, 0, 0.09);
      rightArm.elbow.rotation.set(-0.18, 0, 0);
      leftLeg.hip.rotation.set(0, 0, 0);
      leftLeg.knee.rotation.set(0, 0, 0);
      rightLeg.hip.rotation.set(0, 0, 0);
      rightLeg.knee.rotation.set(0, 0, 0);

      // Volume-preserving Disney/Pixar Squash & Stretch helper!
      let stretchY = 1.0;
      let impactPulse = 0.0;
      function applySquashStretch(syRaw) {
        const sy = clamp(syRaw, 0.89, 1.13);
        const sxz = 1 / Math.sqrt(sy);
        bodyGroup.scale.set(sxz, sy, sxz);
      }

      let gazeYaw = 0;
      let gazePitch = 0;
      if (sceneContext && !isMoving) {
        let lookWorld = null;
        if (state.look_at === "sky") {
          lookWorld = new THREE.Vector3(root.position.x, root.position.y + 18, root.position.z - 8);
        } else if (state.look_at === "camera" && sceneContext.cameraPos) {
          lookWorld = sceneContext.cameraPos;
        } else if (state.look_at === "prop" && sceneContext.primaryPropPos) {
          lookWorld = sceneContext.primaryPropPos;
        } else if (state.look_at && sceneContext.charactersMap && sceneContext.charactersMap[state.look_at]) {
          lookWorld = sceneContext.charactersMap[state.look_at].getFocusPoint();
        } else if (sceneContext.charactersMap) {
          let bestDist = 7.5;
          for (const otherId of Object.keys(sceneContext.charactersMap)) {
            if (otherId === config.id) continue;
            const other = sceneContext.charactersMap[otherId];
            if (!other.root.visible) continue;
            const d = other.root.position.distanceTo(root.position);
            if (d < bestDist) {
              bestDist = d;
              lookWorld = other.getFocusPoint();
            }
          }
        }
        if (lookWorld) {
          const headWorld = new THREE.Vector3(root.position.x, root.position.y + 2.2 * scale, root.position.z);
          const toTarget = lookWorld.clone().sub(headWorld);
          const worldYaw = Math.atan2(toTarget.x, toTarget.z);
          let relYaw = worldYaw - baseRotY;
          while (relYaw > Math.PI) relYaw -= Math.PI * 2;
          while (relYaw < -Math.PI) relYaw += Math.PI * 2;
          if (Math.abs(relYaw) < 2.2) {
            gazeYaw = clamp(relYaw, -0.78, 0.78);
            const horiz = Math.max(0.5, Math.hypot(toTarget.x, toTarget.z));
            gazePitch = clamp(-Math.atan2(toTarget.y, horiz), -0.68, 0.38);
          }
        }
      }

      const breath = Math.sin(t * 2.1 + idSeed * 6) * 0.016;
      let effectiveAct = act;
      if ((act === "walk" || act === "walk_and_stop" || act === "talking_walk" || act === "run") && state.move_to && !isMoving) {
        effectiveAct = state.speaking ? "talk" : "idle";
      }

      phoneProp.visible = effectiveAct === "film_phone";
      trayProp.visible = effectiveAct === "eat_lunch";
      if (storyHandProp.children.length > 0) {
        storyHandProp.visible = !phoneProp.visible && !trayProp.visible && effectiveAct !== "sword_slash";
      }

      let inSpeechWindow = false;
      if (state.speaking) {
        if (state.speech_window && state.speech_window.length === 2) {
          inSpeechWindow = progress >= state.speech_window[0] && progress <= state.speech_window[1];
        } else {
          inSpeechWindow = progress > 0.12 && progress < 0.84;
        }
      }

      if (effectiveAct === "walk" || effectiveAct === "walk_and_stop" || effectiveAct === "talking_walk") {
        // Fluid natural walk cycle: pelvis counter-rotation, lateral weight shift, phase-lagged elbow follow-through & heel-strike squash!
        const walkEnv = state.move_to ? smoothstep(0.0, 0.08, progress) * (1 - smoothstep(0.5, 0.62, progress) * (act === "walk_and_stop" ? 1 : 0)) : 1.0;
        const phase = t * 6.8 + idSeed * 3.0;
        const s = Math.sin(phase) * walkEnv;
        const c = Math.cos(phase) * walkEnv;
        const lagL = Math.sin(phase - 0.55) * walkEnv;
        const lagR = Math.sin(phase + Math.PI - 0.55) * walkEnv;
        leftLeg.hip.rotation.x = s * 0.56;
        leftLeg.knee.rotation.x = Math.max(0, -c) * 0.52;
        rightLeg.hip.rotation.x = -s * 0.56;
        rightLeg.knee.rotation.x = Math.max(0, c) * 0.52;
        leftArm.shoulder.rotation.x = -s * 0.52;
        leftArm.elbow.rotation.x = -0.18 - Math.max(0, -lagL) * 0.34;
        rightArm.shoulder.rotation.x = s * 0.52;
        rightArm.elbow.rotation.x = -0.18 - Math.max(0, -lagR) * 0.34;
        bodyGroup.position.y = Math.abs(c) * 0.068;
        bodyGroup.position.x = s * 0.036;
        waistPivot.rotation.x = 0.065 * walkEnv;
        waistPivot.rotation.y = -s * 0.14;
        waistPivot.rotation.z = -s * 0.038;
        headPivot.rotation.y = gazeYaw * 0.58 + s * 0.06;
        headPivot.rotation.z = s * 0.03;
        stretchY = 1.0 + (Math.abs(c) - 0.5) * 0.045 * walkEnv;
      } else if (effectiveAct === "run" || effectiveAct === "sprint_camera") {
        // Energetic fluid sprint with torso drive, airborne stretch & pumping elbow lag!
        const phase = t * 12.0 + idSeed * 5;
        const s = Math.sin(phase);
        const c = Math.cos(phase);
        leftLeg.hip.rotation.x = s * 0.96;
        leftLeg.knee.rotation.x = Math.max(0, -c) * 0.94;
        rightLeg.hip.rotation.x = -s * 0.96;
        rightLeg.knee.rotation.x = Math.max(0, c) * 0.94;
        leftArm.shoulder.rotation.x = -s * 0.98;
        leftArm.elbow.rotation.x = -0.78 - Math.max(0, Math.sin(phase - 0.5)) * 0.35;
        rightArm.shoulder.rotation.x = s * 0.98;
        rightArm.elbow.rotation.x = -0.78 - Math.max(0, -Math.sin(phase - 0.5)) * 0.35;
        waistPivot.rotation.x = 0.25;
        waistPivot.rotation.y = -s * 0.18;
        waistPivot.rotation.z = -s * 0.05;
        bodyGroup.position.y = Math.abs(c) * 0.15;
        stretchY = 1.0 + (Math.abs(c) - 0.45) * 0.085;
      } else if (effectiveAct === "lie_down") {
        // Sleeping on cardboard floor (00:37-00:38!)
        bodyGroup.rotation.x = -Math.PI / 2;
        bodyGroup.position.set(0, 0.28, 0.8);
        leftArm.shoulder.rotation.z = 0.18;
        rightArm.shoulder.rotation.z = -0.18;
        headPivot.rotation.z = Math.sin(t * 1.4) * 0.04;
      } else if (effectiveAct === "peek_counter" || effectiveAct === "crouch_hide") {
        const peekRaise = effectiveAct === "peek_counter" ? smoothstep(0.18, 0.52, progress) : 0;
        const crouch = 1 - peekRaise * 0.52;
        bodyGroup.position.y = -0.42 * crouch;
        waistPivot.rotation.x = 0.24 * crouch;
        leftLeg.hip.rotation.x = -0.85 * crouch;
        leftLeg.knee.rotation.x = 1.45 * crouch;
        rightLeg.hip.rotation.x = -0.85 * crouch;
        rightLeg.knee.rotation.x = 1.45 * crouch;
        headPivot.rotation.y = gazeYaw * 0.65;
        headPivot.rotation.x = -0.18 * crouch;
      } else if (effectiveAct === "touch_door") {
        // Iconic Bunker 100 Vault Door hand-touch (00:59-01:00!)
        const reach = smoothstep(0.12, 0.48, progress);
        rightArm.shoulder.rotation.x = -1.62 * reach;
        rightArm.elbow.rotation.x = -0.15 * reach;
        waistPivot.rotation.x = 0.1 * reach;
        headPivot.rotation.x = -0.25 * reach;
        bodyGroup.position.y = breath;
      } else if (effectiveAct === "type_console") {
        // Searching name at command center keyboard (01:11-01:12!)
        const typeFast = Math.sin(t * 18.0) * 0.12;
        leftArm.shoulder.rotation.x = -1.05 + typeFast;
        leftArm.elbow.rotation.x = -0.65;
        rightArm.shoulder.rotation.x = -1.05 - typeFast;
        rightArm.elbow.rotation.x = -0.65;
        waistPivot.rotation.x = 0.12;
        headPivot.rotation.x = -0.22;
      } else if (effectiveAct === "bow_kneel" || effectiveAct === "kneel") {
        const down = smoothstep(0.08, 0.42, progress);
        bodyGroup.position.y = -0.46 * down;
        leftLeg.hip.rotation.x = -1.1 * down;
        leftLeg.knee.rotation.x = 1.65 * down;
        rightLeg.hip.rotation.x = -0.4 * down;
        rightLeg.knee.rotation.x = 1.55 * down;
        waistPivot.rotation.x = (effectiveAct === "bow_kneel" ? 0.48 : 0.22) * down;
        headPivot.rotation.x = (effectiveAct === "bow_kneel" ? 0.35 : 0.1) * down;
      } else if (effectiveAct === "stare_freeze") {
        // Crowd freezes and slowly rotates head toward protagonist (00:48-00:49!)
        const turnP = smoothstep(0.15, 0.55, progress);
        headPivot.rotation.y = gazeYaw * 0.9 * turnP;
        waistPivot.rotation.y = gazeYaw * 0.28 * turnP;
        if (isZombie) {
          leftArm.shoulder.rotation.x = -1.25;
          rightArm.shoulder.rotation.x = -1.18;
        }
        bodyGroup.position.y = breath;
      } else if (effectiveAct === "film_phone") {
        // Energetic livestreamer holding up glowing smartphone & gesturing eagerly with free hand!
        const sway = Math.sin(t * 3.4 + idSeed * 5);
        rightArm.shoulder.rotation.x = -1.42 + sway * 0.08;
        rightArm.shoulder.rotation.z = -0.14;
        rightArm.elbow.rotation.x = -0.58;
        leftArm.shoulder.rotation.x = -0.78 - Math.abs(sway) * 0.48;
        leftArm.shoulder.rotation.z = 0.22;
        leftArm.elbow.rotation.x = -0.75 + Math.sin(t * 6.5) * 0.28;
        waistPivot.rotation.y = gazeYaw * 0.35 + sway * 0.08;
        waistPivot.rotation.x = 0.06;
        headPivot.rotation.y = gazeYaw * 0.72;
        headPivot.rotation.z = sway * 0.06;
        bodyGroup.position.y = Math.abs(sway) * 0.055;
      } else if (effectiveAct === "facepalm") {
        // Multi-phase comic disbelief: notice -> hand raised in front of brow (zero head clip!) -> slow embarrassed head-shake!
        const slap = smoothstep(reactAt * 0.7, Math.min(0.95, reactAt + 0.24), progress);
        const shake = slap * Math.sin(t * 7.5) * 0.14;
        rightArm.shoulder.rotation.x = -1.92 * slap;
        rightArm.shoulder.rotation.z = -0.2 * slap;
        rightArm.elbow.rotation.x = -0.95 * slap;
        leftArm.shoulder.rotation.z = 0.12 * slap;
        leftArm.elbow.rotation.x = -0.35 * slap;
        waistPivot.rotation.x = 0.08 * slap;
        headPivot.rotation.x = 0.12 * slap;
        headPivot.rotation.y = gazeYaw * 0.38 * (1 - slap) + shake;
        bodyGroup.position.y = breath - 0.03 * slap;
      } else if (effectiveAct === "point_cheer") {
        // Joyful fluid point & open-chest cheer (proper outward shoulder Z — zero inward arm crossing!)
        const bounce = Math.sin(t * 5.2 + idSeed * 4);
        const hop = Math.max(0, bounce);
        const reach = smoothstep(0.05, 0.28, progress);
        rightArm.shoulder.rotation.x = (-1.65 - hop * 0.22) * reach;
        rightArm.shoulder.rotation.z = (0.28 + hop * 0.08) * reach;
        rightArm.elbow.rotation.x = -0.24 * reach;
        leftArm.shoulder.rotation.x = (-0.95 - hop * 0.28) * reach;
        leftArm.shoulder.rotation.z = (-0.26 - hop * 0.08) * reach;
        leftArm.elbow.rotation.x = -0.62 * reach;
        waistPivot.rotation.x = 0.09 * reach;
        waistPivot.rotation.y = gazeYaw * 0.42 + bounce * 0.05;
        headPivot.rotation.y = gazeYaw * 0.78;
        headPivot.rotation.z = bounce * 0.07;
        bodyGroup.position.y = hop * 0.075;
        stretchY = 1.0 + (hop - 0.35) * 0.05;
      } else if (effectiveAct === "eat_lunch") {
        // Holding carinderia lunch tray, then freezing mid-meal in shock when crowd notices!
        const shocked = smoothstep(reactAt, Math.min(0.95, reactAt + 0.2), progress);
        rightArm.shoulder.rotation.x = -1.05;
        rightArm.shoulder.rotation.z = 0.12;
        rightArm.elbow.rotation.x = -0.75;
        leftArm.shoulder.rotation.x = -1.05;
        leftArm.shoulder.rotation.z = -0.12;
        leftArm.elbow.rotation.x = -0.75;
        headPivot.rotation.y = gazeYaw * 0.75 + Math.sin(t * 2.4) * 0.14 * shocked;
        headPivot.rotation.x = -0.1 * shocked;
        waistPivot.rotation.y = shocked * Math.sin(t * 1.8) * 0.22;
        bodyGroup.position.y = breath + shocked * 0.03;
      } else if (effectiveAct === "talk" || effectiveAct === "warn") {
        // Studio-grade asymmetric multi-harmonic storytelling gestures with true outward elbow clearance!
        const lift = inSpeechWindow ? 0.94 : Math.max(0.46, gestureWindow(t, 0.12, 3.2));
        const waveR = Math.sin(t * 3.8 + idSeed * 4) * 0.72 + Math.sin(t * 1.9 + 0.8) * 0.28;
        const waveL = Math.cos(t * 2.9 + idSeed * 7) * 0.68 + Math.sin(t * 1.5) * 0.32;
        const lagR = Math.sin(t * 3.8 + idSeed * 4 - 0.55);
        const lagL = Math.cos(t * 2.9 + idSeed * 7 - 0.55);
        const weightShift = Math.sin(t * 1.45 + idSeed * 5);
        bodyGroup.position.x = weightShift * 0.045;
        bodyGroup.position.y = breath + Math.abs(waveR) * 0.028;
        waistPivot.rotation.y = gazeYaw * 0.34 + waveR * 0.085;
        waistPivot.rotation.x = 0.045 + Math.abs(waveR) * 0.04;
        waistPivot.rotation.z = weightShift * 0.032;
        rightArm.shoulder.rotation.x = (-0.98 + waveR * 0.34) * lift;
        rightArm.shoulder.rotation.z = (0.18 + Math.abs(waveR) * 0.12) * lift;
        rightArm.elbow.rotation.x = (-0.72 + lagR * 0.26) * lift;
        leftArm.shoulder.rotation.x = (-0.64 - waveL * 0.28) * lift;
        leftArm.shoulder.rotation.z = (-0.16 - Math.abs(waveL) * 0.1) * lift;
        leftArm.elbow.rotation.x = (-0.62 - lagL * 0.22) * lift;
        headPivot.rotation.y = gazeYaw * 0.82 + waveL * 0.06;
        headPivot.rotation.x = gazePitch * 0.65 + waveR * 0.07;
        headPivot.rotation.z = waveL * 0.048;
        stretchY = 1.0 + waveR * 0.02 * lift;
      } else if (effectiveAct === "startle_jump" || effectiveAct === "step_back") {
        // Silky Pixar anticipation -> reactive recoil / blast brace -> staggered recovery (zero stiff statue freeze!)
        const preDip = bellCurve(progress, Math.max(0, reactAt - 0.1), reactAt);
        const hop = bellCurve(progress, reactAt, Math.min(1, reactAt + 0.28)) * (effectiveAct === "startle_jump" ? 0.26 : 0.12);
        const brace = smoothstep(reactAt * 0.85, Math.min(0.95, reactAt + 0.24), progress);
        const sway = Math.sin(t * 5.2 + idSeed * 3) * 0.06 * brace;
        waistPivot.rotation.x = -0.22 * brace + 0.12 * preDip + sway * 0.4;
        waistPivot.rotation.z = sway;
        leftArm.shoulder.rotation.x = (-1.18 + sway) * brace;
        leftArm.shoulder.rotation.z = (-0.34 - Math.abs(sway)) * brace;
        leftArm.elbow.rotation.x = -0.82 * brace;
        rightArm.shoulder.rotation.x = (-1.22 - sway) * brace;
        rightArm.shoulder.rotation.z = (0.34 + Math.abs(sway)) * brace;
        rightArm.elbow.rotation.x = -0.84 * brace;
        leftLeg.hip.rotation.x = -0.24 * brace;
        leftLeg.knee.rotation.x = (preDip * 0.4 + 0.36 * brace);
        rightLeg.hip.rotation.x = 0.22 * brace;
        rightLeg.knee.rotation.x = (preDip * 0.4 + 0.24 * brace);
        headPivot.rotation.y = gazeYaw * 0.82 + sway * 0.9;
        headPivot.rotation.x = gazePitch * 0.65 - 0.12 * brace;
        bodyGroup.position.y = Math.max(-0.1, hop - preDip * 0.08 - brace * 0.06);
        stretchY = 1.0 + hop * 0.26 - preDip * 0.08;
      } else if (effectiveAct === "look_up" || effectiveAct === "point_up") {
        const raise = smoothstep(0.06, 0.38, progress);
        const sway = Math.sin(t * 2.1 + idSeed * 4) * 0.04;
        headPivot.rotation.x = -0.62 * raise + sway;
        waistPivot.rotation.x = -0.08 * raise;
        if (effectiveAct === "point_up") {
          rightArm.shoulder.rotation.x = -2.25 * raise;
          rightArm.shoulder.rotation.z = 0.24 * raise;
        } else {
          leftArm.shoulder.rotation.x = -0.25 * raise;
          leftArm.shoulder.rotation.z = -0.18 * raise;
          rightArm.shoulder.rotation.x = -0.32 * raise;
          rightArm.shoulder.rotation.z = 0.18 * raise;
        }
        bodyGroup.position.y = breath;
      } else if (effectiveAct === "cover_mouth") {
        const flinch = smoothstep(0.0, 0.22, progress);
        leftArm.shoulder.rotation.x = -1.48 * flinch;
        leftArm.shoulder.rotation.z = 0.28 * flinch;
        leftArm.elbow.rotation.x = -1.18 * flinch;
        rightArm.shoulder.rotation.x = -1.48 * flinch;
        rightArm.shoulder.rotation.z = -0.28 * flinch;
        rightArm.elbow.rotation.x = -1.18 * flinch;
        headPivot.rotation.y = gazeYaw * 0.7;
        bodyGroup.position.y = breath;
      } else if (effectiveAct === "sit") {
        bodyGroup.position.y = -0.42;
        leftLeg.hip.rotation.x = -1.45;
        leftLeg.knee.rotation.x = 1.45;
        rightLeg.hip.rotation.x = -1.45;
        rightLeg.knee.rotation.x = 1.45;
        headPivot.rotation.y = gazeYaw * 0.8;
      } else if (effectiveAct === "inspect" || effectiveAct === "peek") {
        const lean = smoothstep(0.05, 0.35, progress);
        waistPivot.rotation.x = 0.26 * lean;
        rightArm.shoulder.rotation.x = -0.88 * lean;
        rightArm.shoulder.rotation.z = 0.18 * lean;
        headPivot.rotation.y = gazeYaw * 0.75 + Math.sin(t * 2.0) * 0.06;
      } else if (effectiveAct === "wave" || effectiveAct === "celebrate" || effectiveAct === "mic_drop") {
        // Joyful WIDE-OPEN V victory celebration (true outward shoulder Z so arms NEVER cross over the face!)
        const cycle = Math.sin(t * 4.6 + idSeed * 3);
        const hop = Math.pow(Math.max(0, cycle), 1.35);
        const lag = Math.sin(t * 4.6 + idSeed * 3 - 0.45);
        const isCeleb = effectiveAct === "celebrate" || effectiveAct === "mic_drop";
        const raise = smoothstep(0.0, 0.18, progress);
        rightArm.shoulder.rotation.x = (-2.42 + lag * 0.18) * raise;
        rightArm.shoulder.rotation.z = (0.54 + Math.sin(t * 4.6 - 0.3) * 0.14) * raise;
        rightArm.elbow.rotation.x = (-0.28 - hop * 0.22) * raise;
        if (isCeleb) {
          leftArm.shoulder.rotation.x = (-2.42 - lag * 0.16) * raise;
          leftArm.shoulder.rotation.z = (-0.54 - Math.cos(t * 4.6 - 0.3) * 0.14) * raise;
          leftArm.elbow.rotation.x = (-0.28 - hop * 0.22) * raise;
          leftLeg.knee.rotation.x = hop * 0.28;
          rightLeg.knee.rotation.x = hop * 0.22;
          bodyGroup.position.y = hop * 0.18;
          waistPivot.rotation.z = Math.sin(t * 2.8) * 0.06;
          waistPivot.rotation.y = Math.sin(t * 2.3) * 0.12;
          stretchY = 1.0 + (hop - 0.35) * 0.085;
        } else {
          leftArm.shoulder.rotation.x = -0.25;
          leftArm.shoulder.rotation.z = -0.18;
          leftArm.elbow.rotation.x = -0.45;
          bodyGroup.position.y = hop * 0.055;
          stretchY = 1.0 + (hop - 0.4) * 0.035;
        }
        headPivot.rotation.y = gazeYaw * 0.72 + Math.sin(t * 2.3) * 0.07;
        headPivot.rotation.z = Math.sin(t * 3.4) * 0.065;
      } else if (effectiveAct === "power_charge") {
        // Silky 3-Phase Anime Hero Power Awakening (anticipation crouch -> dramatic chest-open surge -> poised living hover!)
        const antic = bellCurve(progress, 0.0, 0.26);
        const surge = smoothstep(0.18, 0.52, progress);
        const settle = smoothstep(0.58, 0.85, progress);
        const breathe = Math.sin(t * 2.8 + idSeed * 4);
        const sway = Math.sin(t * 1.65 + idSeed * 3);
        const floatY = surge * (0.16 + breathe * 0.045) - antic * 0.18;
        bodyGroup.position.y = floatY;
        bodyGroup.position.x = sway * 0.055 * surge;
        waistPivot.rotation.x = 0.18 * antic - 0.15 * surge * (1 - settle * 0.45) + breathe * 0.035;
        waistPivot.rotation.y = gazeYaw * 0.28 + sway * 0.14 * surge;
        waistPivot.rotation.z = sway * 0.05 * surge;
        leftLeg.hip.rotation.z = -0.18 * surge;
        rightLeg.hip.rotation.z = 0.18 * surge;
        leftLeg.hip.rotation.x = -0.28 * antic - 0.16 * surge;
        leftLeg.knee.rotation.x = 0.55 * antic + 0.26 * surge;
        rightLeg.hip.rotation.x = -0.28 * antic + 0.14 * surge;
        rightLeg.knee.rotation.x = 0.55 * antic + 0.18 * surge;
        leftArm.shoulder.rotation.x = 0.42 * antic - (0.68 - settle * 0.18) * surge + breathe * 0.09;
        leftArm.shoulder.rotation.z = -0.24 * antic - (0.62 - settle * 0.16) * surge - Math.abs(breathe) * 0.08;
        leftArm.elbow.rotation.x = -0.88 * antic - (0.58 + settle * 0.14) * surge + Math.sin(t * 2.8 - 0.5) * 0.12;
        rightArm.shoulder.rotation.x = 0.42 * antic - (0.76 - settle * 0.14) * surge - breathe * 0.09;
        rightArm.shoulder.rotation.z = 0.24 * antic + (0.62 - settle * 0.16) * surge + Math.abs(breathe) * 0.08;
        rightArm.elbow.rotation.x = -0.88 * antic - (0.52 + settle * 0.16) * surge - Math.sin(t * 2.8 - 0.5) * 0.12;
        headPivot.rotation.x = 0.18 * antic - 0.14 * surge * (1 - settle * 0.5) + breathe * 0.03;
        headPivot.rotation.y = gazeYaw * 0.65 - sway * 0.08;
        headPivot.rotation.z = -sway * 0.04;
        stretchY = 1.0 - antic * 0.07 + surge * 0.045 + breathe * 0.015;
        impactPulse = bellCurve(progress, 0.24, 0.40) * 0.65;
      } else if (effectiveAct === "cast_beam") {
        // Silky Martial-Arts Kamehameha Flow: Deep hip-cup charge -> Explosive Forward Lunge Thrust -> Living Beam Push!
        const windup = smoothstep(0.0, 0.24, progress) * (1 - smoothstep(0.26, 0.40, progress));
        const fire = smoothstep(0.26, 0.42, progress);
        const pushPulse = Math.sin(t * 4.5 + idSeed * 3) * fire;
        bodyGroup.position.y = -0.14 * windup - 0.10 * fire + pushPulse * 0.025;
        bodyGroup.position.z = -0.18 * windup + 0.34 * fire - Math.abs(pushPulse) * 0.05;
        leftLeg.hip.rotation.x = -0.42 * fire - 0.25 * windup;
        leftLeg.knee.rotation.x = 0.58 * fire + 0.48 * windup;
        rightLeg.hip.rotation.x = 0.36 * fire - 0.18 * windup;
        rightLeg.knee.rotation.x = 0.26 * fire + 0.42 * windup;
        waistPivot.rotation.y = -0.52 * windup + 0.06 * fire + pushPulse * 0.035;
        waistPivot.rotation.x = -0.14 * windup + 0.18 * fire + pushPulse * 0.03;
        leftArm.shoulder.rotation.x = -0.82 * windup - (1.52 + pushPulse * 0.06) * fire;
        leftArm.shoulder.rotation.z = 0.34 * windup + 0.14 * fire;
        leftArm.elbow.rotation.x = -1.25 * windup - 0.16 * fire;
        rightArm.shoulder.rotation.x = -0.68 * windup - (1.52 - pushPulse * 0.06) * fire;
        rightArm.shoulder.rotation.z = 0.12 * windup - 0.14 * fire;
        rightArm.elbow.rotation.x = -1.35 * windup - 0.16 * fire;
        headPivot.rotation.y = gazeYaw * 0.55 - waistPivot.rotation.y * 0.55;
        headPivot.rotation.x = -0.08 * fire + 0.08 * windup;
        stretchY = 1.0 - windup * 0.06 + bellCurve(progress, 0.26, 0.44) * 0.08;
        impactPulse = bellCurve(progress, 0.28, 0.46) * 0.95;
      } else if (effectiveAct === "levitate_cast") {
        // Silky Weightless Superhero Ascension with graceful S-curve float & wide sweeping arms!
        const rise = smoothstep(0.04, 0.40, progress);
        const hover = Math.sin(t * 2.15 + idSeed * 4) * 0.16;
        const driftX = Math.sin(t * 1.25 + idSeed * 2) * 0.24 * rise;
        const bank = Math.cos(t * 1.25 + idSeed * 2) * 0.09 * rise;
        bodyGroup.position.y = rise * 1.22 + hover * rise;
        bodyGroup.position.x = driftX;
        waistPivot.rotation.x = -0.12 * rise + Math.sin(t * 1.8) * 0.04;
        waistPivot.rotation.z = -bank;
        waistPivot.rotation.y = Math.sin(t * 1.1) * 0.16 * rise;
        leftLeg.hip.rotation.x = (0.18 + Math.sin(t * 2.0) * 0.09) * rise;
        leftLeg.knee.rotation.x = (0.36 + Math.cos(t * 2.0) * 0.1) * rise;
        rightLeg.hip.rotation.x = (0.06 - Math.sin(t * 2.0) * 0.09) * rise;
        rightLeg.knee.rotation.x = (0.24 - Math.cos(t * 2.0) * 0.08) * rise;
        leftArm.shoulder.rotation.x = (-0.75 + Math.sin(t * 2.2) * 0.16) * rise;
        leftArm.shoulder.rotation.z = (-0.84 - Math.sin(t * 2.4) * 0.14) * rise;
        leftArm.elbow.rotation.x = (-0.34 + Math.cos(t * 2.2 - 0.5) * 0.14) * rise;
        rightArm.shoulder.rotation.x = (-0.75 - Math.sin(t * 2.2) * 0.16) * rise;
        rightArm.shoulder.rotation.z = (0.84 + Math.sin(t * 2.4) * 0.14) * rise;
        rightArm.elbow.rotation.x = (-0.34 - Math.cos(t * 2.2 - 0.5) * 0.14) * rise;
        headPivot.rotation.x = -0.14 * rise + Math.sin(t * 1.7) * 0.04;
        headPivot.rotation.y = gazeYaw * 0.65 - waistPivot.rotation.y * 0.4;
        stretchY = 1.0 + rise * 0.045 + Math.sin(t * 2.15) * 0.02;
      } else if (effectiveAct === "hero_fly") {
        // TRUE SWEEPING SUPERHERO FLIGHT: Smooth takeoff -> dynamic forward & banking glide across the scene!
        const lift = smoothstep(0.0, 0.24, progress);
        const glide = smoothstep(0.04, 0.96, progress);
        const swoopX = Math.sin(glide * Math.PI * 1.35) * 0.95 * lift;
        const swoopZ = (-1.6 + glide * 3.1) * lift;
        const bank = -Math.cos(glide * Math.PI * 1.35) * 0.24 * lift;
        const bob = Math.sin(t * 2.6 + idSeed * 3) * 0.14;
        bodyGroup.position.set(swoopX, lift * 1.48 + bob, swoopZ);
        bodyGroup.rotation.x = (0.42 + Math.sin(t * 1.8) * 0.06) * lift;
        bodyGroup.rotation.z = bank;
        bodyGroup.rotation.y = -bank * 0.65;
        rightArm.shoulder.rotation.x = (-2.52 + Math.sin(t * 2.4) * 0.08) * lift;
        rightArm.shoulder.rotation.z = 0.22 * lift;
        rightArm.elbow.rotation.x = -0.14 * lift;
        leftArm.shoulder.rotation.x = (0.42 + Math.cos(t * 2.4) * 0.1) * lift;
        leftArm.shoulder.rotation.z = -0.26 * lift;
        leftArm.elbow.rotation.x = -0.38 * lift;
        leftLeg.hip.rotation.x = (0.24 + Math.sin(t * 2.6) * 0.08) * lift;
        leftLeg.knee.rotation.x = (0.42 + Math.cos(t * 2.6) * 0.1) * lift;
        rightLeg.hip.rotation.x = (0.10 - Math.sin(t * 2.6) * 0.08) * lift;
        rightLeg.knee.rotation.x = 0.16 * lift;
        headPivot.rotation.x = -0.38 * lift;
        headPivot.rotation.y = gazeYaw * 0.45 + bank * 0.4;
        stretchY = 1.0 + lift * 0.06;
      } else if (effectiveAct === "ground_slam") {
        // 100% CONTINUOUS C2 SUPERHERO LANDING (ZERO if/else discontinuity!):
        const antic = bellCurve(progress, 0.0, 0.18);
        const leap = Math.pow(bellCurve(progress, 0.14, 0.48), 1.15);
        const slamHold = smoothstep(0.43, 0.54, progress) * (1 - smoothstep(0.74, 0.94, progress));
        const impactBounce = bellCurve(progress, 0.47, 0.60);
        const standUp = smoothstep(0.76, 0.96, progress);

        bodyGroup.position.y = -0.18 * antic + leap * 1.95 - 0.44 * slamHold - 0.07 * impactBounce + breath * standUp;
        waistPivot.rotation.x = 0.24 * antic - 0.16 * leap + 0.54 * slamHold - 0.06 * standUp;
        waistPivot.rotation.y = -0.22 * slamHold + Math.sin(t * 1.8) * 0.05 * standUp;
        rightArm.shoulder.rotation.x = 0.35 * antic - 2.62 * leap - 1.22 * slamHold - 0.45 * standUp;
        rightArm.shoulder.rotation.z = 0.22 * antic + 0.32 * leap + 0.14 * slamHold + 0.36 * standUp;
        rightArm.elbow.rotation.x = -0.65 * antic - 0.22 * leap - 0.14 * slamHold - 0.52 * standUp;
        leftArm.shoulder.rotation.x = 0.35 * antic - 1.48 * leap + 0.52 * slamHold - 0.42 * standUp;
        leftArm.shoulder.rotation.z = -0.26 * antic - 0.42 * leap - 0.52 * slamHold - 0.36 * standUp;
        leftArm.elbow.rotation.x = -0.65 * antic - 0.45 * leap - 0.35 * slamHold - 0.48 * standUp;
        leftLeg.hip.rotation.x = -0.45 * antic - 0.32 * leap - 1.08 * slamHold - 0.08 * standUp;
        leftLeg.knee.rotation.x = 0.78 * antic + 0.85 * leap + 1.56 * slamHold + 0.12 * standUp;
        rightLeg.hip.rotation.x = -0.45 * antic + 0.18 * leap - 0.48 * slamHold + 0.08 * standUp;
        rightLeg.knee.rotation.x = 0.78 * antic + 0.45 * leap + 1.18 * slamHold + 0.10 * standUp;
        headPivot.rotation.x = 0.16 * antic + 0.12 * leap - 0.26 * slamHold - 0.04 * standUp;
        headPivot.rotation.y = gazeYaw * 0.65;
        stretchY = 1.0 - 0.08 * antic + 0.11 * leap - 0.11 * impactBounce;
        impactPulse = impactBounce * 1.0;
      } else if (effectiveAct === "sword_slash") {
        const slash = smoothstep(0.24, 0.54, progress);
        const follow = smoothstep(0.54, 0.88, progress);
        waistPivot.rotation.y = -0.68 + slash * 1.44 - follow * 0.38;
        waistPivot.rotation.x = 0.16 - follow * 0.08;
        rightArm.shoulder.rotation.x = -2.35 + slash * 1.65 - follow * 0.25;
        rightArm.shoulder.rotation.z = 0.62 - slash * 0.32 + follow * 0.22;
        rightArm.elbow.rotation.x = -0.22;
        leftArm.shoulder.rotation.x = -0.58;
        leftArm.shoulder.rotation.z = -0.44;
        leftLeg.hip.rotation.x = -0.35;
        leftLeg.knee.rotation.x = 0.42;
        rightLeg.hip.rotation.x = 0.25;
        bodyGroup.position.y = -0.1 + Math.sin(slash * Math.PI) * 0.22;
        headPivot.rotation.y = gazeYaw * 0.4 - waistPivot.rotation.y * 0.55;
        stretchY = 1.0 + Math.sin(slash * Math.PI) * 0.08;
        impactPulse = bellCurve(progress, 0.32, 0.50) * 0.8;
      } else if (effectiveAct === "teleport_blink") {
        // Smooth flash-shrink blink (no jarring hard-pop!) -> agile cushioned crouch landing -> smooth stand!
        const vanish = bellCurve(progress, 0.22, 0.38);
        const landed = smoothstep(0.35, 0.52, progress);
        const rise = smoothstep(0.64, 0.90, progress);
        const scBlink = Math.max(0.06, 1.0 - vanish * 0.94);
        bodyGroup.scale.set(scBlink, scBlink * (1 + vanish * 0.45), scBlink);
        const crouch = landed * (1 - rise);
        bodyGroup.position.y = -0.42 * crouch;
        waistPivot.rotation.x = 0.44 * crouch;
        rightArm.shoulder.rotation.x = -1.12 * crouch - 0.35 * rise;
        rightArm.shoulder.rotation.z = 0.26 * crouch + 0.22 * rise;
        leftArm.shoulder.rotation.x = 0.38 * crouch - 0.32 * rise;
        leftArm.shoulder.rotation.z = -0.36 * crouch - 0.22 * rise;
        leftLeg.hip.rotation.x = -1.0 * crouch;
        leftLeg.knee.rotation.x = 1.48 * crouch;
        rightLeg.hip.rotation.x = -0.38 * crouch;
        rightLeg.knee.rotation.x = 1.15 * crouch;
        headPivot.rotation.y = gazeYaw * 0.72;
        stretchY = 1.0 - crouch * 0.08;
        impactPulse = bellCurve(progress, 0.34, 0.48) * 0.7;
      } else if (effectiveAct === "summon_shield") {
        // Sweeping graceful shield summon: arm arcs forward-outward -> steady heroic protective brace!
        const cast = smoothstep(0.06, 0.34, progress);
        const sway = Math.sin(t * 2.2 + idSeed * 3) * 0.045 * cast;
        waistPivot.rotation.y = -0.24 * cast + sway;
        waistPivot.rotation.x = 0.06 * cast;
        rightArm.shoulder.rotation.x = (-1.52 + sway * 1.4) * cast;
        rightArm.shoulder.rotation.z = (0.24 + Math.abs(sway)) * cast;
        rightArm.elbow.rotation.x = -0.18 * cast;
        leftArm.shoulder.rotation.x = (-0.98 - sway) * cast;
        leftArm.shoulder.rotation.z = (-0.42 - Math.abs(sway)) * cast;
        leftArm.elbow.rotation.x = -0.46 * cast;
        leftLeg.hip.rotation.x = -0.24 * cast;
        leftLeg.knee.rotation.x = 0.34 * cast;
        rightLeg.hip.rotation.x = 0.16 * cast;
        headPivot.rotation.y = gazeYaw * 0.72;
        bodyGroup.position.y = -0.06 * cast + breath;
        impactPulse = bellCurve(progress, 0.20, 0.36) * 0.55;
      } else if (effectiveAct === "dash_punch_combo") {
        // INTENSE 3-HIT MARTIAL-ARTS DASH COMBO: Sprinter Launch -> Snap Left Jab -> Power Right Uppercut -> 360° Airborne Roundhouse Kick -> Agile Back-Hop!
        const antic = bellCurve(progress, 0.0, 0.16);
        const dashIn = smoothstep(0.12, 0.24, progress) * (1 - smoothstep(0.82, 0.96, progress));
        const hit1 = bellCurve(progress, 0.20, 0.38);  // Snap Left Jab
        const hit2 = bellCurve(progress, 0.40, 0.58);  // Power Right Uppercut
        const kick = bellCurve(progress, 0.60, 0.82);  // 360° Airborne Spinning Roundhouse Kick!
        const spinU = smoothstep(0.58, 0.82, progress);

        bodyGroup.position.z = -0.25 * antic + 1.32 * dashIn + (hit1 * 0.22 + hit2 * 0.26 + kick * 0.32);
        bodyGroup.position.y = -0.22 * antic + kick * 0.72 + (hit2 * 0.16) + breath;
        bodyGroup.rotation.y = spinU * Math.PI * 2.0;
        waistPivot.rotation.x = 0.28 * antic + 0.16 * dashIn + 0.18 * hit1 - 0.14 * hit2 - 0.24 * kick;
        waistPivot.rotation.y = 0.58 * hit1 - 0.66 * hit2 + 0.42 * kick;
        // Left arm: jab rocket on hit1, tight guard on hit2/kick
        leftArm.shoulder.rotation.x = 0.45 * antic - 1.62 * hit1 - 0.65 * hit2 - 0.55 * kick - 0.72 * (dashIn * (1 - hit1));
        leftArm.shoulder.rotation.z = -0.26 * antic - 0.14 * hit1 - 0.38 * hit2 - 0.52 * kick - 0.24 * dashIn;
        leftArm.elbow.rotation.x = -0.95 * antic - 0.12 * hit1 - 1.15 * hit2 - 0.85 * kick - 0.88 * (dashIn * (1 - hit1));
        // Right arm: tight guard on hit1, explosive uppercut on hit2, sweeping balance on kick
        rightArm.shoulder.rotation.x = 0.45 * antic - 0.75 * hit1 - 2.38 * hit2 + 0.38 * kick - 0.78 * (dashIn * (1 - hit2));
        rightArm.shoulder.rotation.z = 0.26 * antic + 0.28 * hit1 + 0.22 * hit2 + 0.58 * kick + 0.24 * dashIn;
        rightArm.elbow.rotation.x = -0.95 * antic - 1.12 * hit1 - 0.28 * hit2 - 0.42 * kick - 0.88 * (dashIn * (1 - hit2));
        // Athletic footwork + high roundhouse kick leg!
        leftLeg.hip.rotation.x = -0.52 * antic - 0.38 * dashIn + 0.28 * kick;
        leftLeg.knee.rotation.x = 0.82 * antic + 0.48 * dashIn + 0.45 * kick;
        rightLeg.hip.rotation.x = -0.35 * antic + 0.32 * dashIn - 1.68 * kick;
        rightLeg.knee.rotation.x = 0.65 * antic + 0.28 * dashIn + 0.18 * kick;
        headPivot.rotation.y = gazeYaw * 0.45 - waistPivot.rotation.y * 0.45;
        headPivot.rotation.x = -0.06 * hit2 - 0.12 * kick;
        stretchY = 1.0 - 0.08 * antic + 0.09 * kick + 0.05 * hit2;
        impactPulse = Math.max(
          bellCurve(progress, 0.24, 0.36) * 0.72,
          bellCurve(progress, 0.44, 0.56) * 0.88,
          bellCurve(progress, 0.66, 0.80) * 1.0
        );
      } else if (effectiveAct === "aerial_clash") {
        // DBZ / ANIME HIGH-SPEED MID-AIR CLASH: Rockets skyward, darts in dynamic combat arcs trading rapid punch/kick flurries!
        const lift = smoothstep(0.0, 0.18, progress);
        const dartZ = Math.sin(t * 4.4 + idSeed * 3) * 0.42 * lift + 0.36 * lift;
        const dartX = Math.cos(t * 3.1 + idSeed * 5) * 0.38 * lift;
        const flurry = Math.sin(t * 13.5 + idSeed * 4);
        const kickBeat = Math.max(0, Math.sin(t * 4.8 + idSeed * 2));
        bodyGroup.position.set(dartX, lift * 1.38 + Math.sin(t * 5.5) * 0.18, dartZ);
        bodyGroup.rotation.x = 0.24 * lift;
        bodyGroup.rotation.z = -Math.sin(t * 3.1 + idSeed * 5) * 0.22 * lift;
        waistPivot.rotation.y = flurry * 0.52 * lift;
        waistPivot.rotation.x = 0.18 * lift;
        // Rapid alternating punch strikes with wide dynamic silhouettes!
        leftArm.shoulder.rotation.x = (-1.15 - Math.max(0, flurry) * 0.68) * lift;
        leftArm.shoulder.rotation.z = (-0.28 - Math.max(0, -flurry) * 0.35) * lift;
        leftArm.elbow.rotation.x = (-0.92 + Math.max(0, flurry) * 0.78) * lift;
        rightArm.shoulder.rotation.x = (-1.15 - Math.max(0, -flurry) * 0.68) * lift;
        rightArm.shoulder.rotation.z = (0.28 + Math.max(0, flurry) * 0.35) * lift;
        rightArm.elbow.rotation.x = (-0.92 + Math.max(0, -flurry) * 0.78) * lift;
        leftLeg.hip.rotation.x = (0.28 - kickBeat * 1.25) * lift;
        leftLeg.knee.rotation.x = (0.58 - kickBeat * 0.38) * lift;
        rightLeg.hip.rotation.x = (0.35 + kickBeat * 0.25) * lift;
        rightLeg.knee.rotation.x = 0.62 * lift;
        headPivot.rotation.y = gazeYaw * 0.55 - waistPivot.rotation.y * 0.4;
        headPivot.rotation.x = -0.18 * lift;
        stretchY = 1.0 + Math.abs(flurry) * 0.06;
        // Rhythmic mid-air clash bursts every ~0.55s!
        const clashWave = Math.pow(Math.max(0, Math.sin(t * 5.8 + 0.4)), 6);
        impactPulse = clashWave * 0.92 * lift;
      } else if (effectiveAct === "power_throw") {
        // ULTIMATE AIRBORNE 360° DUNK-THROW / ENERGY METEOR FINISHER!
        const dip = bellCurve(progress, 0.0, 0.14);
        const leap = Math.pow(bellCurve(progress, 0.10, 0.66), 0.95);
        const spin = smoothstep(0.12, 0.38, progress);
        const cock = smoothstep(0.20, 0.40, progress) * (1 - smoothstep(0.42, 0.52, progress));
        const hurl = smoothstep(0.42, 0.56, progress);
        const land = bellCurve(progress, 0.62, 0.78);

        bodyGroup.position.y = -0.22 * dip + leap * 1.68 - 0.32 * land + breath;
        bodyGroup.position.z = -0.22 * dip + 0.42 * hurl;
        bodyGroup.rotation.y = spin * Math.PI * 2.0;
        waistPivot.rotation.x = 0.22 * dip - 0.34 * cock + 0.52 * hurl * (1 - smoothstep(0.76, 0.96, progress)) + 0.28 * land;
        waistPivot.rotation.y = -0.45 * cock + 0.42 * hurl * (1 - smoothstep(0.76, 0.96, progress));
        // Overhead blazing basketball/orb cock-back -> explosive forward slam-hurl!
        rightArm.shoulder.rotation.x = -2.85 * cock - 1.15 * hurl - 0.45 * (1 - hurl) * leap;
        rightArm.shoulder.rotation.z = 0.34 * cock + 0.22 * hurl;
        rightArm.elbow.rotation.x = -0.58 * cock - 0.12 * hurl;
        leftArm.shoulder.rotation.x = -2.35 * cock + 0.48 * hurl;
        leftArm.shoulder.rotation.z = -0.34 * cock - 0.48 * hurl;
        leftArm.elbow.rotation.x = -0.45 * cock - 0.38 * hurl;
        leftLeg.hip.rotation.x = -0.42 * dip - 0.38 * leap - 0.65 * land;
        leftLeg.knee.rotation.x = 0.78 * dip + 0.85 * leap + 1.12 * land;
        rightLeg.hip.rotation.x = -0.42 * dip + 0.22 * leap - 0.25 * land;
        rightLeg.knee.rotation.x = 0.78 * dip + 0.52 * leap + 0.72 * land;
        headPivot.rotation.y = gazeYaw * 0.55;
        headPivot.rotation.x = -0.18 * leap;
        stretchY = 1.0 - 0.08 * dip + 0.11 * leap - 0.10 * land;
        impactPulse = Math.max(
          bellCurve(progress, 0.44, 0.56) * 0.82,
          bellCurve(progress, 0.64, 0.82) * 1.0 // Detonation on opponent!
        );
      } else if (effectiveAct === "guard_counter") {
        // INTENSE MARTIAL-ARTS X-GUARD BLOCK -> SPARK PARRY -> EXPLOSIVE COUNTER-UPPERCUT!
        const block = smoothstep(0.02, 0.14, progress) * (1 - smoothstep(0.36, 0.46, progress));
        const parry = bellCurve(progress, 0.36, 0.54);
        const counter = smoothstep(0.50, 0.64, progress) * (1 - smoothstep(0.84, 0.96, progress));
        const hitShudder = Math.sin(t * 24.0) * 0.035 * block;

        bodyGroup.position.z = -0.32 * block + 0.72 * counter;
        bodyGroup.position.y = -0.18 * block + 0.22 * counter + breath;
        bodyGroup.position.x = hitShudder;
        waistPivot.rotation.x = 0.18 * block - 0.18 * parry + 0.22 * counter;
        waistPivot.rotation.y = 0.24 * block - 0.62 * counter;
        // Tight X-guard across chest -> snap arms wide open -> blazing right uppercut counter!
        leftArm.shoulder.rotation.x = -1.35 * block - 0.75 * parry - 0.62 * counter;
        leftArm.shoulder.rotation.z = 0.34 * block - 0.88 * parry - 0.42 * counter;
        leftArm.elbow.rotation.x = -1.18 * block - 0.35 * parry - 0.92 * counter;
        rightArm.shoulder.rotation.x = -1.35 * block - 0.75 * parry - 2.25 * counter;
        rightArm.shoulder.rotation.z = -0.34 * block + 0.88 * parry + 0.24 * counter;
        rightArm.elbow.rotation.x = -1.18 * block - 0.35 * parry - 0.22 * counter;
        leftLeg.hip.rotation.x = -0.38 * block - 0.42 * counter;
        leftLeg.knee.rotation.x = 0.65 * block + 0.55 * counter;
        rightLeg.hip.rotation.x = 0.28 * block + 0.35 * counter;
        rightLeg.knee.rotation.x = 0.32 * block + 0.24 * counter;
        headPivot.rotation.y = gazeYaw * 0.62 - waistPivot.rotation.y * 0.4;
        stretchY = 1.0 - 0.06 * block + 0.08 * counter;
        impactPulse = Math.max(
          bellCurve(progress, 0.14, 0.34) * 0.62,
          bellCurve(progress, 0.40, 0.52) * 0.78,
          bellCurve(progress, 0.56, 0.72) * 0.96
        );
      } else if (effectiveAct === "villain_barrage") {
        // MENACING BOSS ASSAULT: Lunges forward with heavy dark sweeping slashes & dual-fist ground smash!
        const advance = smoothstep(0.06, 0.22, progress) * (1 - smoothstep(0.86, 0.98, progress));
        const slash1 = bellCurve(progress, 0.16, 0.40);
        const slash2 = bellCurve(progress, 0.42, 0.66);
        const smash = bellCurve(progress, 0.68, 0.92);
        bodyGroup.position.z = 0.68 * advance + (slash1 + slash2 + smash) * 0.22;
        bodyGroup.position.y = -0.12 * advance + smash * 0.28 + breath;
        waistPivot.rotation.y = -0.65 * slash1 + 0.68 * slash2;
        waistPivot.rotation.x = 0.22 * advance + 0.38 * smash;
        rightArm.shoulder.rotation.x = -1.75 * slash1 - 0.65 * slash2 - 2.45 * smash - 0.72 * advance;
        rightArm.shoulder.rotation.z = 0.48 * slash1 + 0.35 * slash2 + 0.32 * smash + 0.28 * advance;
        rightArm.elbow.rotation.x = -0.35 * slash1 - 0.95 * slash2 - 0.25 * smash;
        leftArm.shoulder.rotation.x = -0.65 * slash1 - 1.75 * slash2 - 2.45 * smash - 0.72 * advance;
        leftArm.shoulder.rotation.z = -0.35 * slash1 - 0.48 * slash2 - 0.32 * smash - 0.28 * advance;
        leftArm.elbow.rotation.x = -0.95 * slash1 - 0.35 * slash2 - 0.25 * smash;
        leftLeg.hip.rotation.x = -0.32 * advance;
        leftLeg.knee.rotation.x = 0.48 * advance;
        rightLeg.hip.rotation.x = 0.28 * advance;
        headPivot.rotation.y = gazeYaw * 0.55 - waistPivot.rotation.y * 0.4;
        stretchY = 1.0 + smash * 0.08;
        impactPulse = Math.max(
          bellCurve(progress, 0.22, 0.36) * 0.68,
          bellCurve(progress, 0.48, 0.62) * 0.75,
          bellCurve(progress, 0.76, 0.90) * 0.92
        );
      } else if (effectiveAct === "hit_knockback") {
        // CINEMATIC MULTI-HIT DAMAGE RECOIL: Snaps back on hits -> launches & skids backward -> drops to one knee!
        const flinch1 = bellCurve(progress, 0.22, 0.38);
        const flinch2 = bellCurve(progress, 0.42, 0.58);
        const launch = bellCurve(progress, 0.60, 0.80);
        const skid = smoothstep(0.58, 0.86, progress);
        const kneeDrop = smoothstep(0.76, 0.90, progress) * (1 - smoothstep(0.93, 1.0, progress));

        bodyGroup.position.z = -(flinch1 * 0.24 + flinch2 * 0.32 + skid * 1.45);
        bodyGroup.position.y = launch * 0.68 - 0.42 * kneeDrop + breath;
        waistPivot.rotation.x = -0.34 * flinch1 - 0.42 * flinch2 - 0.52 * launch + 0.36 * kneeDrop;
        waistPivot.rotation.y = -0.38 * flinch1 + 0.42 * flinch2 - 0.18 * launch;
        // Arms flung wide in shock/knockback!
        leftArm.shoulder.rotation.x = -0.95 * flinch1 - 1.25 * launch - 0.55 * kneeDrop;
        leftArm.shoulder.rotation.z = -0.68 * (flinch1 + flinch2 + launch) - 0.28 * kneeDrop;
        leftArm.elbow.rotation.x = -0.45 * (flinch1 + launch);
        rightArm.shoulder.rotation.x = -1.15 * flinch2 - 1.35 * launch - 0.85 * kneeDrop;
        rightArm.shoulder.rotation.z = 0.68 * (flinch1 + flinch2 + launch) + 0.28 * kneeDrop;
        rightArm.elbow.rotation.x = -0.45 * (flinch2 + launch);
        leftLeg.hip.rotation.x = -0.45 * launch - 0.95 * kneeDrop;
        leftLeg.knee.rotation.x = 0.65 * launch + 1.48 * kneeDrop;
        rightLeg.hip.rotation.x = 0.35 * launch - 0.42 * kneeDrop;
        rightLeg.knee.rotation.x = 0.45 * launch + 1.15 * kneeDrop;
        headPivot.rotation.x = -0.35 * (flinch1 + flinch2 + launch) + 0.15 * kneeDrop;
        headPivot.rotation.y = gazeYaw * 0.5;
        stretchY = 1.0 - 0.08 * (flinch1 + flinch2) + 0.09 * launch - 0.09 * kneeDrop;
      } else if (effectiveAct === "head_turn") {
        const turnS = smoothstep(0.18, 0.58, progress) * 0.85;
        headPivot.rotation.y = gazeYaw * 0.5 + turnS;
        waistPivot.rotation.y = turnS * 0.25;
        bodyGroup.position.y = breath;
      } else {
        // Dynamic fluid idle with natural outward arm hang, organic weight shift & breathing!
        const idleShift = Math.sin(t * 1.45 + idSeed * 6);
        const gesture = Math.sin(t * 2.1 + idSeed * 3);
        bodyGroup.position.y = breath + Math.abs(idleShift) * 0.022;
        bodyGroup.position.x = idleShift * 0.04;
        waistPivot.rotation.y = gazeYaw * 0.32 + 0.10 + idleShift * 0.06;
        waistPivot.rotation.z = idleShift * 0.03;
        leftArm.shoulder.rotation.x = -0.22 + gesture * 0.12;
        leftArm.shoulder.rotation.z = -0.16 - Math.abs(idleShift) * 0.06;
        leftArm.elbow.rotation.x = -0.42 + gesture * 0.1;
        rightArm.shoulder.rotation.x = -0.34 - gesture * 0.14;
        rightArm.shoulder.rotation.z = 0.18 + Math.abs(idleShift) * 0.06;
        rightArm.elbow.rotation.x = -0.50 - gesture * 0.12;
        headPivot.rotation.y = gazeYaw * 0.78 + Math.sin(t * 1.1 + idSeed * 4) * 0.06;
        headPivot.rotation.x = gazePitch * 0.65 + Math.sin(t * 1.6) * 0.035;
        headPivot.rotation.z = -idleShift * 0.035;
        stretchY = 1.0 + breath * 0.7;
        if (isZombie) {
          leftArm.shoulder.rotation.x = -1.28 + Math.sin(t * 2.5 + idSeed * 5) * 0.08;
          rightArm.shoulder.rotation.x = -1.22 + Math.cos(t * 2.3 + idSeed * 5) * 0.08;
        }
      }

      if (effectiveAct !== "teleport_blink") {
        applySquashStretch(stretchY);
      }

      // Subtle secondary motion on sculpted hair / hats (follows body bounce with smooth phase lag!)
      if (hairGroup && hairGroup.children.length > 0) {
        hairGroup.position.y = (isStickman ? 0.05 : 0.0) + Math.sin(t * 4.4 - 0.6) * 0.008;
      }

      const activeExpr = resolveActiveExpression(state, progress);

      // Update Creatory 3D Animated Facial Emotes (cry tears, anger vein, sweat drop, shock sparks, heart, ?)
      const em = state.emote || "none";
      const showEmote = em && em !== "none" && !isZombie;
      emoteGroup.visible = !!showEmote;
      if (showEmote) {
        tearGroup.visible = em === "cry";
        angerGroup.visible = em === "angry";
        sweatGroup.visible = em === "sweat";
        shockEmoteGroup.visible = em === "shock";
        heartGroup.visible = em === "heart";
        qGroup.visible = em === "question";
        if (tearGroup.visible) {
          for (let ti = 0; ti < tearDrops.length; ti++) {
            const side = ti < 3 ? -1 : 1;
            const slot = ti % 3;
            const fallP = (t * 1.45 + slot * 0.33 + (side > 0 ? 0.14 : 0)) % 1.0;
            const dropEnv = Math.sin(fallP * Math.PI);
            tearDrops[ti].position.set(
              side * (0.20 + dropEnv * 0.025),
              0.42 - fallP * 0.44,
              0.49
            );
            const s = 0.45 + dropEnv * 0.65;
            tearDrops[ti].scale.set(0.82 * s, 1.38 * s, 0.72 * s);
          }
        }
        if (angerGroup.visible) {
          const ap = 0.90 + Math.abs(Math.sin(t * 7.5)) * 0.34;
          angerGroup.scale.setScalar(ap);
        }
        if (sweatGroup.visible) {
          const sp = (t * 1.2) % 1.0;
          sweatGroup.position.y = 0.72 - sp * 0.24;
          sweatGroup.scale.setScalar(0.85 + Math.sin(sp * Math.PI) * 0.22);
        }
        if (shockEmoteGroup.visible) {
          const shp = 0.85 + Math.abs(Math.sin(t * 11.0)) * 0.28;
          shockEmoteGroup.scale.setScalar(shp);
        }
        if (heartGroup.visible) {
          heartGroup.position.y = 0.88 + Math.sin(t * 3.8) * 0.10;
          heartGroup.rotation.y = Math.sin(t * 2.4) * 0.42;
          heartGroup.scale.setScalar(0.95 + Math.sin(t * 5.2) * 0.12);
        }
        if (qGroup.visible) {
          qGroup.position.y = 0.94 + Math.sin(t * 4.2) * 0.09;
          qGroup.rotation.z = Math.sin(t * 3.0) * 0.16;
        }
      }
      let talkOpen = 0;
      if (inSpeechWindow) {
        talkOpen = clamp(0.38 + 0.34 * Math.sin(t * 16.0 + idSeed * 8) + 0.24 * Math.cos(t * 10.3), 0, 0.9);
        headPivot.rotation.x += Math.sin(t * 5.2 + idSeed * 4) * 0.04;
      } else if (!isMoving && state.look_at && state.look_at !== "sky" && state.look_at !== "prop") {
        headPivot.rotation.x += Math.sin(t * 1.8 + idSeed * 5) * 0.02;
      }

      let pupilX = clamp(gazeYaw * 1.0, -1, 1);
      let pupilY = clamp(gazePitch * 1.1, -1, 1);
      if (effectiveAct === "look_up" || effectiveAct === "point_up") pupilY = -0.8;

      // Animate Species-Specific Live Motion (Ghost floating hover, Angel/Demon flapping wings, Halo float!)
      if (species === "ghost") {
        bodyGroup.position.y += 0.38 + Math.sin(t * 3.1 + idSeed * 5) * 0.18;
        waistPivot.rotation.z += Math.sin(t * 2.2 + idSeed * 4) * 0.08;
      }
      if (wingLeftPivot && wingRightPivot) {
        const flap = Math.sin(t * (species === "demon" ? 5.2 : 3.6) + idSeed * 4) * 0.38;
        wingLeftPivot.rotation.y = 0.28 + flap;
        wingRightPivot.rotation.y = -0.28 - flap;
      }
      if (haloRing) {
        haloRing.position.y = 1.32 + Math.sin(t * 3.0) * 0.06;
      }

      const isCombatAct = (
        effectiveAct === "dash_punch_combo" || effectiveAct === "aerial_clash" || effectiveAct === "power_throw" ||
        effectiveAct === "guard_counter" || effectiveAct === "villain_barrage"
      );
      const isPowerAct = (
        effectiveAct === "power_charge" || effectiveAct === "cast_beam" || effectiveAct === "levitate_cast" ||
        effectiveAct === "hero_fly" || effectiveAct === "ground_slam" || effectiveAct === "sword_slash" ||
        effectiveAct === "teleport_blink" || effectiveAct === "summon_shield" || isCombatAct
      );
      if (capePivots) {
        const windAmp = (effectiveAct === "hero_fly" || effectiveAct === "aerial_clash" || effectiveAct === "dash_punch_combo") ? 0.95 : (isPowerAct || effectiveAct === "run") ? 0.66 : 0.22;
        const windFreq = effectiveAct === "hero_fly" || isPowerAct ? 10.5 : 3.6;
        capePivots.top.rotation.x = 0.16 + windAmp * 0.58 + Math.sin(t * windFreq + idSeed * 4) * 0.14;
        capePivots.mid.rotation.x = windAmp * 0.26 + Math.sin(t * windFreq - 0.8 + idSeed * 4) * 0.18;
        capePivots.bot.rotation.x = windAmp * 0.22 + Math.sin(t * windFreq - 1.6 + idSeed * 4) * 0.22;
      }

      const resolvedPower =
        state.power_override ||
        (effectiveAct === "summon_shield" && (!config.superpower || config.superpower === "none") ? "shield_dome" :
         effectiveAct === "cast_beam" && (!config.superpower || config.superpower === "none") ? "energy_beam" :
         effectiveAct === "hero_fly" && (!config.superpower || config.superpower === "none") ? "flight" :
         effectiveAct === "levitate_cast" && (!config.superpower || config.superpower === "none") ? "telekinesis" :
         effectiveAct === "power_charge" && (!config.superpower || config.superpower === "none") ? "golden_aura" :
         config.superpower || "none");
      const powerOn = resolvedPower !== "none" && (!!state.power_active || isPowerAct || config.superpower !== "none");
      const pal = POWER_PALETTES[resolvedPower] || POWER_PALETTES.lightning;
      const customMain = config.power_color || pal.main;

      powerRoot.visible = powerOn;
      powerRoot.position.set(bodyGroup.position.x, 0, bodyGroup.position.z);
      energySwordGroup.visible = effectiveAct === "sword_slash";
      beamGroup.visible = false;
      combatBurstGroup.visible = false;
      strikeArcMesh.visible = false;
      projectileGroup.visible = false;
      debrisGroup.visible = false;
      leftHandOrb.visible = false;
      rightHandOrb.visible = false;

      if (powerOn) {
        const surgeIntensity = isPowerAct ? 1.0 : 0.65;
        powerLight.color.set(customMain);
        powerLight.intensity = (0.95 + Math.sin(t * 16.0) * 0.22) * surgeIntensity;
        auraMat.color.set(customMain);
        auraMat.opacity = (0.14 + Math.abs(Math.sin(t * 10.0)) * 0.1) * surgeIntensity;
        auraShell.position.y = 1.55 + bodyGroup.position.y;
        auraShell.rotation.y = t * 2.8;
        const aPulse = 0.96 + Math.sin(t * 14.0) * 0.08;
        auraShell.scale.set(aPulse, 1.0 + Math.sin(t * 11.0) * 0.07, aPulse);

        const isSlamImpact = effectiveAct === "ground_slam" && progress >= 0.44;
        for (let ri = 0; ri < shockRings.length; ri++) {
          const rPhase = (t * (isSlamImpact ? 2.8 : 1.45) + ri * 0.33) % 1.0;
          const scR = isSlamImpact ? 0.8 + rPhase * 3.8 : 0.7 + rPhase * 1.65;
          shockRings[ri].scale.set(scR, scR, 1);
          shockRings[ri].material.color.set(ri === 0 ? pal.core : customMain);
          shockRings[ri].material.opacity = (1 - rPhase) * (isSlamImpact ? 0.95 : 0.55) * surgeIntensity;
          shockRings[ri].position.y = 0.08 + ri * 0.05;
        }

        lightningGroup.visible = resolvedPower === "lightning" || (resolvedPower === "golden_aura" && isPowerAct);
        fireGroup.visible = resolvedPower === "fire" || resolvedPower === "golden_aura";
        tkGroup.visible = resolvedPower === "telekinesis";
        iceGroup.visible = resolvedPower === "ice";
        shadowGroup.visible = resolvedPower === "shadow_aura";
        timeGroup.visible = resolvedPower === "time_freeze";
        shieldGroup.visible = resolvedPower === "shield_dome" || effectiveAct === "summon_shield";
        flightGroup.visible = resolvedPower === "flight" || effectiveAct === "hero_fly";

        if (lightningGroup.visible) {
          boltMat.color.set(resolvedPower === "golden_aura" ? "#facc15" : "#38bdf8");
          for (let bi = 0; bi < bolts.length; bi++) {
            const ang = (bi / bolts.length) * Math.PI * 2 + Math.floor(t * 18) * 0.85;
            const rad = 0.95 + ((bi * 37 + Math.floor(t * 20)) % 5) * 0.14;
            bolts[bi].position.set(Math.cos(ang) * rad, 0.35 + bodyGroup.position.y + (bi % 3) * 0.35, Math.sin(ang) * rad);
            bolts[bi].rotation.y = -ang + Math.sin(t * 25 + bi) * 0.6;
            bolts[bi].scale.setScalar(0.75 + ((bi + Math.floor(t * 24)) % 3) * 0.25);
          }
        }
        if (fireGroup.visible) {
          for (let fi = 0; fi < flames.length; fi++) {
            const fPhase = (t * 2.1 + fi * 0.23) % 1.0;
            const ang = (fi / flames.length) * Math.PI * 2 + t * 2.4;
            const rad = 0.88 + (1 - fPhase) * 0.42;
            flames[fi].position.set(Math.cos(ang) * rad, 0.2 + bodyGroup.position.y + fPhase * 2.2, Math.sin(ang) * rad);
            flames[fi].scale.set(1 - fPhase * 0.55, 0.65 + Math.sin(fPhase * Math.PI) * 0.65, 1 - fPhase * 0.55);
            flames[fi].material.color.set(resolvedPower === "golden_aura" ? (fi % 2 === 0 ? "#f59e0b" : "#fde047") : (fi % 2 === 0 ? "#ea580c" : "#facc15"));
            flames[fi].material.opacity = Math.sin(fPhase * Math.PI) * 0.82;
          }
        }
        if (tkGroup.visible) {
          tkRingA.position.y = 1.55 + bodyGroup.position.y;
          tkRingB.position.y = 1.55 + bodyGroup.position.y;
          tkRingA.rotation.z = t * 2.6;
          tkRingB.rotation.z = -t * 2.2;
          for (let ti = 0; ti < tkRocks.length; ti++) {
            const ang = (ti / tkRocks.length) * Math.PI * 2 + t * 1.95;
            const rad = 1.55 + Math.sin(t * 2.5 + ti) * 0.22;
            tkRocks[ti].position.set(Math.cos(ang) * rad, 1.3 + bodyGroup.position.y + Math.sin(t * 3.1 + ti * 1.4) * 0.48, Math.sin(ang) * rad);
            tkRocks[ti].rotation.set(t * 2.4 + ti, t * 1.8, ti);
          }
        }
        if (iceGroup.visible) {
          for (let ii = 0; ii < iceShards.length; ii++) {
            const ang = (ii / iceShards.length) * Math.PI * 2 + t * 2.6;
            const rad = 1.32 + (ii % 2) * 0.35;
            iceShards[ii].position.set(Math.cos(ang) * rad, 0.85 + bodyGroup.position.y + (ii % 3) * 0.62, Math.sin(ang) * rad);
            iceShards[ii].rotation.set(0.35, -ang, Math.sin(t * 3 + ii) * 0.3);
          }
        }
        if (shadowGroup.visible) {
          for (let si = 0; si < shadowWisps.length; si++) {
            const sP = (t * 1.4 + si * 0.19) % 1.0;
            const ang = (si / shadowWisps.length) * Math.PI * 2 - t * 2.0;
            const rad = 0.72 + Math.sin(sP * Math.PI) * 0.55;
            shadowWisps[si].position.set(Math.cos(ang) * rad, 0.2 + bodyGroup.position.y + sP * 2.4, Math.sin(ang) * rad);
            shadowWisps[si].rotation.z = Math.sin(t * 5 + si) * 0.35;
          }
        }
        if (timeGroup.visible) {
          chronoRing1.position.y = 1.55 + bodyGroup.position.y;
          chronoRing2.position.y = 1.55 + bodyGroup.position.y;
          chronoHand.position.y = 1.55 + bodyGroup.position.y;
          chronoRing1.rotation.z = t * 1.4;
          chronoRing2.rotation.z = -t * 2.4;
          chronoRing2.rotation.x = Math.sin(t * 0.9) * 0.45;
          chronoHand.rotation.z = -t * 4.2;
        }
        if (shieldGroup.visible) {
          const shGrow = effectiveAct === "summon_shield" ? smoothstep(0.12, 0.42, progress) : 1.0;
          shieldShell.position.y = 1.45 + bodyGroup.position.y;
          shieldWire.position.y = 1.45 + bodyGroup.position.y;
          shieldShell.scale.setScalar(Math.max(0.05, shGrow * (1.0 + Math.sin(t * 6.0) * 0.03)));
          shieldWire.scale.setScalar(Math.max(0.05, shGrow * (1.02 + Math.sin(t * 6.0) * 0.03)));
          shieldWire.rotation.y = t * 0.85;
        }
        if (flightGroup.visible) {
          for (let fli = 0; fli < flightStreaks.length; fli++) {
            const fz = ((t * 9.0 + fli * 0.7) % 2.8) - 2.6;
            const fx = (fli % 2 === 0 ? -1 : 1) * (0.45 + (fli % 3) * 0.28);
            const fy = 0.65 + bodyGroup.position.y + (fli % 3) * 0.42;
            flightStreaks[fli].position.set(fx, fy, fz);
          }
        }

        if (effectiveAct === "cast_beam" || (resolvedPower === "energy_beam" && isPowerAct)) {
          beamGroup.visible = true;
          const beamFire = smoothstep(0.28, 0.42, progress);
          chargeOrb.scale.setScalar(0.55 + (1 - beamFire) * 0.9 + Math.sin(t * 30.0) * 0.14);
          beamCore.visible = beamFire > 0.05;
          beamOuter.visible = beamFire > 0.05;
          beamOuterMat.color.set(customMain);
          beamCore.scale.set(beamFire, 1, beamFire);
          beamOuter.scale.set(beamFire * (1 + Math.sin(t * 28.0) * 0.12), 1, beamFire * (1 + Math.sin(t * 28.0) * 0.12));
          for (let bri = 0; bri < beamRings.length; bri++) {
            beamRings[bri].visible = beamFire > 0.05;
            beamRings[bri].position.z = 0.6 + ((t * 14.0 + bri * 2.4) % 9.5);
          }
        }

        // Animate 3D Combat Strike Arcs, Impact Starbursts, Flying Basketball/Energy Projectiles & Erupting Debris!
        if (isCombatAct) {
          // 1. Impact Starburst Clash Flash on exact hit windows!
          if (impactPulse > 0.22) {
            combatBurstGroup.visible = true;
            const bSc = 0.45 + impactPulse * 1.15;
            combatBurstGroup.scale.setScalar(bSc);
            combatBurstGroup.rotation.z = t * 8.5;
            burstRingMat.color.set(customMain);
            burstRingMat.opacity = Math.min(0.95, impactPulse * 1.1);
            burstSpikeMat.opacity = Math.min(0.95, impactPulse * 1.15);
            burstCoreMat.opacity = Math.min(0.98, impactPulse * 1.2);
          }
          // 2. Curved Glowing Anime Strike Slash Arcs during punches, kicks & dark boss swings!
          if (effectiveAct === "dash_punch_combo" || effectiveAct === "aerial_clash" || effectiveAct === "villain_barrage" || effectiveAct === "guard_counter") {
            const arcShow = impactPulse > 0.16 || effectiveAct === "aerial_clash";
            strikeArcMesh.visible = arcShow;
            if (arcShow) {
              strikeArcMat.color.set(customMain);
              strikeArcMat.opacity = Math.min(0.86, 0.35 + impactPulse * 0.6);
              strikeArcMesh.rotation.set(
                effectiveAct === "dash_punch_combo" && progress > 0.58 ? Math.PI * 0.48 : Math.sin(t * 9.0) * 0.65,
                t * 10.0,
                Math.cos(t * 7.5) * 0.55
              );
              const aSc = 0.88 + impactPulse * 0.42;
              strikeArcMesh.scale.setScalar(aSc);
            }
          }
          // 3. Flying Blazing 3D Basketball / Plasma Comet Projectile + Target Explosion during `power_throw`!
          if (effectiveAct === "power_throw" && progress >= 0.43) {
            projectileGroup.visible = true;
            const flyP = smoothstep(0.43, 0.66, progress);
            const expP = bellCurve(progress, 0.64, 0.88);
            const zDist = 1.05 + flyP * 2.85;
            const yArc = 2.55 - flyP * 0.95 + Math.sin(flyP * Math.PI) * 0.45;
            projectileGroup.position.set(0, yArc, zDist);
            projBall.visible = progress < 0.72;
            projBall.rotation.x = t * 14.0;
            projBall.rotation.y = t * 11.0;
            projAuraMat.color.set(isBball ? "#f97316" : customMain);
            projTailMat.color.set(isBball ? "#fde047" : pal.core);
            projTail.visible = progress < 0.68;
            if (expP > 0.04) {
              projAura.scale.setScalar(1.0 + expP * 3.1);
              projAuraMat.opacity = expP * 0.78;
              projBlastRing.visible = true;
              projBlastRing.scale.setScalar(0.6 + expP * 2.4);
              projBlastRing.rotation.x = t * 5.0;
              projBlastRingMat.color.set(isBball ? "#facc15" : customMain);
              projBlastRingMat.opacity = expP * 0.92;
            } else {
              projAura.scale.setScalar(1.0 + Math.sin(t * 24.0) * 0.14);
              projAuraMat.opacity = 0.58;
              projBlastRing.visible = false;
            }
          }
        }
        // 4. Erupting Cobblestone Impact Debris on `ground_slam`, `dash_punch_combo` finisher, or `power_throw` explosion!
        const debP = effectiveAct === "ground_slam"
          ? bellCurve(progress, 0.46, 0.82)
          : effectiveAct === "dash_punch_combo"
          ? bellCurve(progress, 0.64, 0.88)
          : effectiveAct === "power_throw"
          ? bellCurve(progress, 0.64, 0.90)
          : 0;
        if (debP > 0.03) {
          debrisGroup.visible = true;
          const debCenterZ = effectiveAct === "power_throw" ? 3.5 : (effectiveAct === "dash_punch_combo" ? 1.4 : 0.0);
          debrisGroup.position.set(0, 0, debCenterZ);
          for (let di = 0; di < debrisChunks.length; di++) {
            const ang = (di / debrisChunks.length) * Math.PI * 2 + 0.4;
            const spread = 0.55 + (1 - Math.cos(debP * Math.PI * 0.5)) * (1.5 + (di % 3) * 0.45);
            const hPeak = (0.75 + (di % 3) * 0.42) * debP;
            debrisChunks[di].position.set(Math.cos(ang) * spread, 0.14 + hPeak, Math.sin(ang) * spread);
            debrisChunks[di].rotation.set(t * 6 + di, t * 5 + di * 2, di);
            debrisChunks[di].scale.setScalar(Math.max(0.1, debP));
          }
        }

        if (!isBball) {
          handOrbMat.color.set(customMain);
          leftHandOrb.visible = isPowerAct && effectiveAct !== "sword_slash";
          rightHandOrb.visible = isPowerAct && effectiveAct !== "sword_slash";
          const hPulse = 0.85 + Math.sin(t * 20.0) * 0.22;
          leftHandOrb.scale.setScalar(hPulse);
          rightHandOrb.scale.setScalar(hPulse);
        } else {
          // Blazing spinning 3D Basketball in hero's hand (hides once launched into `projectileGroup` during `power_throw`!)
          leftHandOrb.visible = false;
          const thrownInAir = effectiveAct === "power_throw" && progress >= 0.43;
          rightHandOrb.visible = (!thrownInAir) && (isPowerAct || effectiveAct === "celebrate" || effectiveAct === "talk");
          rightHandOrb.rotation.y = t * 7.5;
          rightHandOrb.rotation.x = t * 4.2;
          rightHandOrb.scale.setScalar(effectiveAct === "power_throw" ? 1.28 : (1.0 + Math.sin(t * 10.0) * 0.06));
        }

        lastPowerMeta = {
          active: true,
          intensity: surgeIntensity,
          color: customMain,
          burst: isPowerAct && (effectiveAct === "cast_beam" || effectiveAct === "power_charge" || isSlamImpact || effectiveAct === "sword_slash" || isCombatAct),
          impactPulse,
        };
      } else {
        lastPowerMeta = { active: false, intensity: 0, color: "#38bdf8", burst: false, impactPulse: 0 };
      }

      const activePowerGlow = powerOn && isPowerAct ? customMain : null;
      drawLiveFace(faceCtx, rawSkin, {
        expr: activeExpr,
        t,
        blink: activePowerGlow ? 0 : computeBlink(t),
        pupilX,
        pupilY,
        talkOpen,
        isZombie,
        isFemale,
        species,
        accentHex,
        visualStyle,
        powerGlowHex: activePowerGlow,
      });
      faceTex.needsUpdate = true;
    }

    return {
      id: config.id,
      root,
      updateAnimation,
      getFocusPoint() {
        // Track full smooth flight/swoop position (X, Y, Z) while ignoring tiny walk bounce jitter!
        const flightLift = bodyGroup.position.y > 0.35 ? bodyGroup.position.y : 0;
        const swoopX = Math.abs(bodyGroup.position.x) > 0.12 ? bodyGroup.position.x : 0;
        const swoopZ = Math.abs(bodyGroup.position.z) > 0.2 ? bodyGroup.position.z : 0;
        return new THREE.Vector3(
          root.position.x + swoopX * scale,
          root.position.y + (2.12 + flightLift) * scale,
          root.position.z + swoopZ * scale
        );
      },
      getBaseYaw() {
        let y = root.rotation.y;
        while (y > Math.PI) y -= Math.PI * 2;
        while (y < -Math.PI) y += Math.PI * 2;
        return y;
      },
      getFacingYaw() {
        let y = root.rotation.y + headPivot.rotation.y;
        while (y > Math.PI) y -= Math.PI * 2;
        while (y < -Math.PI) y += Math.PI * 2;
        return y;
      },
      getPowerState() {
        return lastPowerMeta;
      },
    };
  }

  global.createBlockCharacter = createBlockCharacter;
})(window);
