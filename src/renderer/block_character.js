// Roblox-Blender Cinema Stylized 3D Character Rig
// Crisp chamfered blocky proportions, painted 512px clothing textures, minimalist anime-Roblox faces,
// sculpted tousled hair, 3D backpack + scarf, and expressive cinema acting animations.

(function (global) {
  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / Math.max(1e-5, edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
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

  function addInkOutline(mesh, scalePad = 1.06, colorHex = "#0b0f19") {
    const out = new THREE.Mesh(
      mesh.geometry,
      new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.BackSide })
    );
    out.scale.setScalar(scalePad);
    mesh.add(out);
    return out;
  }

  // Minimalist Roblox-Blender Anime Face + Specialized Faces for Robot, Monster, Giant, Alien, Ghost, Shadow, Demon, Knight!
  function drawLiveFace(ctx, skinColor, params) {
    const W = 512;
    const H = 512;
    const { expr, t, blink, pupilX, pupilY, talkOpen, isZombie, isFemale, species, accentHex, visualStyle } = params;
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
      } else if (expr === "scared" || expr === "panic" || expr === "shocked") {
        ctx.beginPath();
        ctx.moveTo(leftX - 28, eyeY - 44);
        ctx.quadraticCurveTo(leftX, eyeY - 62, leftX + 24, eyeY - 56);
        ctx.moveTo(rightX + 28, eyeY - 44);
        ctx.quadraticCurveTo(rightX, eyeY - 62, rightX - 24, eyeY - 56);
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
    } else if (expr === "scared") {
      // Exact reference sad/nervous downward arc or wavy mouth (00:35, 00:47)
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
    const isInked = isStickman || isNoir;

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
        if (isNoir && !isGhost) addInkOutline(thigh, 1.07);
        hip.add(thigh);

        const shin = new THREE.Mesh(makeStyledBox(0.43, 0.42, 0.45, 0.05, 3), pantsMat);
        shin.position.y = -0.2;
        shin.castShadow = true;
        if (isNoir && !isGhost) addInkOutline(shin, 1.07);
        const shoe = new THREE.Mesh(makeStyledBox(0.45, 0.16, 0.5, 0.04, 3), shoeMat);
        shoe.position.set(0, -0.43, 0.02);
        shoe.castShadow = true;
        if (isNoir && !isGhost) addInkOutline(shoe, 1.08);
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
      ? makeChamferBox(0.74, 0.98, 0.38, 0.12, 3)
      : makeStyledBox(0.98, 1.04, 0.52, 0.06, 3);
    const torso = new THREE.Mesh(torsoGeo, torsoMats);
    torso.position.y = 0.52;
    torso.castShadow = true;
    torso.receiveShadow = true;
    if (isInked && !isGhost) addInkOutline(torso, isStickman ? 1.075 : 1.055);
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

    // Style-Aware Articulated Arms (Stickman v3 Ink Arms + Round Comic Hands | Craft Voxel | Blocks | Noir Toon!)
    const longSleeve = outfit === "jacket" || outfit === "hoodie" || outfit === "suit" || outfit === "labcoat";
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
        if (isNoir && !isGhost) addInkOutline(upper, 1.08);
        shoulder.add(upper);

        const forearm = new THREE.Mesh(
          makeStyledBox(0.38, 0.36, 0.4, 0.045, 3),
          longSleeve ? shirtMat : skinMat
        );
        forearm.position.y = -0.17;
        forearm.castShadow = true;
        if (isNoir && !isGhost) addInkOutline(forearm, 1.08);
        const hand = new THREE.Mesh(makeStyledBox(0.36, 0.18, 0.36, 0.045, 3), skinMat);
        hand.position.y = -0.41;
        hand.castShadow = true;
        if (isNoir && !isGhost) addInkOutline(hand, 1.09);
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
      ? makeChamferBox(1.04, 0.98, 0.84, 0.28, 4)
      : makeStyledBox(0.94, 0.9, 0.9, 0.09, 4);
    const headMesh = new THREE.Mesh(headGeo, headMaterials);
    headMesh.position.y = isStickman ? 0.49 : 0.45;
    headMesh.castShadow = true;
    if (isInked && !isGhost) addInkOutline(headMesh, isStickman ? 1.07 : 1.055);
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
          if (hm.isMesh) addInkOutline(hm, 1.08);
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
        const recoilAmt = act === "step_back" ? 0.65 : 0.32;
        const recoil = smoothstep(reactAt, Math.min(1, reactAt + 0.28), progress) * recoilAmt;
        root.position.x -= Math.sin(baseRotY) * recoil;
        root.position.z -= Math.cos(baseRotY) * recoil;
      }

      root.rotation.set(0, baseRotY, 0);
      bodyGroup.position.set(0, 0, 0);
      bodyGroup.rotation.set(0, 0, 0);
      bodyGroup.scale.set(1, 1, 1);
      waistPivot.rotation.set(0, 0, 0);
      headPivot.rotation.set(0, 0, 0);
      leftArm.shoulder.rotation.set(0, 0, 0.06);
      leftArm.elbow.rotation.set(-0.16, 0, 0);
      rightArm.shoulder.rotation.set(0, 0, -0.06);
      rightArm.elbow.rotation.set(-0.16, 0, 0);
      leftLeg.hip.rotation.set(0, 0, 0);
      leftLeg.knee.rotation.set(0, 0, 0);
      rightLeg.hip.rotation.set(0, 0, 0);
      rightLeg.knee.rotation.set(0, 0, 0);

      // Volume-preserving Disney/Pixar Squash & Stretch helper!
      let stretchY = 1.0;
      function applySquashStretch(syRaw) {
        const sy = clamp(syRaw, 0.88, 1.14);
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
        // Joyful animated point & lean-in (for Rovelyn delivering catchphrase or fans recognizing Kerwin!)
        const bounce = Math.abs(Math.sin(t * 6.2 + idSeed * 4));
        const reach = smoothstep(0.06, 0.3, progress);
        rightArm.shoulder.rotation.x = (-1.55 - bounce * 0.18) * reach;
        rightArm.shoulder.rotation.z = -0.18 * reach;
        rightArm.elbow.rotation.x = -0.22 * reach;
        leftArm.shoulder.rotation.x = -0.85 * reach - bounce * 0.32;
        leftArm.elbow.rotation.x = -0.95;
        waistPivot.rotation.x = 0.12 * reach;
        waistPivot.rotation.y = gazeYaw * 0.42;
        headPivot.rotation.y = gazeYaw * 0.8;
        headPivot.rotation.z = Math.sin(t * 5.0) * 0.09;
        bodyGroup.position.y = bounce * 0.085;
      } else if (effectiveAct === "eat_lunch") {
        // Holding carinderia lunch tray, then freezing mid-meal in shock when crowd notices!
        const shocked = smoothstep(reactAt, Math.min(0.95, reactAt + 0.2), progress);
        rightArm.shoulder.rotation.x = -1.05;
        rightArm.elbow.rotation.x = -0.75;
        leftArm.shoulder.rotation.x = -1.05;
        leftArm.elbow.rotation.x = -0.75;
        headPivot.rotation.y = gazeYaw * 0.75 + Math.sin(t * 2.4) * 0.14 * shocked;
        headPivot.rotation.x = -0.1 * shocked;
        waistPivot.rotation.y = shocked * Math.sin(t * 1.8) * 0.22;
        bodyGroup.position.y = breath + shocked * 0.03;
      } else if (effectiveAct === "talk" || effectiveAct === "warn") {
        // Studio-grade asymmetric multi-harmonic storytelling gestures with weight shift & elbow follow-through!
        const lift = inSpeechWindow ? 0.94 : Math.max(0.42, gestureWindow(t, 0.12, 3.2));
        const waveR = Math.sin(t * 4.3 + idSeed * 4) * 0.72 + Math.sin(t * 2.1 + 0.8) * 0.28;
        const waveL = Math.cos(t * 3.1 + idSeed * 7) * 0.68 + Math.sin(t * 1.7) * 0.32;
        const lagR = Math.sin(t * 4.3 + idSeed * 4 - 0.5);
        const lagL = Math.cos(t * 3.1 + idSeed * 7 - 0.5);
        const weightShift = Math.sin(t * 1.55 + idSeed * 5);
        bodyGroup.position.x = weightShift * 0.04;
        bodyGroup.position.y = breath + Math.abs(waveR) * 0.032;
        waistPivot.rotation.y = gazeYaw * 0.34 + waveR * 0.08;
        waistPivot.rotation.x = 0.05 + Math.abs(waveR) * 0.045;
        waistPivot.rotation.z = weightShift * 0.035;
        rightArm.shoulder.rotation.x = (-1.04 + waveR * 0.34) * lift;
        rightArm.shoulder.rotation.z = (-0.16 - Math.abs(waveR) * 0.1) * lift;
        rightArm.elbow.rotation.x = (-0.74 + lagR * 0.28) * lift;
        leftArm.shoulder.rotation.x = (-0.62 - waveL * 0.28) * lift;
        leftArm.shoulder.rotation.z = (0.14 + Math.abs(waveL) * 0.08) * lift;
        leftArm.elbow.rotation.x = (-0.66 - lagL * 0.24) * lift;
        headPivot.rotation.y = gazeYaw * 0.82 + waveL * 0.06;
        headPivot.rotation.x = gazePitch * 0.65 + waveR * 0.075;
        headPivot.rotation.z = waveL * 0.05;
        stretchY = 1.0 + waveR * 0.022 * lift;
      } else if (effectiveAct === "startle_jump" || effectiveAct === "step_back") {
        // Classic Pixar anticipation crouch -> snappy vertical hop with stretch -> cushioned squash landing!
        const preDip = Math.sin(clamp(((progress - (reactAt - 0.09)) / 0.09) * Math.PI, 0, Math.PI));
        const hopPhase = clamp((progress - reactAt) * 6.5, 0, Math.PI);
        const hop = Math.sin(hopPhase) * 0.28;
        const landPhase = clamp(((progress - (reactAt + 0.48)) / 0.12) * Math.PI, 0, Math.PI);
        const landSquash = Math.sin(landPhase);
        const tense = smoothstep(reactAt - 0.02, Math.min(1, reactAt + 0.2), progress);
        waistPivot.rotation.x = -0.14 * tense + 0.12 * preDip;
        leftArm.shoulder.rotation.x = -1.02 * tense;
        leftArm.shoulder.rotation.z = 0.24 * tense;
        leftArm.elbow.rotation.x = -0.92 * tense;
        rightArm.shoulder.rotation.x = -1.06 * tense;
        rightArm.shoulder.rotation.z = -0.24 * tense;
        rightArm.elbow.rotation.x = -0.94 * tense;
        leftLeg.knee.rotation.x = (preDip + landSquash) * 0.42;
        rightLeg.knee.rotation.x = (preDip + landSquash) * 0.42;
        headPivot.rotation.y = gazeYaw * 0.82;
        headPivot.rotation.x = gazePitch * 0.7 - 0.08 * tense;
        bodyGroup.position.y = Math.max(-0.08, hop - preDip * 0.08 - landSquash * 0.05);
        stretchY = 1.0 + hop * 0.32 - preDip * 0.09 - landSquash * 0.08;
      } else if (effectiveAct === "look_up" || effectiveAct === "point_up") {
        const raise = smoothstep(0.08, 0.45, progress);
        headPivot.rotation.x = -0.68 * raise;
        if (effectiveAct === "point_up") {
          rightArm.shoulder.rotation.x = -2.25 * raise;
        }
        bodyGroup.position.y = breath;
      } else if (effectiveAct === "cover_mouth") {
        const flinch = smoothstep(0.0, 0.22, progress);
        leftArm.shoulder.rotation.x = -1.52 * flinch;
        leftArm.shoulder.rotation.z = -0.35 * flinch;
        leftArm.elbow.rotation.x = -1.22 * flinch;
        rightArm.shoulder.rotation.x = -1.52 * flinch;
        rightArm.shoulder.rotation.z = 0.35 * flinch;
        rightArm.elbow.rotation.x = -1.22 * flinch;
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
        waistPivot.rotation.x = 0.28 * lean;
        rightArm.shoulder.rotation.x = -0.9 * lean;
        headPivot.rotation.y = gazeYaw * 0.75;
      } else if (effectiveAct === "wave" || effectiveAct === "celebrate" || effectiveAct === "mic_drop") {
        // Joyful fluid celebration cheer with bouncy squash-and-stretch & outward arms (never blocking face/glasses!)
        const rawSin = Math.sin(t * 4.4 + idSeed * 3);
        const bounce = Math.abs(rawSin);
        const isCeleb = effectiveAct === "celebrate" || effectiveAct === "mic_drop";
        rightArm.shoulder.rotation.x = isCeleb ? -2.35 + Math.sin(t * 5.6) * 0.15 : -2.18;
        rightArm.shoulder.rotation.z = -0.46 + Math.sin(t * 5.6 - 0.35) * 0.13;
        rightArm.elbow.rotation.x = -0.22 - Math.cos(t * 5.6) * 0.08;
        if (isCeleb) {
          leftArm.shoulder.rotation.x = -2.35 + Math.cos(t * 5.6) * 0.15;
          leftArm.shoulder.rotation.z = 0.46 - Math.cos(t * 5.6 - 0.35) * 0.13;
          leftArm.elbow.rotation.x = -0.22 - Math.sin(t * 5.6) * 0.08;
          bodyGroup.position.y = bounce * 0.11;
          waistPivot.rotation.z = Math.sin(t * 3.8) * 0.045;
          stretchY = 1.0 + (bounce - 0.45) * 0.08;
        } else {
          bodyGroup.position.y = bounce * 0.05;
          stretchY = 1.0 + (bounce - 0.5) * 0.03;
        }
        headPivot.rotation.y = gazeYaw * 0.72;
        headPivot.rotation.z = Math.sin(t * 4.2) * 0.055;
      } else if (effectiveAct === "head_turn") {
        const turnS = smoothstep(0.18, 0.58, progress) * 0.85;
        headPivot.rotation.y = gazeYaw * 0.5 + turnS;
        waistPivot.rotation.y = turnS * 0.25;
        bodyGroup.position.y = breath;
      } else {
        // Alive natural idle: subtle weight shift, gentle hip counter-tilt, relaxed breathing arms & micro head life!
        const idleShift = Math.sin(t * 1.15 + idSeed * 6);
        bodyGroup.position.y = breath;
        bodyGroup.position.x = idleShift * 0.032;
        waistPivot.rotation.y = gazeYaw * 0.28 + idleShift * 0.03;
        waistPivot.rotation.z = idleShift * 0.025;
        leftArm.shoulder.rotation.z = 0.08 + Math.sin(t * 2.1 + idSeed * 6) * 0.025;
        rightArm.shoulder.rotation.z = -0.08 - Math.sin(t * 2.1 + idSeed * 6) * 0.025;
        leftArm.elbow.rotation.x = -0.18 + Math.sin(t * 1.6 + 0.5) * 0.04;
        rightArm.elbow.rotation.x = -0.18 + Math.cos(t * 1.6 + 0.5) * 0.04;
        headPivot.rotation.y = gazeYaw * 0.78 + Math.sin(t * 0.9 + idSeed * 4) * 0.04;
        headPivot.rotation.x = gazePitch * 0.65 + Math.sin(t * 1.4) * 0.02;
        headPivot.rotation.z = -idleShift * 0.025;
        stretchY = 1.0 + breath * 0.6;
        if (isZombie) {
          leftArm.shoulder.rotation.x = -1.28 + Math.sin(t * 2.5 + idSeed * 5) * 0.08;
          rightArm.shoulder.rotation.x = -1.22 + Math.cos(t * 2.3 + idSeed * 5) * 0.08;
        }
      }

      applySquashStretch(stretchY);

      // Subtle secondary motion on sculpted hair / hats (follows body bounce with smooth phase lag!)
      if (hairGroup && hairGroup.children.length > 0) {
        hairGroup.position.y = (isStickman ? 0.05 : 0.0) + Math.sin(t * 4.4 - 0.6) * 0.008;
      }

      const activeExpr = resolveActiveExpression(state, progress);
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

      drawLiveFace(faceCtx, rawSkin, {
        expr: activeExpr,
        t,
        blink: computeBlink(t),
        pupilX,
        pupilY,
        talkOpen,
        isZombie,
        isFemale,
        species,
        accentHex,
        visualStyle,
      });
      faceTex.needsUpdate = true;
    }

    return {
      id: config.id,
      root,
      updateAnimation,
      getFocusPoint() {
        // Stable anchor excluding fast vertical bounce jitter so camera stays Pixar-steady when characters cheer/jump!
        return new THREE.Vector3(
          root.position.x,
          root.position.y + 2.15 * scale,
          root.position.z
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
    };
  }

  global.createBlockCharacter = createBlockCharacter;
})(window);
