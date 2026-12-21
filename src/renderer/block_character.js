// Reelzology Stylized 3D Character Engine (Creatory-Grade Proportions, Faces, Outlines & Movement)
// Reconstructed per-style anatomies (Cinematic Blocks cel-inked, Stickman v3 comic oval, Retro Horror 3D PS1 low-poly,
// Cinematic Craft voxel, Amber Noir 2D ink toon), detailed expressive sclera faces, 3D emotes, props & martial arts VFX.

(function (global) {
  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function lerp(a, b, t) {
    return a + (b - a) * clamp(t, 0, 1);
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / Math.max(1e-5, edge1 - edge0), 0, 1);
    return t * t * t * (t * (t * 6 - 15) + 10);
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
    const ramp = Math.min(0.28, (endT - startT) * 0.25);
    return smoothstep(startT, startT + ramp, t) * (1 - smoothstep(endT - ramp, endT, t));
  }

  // Smooth chamfered box with clean architectural corners
  function makeChamferBox(w, h, d, radius = 0.06, segments = 3) {
    const r = Math.min(radius, w * 0.45, h * 0.45, d * 0.45);
    const geo = new THREE.BoxGeometry(w, h, d, segments * 2, segments * 2, segments * 2);
    const pos = geo.attributes.position;
    const v = new THREE.Vector3();
    const hx = w / 2 - r;
    const hy = h / 2 - r;
    const hz = d / 2 - r;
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
        const s = r / len;
        pos.setXYZ(i, cx + dx * s, cy + dy * s, cz + dz * s);
      }
    }
    geo.computeVertexNormals();
    return geo;
  }

  // PS1 Retro Horror 3D low-poly tapered box (1-segment corners so faces have ZERO diagonal crease shadow!)
  function makeTaperedBox(w, h, d, bottomScaleX = 0.78, bottomScaleZ = 0.82, flat = true) {
    const geo = new THREE.BoxGeometry(w, h, d, 1, 1, 1);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const fy = clamp((y + h * 0.5) / Math.max(1e-4, h), 0, 1);
      const sx = lerp(bottomScaleX, 1.0, fy);
      const sz = lerp(bottomScaleZ, 1.0, fy);
      pos.setXYZ(i, x * sx, y, z * sz);
    }
    if (flat) geo.computeVertexNormals();
    return geo;
  }

  let _toonGradBright = null;
  let _toonGradNoir = null;
  function getToonGradient(style) {
    if (style === "amber_noir_2d") {
      if (!_toonGradNoir) {
        const data = new Uint8Array([92, 92, 92, 255, 178, 178, 178, 255, 255, 255, 255, 255]);
        const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
        tex.minFilter = THREE.NearestFilter;
        tex.magFilter = THREE.NearestFilter;
        tex.needsUpdate = true;
        _toonGradNoir = tex;
      }
      return _toonGradNoir;
    }
    if (!_toonGradBright) {
      // Calibrated 3-band cel gradient so light peach faces retain warm color instead of clipping to white!
      const data = new Uint8Array([
        118, 118, 118, 255,
        172, 172, 172, 255,
        208, 208, 208, 255,
      ]);
      const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
      tex.minFilter = THREE.NearestFilter;
      tex.magFilter = THREE.NearestFilter;
      tex.needsUpdate = true;
      _toonGradBright = tex;
    }
    return _toonGradBright;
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

  function addInkOutline(mesh, scalePad = 1.045, colorHex = "#0c0f17") {
    const out = new THREE.Mesh(
      mesh.geometry,
      new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.BackSide, fog: false })
    );
    out.scale.setScalar(scalePad);
    mesh.add(out);
    return out;
  }

  // Paint rich 512px illustrated Creatory clothing textures
  function makeTorsoTexture(config, visualStyle, idSeed) {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext("2d");

    const base = config.shirt_color || "#3b82f6";
    const accent = config.accent_color || "#f8fafc";
    const outfit = config.outfit || "jacket";
    const isCraft = visualStyle === "cinematic_craft";
    const isRetro = visualStyle === "retro_horror_3d";
    const isInked =
      visualStyle === "cinematic_blocks" ||
      visualStyle === "stickman_v3" ||
      visualStyle === "stickman_v2" ||
      visualStyle === "amber_noir_2d";

    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 512, 512);

    if (isCraft) {
      const cell = 32;
      for (let py = 0; py < 16; py++) {
        for (let px = 0; px < 16; px++) {
          const n = ((px * 37 + py * 73) % 11) - 5;
          ctx.fillStyle = n > 0 ? `rgba(255,255,255,${n * 0.022})` : `rgba(0,0,0,${-n * 0.026})`;
          ctx.fillRect(px * cell, py * cell, cell, cell);
        }
      }
    } else if (isRetro) {
      // Gritty PS1 fabric texture noise + fold vignette
      for (let y = 0; y < 512; y += 16) {
        for (let x = 0; x < 512; x += 16) {
          const n = ((x * 13 + y * 29) % 11) - 5;
          ctx.fillStyle = n > 0 ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.06)";
          ctx.fillRect(x, y, 16, 16);
        }
      }
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, 512);
      g.addColorStop(0, "rgba(255,255,255,0.12)");
      g.addColorStop(0.55, "rgba(0,0,0,0)");
      g.addColorStop(1, "rgba(0,0,0,0.16)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 512);
    }

    if (outfit === "jacket" || outfit === "vest") {
      // Inner tee V + tailored open jacket lapels, silver zipper & stitched chest badge/pockets
      ctx.fillStyle = accent;
      ctx.fillRect(202, 0, 108, 470);
      // White crew collar inside jacket (just like Creatory's red varsity / brown jacket!)
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath();
      ctx.arc(256, 20, 62, 0, Math.PI);
      ctx.fill();
      ctx.strokeStyle = "#111827";
      ctx.lineWidth = isInked ? 8 : 5;
      ctx.beginPath();
      ctx.moveTo(198, 0);
      ctx.lineTo(198, 466);
      ctx.moveTo(314, 0);
      ctx.lineTo(314, 466);
      ctx.stroke();
      // Folded jacket lapels
      ctx.fillStyle = "rgba(0,0,0,0.12)";
      ctx.beginPath();
      ctx.moveTo(198, 0); ctx.lineTo(132, 95); ctx.lineTo(198, 170); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(314, 0); ctx.lineTo(380, 95); ctx.lineTo(314, 170); ctx.closePath(); ctx.fill();
      // Pockets
      ctx.fillStyle = "rgba(0,0,0,0.16)";
      ctx.fillRect(42, 302, 122, 112);
      ctx.fillRect(348, 302, 122, 112);
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(62, 138, 86, 54);
      ctx.strokeStyle = "#111827";
      ctx.lineWidth = 4;
      ctx.strokeRect(62, 138, 86, 54);
    } else if (outfit === "suit") {
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath();
      ctx.moveTo(190, 0);
      ctx.lineTo(322, 0);
      ctx.lineTo(256, 215);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = accent === "#ffffff" ? "#e11d48" : accent;
      ctx.beginPath();
      ctx.moveTo(240, 0);
      ctx.lineTo(272, 0);
      ctx.lineTo(280, 172);
      ctx.lineTo(256, 208);
      ctx.lineTo(232, 172);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#111827";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(190, 0);
      ctx.lineTo(256, 218);
      ctx.lineTo(322, 0);
      ctx.stroke();
      ctx.fillStyle = "#facc15";
      for (const by of [262, 335, 408]) {
        ctx.beginPath();
        ctx.arc(282, by, 10, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (outfit === "labcoat") {
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = "#334155";
      ctx.beginPath();
      ctx.moveTo(210, 0);
      ctx.lineTo(302, 0);
      ctx.lineTo(256, 175);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#dc2626";
      ctx.fillRect(322, 130, 105, 34);
      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(322, 182, 90, 82);
      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 6;
      ctx.strokeRect(322, 182, 90, 82);
      ctx.fillStyle = "#2563eb";
      ctx.fillRect(92, 155, 18, 72);
      ctx.beginPath();
      ctx.moveTo(256, 175);
      ctx.lineTo(256, 512);
      ctx.stroke();
    } else if (outfit === "hoodie") {
      // Crisp neckline shadow + kangaroo pocket + drawstring tips
      ctx.fillStyle = "rgba(0,0,0,0.18)";
      ctx.beginPath();
      ctx.arc(256, 8, 72, 0, Math.PI);
      ctx.fill();
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(214, 16);
      ctx.lineTo(214, 150);
      ctx.moveTo(298, 16);
      ctx.lineTo(298, 150);
      ctx.stroke();
      ctx.fillStyle = "rgba(0,0,0,0.18)";
      ctx.beginPath();
      ctx.roundRect(102, 305, 308, 135, 22);
      ctx.fill();
      ctx.strokeStyle = "#111827";
      ctx.lineWidth = 6;
      ctx.stroke();
    } else if (outfit === "uniform") {
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, 512, 56);
      const tieCol = accent === "#ffffff" ? "#dc2626" : accent;
      ctx.fillStyle = tieCol;
      if (config.gender === "female") {
        ctx.fillRect(200, 44, 112, 48);
      } else {
        ctx.fillRect(236, 40, 40, 240);
      }
      ctx.strokeStyle = "#111827";
      ctx.lineWidth = 5;
      ctx.strokeRect(200, 44, config.gender === "female" ? 112 : 40, config.gender === "female" ? 48 : 240);
    } else if (outfit === "tattered" || config.is_zombie) {
      ctx.fillStyle = "#292524";
      ctx.fillRect(72, 130, 56, 42);
      ctx.fillRect(340, 260, 68, 52);
      ctx.fillStyle = "#854d0e";
      ctx.fillRect(140, 320, 44, 62);
      ctx.fillRect(290, 95, 52, 34);
    } else if (outfit === "superhero") {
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
      ctx.strokeStyle = "#111827";
      ctx.lineWidth = 6;
      ctx.stroke();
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
      ctx.strokeStyle = "#111827";
      ctx.lineWidth = 7;
      ctx.strokeRect(92, 85, 328, 427);
      ctx.strokeRect(160, 285, 192, 110);
    } else {
      // Classic Creatory striped sweater OR neat collared shirt + pocket!
      if ((idSeed || 0) > 0.35 && visualStyle === "cinematic_blocks") {
        ctx.fillStyle = accent === base ? "#f8fafc" : "#f8fafc";
        for (let sy = 56; sy < 440; sy += 96) {
          ctx.fillRect(0, sy, 512, 40);
          ctx.fillStyle = "#111827";
          ctx.fillRect(0, sy, 512, 4);
          ctx.fillRect(0, sy + 36, 512, 4);
          ctx.fillStyle = "#f8fafc";
        }
        ctx.fillStyle = "#f8fafc";
        ctx.beginPath();
        ctx.arc(256, 12, 68, 0, Math.PI);
        ctx.fill();
        ctx.strokeStyle = "#111827";
        ctx.lineWidth = 7;
        ctx.stroke();
      } else {
        ctx.fillStyle = accent;
        ctx.fillRect(0, 170, 512, 44);
        ctx.fillStyle = "rgba(0,0,0,0.14)";
        ctx.fillRect(330, 110, 88, 92);
      }
    }

    // Crisp belt trim at bottom of torso
    ctx.fillStyle = "#18181b";
    ctx.fillRect(0, 466, 512, 46);
    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(222, 472, 68, 34);

    if (isInked) {
      ctx.strokeStyle = "#0c0f17";
      ctx.lineWidth = visualStyle === "cinematic_blocks" ? 12 : 18;
      ctx.strokeRect(6, 6, 500, 500);
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(0, 466);
      ctx.lineTo(512, 466);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    if (isCraft || isRetro) {
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
    }
    return tex;
  }

  // Expressive Creatory Live Face Engine (Sclera + Iris + Twin Catchlights + Dynamic Lids + Phoneme Mouth!)
  function drawLiveFace(ctx, skinColor, params) {
    const W = 512;
    const H = 512;
    const {
      expr,
      t,
      blink,
      pupilX,
      pupilY,
      talkOpen,
      isZombie,
      isFemale,
      species,
      accentHex,
      visualStyle,
      powerGlowHex,
    } = params;

    const sp = species || (isZombie ? "zombie" : "human");
    const isStickman = visualStyle === "stickman_v3" || visualStyle === "stickman_v2";
    const isStickV2 = visualStyle === "stickman_v2";
    const isCraft = visualStyle === "cinematic_craft";
    const isRetro = visualStyle === "retro_horror_3d";
    const isBlocks = visualStyle === "cinematic_blocks";

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = skinColor;
    ctx.fillRect(0, 0, W, H);

    if (isCraft && sp === "human") {
      for (let py = 0; py < 8; py++) {
        for (let px2 = 0; px2 < 8; px2++) {
          const n = ((px2 * 19 + py * 37) % 7) - 3;
          ctx.fillStyle = n > 0 ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)";
          ctx.fillRect(px2 * 64, py * 64, 64, 64);
        }
      }
    }
    if (isRetro && sp === "human") {
      // PS1 subtle cheek/eye-socket shading
      ctx.fillStyle = "rgba(15, 23, 42, 0.16)";
      ctx.fillRect(118, 224, 126, 78);
      ctx.fillRect(268, 224, 126, 78);
      ctx.fillStyle = "rgba(0, 0, 0, 0.08)";
      ctx.fillRect(236, 250, 40, 62);
    }

    const px = clamp(pupilX, -1, 1) * 14;
    const py = clamp(pupilY, -1, 1) * 10;
    const leftX = 182;
    const rightX = 330;
    const eyeY = 250;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // --- NON-HUMAN SPECIALIZED FACES ---
    if (sp === "robot") {
      ctx.strokeStyle = "rgba(15, 23, 42, 0.35)";
      ctx.lineWidth = 6;
      ctx.strokeRect(26, 26, 460, 460);
      ctx.fillStyle = "#090d16";
      ctx.fillRect(58, 174, 396, 138);
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 8;
      ctx.strokeRect(58, 174, 396, 138);
      const ledCol = expr === "angry" || expr === "panic" ? "#ef4444" : accentHex && accentHex !== "#ffffff" ? accentHex : "#38bdf8";
      ctx.fillStyle = ledCol;
      ctx.shadowColor = ledCol;
      ctx.shadowBlur = 22;
      const eyeH = blink > 0.7 ? 10 : expr === "angry" ? 30 : 48;
      ctx.fillRect(leftX - 42 + px * 0.7, eyeY - eyeH / 2 + py * 0.5, 84, eyeH);
      ctx.fillRect(rightX - 42 + px * 0.7, eyeY - eyeH / 2 + py * 0.5, 84, eyeH);
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(156, 354, 200, 56);
      ctx.fillStyle = ledCol;
      for (let b = 0; b < 7; b++) {
        const bh = 10 + Math.abs(Math.sin(t * 14 + b * 1.1)) * (talkOpen > 0.1 ? 36 : 12);
        ctx.fillRect(170 + b * 26, 382 - bh / 2, 16, bh);
      }
      return;
    }

    if (sp === "monster" || sp === "demon") {
      const eyeGlow = sp === "demon" ? "#ef4444" : "#facc15";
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
      const mOpen = 36 + talkOpen * 42 + (expr === "angry" || expr === "shocked" ? 20 : 0);
      ctx.fillStyle = "#450a0a";
      ctx.strokeStyle = "#18181b";
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.roundRect(142, 336, 228, mOpen, 18);
      ctx.fill();
      ctx.stroke();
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

    if (sp === "giant") {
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

    if (sp === "knight") {
      ctx.fillStyle = "#475569";
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(72, 214, 368, 66);
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(142 + px * 0.6, 232, 62, 28);
      ctx.fillRect(308 + px * 0.6, 232, 62, 28);
      ctx.fillStyle = "#1e293b";
      for (let v = 0; v < 4; v++) {
        ctx.fillRect(148 + v * 58, 336, 32, 76);
      }
      return;
    }

    // --- HUMAN / ANGEL / ZOMBIE WARM BLUSH & DETAIL ---
    if (!isZombie && !isRetro && !isStickV2) {
      ctx.fillStyle = isStickman || isFemale ? "rgba(251, 113, 133, 0.28)" : "rgba(248, 113, 113, 0.14)";
      ctx.beginPath();
      ctx.ellipse(126, 304, 34, 17, 0, 0, Math.PI * 2);
      ctx.ellipse(386, 304, 34, 17, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const jitter = expr === "panic" ? Math.sin(t * 32) * 2.4 : 0;

    // --- EYES ---
    if (isZombie) {
      for (const ex of [leftX, rightX]) {
        ctx.fillStyle = "#f1f5d8";
        ctx.strokeStyle = "#18181b";
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(ex, eyeY, 34, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#18181b";
        ctx.beginPath();
        ctx.arc(ex + px * 0.5, eyeY + py * 0.5, 8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (blink > 0.8 && expr !== "shocked" && expr !== "panic") {
      ctx.strokeStyle = "#18181b";
      ctx.lineWidth = 10;
      for (const ex of [leftX, rightX]) {
        ctx.beginPath();
        ctx.moveTo(ex - 28, eyeY + 4);
        ctx.quadraticCurveTo(ex, eyeY + 15, ex + 28, eyeY + 4);
        ctx.stroke();
      }
    } else if (powerGlowHex && !isZombie) {
      // Blazing Glowing Power Eyes (preserving readable brow + mouth!)
      for (const ex of [leftX, rightX]) {
        const gGlow = ctx.createRadialGradient(ex, eyeY, 6, ex, eyeY, 66);
        gGlow.addColorStop(0, "#ffffff");
        gGlow.addColorStop(0.38, powerGlowHex);
        gGlow.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = gGlow;
        ctx.beginPath();
        ctx.arc(ex, eyeY, 66, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.ellipse(ex + px * 0.4, eyeY + py * 0.3, 28, 18, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = powerGlowHex;
        ctx.lineWidth = 6;
        ctx.stroke();
      }
    } else if (expr === "happy" || expr === "laugh") {
      ctx.strokeStyle = "#18181b";
      ctx.lineWidth = 11;
      for (const ex of [leftX, rightX]) {
        ctx.beginPath();
        ctx.arc(ex, eyeY + 10, 28, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }
    } else if (isStickman) {
      // Creatory Stickman v3 iconic glossy comic eyes + twin shine catchlights!
      const openScale = clamp(1 - blink, 0.18, 1);
      for (const ex of [leftX, rightX]) {
        if (expr === "shocked" || expr === "panic") {
          ctx.fillStyle = "#ffffff";
          ctx.strokeStyle = "#111827";
          ctx.lineWidth = 7;
          ctx.beginPath();
          ctx.arc(ex + jitter, eyeY, 34, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#111827";
          ctx.beginPath();
          ctx.arc(ex + jitter + px * 0.65, eyeY + py * 0.65, 9, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const rx = 24;
          const ry = (expr === "angry" || expr === "suspicious" ? 26 : 33) * openScale;
          ctx.fillStyle = "#111827";
          ctx.beginPath();
          ctx.ellipse(ex + px * 0.65, eyeY + py * 0.65, rx, ry, 0, 0, Math.PI * 2);
          ctx.fill();
          if (openScale > 0.45) {
            ctx.fillStyle = "#ffffff";
            ctx.beginPath();
            ctx.arc(ex - 7 + px * 0.65, eyeY - 10 + py * 0.65, 8.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(ex + 6 + px * 0.65, eyeY + 9 + py * 0.65, 4.2, 0, Math.PI * 2);
            ctx.fill();
          }
          if (isFemale && openScale > 0.5) {
            const dir = ex === leftX ? -1 : 1;
            ctx.strokeStyle = "#111827";
            ctx.lineWidth = 7;
            ctx.beginPath();
            ctx.moveTo(ex + dir * (rx - 2), eyeY - 12);
            ctx.lineTo(ex + dir * (rx + 12), eyeY - 22);
            ctx.stroke();
          }
        }
      }
    } else if (isCraft) {
      const openScale = clamp(1 - blink, 0.18, 1);
      for (const ex of [leftX, rightX]) {
        const eh = Math.max(14, Math.round(54 * openScale));
        ctx.fillStyle = "#f8fafc";
        ctx.fillRect(ex - 36, eyeY - eh / 2, 72, eh);
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(ex - 20 + px * 0.5, eyeY - eh / 2, 40, eh);
        if (openScale > 0.45) {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(ex - 16 + px * 0.5, eyeY - eh / 2 + 6, 14, 14);
        }
      }
    } else {
      // CREATORY CINEMATIC BLOCKS & RETRO HORROR 3D: Crisp White Sclera + Iris + Upper Lid + Twin Catchlights!
      const openScale = clamp(1 - blink, 0.18, 1);
      for (const [ex, side] of [[leftX, -1], [rightX, 1]]) {
        const isShock = expr === "shocked" || expr === "panic";
        const scW = isShock ? 38 : 34;
        const scH = (isShock ? 40 : expr === "suspicious" || expr === "angry" ? 26 : 34) * openScale;
        ctx.save();
        // Clip inside sclera oval so iris never pokes outside!
        ctx.beginPath();
        ctx.ellipse(ex + jitter, eyeY, scW, scH, 0, 0, Math.PI * 2);
        ctx.fillStyle = "#f8fafc";
        ctx.fill();
        ctx.save();
        ctx.clip();

        // Dark expressive iris + pupil
        const irR = isShock ? 15 : 23;
        ctx.fillStyle = "#171717";
        ctx.beginPath();
        ctx.arc(ex + jitter + px * 0.72, eyeY + py * 0.72, irR, 0, Math.PI * 2);
        ctx.fill();

        if (!isShock && !isRetro && openScale > 0.45) {
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(ex - 6 + px * 0.72, eyeY - 7 + py * 0.72, 6.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(ex + 5 + px * 0.72, eyeY + 6 + py * 0.72, 3.0, 0, Math.PI * 2);
          ctx.fill();
        }
        // Subtle lower watery sheen when crying / sad / scared
        if (expr === "sad" || expr === "scared") {
          ctx.fillStyle = "rgba(125, 211, 252, 0.65)";
          ctx.fillRect(ex - scW, eyeY + scH * 0.45, scW * 2, scH);
        }
        ctx.restore();

        // Crisp dark outline + heavy upper lash line for expressive Creatory definition!
        ctx.strokeStyle = "#111827";
        ctx.lineWidth = isBlocks ? 6.5 : 5;
        ctx.beginPath();
        ctx.ellipse(ex + jitter, eyeY, scW, scH, 0, 0, Math.PI * 2);
        ctx.stroke();
        if (isBlocks && !isShock) {
          ctx.lineWidth = 10;
          ctx.beginPath();
          ctx.arc(ex + jitter, eyeY, scW, Math.PI * 1.12, Math.PI * 1.88);
          ctx.stroke();
        }
        if (isFemale && !isRetro && openScale > 0.5) {
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(ex + side * (scW - 4), eyeY - scH * 0.55);
          ctx.lineTo(ex + side * (scW + 12), eyeY - scH * 0.85);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // --- EXPRESSIVE EYEBROWS ---
    if (!isZombie) {
      ctx.strokeStyle = "#18181b";
      ctx.lineWidth = 10;
      if (expr === "angry") {
        ctx.beginPath();
        ctx.moveTo(leftX - 34, eyeY - 52);
        ctx.lineTo(leftX + 26, eyeY - 30);
        ctx.moveTo(rightX + 34, eyeY - 52);
        ctx.lineTo(rightX - 26, eyeY - 30);
        ctx.stroke();
      } else if (expr === "scared" || expr === "panic" || expr === "shocked" || expr === "sad") {
        ctx.beginPath();
        ctx.moveTo(leftX - 32, eyeY - 46);
        ctx.quadraticCurveTo(leftX, eyeY - 64, leftX + 28, eyeY - 60);
        ctx.moveTo(rightX + 32, eyeY - 46);
        ctx.quadraticCurveTo(rightX, eyeY - 64, rightX - 28, eyeY - 60);
        ctx.stroke();
      } else if (expr === "suspicious") {
        ctx.beginPath();
        ctx.moveTo(leftX - 32, eyeY - 40);
        ctx.lineTo(leftX + 28, eyeY - 36);
        ctx.moveTo(rightX - 26, eyeY - 50);
        ctx.quadraticCurveTo(rightX, eyeY - 62, rightX + 32, eyeY - 44);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(leftX - 26, eyeY - 50);
        ctx.quadraticCurveTo(leftX, eyeY - 60, leftX + 26, eyeY - 50);
        ctx.moveTo(rightX - 26, eyeY - 50);
        ctx.quadraticCurveTo(rightX, eyeY - 60, rightX + 26, eyeY - 50);
        ctx.stroke();
      }
    }

    // --- SUBTLE NOSE SHADOW (Cinematic Blocks & Retro Horror 3D!) ---
    if (!isZombie && (isBlocks || isRetro)) {
      ctx.strokeStyle = isRetro ? "rgba(15, 23, 42, 0.45)" : "rgba(120, 72, 48, 0.42)";
      ctx.lineWidth = isRetro ? 6 : 5;
      ctx.beginPath();
      ctx.arc(256, 294, 7, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
    }

    // --- EXPRESSIVE MOUTH & ANIMATED PHONEME LIP-SYNC ---
    const mouthY = 348;
    ctx.strokeStyle = "#18181b";
    ctx.fillStyle = "#881337";
    ctx.lineWidth = 8;

    if (talkOpen > 0.14) {
      const mH = 12 + talkOpen * 30;
      const mW = 24 + talkOpen * 16 + Math.sin(t * 9.5) * 4;
      ctx.beginPath();
      ctx.ellipse(256, mouthY, mW, mH, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Crisp upper teeth band during wider syllables
      if (talkOpen > 0.42) {
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.ellipse(256, mouthY - mH * 0.56, mW * 0.65, mH * 0.25, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#fb7185";
      ctx.beginPath();
      ctx.ellipse(256, mouthY + mH * 0.44, mW * 0.52, mH * 0.30, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (isZombie) {
      ctx.beginPath();
      ctx.ellipse(256, mouthY, 16, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (expr === "shocked" || expr === "panic") {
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
      ctx.beginPath();
      ctx.arc(256, mouthY + 26, 28, Math.PI * 1.18, Math.PI * 1.82);
      ctx.stroke();
    } else if (expr === "happy" || expr === "laugh") {
      if (expr === "laugh") {
        ctx.fillStyle = "#991b1b";
        ctx.beginPath();
        ctx.arc(256, mouthY - 8, 34, 0, Math.PI);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(228, mouthY - 7, 56, 12);
      } else {
        ctx.beginPath();
        ctx.arc(256, mouthY - 12, 32, 0.14 * Math.PI, 0.86 * Math.PI);
        ctx.stroke();
      }
    } else if (expr === "angry" || expr === "suspicious") {
      ctx.beginPath();
      ctx.moveTo(226, mouthY + 4);
      ctx.quadraticCurveTo(256, expr === "angry" ? mouthY - 6 : mouthY + 8, 286, mouthY + 2);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(256, mouthY - 10, 24, 0.18 * Math.PI, 0.82 * Math.PI);
      ctx.stroke();
    }
  }

  function createBlockCharacter(config, visualStyleArg) {
    const visualStyle = visualStyleArg || config.visual_style || "cinematic_blocks";
    const isStickman = visualStyle === "stickman_v3" || visualStyle === "stickman_v2";
    const isCraft = visualStyle === "cinematic_craft";
    const isRetro = visualStyle === "retro_horror_3d";
    const isNoir = visualStyle === "amber_noir_2d";
    const isBlocks = visualStyle === "cinematic_blocks";
    const isInked = isBlocks || isStickman || isNoir;
    const outlineThick = isStickman ? 1.068 : isNoir ? 1.055 : 1.036;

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
      if (isRetro) return new THREE.BoxGeometry(w, h, d, 1, 1, 1);
      return makeChamferBox(w, h, d, r, seg);
    }

    function makeCharMaterial(opts) {
      if ((isNoir || isStickman || isBlocks) && !opts.transparent && !opts.metalness) {
        return new THREE.MeshToonMaterial({
          color: opts.color,
          map: opts.map || null,
          gradientMap: getToonGradient(visualStyle),
          emissive: opts.emissive || new THREE.Color(0x000000),
          emissiveIntensity: opts.emissiveIntensity || 0.0,
          side: opts.side || THREE.FrontSide,
        });
      }
      if (isRetro && !opts.transparent) {
        return new THREE.MeshStandardMaterial({
          ...opts,
          flatShading: true,
          roughness: 0.90,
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
      (isStickman ? "#fcfcfd" : config.skin_color || "#f3c99c");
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
        : config.shirt_color || "#3b82f6";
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
    const torsoTex = makeTorsoTexture({ ...config, shirt_color: shirtHex }, visualStyle, idSeed);
    const torsoFrontMat = makeCharMaterial({
      color: 0xffffff,
      map: torsoTex,
      roughness: isMetallic ? 0.26 : isCraft ? 0.8 : 0.48,
      metalness: isMetallic ? 0.64 : 0.0,
      transparent: isGhost,
      opacity: isGhost ? 0.74 : 1.0,
    });

    const pantsHex =
      species === "shadow"
        ? "#09090b"
        : species === "knight"
        ? "#475569"
        : config.pants_color || "#1e293b";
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
      color: species === "ghost" ? "#bae6fd" : species === "robot" ? "#334155" : "#0f172a",
      transparent: isGhost,
      opacity: isGhost ? 0.0 : 1.0,
    });
    const shoeMat = makeCharMaterial({
      color: isStickman
        ? new THREE.Color(config.accent_color || "#1f2937").convertSRGBToLinear()
        : new THREE.Color("#18181b").convertSRGBToLinear(),
      roughness: 0.64,
      transparent: isGhost,
      opacity: isGhost ? 0.0 : 1.0,
    });
    const soleMat = makeCharMaterial({
      color: new THREE.Color("#e2e8f0").convertSRGBToLinear(),
      roughness: 0.72,
      transparent: isGhost,
      opacity: isGhost ? 0.0 : 1.0,
    });
    const hairHex = config.hair_color || "#2d1a10";
    const hairColorLinear = new THREE.Color(hairHex).convertSRGBToLinear();
    const hairMat = makeCharMaterial({
      color: isCraft ? 0xffffff : hairColorLinear,
      map: isCraft ? makePixelSwatchTex(hairHex, idSeed + 0.7) : null,
      roughness: isCraft ? 0.82 : 0.44,
    });

    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(isStickman ? 0.52 : 0.68, 22),
      new THREE.MeshBasicMaterial({
        color: 0x000000,
        transparent: true,
        opacity: isNoir ? 0.46 : 0.34,
        depthWrite: false,
      })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    root.add(shadow);

    // --- LEGS ---
    function makeArticulatedLeg(xOffset) {
      const hip = new THREE.Group();
      hip.position.set(xOffset, 0.98, 0);
      const knee = new THREE.Group();
      knee.position.set(0, -0.48, 0);
      hip.add(knee);

      if (isStickman) {
        // Pure Creatory Stickman v3 slender comic ink legs + oval sneakers
        const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.064, 0.50, 10), inkLimbMat);
        thigh.position.y = -0.24;
        thigh.castShadow = true;
        const kneeJoint = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), inkLimbMat);
        const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.058, 0.43, 10), inkLimbMat);
        shin.position.y = -0.21;
        shin.castShadow = true;
        const shoe = new THREE.Mesh(makeChamferBox(0.28, 0.14, 0.40, 0.055, 3), shoeMat);
        shoe.position.set(0, -0.43, 0.06);
        shoe.castShadow = true;
        addInkOutline(shoe, 1.12);
        hip.add(thigh);
        knee.add(kneeJoint, shin, shoe);
      } else if (isRetro) {
        // PS1 Low-Poly tapered cylinder jeans + dark boots
        const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.17, 0.50, 6), pantsMat);
        thigh.position.y = -0.24;
        thigh.castShadow = true;
        const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.14, 0.44, 6), pantsMat);
        shin.position.y = -0.21;
        shin.castShadow = true;
        const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.44), shoeMat);
        shoe.position.set(0, -0.43, 0.05);
        shoe.castShadow = true;
        hip.add(thigh);
        knee.add(shin, shoe);
      } else {
        // Creatory Cinematic Blocks / Craft / Noir inked trousers + stitched sneakers/boots
        const thigh = new THREE.Mesh(makeStyledBox(0.41, 0.49, 0.43, 0.055, 3), pantsMat);
        thigh.position.y = -0.24;
        thigh.castShadow = true;
        if (isInked && !isGhost) addInkOutline(thigh, isNoir ? 1.065 : 1.042);
        hip.add(thigh);

        const shin = new THREE.Mesh(makeStyledBox(0.40, 0.41, 0.42, 0.05, 3), pantsMat);
        shin.position.y = -0.19;
        shin.castShadow = true;
        if (isInked && !isGhost) addInkOutline(shin, isNoir ? 1.065 : 1.042);

        const shoe = new THREE.Mesh(makeStyledBox(0.42, 0.14, 0.49, 0.04, 3), shoeMat);
        shoe.position.set(0, -0.41, 0.03);
        shoe.castShadow = true;
        if (isInked && !isGhost) addInkOutline(shoe, isNoir ? 1.07 : 1.045);

        const sole = new THREE.Mesh(makeStyledBox(0.43, 0.045, 0.50, 0.015, 2), soleMat);
        sole.position.set(0, -0.47, 0.03);
        knee.add(shin, shoe, sole);
      }
      return { hip, knee };
    }

    const leftLeg = makeArticulatedLeg(isStickman ? -0.17 : isRetro ? -0.21 : -0.22);
    const rightLeg = makeArticulatedLeg(isStickman ? 0.17 : isRetro ? 0.21 : 0.22);
    bodyGroup.add(leftLeg.hip, rightLeg.hip);

    const waistPivot = new THREE.Group();
    waistPivot.position.set(0, 0.98, 0);
    bodyGroup.add(waistPivot);

    // Subtle neck collar so tilting head never exposes floating air gap!
    if (!isStickman && !isGhost) {
      const neckGeo = isRetro
        ? new THREE.CylinderGeometry(0.16, 0.18, 0.22, 6)
        : new THREE.CylinderGeometry(0.19, 0.21, 0.20, 10);
      const neck = new THREE.Mesh(neckGeo, skinMat);
      neck.position.set(0, 1.04, 0);
      waistPivot.add(neck);
    }

    // --- STYLE-AWARE TORSO ---
    const torsoMats = [shirtMat, shirtMat, shirtMat, shirtMat, torsoFrontMat, shirtMat];
    const torsoGeo = isStickman
      ? makeChamferBox(0.70, 0.94, 0.36, 0.17, 4) // Clean rounded Creatory Stickman capsule tunic!
      : isRetro
      ? makeTaperedBox(0.96, 1.02, 0.44, 0.76, 0.80, true) // Tapered PS1 chest-to-waist!
      : makeStyledBox(0.90, 1.01, 0.47, 0.07, 3); // Balanced Creatory Cinematic Blocks proportions!
    const torso = new THREE.Mesh(torsoGeo, torsoMats);
    torso.position.y = isStickman ? 0.49 : 0.51;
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
        new THREE.CylinderGeometry(isStickman ? 0.34 : 0.46, isStickman ? 0.52 : 0.62, 0.50, isCraft ? 4 : isRetro ? 6 : 12),
        outfit === "dress" ? shirtMat : pantsMat
      );
      skirt.position.set(0, -0.15, 0);
      if (isCraft) skirt.rotation.y = Math.PI / 4;
      skirt.castShadow = true;
      if (isInked && !isGhost) addInkOutline(skirt, 1.055);
      waistPivot.add(skirt);
    } else if (outfit === "hoodie") {
      const hood = new THREE.Mesh(makeStyledBox(isStickman ? 0.54 : 0.68, 0.26, 0.32, 0.06, 3), shirtMat);
      hood.position.set(0, 0.94, -0.22);
      if (isInked && !isGhost) addInkOutline(hood, 1.055);
      waistPivot.add(hood);
    }

    // --- 3D ACCESSORIES (BACKPACK, SCARF, BADGE, SATCHEL) ---
    const acc = config.accessory || "none";
    const hasPack = acc === "backpack" || acc === "backpack_scarf";
    const hasScarf = acc === "scarf" || acc === "backpack_scarf";

    if (hasPack) {
      const packBodyMat = makeCharMaterial({ color: new THREE.Color("#7b817c").convertSRGBToLinear(), roughness: 0.72 });
      const packTrimMat = makeCharMaterial({ color: new THREE.Color("#27272a").convertSRGBToLinear(), roughness: 0.65 });
      const packFlapMat = makeCharMaterial({ color: new THREE.Color("#525852").convertSRGBToLinear(), roughness: 0.7 });
      const pack = new THREE.Mesh(makeChamferBox(0.68, 0.80, 0.32, 0.06, 3), packBodyMat);
      pack.position.set(0, 0.53, -0.39);
      pack.castShadow = true;
      if (isInked && !isGhost) addInkOutline(pack, 1.045);
      const pocket = new THREE.Mesh(makeChamferBox(0.52, 0.34, 0.13, 0.04, 3), packFlapMat);
      pocket.position.set(0, 0.33, -0.55);
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.66, 10), packFlapMat);
      roll.rotation.z = Math.PI / 2;
      roll.position.set(0, 0.95, -0.37);
      waistPivot.add(pack, pocket, roll);

      for (const sx of [-0.29, 0.29]) {
        const strap = new THREE.Mesh(makeChamferBox(0.10, 0.98, 0.53, 0.02, 2), packTrimMat);
        strap.position.set(sx, 0.51, -0.01);
        waistPivot.add(strap);
      }
    }

    if (hasScarf) {
      const scarfCol = accentHex === "#ffffff" || accentHex === "#f8fafc" ? "#dc2626" : accentHex;
      const scarfMat = makeCharMaterial({ color: new THREE.Color(scarfCol).convertSRGBToLinear(), roughness: 0.72 });
      const ring = new THREE.Mesh(makeChamferBox(0.80, 0.19, 0.60, 0.07, 3), scarfMat);
      ring.position.set(0, 0.98, 0.01);
      if (isInked && !isGhost) addInkOutline(ring, 1.05);
      const tail = new THREE.Mesh(makeChamferBox(0.22, 0.40, 0.10, 0.04, 3), scarfMat);
      tail.position.set(0.17, 0.74, 0.26);
      tail.rotation.z = 0.08;
      if (isInked && !isGhost) addInkOutline(tail, 1.06);
      const knot = new THREE.Mesh(makeChamferBox(0.24, 0.17, 0.13, 0.05, 3), scarfMat);
      knot.position.set(0.11, 0.92, 0.28);
      waistPivot.add(ring, tail, knot);
    }

    if (acc === "badge") {
      const badge = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.085, 0.04, 8),
        new THREE.MeshStandardMaterial({ color: "#facc15", roughness: 0.25, metalness: 0.8 })
      );
      badge.rotation.x = Math.PI / 2;
      badge.position.set(-0.22, 0.72, 0.26);
      waistPivot.add(badge);
    }

    if (acc === "satchel") {
      const leatherMat = makeCharMaterial({ color: new THREE.Color("#7c3f1d").convertSRGBToLinear(), roughness: 0.65 });
      const strap = new THREE.Mesh(makeChamferBox(0.10, 1.18, 0.50, 0.02, 2), leatherMat);
      strap.position.set(0, 0.50, 0.01);
      strap.rotation.z = 0.66;
      const pouch = new THREE.Mesh(makeChamferBox(0.38, 0.32, 0.16, 0.04, 2), leatherMat);
      pouch.position.set(-0.42, 0.08, 0.12);
      if (isInked && !isGhost) addInkOutline(pouch, 1.07);
      waistPivot.add(strap, pouch);
    }

    // --- 3-SEGMENT FLOWING CAPE ---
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
      capeTop.position.set(0, 0.96, isStickman ? -0.20 : -0.26);
      const seg1 = new THREE.Mesh(makeChamferBox(0.88, 0.52, 0.055, 0.02, 2), capeMat);
      seg1.position.set(0, -0.26, -0.02);
      if (isInked && !isGhost) addInkOutline(seg1, 1.045);
      capeTop.add(seg1);

      const capeMid = new THREE.Group();
      capeMid.position.set(0, -0.50, -0.02);
      const seg2 = new THREE.Mesh(makeChamferBox(1.00, 0.52, 0.05, 0.02, 2), capeMat);
      seg2.position.set(0, -0.26, 0);
      if (isInked && !isGhost) addInkOutline(seg2, 1.045);
      capeMid.add(seg2);
      capeTop.add(capeMid);

      const capeBot = new THREE.Group();
      capeBot.position.set(0, -0.50, 0);
      const seg3 = new THREE.Mesh(makeChamferBox(1.12, 0.46, 0.045, 0.02, 2), capeMat);
      seg3.position.set(0, -0.23, 0);
      if (isInked && !isGhost) addInkOutline(seg3, 1.045);
      capeBot.add(seg3);
      capeMid.add(capeBot);

      waistPivot.add(capeTop);
      capePivots = { top: capeTop, mid: capeMid, bot: capeBot };
    }

    // --- STYLE-AWARE ARMS & ARTICULATED HANDS ---
    const longSleeve =
      outfit === "jacket" ||
      outfit === "hoodie" ||
      outfit === "suit" ||
      outfit === "labcoat" ||
      outfit === "superhero" ||
      outfit === "mage";
    function makeArticulatedArm(xOffset, side) {
      const shoulder = new THREE.Group();
      shoulder.position.set(xOffset, 0.90, 0);
      const elbow = new THREE.Group();
      elbow.position.set(0, -0.44, 0);
      shoulder.add(elbow);

      if (isStickman) {
        // Pure sleek Creatory Stickman v3 comic ink arms (no blocky shoulder pads!) + smooth round hands
        const shoulderJoint = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 8), inkLimbMat);
        const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.062, 0.44, 10), inkLimbMat);
        upper.position.y = -0.22;
        upper.castShadow = true;
        const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 8), inkLimbMat);
        const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.056, 0.37, 10), inkLimbMat);
        forearm.position.y = -0.185;
        forearm.castShadow = true;
        const hand = new THREE.Mesh(new THREE.SphereGeometry(0.132, 12, 10), skinMat);
        hand.position.y = -0.41;
        hand.castShadow = true;
        addInkOutline(hand, 1.16);
        shoulder.add(shoulderJoint, upper);
        elbow.add(elbowJoint, forearm, hand);
      } else if (isRetro) {
        // PS1 Tapered cylinder arms + low-poly block fist
        const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.145, 0.46, 6), shirtMat);
        upper.position.y = -0.22;
        upper.castShadow = true;
        const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.125, 0.36, 6), longSleeve ? shirtMat : skinMat);
        forearm.position.y = -0.17;
        forearm.castShadow = true;
        const hand = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.24), skinMat);
        hand.position.y = -0.40;
        hand.castShadow = true;
        shoulder.add(upper);
        elbow.add(forearm, hand);
      } else {
        // Creatory Cinematic Blocks inked slim arms + articulated hands with thumb nub!
        const upper = new THREE.Mesh(makeStyledBox(0.34, 0.47, 0.36, 0.055, 3), shirtMat);
        upper.position.y = -0.22;
        upper.castShadow = true;
        if (isInked && !isGhost) addInkOutline(upper, isNoir ? 1.07 : 1.045);
        shoulder.add(upper);

        const forearm = new THREE.Mesh(
          makeStyledBox(0.32, 0.35, 0.34, 0.05, 3),
          longSleeve ? shirtMat : skinMat
        );
        forearm.position.y = -0.17;
        forearm.castShadow = true;
        if (isInked && !isGhost) addInkOutline(forearm, isNoir ? 1.07 : 1.045);

        const hand = new THREE.Mesh(makeStyledBox(0.30, 0.18, 0.30, 0.05, 3), skinMat);
        hand.position.y = -0.41;
        hand.castShadow = true;
        if (isInked && !isGhost) addInkOutline(hand, isNoir ? 1.075 : 1.05);

        const thumb = new THREE.Mesh(makeStyledBox(0.10, 0.13, 0.11, 0.03, 2), skinMat);
        thumb.position.set(-side * 0.15, -0.39, 0.11);
        if (isInked && !isGhost) addInkOutline(thumb, 1.07);

        elbow.add(forearm, hand, thumb);
      }
      return { shoulder, elbow };
    }

    const leftArm = makeArticulatedArm(isStickman ? -0.38 : isRetro ? -0.60 : -0.64, -1);
    const rightArm = makeArticulatedArm(isStickman ? 0.38 : isRetro ? 0.60 : 0.64, 1);
    waistPivot.add(leftArm.shoulder, rightArm.shoulder);

    // --- 3D HAND PROPS ---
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
      phoneProp.rotation.x = 1.68;
      phoneProp.visible = false;
      rightArm.elbow.add(phoneProp);
    }

    const propItemKey = (config.prop_item || "").toLowerCase();
    const storyHandProp = new THREE.Group();
    storyHandProp.visible = false;
    if (propItemKey === "camera") {
      const camBody = new THREE.Mesh(makeChamferBox(0.42, 0.28, 0.22, 0.04, 2), makeCharMaterial({ color: "#1f2937", roughness: 0.45 }));
      if (isInked) addInkOutline(camBody, 1.05);
      const camLens = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.11, 0.15, 14), new THREE.MeshStandardMaterial({ color: "#0f172a", metalness: 0.6, roughness: 0.25 }));
      camLens.rotation.x = Math.PI / 2;
      camLens.position.set(0, 0, 0.15);
      const camGlass = new THREE.Mesh(new THREE.CircleGeometry(0.075, 12), new THREE.MeshBasicMaterial({ color: "#38bdf8" }));
      camGlass.position.set(0, 0, 0.23);
      const camFlash = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.09), new THREE.MeshBasicMaterial({ color: "#fef08a" }));
      camFlash.position.set(0.11, 0.16, 0.02);
      storyHandProp.add(camBody, camLens, camGlass, camFlash);
      storyHandProp.position.set(0, -0.45, 0.24);
      storyHandProp.rotation.x = Math.PI * 0.28;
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
      const gWood = makeCharMaterial({ color: "#c2410c", roughness: 0.48 });
      const gNeckM = makeCharMaterial({ color: "#451a03", roughness: 0.55 });
      const gBody = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.14, 14), gWood);
      gBody.rotation.x = Math.PI / 2;
      if (isInked) addInkOutline(gBody, 1.05);
      const gHole = new THREE.Mesh(new THREE.CircleGeometry(0.11, 12), new THREE.MeshBasicMaterial({ color: "#1c1917" }));
      gHole.position.z = 0.075;
      const gNeck = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.72, 0.06), gNeckM);
      gNeck.position.y = 0.54;
      storyHandProp.add(gBody, gHole, gNeck);
      storyHandProp.position.set(0.05, -0.35, 0.32);
      storyHandProp.rotation.z = -0.55;
      rightArm.elbow.add(storyHandProp);
    } else if (propItemKey === "book") {
      const bCov = new THREE.Mesh(makeChamferBox(0.38, 0.46, 0.10, 0.02, 2), makeCharMaterial({ color: "#991b1b", roughness: 0.58 }));
      if (isInked) addInkOutline(bCov, 1.05);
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
      trayProp.position.set(-0.62, -0.44, 0.18);
      trayProp.rotation.x = 1.72;
      trayProp.visible = false;
      rightArm.elbow.add(trayProp);
    }

    // --- HEAD PIVOT + 3D ANIMATED EMOTES ---
    const headPivot = new THREE.Group();
    headPivot.position.set(0, isStickman ? 0.99 : 1.07, 0);
    waistPivot.add(headPivot);

    const emoteGroup = new THREE.Group();
    emoteGroup.visible = false;
    headPivot.add(emoteGroup);

    const tearGroup = new THREE.Group();
    const tearMat = new THREE.MeshStandardMaterial({
      color: "#7dd3fc",
      emissive: "#38bdf8",
      emissiveIntensity: 0.45,
      roughness: 0.12,
      transparent: true,
      opacity: 0.9,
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
    const swMat = new THREE.MeshStandardMaterial({ color: "#38bdf8", emissive: "#0284c7", emissiveIntensity: 0.35, roughness: 0.15 });
    const swDrop = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.20, 10), swMat);
    const swBot = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), swMat);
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
    if (isCraft || isRetro) {
      faceTex.magFilter = THREE.NearestFilter;
      faceTex.minFilter = THREE.NearestFilter;
    }
    const faceMat = makeCharMaterial({
      color: 0xffffff,
      map: faceTex,
      roughness: isCraft ? 0.8 : 0.5,
      emissive: isRetro ? new THREE.Color("#ffffff") : new THREE.Color(0x000000),
      emissiveMap: isRetro ? faceTex : null,
      emissiveIntensity: isRetro ? 0.28 : 0.0,
    });

    const headMaterials = [skinMat, skinMat, skinMat, skinMat, faceMat, skinMat];
    const headGeo = isStickman
      ? makeChamferBox(1.06, 0.96, 0.82, 0.40, 6)
      : isRetro
      ? makeTaperedBox(0.80, 0.88, 0.80, 0.84, 0.86, true)
      : makeStyledBox(0.90, 0.88, 0.85, 0.11, 4);
    const headMesh = new THREE.Mesh(headGeo, headMaterials);
    headMesh.position.y = isStickman ? 0.48 : 0.44;
    headMesh.castShadow = true;
    if (isInked && !isGhost) addInkOutline(headMesh, isStickman ? 1.066 : isNoir ? 1.055 : 1.038);
    headPivot.add(headMesh);

    if (isRetro && species === "human") {
      // PS1 low-poly protruding geometric nose wedge cleanly below the eyes
      const psNose = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.13, 3), skinMat);
      psNose.rotation.x = Math.PI * 0.45;
      psNose.position.set(0, 0.35, 0.395);
      headPivot.add(psNose);
    }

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
      const lh = 0.19;
      const bar = 0.026;
      for (const gx of [-0.18, 0.18]) {
        const gFrame = new THREE.Group();
        gFrame.position.set(gx, 0.44, isRetro ? 0.42 : 0.445);
        const topB = new THREE.Mesh(new THREE.BoxGeometry(lw, bar, 0.03), frameMat);
        topB.position.y = lh / 2;
        const botB = new THREE.Mesh(new THREE.BoxGeometry(lw, bar, 0.03), frameMat);
        botB.position.y = -lh / 2;
        const leftB = new THREE.Mesh(new THREE.BoxGeometry(bar, lh, 0.03), frameMat);
        leftB.position.x = -lw / 2;
        const rightB = new THREE.Mesh(new THREE.BoxGeometry(bar, lh, 0.03), frameMat);
        rightB.position.x = lw / 2;
        const lens = new THREE.Mesh(new THREE.PlaneGeometry(lw - bar, lh - bar), lensMat);
        lens.position.z = 0.004;
        gFrame.add(topB, botB, leftB, rightB, lens);
        headPivot.add(gFrame);
      }
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.024, 0.03), frameMat);
      bridge.position.set(0, 0.46, isRetro ? 0.42 : 0.445);
      headPivot.add(bridge);
    }

    // --- SCULPTED CREATORY HAIRSTYLES (hug head snugly + ink outlines!) ---
    const style = config.hair_style || "spiky";
    const skipHumanHair =
      species === "robot" ||
      species === "monster" ||
      species === "alien" ||
      species === "ghost" ||
      species === "shadow" ||
      species === "demon" ||
      species === "knight" ||
      species === "giant";
    const hairGroup = new THREE.Group();
    if (isStickman) {
      hairGroup.position.set(0, 0.02, 0);
      hairGroup.scale.set(1.01, 1.0, 0.90);
    } else if (isRetro) {
      hairGroup.scale.set(0.91, 0.96, 0.94);
    }
    headPivot.add(hairGroup);
    if (style !== "none" && !isZombie && !skipHumanHair) {
      const isFullHat = style === "beanie" || style === "cap" || style === "straw_hat";
      if (!isFullHat) {
        const topCap = new THREE.Mesh(makeStyledBox(0.95, 0.22, 0.91, 0.07, 3), hairMat);
        topCap.position.set(0, 0.88, -0.01);
        topCap.castShadow = true;
        const backCap = new THREE.Mesh(makeStyledBox(0.93, 0.66, 0.22, 0.05, 3), hairMat);
        backCap.position.set(0, 0.54, -0.40);
        hairGroup.add(topCap, backCap);

        for (const sx of [-0.45, 0.45]) {
          const sb = new THREE.Mesh(makeStyledBox(0.10, 0.36, 0.34, 0.035, 2), hairMat);
          sb.position.set(sx, 0.68, -0.16);
          hairGroup.add(sb);
        }
      }

      if (style === "spiky" || style === "short") {
        const tuftSpecs = [
          [-0.25, 0.96, 0.12, 0.27, 0.16, 0.34, 0.14, 0.16],
          [0.0, 1.00, 0.14, 0.34, 0.18, 0.38, 0.12, -0.04],
          [0.25, 0.96, 0.10, 0.27, 0.15, 0.34, 0.15, -0.18],
          [-0.13, 0.98, -0.14, 0.29, 0.15, 0.32, -0.1, 0.1],
          [0.16, 0.97, -0.14, 0.29, 0.15, 0.32, -0.1, -0.12],
        ];
        for (const [tx, ty, tz, tw, th, td, rx, rz] of tuftSpecs) {
          const tuft = new THREE.Mesh(makeStyledBox(tw, th, td, 0.05, 3), hairMat);
          tuft.position.set(tx, ty, tz);
          tuft.rotation.set(rx, 0, rz);
          tuft.castShadow = true;
          hairGroup.add(tuft);
        }
        for (let i = -2; i <= 2; i++) {
          const bang = new THREE.Mesh(makeStyledBox(0.20, 0.14, 0.12, 0.04, 2), hairMat);
          bang.position.set(i * 0.16, 0.80 + (i % 2 === 0 ? 0.02 : -0.01), 0.42);
          bang.rotation.z = -i * 0.11;
          hairGroup.add(bang);
        }
      } else if (style === "long") {
        const lS = new THREE.Mesh(makeStyledBox(0.18, 0.96, 0.64, 0.055, 3), hairMat);
        lS.position.set(-0.46, 0.35, -0.07);
        const rS = new THREE.Mesh(makeStyledBox(0.18, 0.96, 0.64, 0.055, 3), hairMat);
        rS.position.set(0.46, 0.35, -0.07);
        const bL = new THREE.Mesh(makeStyledBox(0.94, 1.06, 0.22, 0.055, 3), hairMat);
        bL.position.set(0, 0.22, -0.42);
        hairGroup.add(lS, rS, bL);
      } else if (style === "ponytail") {
        const tail = new THREE.Mesh(makeStyledBox(0.28, 0.68, 0.26, 0.07, 3), hairMat);
        tail.position.set(0, 0.52, -0.57);
        tail.rotation.x = 0.28;
        hairGroup.add(tail);
      } else if (style === "bob") {
        const lB = new THREE.Mesh(makeStyledBox(0.18, 0.62, 0.70, 0.055, 3), hairMat);
        lB.position.set(-0.46, 0.50, -0.05);
        const rB = new THREE.Mesh(makeStyledBox(0.18, 0.62, 0.70, 0.055, 3), hairMat);
        rB.position.set(0.46, 0.50, -0.05);
        hairGroup.add(lB, rB);
      } else if (style === "twin_buns") {
        for (const bx of [-0.44, 0.44]) {
          const bun = new THREE.Mesh(
            isCraft ? new THREE.BoxGeometry(0.34, 0.34, 0.34) : new THREE.SphereGeometry(0.20, 10, 10),
            hairMat
          );
          bun.position.set(bx, 0.98, -0.04);
          hairGroup.add(bun);
        }
      } else if (style === "bun") {
        const bun = new THREE.Mesh(
          isCraft ? new THREE.BoxGeometry(0.38, 0.38, 0.38) : new THREE.SphereGeometry(0.21, 10, 10),
          hairMat
        );
        bun.position.set(0, 1.07, -0.14);
        hairGroup.add(bun);
      } else if (style === "curly") {
        for (const [cx, cy, cz] of [
          [-0.30, 0.94, 0.14],
          [0.30, 0.94, 0.14],
          [0, 1.02, 0],
          [-0.40, 0.72, 0],
          [0.40, 0.72, 0],
        ]) {
          const puff = new THREE.Mesh(
            isCraft ? new THREE.BoxGeometry(0.36, 0.36, 0.36) : new THREE.SphereGeometry(0.21, 10, 10),
            hairMat
          );
          puff.position.set(cx, cy, cz);
          hairGroup.add(puff);
        }
      } else if (style === "side_part") {
        const sweep = new THREE.Mesh(makeStyledBox(0.76, 0.17, 0.32, 0.05, 3), hairMat);
        sweep.position.set(0.11, 0.92, 0.30);
        sweep.rotation.z = -0.14;
        hairGroup.add(sweep);
      } else if (style === "cap") {
        const capMat = makeCharMaterial({ color: accentColorLinear, roughness: 0.55 });
        const crown = new THREE.Mesh(makeStyledBox(0.97, 0.24, 0.94, 0.06, 3), capMat);
        crown.position.set(0, 0.92, 0);
        const brim = new THREE.Mesh(makeStyledBox(0.86, 0.07, 0.45, 0.02, 2), capMat);
        brim.position.set(0, 0.81, 0.52);
        hairGroup.add(crown, brim);
      } else if (style === "beret") {
        const beret = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.48, 0.19, isCraft ? 6 : 14), accentMat);
        beret.position.set(0.08, 0.98, -0.02);
        beret.rotation.z = -0.18;
        hairGroup.add(beret);
      } else if (style === "bandana") {
        const band = new THREE.Mesh(makeStyledBox(0.96, 0.14, 0.91, 0.04, 3), accentMat);
        band.position.set(0, 0.79, 0);
        hairGroup.add(band);
      } else if (style === "beanie") {
        // Snug fitted Creatory ribbed beanie + fluffy pom (matches v-key-cut-pv & v-selfie!)
        const beanieMat = makeCharMaterial({ color: accentColorLinear, roughness: 0.72 });
        const cuffMat = makeCharMaterial({ color: new THREE.Color("#f97316").convertSRGBToLinear(), roughness: 0.78 });
        const dome = new THREE.Mesh(makeChamferBox(0.95, 0.34, 0.91, 0.14, 4), beanieMat);
        dome.position.set(0, 0.92, 0);
        const cuff = new THREE.Mesh(makeChamferBox(0.99, 0.15, 0.95, 0.06, 3), cuffMat);
        cuff.position.set(0, 0.79, 0);
        const pom = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), makeCharMaterial({ color: "#f8fafc", roughness: 0.85 }));
        pom.position.set(0, 1.15, -0.02);
        hairGroup.add(dome, cuff, pom);
      } else if (style === "crown") {
        const crownMat = new THREE.MeshStandardMaterial({
          color: "#facc15",
          roughness: 0.2,
          metalness: 0.85,
          emissive: "#b45309",
          emissiveIntensity: 0.35,
        });
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.42, 0.17, 8), crownMat);
        band.position.set(0, 0.96, 0);
        hairGroup.add(band);
        for (let ci = 0; ci < 5; ci++) {
          const ang = (ci / 5) * Math.PI * 2;
          const spk = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.24, 4), crownMat);
          spk.position.set(Math.cos(ang) * 0.40, 1.13, Math.sin(ang) * 0.40);
          hairGroup.add(spk);
        }
      } else if (style === "straw_hat") {
        const strawMat = makeCharMaterial({ color: new THREE.Color("#eab308").convertSRGBToLinear(), roughness: 0.85 });
        const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.96, 0.08, isCraft ? 8 : 16), strawMat);
        brim.position.set(0, 0.89, 0);
        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(0.50, isCraft ? 8 : 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
          strawMat
        );
        dome.position.set(0, 0.89, 0);
        hairGroup.add(brim, dome);
      }
      if (isInked && !isGhost) {
        const hairMeshes = hairGroup.children.slice();
        for (const hm of hairMeshes) {
          if (hm.isMesh) addInkOutline(hm, isStickman ? 1.07 : isNoir ? 1.06 : 1.042);
        }
      }
    }

    if (config.facial_hair === "mustache" || config.facial_hair === "beard") {
      const stache = new THREE.Mesh(makeChamferBox(0.34, 0.065, 0.06, 0.02, 2), hairMat);
      stache.position.set(0, 0.32, 0.435);
      headPivot.add(stache);
    }
    if (config.facial_hair === "beard") {
      const beard = new THREE.Mesh(makeChamferBox(0.44, 0.19, 0.1, 0.03, 2), hairMat);
      beard.position.set(0, 0.12, 0.395);
      headPivot.add(beard);
    }

    // --- NON-HUMAN SPECIES ANATOMY ---
    let wingLeftPivot = null;
    let wingRightPivot = null;
    let haloRing = null;

    if (species === "robot") {
      const coreColor = accentHex && accentHex !== "#ffffff" ? accentHex : "#38bdf8";
      const coreOuter = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.22, 0.08, 16),
        new THREE.MeshStandardMaterial({ color: "#1e293b", metalness: 0.8, roughness: 0.25 })
      );
      coreOuter.rotation.x = Math.PI / 2;
      coreOuter.position.set(0, 0.58, 0.25);
      const coreGlow = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.15, 0.1, 16),
        new THREE.MeshBasicMaterial({ color: coreColor })
      );
      coreGlow.rotation.x = Math.PI / 2;
      coreGlow.position.set(0, 0.58, 0.26);
      waistPivot.add(coreOuter, coreGlow);

      const antMat = new THREE.MeshStandardMaterial({ color: "#334155", metalness: 0.75, roughness: 0.25 });
      const tipMat = new THREE.MeshBasicMaterial({ color: coreColor });
      for (const ax of [-0.30, 0.30]) {
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.42, 8), antMat);
        rod.position.set(ax, 1.04, 0);
        rod.rotation.z = ax < 0 ? 0.18 : -0.18;
        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), tipMat);
        tip.position.set(ax * 1.12, 1.25, 0);
        headPivot.add(rod, tip);
      }
      const padX = isStickman ? 0.44 : 0.68;
      const padW = isStickman ? 0.30 : 0.48;
      for (const sx of [-padX, padX]) {
        const pad = new THREE.Mesh(makeStyledBox(padW, 0.22, isStickman ? 0.40 : 0.52, 0.05, 2), shirtMat);
        pad.position.set(sx, 0.96, 0);
        if (isInked) addInkOutline(pad, 1.06);
        waistPivot.add(pad);
      }
      for (const tx of [-0.22, 0.22]) {
        const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.54, 10), antMat);
        jet.position.set(tx, 0.54, -0.34);
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.26, 8), tipMat);
        flame.rotation.x = Math.PI;
        flame.position.set(tx, 0.15, -0.34);
        waistPivot.add(jet, flame);
      }
    } else if (species === "monster" || species === "demon") {
      const hornMat = new THREE.MeshStandardMaterial({ color: species === "demon" ? "#18181b" : "#fef3c7", roughness: 0.4 });
      for (const side of [-1, 1]) {
        const hBase = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.55, 8), hornMat);
        hBase.position.set(side * 0.40, 1.01, 0.06);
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
        const spk = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 6), spikeMat);
        spk.position.set(0, 0.88 - i * 0.22, -0.34);
        spk.rotation.x = -Math.PI / 2.2;
        waistPivot.add(spk);
      }
      for (const arm of [leftArm, rightArm]) {
        for (const cx of [-0.10, 0, 0.10]) {
          const claw = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.20, 6), hornMat);
          claw.rotation.x = Math.PI;
          claw.position.set(cx, -0.56, 0.06);
          arm.elbow.add(claw);
        }
      }
      if (species === "demon") {
        const wingMat = makeCharMaterial({ color: "#450a0a", roughness: 0.55, side: THREE.DoubleSide });
        wingLeftPivot = new THREE.Group();
        wingRightPivot = new THREE.Group();
        wingLeftPivot.position.set(-0.20, 0.76, -0.26);
        wingRightPivot.position.set(0.20, 0.76, -0.26);
        for (const [piv, dir] of [[wingLeftPivot, -1], [wingRightPivot, 1]]) {
          const w1 = new THREE.Mesh(makeChamferBox(0.92, 0.58, 0.06, 0.02, 2), wingMat);
          w1.position.set(dir * 0.52, 0.22, -0.08);
          w1.rotation.z = dir * 0.35;
          const w2 = new THREE.Mesh(makeChamferBox(0.68, 0.40, 0.05, 0.02, 2), wingMat);
          w2.position.set(dir * 1.12, 0.02, -0.14);
          w2.rotation.z = -dir * 0.25;
          piv.add(w1, w2);
        }
        waistPivot.add(wingLeftPivot, wingRightPivot);
      }
    } else if (species === "giant") {
      const rockMat = makeCharMaterial({ color: "#57534e", roughness: 0.85 });
      const mossMat = makeCharMaterial({ color: "#4d7c0f", roughness: 0.9 });
      const bldX = isStickman ? 0.50 : 0.72;
      const bldW = isStickman ? 0.38 : 0.60;
      for (const sx of [-bldX, bldX]) {
        const boulder = new THREE.Mesh(makeStyledBox(bldW, 0.38, bldW, 0.09, 3), rockMat);
        boulder.position.set(sx, 0.98, 0);
        boulder.castShadow = true;
        if (isInked) addInkOutline(boulder, 1.055);
        const moss = new THREE.Mesh(makeStyledBox(bldW * 0.85, 0.11, bldW * 0.85, 0.04, 2), mossMat);
        moss.position.set(sx, 1.18, 0);
        waistPivot.add(boulder, moss);
      }
      const belt = new THREE.Mesh(makeChamferBox(1.00, 0.20, 0.54, 0.04, 2), rockMat);
      belt.position.set(0, 0.14, 0);
      waistPivot.add(belt);
    } else if (species === "alien") {
      const antM = makeCharMaterial({ color: rawSkin, roughness: 0.35 });
      const bulbM = new THREE.MeshBasicMaterial({ color: "#22d3ee" });
      for (const side of [-1, 1]) {
        const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.44, 8), antM);
        stalk.position.set(side * 0.25, 1.04, 0.05);
        stalk.rotation.z = -side * 0.34;
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), bulbM);
        bulb.position.set(side * 0.35, 1.27, 0.05);
        headPivot.add(stalk, bulb);
      }
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.045, 8, 20), bulbM);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, 1.00, 0);
      waistPivot.add(collar);
    } else if (species === "ghost") {
      const tailCone = new THREE.Mesh(
        new THREE.ConeGeometry(0.54, 1.10, 12),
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
      tailCone.position.set(0, -0.42, 0);
      waistPivot.add(tailCone);
      shadow.material.opacity = 0.1;
    } else if (species === "shadow") {
      const voidM = new THREE.MeshStandardMaterial({ color: "#09090b", roughness: 0.92 });
      const auraM = new THREE.MeshBasicMaterial({ color: "#9333ea", transparent: true, opacity: 0.55 });
      for (const side of [-1, 1]) {
        const sh = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.62, 6), voidM);
        sh.position.set(side * 0.66, 1.08, 0);
        sh.rotation.z = -side * 0.4;
        waistPivot.add(sh);
      }
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.035, 8, 20), auraM);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, 0.08, 0);
      bodyGroup.add(ring);
    } else if (species === "angel") {
      haloRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.40, 0.05, 10, 24),
        new THREE.MeshBasicMaterial({ color: "#facc15" })
      );
      haloRing.rotation.x = Math.PI / 2;
      haloRing.position.set(0, 1.26, 0);
      headPivot.add(haloRing);

      const featherM = new THREE.MeshStandardMaterial({ color: "#fffbeb", emissive: "#fef08a", emissiveIntensity: 0.25, roughness: 0.4 });
      wingLeftPivot = new THREE.Group();
      wingRightPivot = new THREE.Group();
      wingLeftPivot.position.set(-0.20, 0.78, -0.26);
      wingRightPivot.position.set(0.20, 0.78, -0.26);
      for (const [piv, dir] of [[wingLeftPivot, -1], [wingRightPivot, 1]]) {
        const f1 = new THREE.Mesh(makeChamferBox(1.00, 0.34, 0.07, 0.03, 2), featherM);
        f1.position.set(dir * 0.58, 0.26, -0.06);
        f1.rotation.z = dir * 0.34;
        const f2 = new THREE.Mesh(makeChamferBox(0.84, 0.28, 0.07, 0.03, 2), featherM);
        f2.position.set(dir * 0.54, -0.02, -0.08);
        f2.rotation.z = dir * 0.14;
        const f3 = new THREE.Mesh(makeChamferBox(0.64, 0.22, 0.06, 0.03, 2), featherM);
        f3.position.set(dir * 0.42, -0.26, -0.1);
        f3.rotation.z = -dir * 0.08;
        piv.add(f1, f2, f3);
      }
      waistPivot.add(wingLeftPivot, wingRightPivot);
    } else if (species === "knight") {
      const plumeMat = makeCharMaterial({ color: accentHex === "#ffffff" ? "#dc2626" : accentHex, roughness: 0.5 });
      const plume = new THREE.Mesh(makeChamferBox(0.17, 0.32, 0.82, 0.05, 2), plumeMat);
      plume.position.set(0, 1.02, -0.05);
      headPivot.add(plume);
      const kPadX = isStickman ? 0.46 : 0.68;
      const kPadW = isStickman ? 0.32 : 0.48;
      for (const sx of [-kPadX, kPadX]) {
        const paul = new THREE.Mesh(makeStyledBox(kPadW, 0.24, isStickman ? 0.40 : 0.52, 0.06, 2), shirtMat);
        paul.position.set(sx, 0.96, 0);
        if (isInked) addInkOutline(paul, 1.06);
        waistPivot.add(paul);
      }
      const cape = new THREE.Mesh(makeChamferBox(0.92, 1.30, 0.07, 0.02, 2), plumeMat);
      cape.position.set(0, 0.32, -0.31);
      cape.rotation.x = 0.14;
      waistPivot.add(cape);
      const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.08, 0.08), new THREE.MeshStandardMaterial({ color: "#facc15", metalness: 0.7, roughness: 0.25 }));
      hilt.position.set(0, -0.46, 0.22);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.12, 0.045), new THREE.MeshBasicMaterial({ color: "#38bdf8" }));
      blade.position.set(0, -0.46, 0.82);
      blade.rotation.x = Math.PI / 2;
      rightArm.elbow.add(hilt, blade);
    }

    // =========================================================================
    // 3D SUPERPOWER & ANIME COMBAT VFX ENGINE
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
      color: "#38bdf8",
      alphaMap: auraAlphaTex,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const auraShell = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.34, 3.1, 20, 1, true), auraMat);
    auraShell.position.y = 1.55;
    powerRoot.add(auraShell);

    const shockRings = [];
    for (let ri = 0; ri < 3; ri++) {
      const rm = new THREE.MeshBasicMaterial({
        color: "#ffffff",
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const rMesh = new THREE.Mesh(new THREE.RingGeometry(0.65, 0.92, 28), rm);
      rMesh.rotation.x = -Math.PI / 2;
      rMesh.position.y = 0.08 + ri * 0.06;
      powerRoot.add(rMesh);
      shockRings.push(rMesh);
    }

    const lightningGroup = new THREE.Group();
    const bolts = [];
    const boltMat = new THREE.MeshBasicMaterial({
      color: "#e0f2fe",
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (let bi = 0; bi < 8; bi++) {
      const bSeg1 = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.9, 0.065), boltMat);
      const bSeg2 = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.78, 0.055), boltMat);
      bSeg2.position.set(0.14, 0.65, 0);
      bSeg2.rotation.z = -0.58;
      const bPivot = new THREE.Group();
      bPivot.add(bSeg1, bSeg2);
      lightningGroup.add(bPivot);
      bolts.push(bPivot);
    }
    powerRoot.add(lightningGroup);

    const fireGroup = new THREE.Group();
    const flames = [];
    const flameMat1 = new THREE.MeshBasicMaterial({ color: "#fb923c", transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false });
    const flameMat2 = new THREE.MeshBasicMaterial({ color: "#fde047", transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
    for (let fi = 0; fi < 14; fi++) {
      const fl = new THREE.Mesh(new THREE.ConeGeometry(0.18 + (fi % 3) * 0.06, 0.82, 5), fi % 2 === 0 ? flameMat1 : flameMat2);
      fireGroup.add(fl);
      flames.push(fl);
    }
    powerRoot.add(fireGroup);

    const tkGroup = new THREE.Group();
    const tkOrbs = [];
    const tkMat = new THREE.MeshBasicMaterial({ color: "#e879f9", transparent: true, opacity: 0.86, blending: THREE.AdditiveBlending, depthWrite: false });
    for (let ti = 0; ti < 10; ti++) {
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.17, 0), tkMat);
      tkGroup.add(orb);
      tkOrbs.push(orb);
    }
    powerRoot.add(tkGroup);

    const beamGroup = new THREE.Group();
    const chargeOrbMat = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.96, blending: THREE.AdditiveBlending, depthWrite: false });
    const chargeOrb = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 12), chargeOrbMat);
    chargeOrb.position.set(0, 0.08, 0.56);
    const beamCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.24, 12.5, 12),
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

    // Glowing Hand Orbs / Basketball
    const isBball = propItemKey === "basketball";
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

    // Combat Strike Arcs, Starbursts, Flying Projectiles & Cobblestone Debris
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

    const strikeArcMat = new THREE.MeshBasicMaterial({
      color: "#38bdf8", transparent: true, opacity: 0.82, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    const strikeArcMesh = new THREE.Mesh(new THREE.TorusGeometry(1.58, 0.095, 8, 24, Math.PI * 0.95), strikeArcMat);
    strikeArcMesh.position.set(0, 0.72, 0.78);
    strikeArcMesh.visible = false;
    waistPivot.add(strikeArcMesh);

    const projectileGroup = new THREE.Group();
    projectileGroup.visible = false;
    const projBall = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 14), handOrbMat);
    const projAuraMat = new THREE.MeshBasicMaterial({ color: "#f97316", transparent: true, opacity: 0.58, blending: THREE.AdditiveBlending, depthWrite: false });
    const projAura = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 12), projAuraMat);
    const projTailMat = new THREE.MeshBasicMaterial({ color: "#fde047", transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false });
    const projTail = new THREE.Mesh(new THREE.ConeGeometry(0.36, 1.85, 8), projTailMat);
    projTail.rotation.x = -Math.PI / 2;
    projTail.position.z = -0.95;
    const projBlastRingMat = new THREE.MeshBasicMaterial({ color: "#facc15", transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const projBlastRing = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.14, 8, 26), projBlastRingMat);
    projBlastRing.visible = false;
    projectileGroup.add(projBall, projAura, projTail, projBlastRing);
    powerRoot.add(projectileGroup);

    const debrisGroup = new THREE.Group();
    debrisGroup.visible = false;
    const debrisChunks = [];
    const debMat = new THREE.MeshStandardMaterial({ color: "#57534e", roughness: 0.92, flatShading: true });
    for (let di = 0; di < 8; di++) {
      const ch = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16 + (di % 3) * 0.05, 0), debMat);
      debrisGroup.add(ch);
      debrisChunks.push(ch);
    }
    powerRoot.add(debrisGroup);

    function computeBlink(t) {
      const cycle = (t + idSeed * 3.7) % 3.8;
      if (cycle < 0.08) return smoothstep(0, 0.08, cycle);
      if (cycle < 0.16) return 1 - smoothstep(0.08, 0.16, cycle);
      return 0;
    }

    function resolveActiveExpression(state, progress) {
      const reactAt = state.reaction_at !== undefined ? state.reaction_at : 0.24;
      if (state.start_expression && progress < reactAt) {
        return state.start_expression;
      }
      return state.expression || "neutral";
    }

    // =========================================================================
    // NATURAL ANIMATION & EXPRESSIVE ACTING KERNEL
    // =========================================================================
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
      // Natural relaxed arm hang
      leftArm.shoulder.rotation.set(-0.06, 0, -0.11);
      leftArm.elbow.rotation.set(-0.20, 0, 0);
      rightArm.shoulder.rotation.set(-0.06, 0, 0.11);
      rightArm.elbow.rotation.set(-0.20, 0, 0);
      leftLeg.hip.rotation.set(0, 0, 0);
      leftLeg.knee.rotation.set(0, 0, 0);
      rightLeg.hip.rotation.set(0, 0, 0);
      rightLeg.knee.rotation.set(0, 0, 0);

      let stretchY = 1.0;
      let impactPulse = 0.0;
      function applySquashStretch(syRaw) {
        const sy = clamp(syRaw, 0.89, 1.13);
        const sxz = 1 / Math.sqrt(sy);
        bodyGroup.scale.set(sxz, sy, sxz);
      }

      // Gaze solver with natural living eye-saccade offsets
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
          const headWorld = new THREE.Vector3(root.position.x, root.position.y + 2.15 * scale, root.position.z);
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

      const breath = Math.sin(t * 2.2 + idSeed * 6) * 0.015;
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
          inSpeechWindow = progress > 0.10 && progress < 0.86;
        }
      }

      if (effectiveAct === "walk" || effectiveAct === "walk_and_stop" || effectiveAct === "talking_walk") {
        // Weight-transferring walk stride with pelvic counter-twist & trailing elbow swing!
        const walkEnv = state.move_to
          ? smoothstep(0.0, 0.08, progress) * (1 - smoothstep(0.5, 0.62, progress) * (act === "walk_and_stop" ? 1 : 0))
          : 1.0;
        const phase = t * 6.8 + idSeed * 3.0;
        const s = Math.sin(phase) * walkEnv;
        const c = Math.cos(phase) * walkEnv;
        const lagL = Math.sin(phase - 0.50) * walkEnv;
        const lagR = Math.sin(phase + Math.PI - 0.50) * walkEnv;
        leftLeg.hip.rotation.x = s * 0.58;
        leftLeg.knee.rotation.x = Math.max(0, -c) * 0.56;
        rightLeg.hip.rotation.x = -s * 0.58;
        rightLeg.knee.rotation.x = Math.max(0, c) * 0.56;
        leftArm.shoulder.rotation.x = -s * 0.50;
        leftArm.shoulder.rotation.z = -0.14;
        leftArm.elbow.rotation.x = -0.22 - Math.max(0, -lagL) * 0.34;
        rightArm.shoulder.rotation.x = s * 0.50;
        rightArm.shoulder.rotation.z = 0.14;
        rightArm.elbow.rotation.x = -0.22 - Math.max(0, -lagR) * 0.34;
        bodyGroup.position.y = Math.abs(c) * 0.068;
        bodyGroup.position.x = s * 0.035;
        waistPivot.rotation.x = 0.075 * walkEnv;
        waistPivot.rotation.y = -s * 0.15;
        waistPivot.rotation.z = -s * 0.04;
        headPivot.rotation.y = gazeYaw * 0.58 + s * 0.05;
        headPivot.rotation.z = s * 0.025;
        stretchY = 1.0 + (Math.abs(c) - 0.5) * 0.045 * walkEnv;
      } else if (effectiveAct === "run" || effectiveAct === "sprint_camera") {
        // True Creatory high-knee dynamic sprint!
        const phase = t * 12.2 + idSeed * 5;
        const s = Math.sin(phase);
        const c = Math.cos(phase);
        leftLeg.hip.rotation.x = s * 1.02 - 0.10;
        leftLeg.knee.rotation.x = Math.max(0, -c) * 1.08 + 0.15;
        rightLeg.hip.rotation.x = -s * 1.02 - 0.10;
        rightLeg.knee.rotation.x = Math.max(0, c) * 1.08 + 0.15;
        leftArm.shoulder.rotation.x = -s * 1.05;
        leftArm.shoulder.rotation.z = -0.18;
        leftArm.elbow.rotation.x = -1.12 - Math.max(0, Math.sin(phase - 0.45)) * 0.30;
        rightArm.shoulder.rotation.x = s * 1.05;
        rightArm.shoulder.rotation.z = 0.18;
        rightArm.elbow.rotation.x = -1.12 - Math.max(0, -Math.sin(phase - 0.45)) * 0.30;
        waistPivot.rotation.x = 0.30;
        waistPivot.rotation.y = -s * 0.20;
        waistPivot.rotation.z = -s * 0.06;
        headPivot.rotation.x = -0.16;
        bodyGroup.position.y = Math.abs(c) * 0.17;
        stretchY = 1.0 + (Math.abs(c) - 0.45) * 0.09;
      } else if (effectiveAct === "lie_down") {
        bodyGroup.rotation.x = -Math.PI / 2;
        bodyGroup.position.set(0, 0.28, 0.8);
        leftArm.shoulder.rotation.z = -0.18;
        rightArm.shoulder.rotation.z = 0.18;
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
        leftArm.shoulder.rotation.x = -0.55 * crouch;
        leftArm.elbow.rotation.x = -0.95 * crouch;
        rightArm.shoulder.rotation.x = -0.55 * crouch;
        rightArm.elbow.rotation.x = -0.95 * crouch;
        headPivot.rotation.y = gazeYaw * 0.65;
        headPivot.rotation.x = -0.18 * crouch;
      } else if (effectiveAct === "touch_door") {
        const reach = smoothstep(0.12, 0.48, progress);
        rightArm.shoulder.rotation.x = -1.62 * reach;
        rightArm.elbow.rotation.x = -0.15 * reach;
        waistPivot.rotation.x = 0.1 * reach;
        headPivot.rotation.x = -0.25 * reach;
        bodyGroup.position.y = breath;
      } else if (effectiveAct === "type_console") {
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
        const turnP = smoothstep(0.15, 0.55, progress);
        headPivot.rotation.y = gazeYaw * 0.9 * turnP;
        waistPivot.rotation.y = gazeYaw * 0.28 * turnP;
        if (isZombie) {
          leftArm.shoulder.rotation.x = -1.25;
          rightArm.shoulder.rotation.x = -1.18;
        }
        bodyGroup.position.y = breath;
      } else if (effectiveAct === "film_phone") {
        const sway = Math.sin(t * 3.4 + idSeed * 5);
        rightArm.shoulder.rotation.x = -1.42 + sway * 0.08;
        rightArm.shoulder.rotation.z = 0.16;
        rightArm.elbow.rotation.x = -0.58;
        leftArm.shoulder.rotation.x = -0.78 - Math.abs(sway) * 0.48;
        leftArm.shoulder.rotation.z = -0.22;
        leftArm.elbow.rotation.x = -0.75 + Math.sin(t * 6.5) * 0.28;
        waistPivot.rotation.y = gazeYaw * 0.35 + sway * 0.08;
        waistPivot.rotation.x = 0.06;
        headPivot.rotation.y = gazeYaw * 0.72;
        headPivot.rotation.z = sway * 0.06;
        bodyGroup.position.y = Math.abs(sway) * 0.055;
      } else if (effectiveAct === "facepalm") {
        const slap = smoothstep(reactAt * 0.7, Math.min(0.95, reactAt + 0.24), progress);
        const shake = slap * Math.sin(t * 7.5) * 0.14;
        rightArm.shoulder.rotation.x = -1.92 * slap;
        rightArm.shoulder.rotation.z = 0.16 * slap;
        rightArm.elbow.rotation.x = -0.95 * slap;
        leftArm.shoulder.rotation.z = -0.14;
        leftArm.elbow.rotation.x = -0.35 * slap;
        waistPivot.rotation.x = 0.08 * slap;
        headPivot.rotation.x = 0.12 * slap;
        headPivot.rotation.y = gazeYaw * 0.38 * (1 - slap) + shake;
        bodyGroup.position.y = breath - 0.03 * slap;
      } else if (effectiveAct === "point_cheer") {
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
        // Beat-driven Creatory conversational gestures: relaxed stance + single-hand emphasis + natural nods!
        const lift = inSpeechWindow ? 1.0 : Math.max(0.55, gestureWindow(t, 0.1, 3.6));
        const phraseBeat = Math.max(0, Math.sin(t * 2.4 + idSeed * 4));
        const secondaryLag = Math.max(0, Math.sin(t * 2.4 + idSeed * 4 - 0.48));
        const altPulse = Math.max(0, Math.cos(t * 1.75 + idSeed * 6));
        const weightShift = Math.sin(t * 1.3 + idSeed * 5);

        bodyGroup.position.x = weightShift * 0.04;
        bodyGroup.position.y = breath + phraseBeat * 0.022;
        leftLeg.hip.rotation.x = -0.06;
        rightLeg.hip.rotation.x = 0.07;

        waistPivot.rotation.y = gazeYaw * 0.34 + weightShift * 0.07;
        waistPivot.rotation.x = 0.04 + phraseBeat * 0.045;
        waistPivot.rotation.z = weightShift * 0.028;

        // Right arm leads storytelling emphasis; left arm rests or joins gently on peaks
        rightArm.shoulder.rotation.x = -0.22 - (0.48 + phraseBeat * 0.52) * lift;
        rightArm.shoulder.rotation.z = 0.16 + phraseBeat * 0.16 * lift;
        rightArm.elbow.rotation.x = -0.45 - secondaryLag * 0.65 * lift;

        leftArm.shoulder.rotation.x = -0.14 - altPulse * 0.42 * lift;
        leftArm.shoulder.rotation.z = -0.14 - altPulse * 0.10 * lift;
        leftArm.elbow.rotation.x = -0.28 - altPulse * 0.44 * lift;

        headPivot.rotation.y = gazeYaw * 0.80 + weightShift * 0.05;
        headPivot.rotation.x = gazePitch * 0.62 + phraseBeat * 0.08;
        headPivot.rotation.z = Math.sin(t * 1.65) * 0.055;
        stretchY = 1.0 + phraseBeat * 0.022 * lift;
      } else if (effectiveAct === "startle_jump" || effectiveAct === "step_back") {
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
        leftLeg.knee.rotation.x = preDip * 0.4 + 0.36 * brace;
        rightLeg.hip.rotation.x = 0.22 * brace;
        rightLeg.knee.rotation.x = preDip * 0.4 + 0.24 * brace;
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
          leftArm.shoulder.rotation.x = -0.18 * raise;
          leftArm.shoulder.rotation.z = -0.16;
          rightArm.shoulder.rotation.x = -0.24 * raise;
          rightArm.shoulder.rotation.z = 0.16;
        }
        bodyGroup.position.y = breath;
      } else if (effectiveAct === "cover_mouth") {
        const flinch = smoothstep(0.0, 0.22, progress);
        leftArm.shoulder.rotation.x = -1.48 * flinch;
        leftArm.shoulder.rotation.z = 0.26 * flinch;
        leftArm.elbow.rotation.x = -1.18 * flinch;
        rightArm.shoulder.rotation.x = -1.48 * flinch;
        rightArm.shoulder.rotation.z = -0.26 * flinch;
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
        waistPivot.rotation.x = 0.24 * lean;
        rightArm.shoulder.rotation.x = -0.86 * lean;
        rightArm.shoulder.rotation.z = 0.18 * lean;
        headPivot.rotation.y = gazeYaw * 0.75 + Math.sin(t * 2.0) * 0.06;
      } else if (effectiveAct === "wave" || effectiveAct === "celebrate" || effectiveAct === "mic_drop") {
        const cycle = Math.sin(t * 4.6 + idSeed * 3);
        const hop = Math.pow(Math.max(0, cycle), 1.35);
        const lag = Math.sin(t * 4.6 + idSeed * 3 - 0.45);
        const isCeleb = effectiveAct === "celebrate" || effectiveAct === "mic_drop";
        const raise = smoothstep(0.0, 0.18, progress);
        rightArm.shoulder.rotation.x = (-2.42 + lag * 0.18) * raise;
        rightArm.shoulder.rotation.z = (0.52 + Math.sin(t * 4.6 - 0.3) * 0.14) * raise;
        rightArm.elbow.rotation.x = (-0.28 - hop * 0.22) * raise;
        if (isCeleb) {
          leftArm.shoulder.rotation.x = (-2.42 - lag * 0.16) * raise;
          leftArm.shoulder.rotation.z = (-0.52 - Math.cos(t * 4.6 - 0.3) * 0.14) * raise;
          leftArm.elbow.rotation.x = (-0.28 - hop * 0.22) * raise;
          leftLeg.knee.rotation.x = hop * 0.28;
          rightLeg.knee.rotation.x = hop * 0.22;
          bodyGroup.position.y = hop * 0.18;
          waistPivot.rotation.z = Math.sin(t * 2.8) * 0.06;
          waistPivot.rotation.y = Math.sin(t * 2.3) * 0.12;
          stretchY = 1.0 + (hop - 0.35) * 0.085;
        } else {
          leftArm.shoulder.rotation.x = -0.16;
          leftArm.shoulder.rotation.z = -0.14;
          leftArm.elbow.rotation.x = -0.26;
          bodyGroup.position.y = hop * 0.055;
          stretchY = 1.0 + (hop - 0.4) * 0.035;
        }
        headPivot.rotation.y = gazeYaw * 0.72 + Math.sin(t * 2.3) * 0.07;
        headPivot.rotation.z = Math.sin(t * 3.4) * 0.065;
      } else if (effectiveAct === "power_charge") {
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
        const antic = bellCurve(progress, 0.0, 0.16);
        const dashIn = smoothstep(0.12, 0.24, progress) * (1 - smoothstep(0.82, 0.96, progress));
        const hit1 = bellCurve(progress, 0.20, 0.38);
        const hit2 = bellCurve(progress, 0.40, 0.58);
        const kick = bellCurve(progress, 0.60, 0.82);
        const spinU = smoothstep(0.58, 0.76, progress);
        bodyGroup.position.z = -0.25 * antic + 1.05 * dashIn + (hit1 * 0.20 + hit2 * 0.24 + kick * 0.28);
        bodyGroup.position.y = -0.22 * antic + kick * 0.72 + hit2 * 0.16 + breath;
        bodyGroup.rotation.y = spinU * Math.PI * 2.0;
        waistPivot.rotation.x = 0.28 * antic + 0.16 * dashIn + 0.18 * hit1 - 0.14 * hit2 - 0.24 * kick;
        waistPivot.rotation.y = 0.58 * hit1 - 0.66 * hit2 + 0.42 * kick;
        leftArm.shoulder.rotation.x = 0.45 * antic - 1.62 * hit1 - 0.65 * hit2 - 0.55 * kick - 0.72 * (dashIn * (1 - hit1));
        leftArm.shoulder.rotation.z = -0.26 * antic - 0.14 * hit1 - 0.38 * hit2 - 0.52 * kick - 0.24 * dashIn;
        leftArm.elbow.rotation.x = -0.95 * antic - 0.12 * hit1 - 1.15 * hit2 - 0.85 * kick - 0.88 * (dashIn * (1 - hit1));
        rightArm.shoulder.rotation.x = 0.45 * antic - 0.75 * hit1 - 2.38 * hit2 + 0.38 * kick - 0.78 * (dashIn * (1 - hit2));
        rightArm.shoulder.rotation.z = 0.26 * antic + 0.28 * hit1 + 0.22 * hit2 + 0.58 * kick + 0.24 * dashIn;
        rightArm.elbow.rotation.x = -0.95 * antic - 1.12 * hit1 - 0.28 * hit2 - 0.42 * kick - 0.88 * (dashIn * (1 - hit2));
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
        const clashWave = Math.pow(Math.max(0, Math.sin(t * 5.8 + 0.4)), 6);
        impactPulse = clashWave * 0.92 * lift;
      } else if (effectiveAct === "power_throw") {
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
          bellCurve(progress, 0.64, 0.82) * 1.0
        );
      } else if (effectiveAct === "guard_counter") {
        const block = smoothstep(0.02, 0.14, progress) * (1 - smoothstep(0.36, 0.46, progress));
        const parry = bellCurve(progress, 0.36, 0.54);
        const counter = smoothstep(0.50, 0.64, progress) * (1 - smoothstep(0.84, 0.96, progress));
        const hitShudder = Math.sin(t * 24.0) * 0.035 * block;
        bodyGroup.position.z = -0.32 * block + 0.72 * counter;
        bodyGroup.position.y = -0.18 * block + 0.22 * counter + breath;
        bodyGroup.position.x = hitShudder;
        waistPivot.rotation.x = 0.18 * block - 0.18 * parry + 0.22 * counter;
        waistPivot.rotation.y = 0.24 * block - 0.62 * counter;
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
        const flinch1 = bellCurve(progress, 0.22, 0.38);
        const flinch2 = bellCurve(progress, 0.42, 0.58);
        const launch = bellCurve(progress, 0.60, 0.80);
        const skid = smoothstep(0.58, 0.86, progress);
        const kneeDrop = smoothstep(0.76, 0.90, progress) * (1 - smoothstep(0.93, 1.0, progress));
        bodyGroup.position.z = -(flinch1 * 0.24 + flinch2 * 0.32 + skid * 1.45);
        bodyGroup.position.y = launch * 0.68 - 0.42 * kneeDrop + breath;
        waistPivot.rotation.x = -0.34 * flinch1 - 0.42 * flinch2 - 0.52 * launch + 0.36 * kneeDrop;
        waistPivot.rotation.y = -0.38 * flinch1 + 0.42 * flinch2 - 0.18 * launch;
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
        // Suspenseful Creatory turn: body steady, slight anticipatory dip, smooth decisive turn toward target!
        const dip = bellCurve(progress, 0.10, 0.24) * 0.04;
        const turnS = smoothstep(0.16, 0.56, progress);
        bodyGroup.position.y = breath - dip;
        waistPivot.rotation.y = lerp(0, gazeYaw * 0.35 + 0.25, turnS);
        headPivot.rotation.y = lerp(-0.22, gazeYaw * 0.85 + 0.55, turnS);
        headPivot.rotation.x = gazePitch * 0.6 + dip * 1.2;
      } else {
        // Natural Contrapposto Resting Idle (arms rest gently by hips, soft hip shift, realistic breathing — zero awkward hovering arms!)
        const weight = Math.sin(t * 1.15 + idSeed * 6);
        const microSway = Math.sin(t * 1.9 + idSeed * 3);
        bodyGroup.position.y = breath + Math.abs(weight) * 0.014;
        bodyGroup.position.x = weight * 0.028;
        leftLeg.hip.rotation.x = -0.05;
        leftLeg.knee.rotation.x = 0.06;
        rightLeg.hip.rotation.x = 0.06;
        rightLeg.knee.rotation.x = 0.04;
        waistPivot.rotation.y = gazeYaw * 0.28 + 0.06 + weight * 0.045;
        waistPivot.rotation.z = weight * 0.024;
        leftArm.shoulder.rotation.x = -0.08 + microSway * 0.04;
        leftArm.shoulder.rotation.z = -0.12 - Math.abs(weight) * 0.03;
        leftArm.elbow.rotation.x = -0.22 + microSway * 0.05;
        rightArm.shoulder.rotation.x = -0.10 - microSway * 0.04;
        rightArm.shoulder.rotation.z = 0.12 + Math.abs(weight) * 0.03;
        rightArm.elbow.rotation.x = storyHandProp.visible ? -0.68 : -0.24 - microSway * 0.05;
        headPivot.rotation.y = gazeYaw * 0.78 + Math.sin(t * 0.9 + idSeed * 4) * 0.05;
        headPivot.rotation.x = gazePitch * 0.62 + Math.sin(t * 1.4) * 0.025;
        headPivot.rotation.z = -weight * 0.025;
        stretchY = 1.0 + breath * 0.55;
        if (isZombie) {
          leftArm.shoulder.rotation.x = -1.28 + Math.sin(t * 2.5 + idSeed * 5) * 0.08;
          rightArm.shoulder.rotation.x = -1.22 + Math.cos(t * 2.3 + idSeed * 5) * 0.08;
        }
      }

      if (effectiveAct !== "teleport_blink") {
        applySquashStretch(stretchY);
      }

      // Secondary bounce on sculpted hair / hats
      if (hairGroup && hairGroup.children.length > 0) {
        hairGroup.position.y = (isStickman ? 0.02 : 0.0) + Math.sin(t * 4.4 - 0.55) * 0.007;
      }

      const activeExpr = resolveActiveExpression(state, progress);

      // Update Creatory 3D Animated Emotes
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
              0.47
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
        headPivot.rotation.x += Math.sin(t * 5.2 + idSeed * 4) * 0.035;
      } else if (!isMoving && state.look_at && state.look_at !== "sky" && state.look_at !== "prop") {
        headPivot.rotation.x += Math.sin(t * 1.8 + idSeed * 5) * 0.018;
      }

      let pupilX = clamp(gazeYaw * 1.0, -1, 1);
      let pupilY = clamp(gazePitch * 1.1, -1, 1);
      if (effectiveAct === "look_up" || effectiveAct === "point_up") pupilY = -0.8;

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
        haloRing.position.y = 1.26 + Math.sin(t * 3.0) * 0.06;
      }

      const isCombatAct =
        effectiveAct === "dash_punch_combo" ||
        effectiveAct === "aerial_clash" ||
        effectiveAct === "power_throw" ||
        effectiveAct === "guard_counter" ||
        effectiveAct === "villain_barrage";
      const isPowerAct =
        effectiveAct === "power_charge" ||
        effectiveAct === "cast_beam" ||
        effectiveAct === "levitate_cast" ||
        effectiveAct === "hero_fly" ||
        effectiveAct === "ground_slam" ||
        effectiveAct === "sword_slash" ||
        effectiveAct === "teleport_blink" ||
        effectiveAct === "summon_shield" ||
        isCombatAct;

      if (capePivots) {
        const windAmp =
          effectiveAct === "hero_fly" || effectiveAct === "aerial_clash" || effectiveAct === "dash_punch_combo"
            ? 0.95
            : isPowerAct || effectiveAct === "run"
            ? 0.66
            : 0.22;
        const windFreq = effectiveAct === "hero_fly" || isPowerAct ? 10.5 : 3.6;
        capePivots.top.rotation.x = 0.16 + windAmp * 0.58 + Math.sin(t * windFreq + idSeed * 4) * 0.14;
        capePivots.mid.rotation.x = windAmp * 0.26 + Math.sin(t * windFreq - 0.8 + idSeed * 4) * 0.18;
        capePivots.bot.rotation.x = windAmp * 0.22 + Math.sin(t * windFreq - 1.6 + idSeed * 4) * 0.22;
      }

      const resolvedPower =
        state.power_override ||
        (effectiveAct === "summon_shield" && (!config.superpower || config.superpower === "none")
          ? "shield_dome"
          : effectiveAct === "cast_beam" && (!config.superpower || config.superpower === "none")
          ? "energy_beam"
          : effectiveAct === "hero_fly" && (!config.superpower || config.superpower === "none")
          ? "flight"
          : effectiveAct === "levitate_cast" && (!config.superpower || config.superpower === "none")
          ? "telekinesis"
          : effectiveAct === "power_charge" && (!config.superpower || config.superpower === "none")
          ? "golden_aura"
          : config.superpower || "none");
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
            const ang = (bi / bolts.length) * Math.PI * 2 + t * 5.2 + Math.floor(t * 16 + bi) * 0.7;
            const rad = 1.05 + ((bi * 3 + Math.floor(t * 18)) % 5) * 0.14;
            bolts[bi].position.set(Math.cos(ang) * rad, 0.7 + ((bi * 5 + Math.floor(t * 14)) % 7) * 0.24 + bodyGroup.position.y, Math.sin(ang) * rad);
            bolts[bi].rotation.set(Math.sin(t * 21 + bi) * 0.4, -ang, Math.cos(t * 19 + bi) * 0.45);
          }
        }
        if (fireGroup.visible) {
          flameMat1.color.set(resolvedPower === "golden_aura" ? "#f59e0b" : "#f97316");
          flameMat2.color.set(resolvedPower === "golden_aura" ? "#fef08a" : "#fde047");
          for (let fi = 0; fi < flames.length; fi++) {
            const ang = (fi / flames.length) * Math.PI * 2 + t * 3.8;
            const lift = ((t * 2.2 + fi * 0.23) % 1.0);
            const r = 1.15 - lift * 0.35;
            flames[fi].position.set(Math.cos(ang) * r, 0.35 + lift * 2.1 + bodyGroup.position.y, Math.sin(ang) * r);
            flames[fi].scale.setScalar((1 - lift * 0.65) * 1.1);
            flames[fi].rotation.z = Math.sin(t * 12 + fi) * 0.25;
          }
        }
        if (tkGroup.visible) {
          for (let ti = 0; ti < tkOrbs.length; ti++) {
            const ang = t * 2.8 + (ti / tkOrbs.length) * Math.PI * 2;
            tkOrbs[ti].position.set(Math.cos(ang) * 1.45, 1.35 + Math.sin(t * 4.5 + ti) * 0.45 + bodyGroup.position.y, Math.sin(ang) * 1.45);
            tkOrbs[ti].rotation.set(t * 4 + ti, t * 5, 0);
          }
        }
        if (iceGroup.visible) {
          for (let ii = 0; ii < iceShards.length; ii++) {
            const ang = t * 2.2 + (ii / iceShards.length) * Math.PI * 2;
            iceShards[ii].position.set(Math.cos(ang) * 1.38, 1.2 + Math.cos(t * 3.5 + ii) * 0.42 + bodyGroup.position.y, Math.sin(ang) * 1.38);
            iceShards[ii].rotation.set(0.3, -ang, 0.25);
          }
        }
        if (shadowGroup.visible) {
          for (let si = 0; si < shadowWisps.length; si++) {
            const ang = -t * 3.1 + (si / shadowWisps.length) * Math.PI * 2;
            const rise = ((t * 1.6 + si * 0.19) % 1.0);
            shadowWisps[si].position.set(Math.cos(ang) * 1.25, 0.5 + rise * 1.9 + bodyGroup.position.y, Math.sin(ang) * 1.25);
            shadowWisps[si].scale.y = 1.2 - rise * 0.5;
          }
        }
        if (timeGroup.visible) {
          chronoRing1.rotation.z = t * 1.6;
          chronoRing2.rotation.z = -t * 3.2;
          chronoHand.rotation.z = -t * 6.0;
          timeGroup.position.y = bodyGroup.position.y * 0.5;
        }
        if (shieldGroup.visible) {
          const sPulse = 0.96 + Math.sin(t * 8.0) * 0.04;
          shieldGroup.scale.setScalar(sPulse);
          shieldWire.rotation.y = t * 0.85;
          shieldGroup.position.y = bodyGroup.position.y;
        }
        if (flightGroup.visible) {
          for (let fli = 0; fli < flightStreaks.length; fli++) {
            const ang = (fli / flightStreaks.length) * Math.PI * 2;
            const slide = ((t * 5.0 + fli * 0.3) % 1.0);
            flightStreaks[fli].position.set(Math.cos(ang) * 0.95, 1.3 + Math.sin(ang) * 0.5 + bodyGroup.position.y, 1.0 - slide * 4.2);
          }
        }

        if (effectiveAct === "cast_beam") {
          const beamFire = smoothstep(0.28, 0.42, progress);
          beamGroup.visible = true;
          chargeOrb.scale.setScalar(beamFire > 0.2 ? 1.55 : 0.65 + progress * 3.2);
          chargeOrbMat.color.set(customMain);
          beamOuterMat.color.set(customMain);
          beamCore.visible = beamFire > 0.05;
          beamOuter.visible = beamFire > 0.05;
          beamCore.scale.set(beamFire, 1, beamFire);
          beamOuter.scale.set(beamFire * (1 + Math.sin(t * 32) * 0.14), 1, beamFire * (1 + Math.sin(t * 32) * 0.14));
          for (let bri = 0; bri < beamRings.length; bri++) {
            beamRings[bri].visible = beamFire > 0.1;
            beamRings[bri].position.z = 0.65 + (((t * 8.5 + bri * 0.55) % 4.0) * 2.4);
          }
        }

        if (isCombatAct) {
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
          if (
            effectiveAct === "dash_punch_combo" ||
            effectiveAct === "aerial_clash" ||
            effectiveAct === "villain_barrage" ||
            effectiveAct === "guard_counter"
          ) {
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

        const debP =
          effectiveAct === "ground_slam"
            ? bellCurve(progress, 0.46, 0.82)
            : effectiveAct === "dash_punch_combo"
            ? bellCurve(progress, 0.64, 0.88)
            : effectiveAct === "power_throw"
            ? bellCurve(progress, 0.64, 0.90)
            : 0;
        if (debP > 0.03) {
          debrisGroup.visible = true;
          const debCenterZ = effectiveAct === "power_throw" ? 3.5 : effectiveAct === "dash_punch_combo" ? 1.4 : 0.0;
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
          leftHandOrb.visible = false;
          const thrownInAir = effectiveAct === "power_throw" && progress >= 0.43;
          rightHandOrb.visible = !thrownInAir && (isPowerAct || effectiveAct === "celebrate" || effectiveAct === "talk");
          rightHandOrb.rotation.y = t * 7.5;
          rightHandOrb.rotation.x = t * 4.2;
          rightHandOrb.scale.setScalar(effectiveAct === "power_throw" ? 1.28 : 1.0 + Math.sin(t * 10.0) * 0.06);
        }

        lastPowerMeta = {
          active: true,
          intensity: surgeIntensity,
          color: customMain,
          burst:
            isPowerAct &&
            (effectiveAct === "cast_beam" ||
              effectiveAct === "power_charge" ||
              isSlamImpact ||
              effectiveAct === "sword_slash" ||
              isCombatAct),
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

    let lastPowerMeta = { active: false, intensity: 0, color: "#38bdf8", burst: false, impactPulse: 0 };

    return {
      id: config.id,
      root,
      updateAnimation,
      getPowerState() {
        return lastPowerMeta;
      },
      getFocusPoint() {
        const flightLift = bodyGroup.position.y > 0.35 ? bodyGroup.position.y : 0;
        const swoopX = Math.abs(bodyGroup.position.x) > 0.12 ? bodyGroup.position.x : 0;
        const swoopZ = Math.abs(bodyGroup.position.z) > 0.2 ? bodyGroup.position.z : 0;
        const ry = root.rotation.y;
        const cosY = Math.cos(ry);
        const sinY = Math.sin(ry);
        const wx = swoopX * cosY + swoopZ * sinY;
        const wz = -swoopX * sinY + swoopZ * cosY;
        return new THREE.Vector3(
          root.position.x + wx * scale,
          root.position.y + (2.08 + flightLift) * scale,
          root.position.z + wz * scale
        );
      },
      getBaseYaw() {
        let y = root.rotation.y;
        while (y > Math.PI) y -= Math.PI * 2;
        while (y < -Math.PI) y += Math.PI * 2;
        return y;
      },
      dispose() {
        faceTex.dispose();
        torsoTex.dispose();
      },
    };
  }

  global.createBlockCharacter = createBlockCharacter;
})(window);
