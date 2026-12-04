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
  function makeTorsoTexture(config) {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext("2d");

    const base = config.shirt_color || "#5f7139";
    const accent = config.accent_color || "#e2e8f0";
    const outfit = config.outfit || "jacket";

    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle fabric shading gradient
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, "rgba(255,255,255,0.08)");
    g.addColorStop(0.55, "rgba(0,0,0,0)");
    g.addColorStop(1, "rgba(0,0,0,0.16)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);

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

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  // Minimalist Roblox-Blender Anime Face (clean vertical dark eyes, shocked pinprick circles, NO cartoony blobs!)
  function drawLiveFace(ctx, skinColor, params) {
    const W = 512;
    const H = 512;
    const { expr, t, blink, pupilX, pupilY, talkOpen, isZombie, isFemale } = params;

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = skinColor;
    ctx.fillRect(0, 0, W, H);

    // Subtle soft cheek blush on non-zombie characters
    if (!isZombie && (expr === "neutral" || expr === "happy" || expr === "curious" || expr === "talking")) {
      ctx.fillStyle = isFemale ? "rgba(244, 114, 182, 0.17)" : "rgba(248, 113, 113, 0.11)";
      ctx.beginPath();
      ctx.ellipse(135, 305, 34, 18, 0, 0, Math.PI * 2);
      ctx.ellipse(377, 305, 34, 18, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const px = clamp(pupilX, -1, 1) * 14;
    const py = clamp(pupilY, -1, 1) * 10;
    const jitter = expr === "panic" ? Math.sin(t * 32) * 2.2 : 0;

    const leftX = 186;
    const rightX = 326;
    const eyeY = 252;

    ctx.lineCap = "round";
    ctx.lineJoin = "round";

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
      // Exact reference Jake neutral/curious/talking eyes (00:04, 00:34): sleek dark vertical ovals + tiny white gleam!
      const openScale = clamp(1 - blink, 0.15, 1);
      for (const ex of [leftX, rightX]) {
        ctx.fillStyle = "#1e1b18";
        ctx.beginPath();
        ctx.ellipse(ex + px * 0.65, eyeY + py * 0.65, 17, 27 * openScale, 0, 0, Math.PI * 2);
        ctx.fill();

        if (openScale > 0.45) {
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(ex - 5 + px * 0.65, eyeY - 9 + py * 0.65, 5.5, 0, Math.PI * 2);
          ctx.fill();
        }
        if (isFemale && openScale > 0.5) {
          ctx.strokeStyle = "#1e1b18";
          ctx.lineWidth = 5;
          const dir = ex === leftX ? -1 : 1;
          ctx.beginPath();
          ctx.moveTo(ex + dir * 15, eyeY - 12);
          ctx.lineTo(ex + dir * 26, eyeY - 19);
          ctx.stroke();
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

  function createBlockCharacter(config) {
    const root = new THREE.Group();
    const scale = config.scale || 1.0;
    root.scale.setScalar(scale);

    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    const idSeed = hashString(config.id || config.name || "char");
    const isZombie = !!config.is_zombie;
    const isFemale = config.gender === "female";

    const rawSkin = isZombie ? "#8fa368" : config.skin_color || "#f1c27d";
    const skinColorLinear = new THREE.Color(rawSkin).convertSRGBToLinear();
    const skinMat = new THREE.MeshStandardMaterial({ color: skinColorLinear, roughness: 0.62 });

    const shirtColorLinear = new THREE.Color(config.shirt_color || "#5f7139").convertSRGBToLinear();
    const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColorLinear, roughness: 0.58 });
    const torsoTex = makeTorsoTexture(config);
    const torsoFrontMat = new THREE.MeshStandardMaterial({ map: torsoTex, roughness: 0.56 });

    const pantsColorLinear = new THREE.Color(config.pants_color || "#2d3748").convertSRGBToLinear();
    const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColorLinear, roughness: 0.7 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: "#1c1917", roughness: 0.72 });
    const hairColorLinear = new THREE.Color(config.hair_color || "#3d2314").convertSRGBToLinear();
    const hairMat = new THREE.MeshStandardMaterial({ color: hairColorLinear, roughness: 0.52 });

    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.68, 20),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    root.add(shadow);

    // Crisp Roblox-Cinema Articulated Legs (clean blocky upper + lower + shoe cuff)
    function makeArticulatedLeg(xOffset) {
      const hip = new THREE.Group();
      hip.position.set(xOffset, 0.98, 0);
      const thigh = new THREE.Mesh(makeChamferBox(0.44, 0.49, 0.46, 0.05, 3), pantsMat);
      thigh.position.y = -0.24;
      thigh.castShadow = true;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.set(0, -0.48, 0);
      hip.add(knee);

      const shin = new THREE.Mesh(makeChamferBox(0.43, 0.42, 0.45, 0.05, 3), pantsMat);
      shin.position.y = -0.2;
      shin.castShadow = true;
      const shoe = new THREE.Mesh(makeChamferBox(0.45, 0.16, 0.5, 0.04, 3), shoeMat);
      shoe.position.set(0, -0.43, 0.02);
      shoe.castShadow = true;
      knee.add(shin, shoe);
      return { hip, knee };
    }

    const leftLeg = makeArticulatedLeg(-0.24);
    const rightLeg = makeArticulatedLeg(0.24);
    bodyGroup.add(leftLeg.hip, rightLeg.hip);

    const waistPivot = new THREE.Group();
    waistPivot.position.set(0, 0.98, 0);
    bodyGroup.add(waistPivot);

    // Crisp Textured Torso (front & back painted with zippers/collar/pocket details!)
    const torsoMats = [shirtMat, shirtMat, shirtMat, shirtMat, torsoFrontMat, shirtMat];
    const torso = new THREE.Mesh(makeChamferBox(0.98, 1.04, 0.52, 0.06, 3), torsoMats);
    torso.position.y = 0.52;
    torso.castShadow = true;
    torso.receiveShadow = true;
    waistPivot.add(torso);

    const accentHex = config.accent_color || "#e11d48";
    const accentColorLinear = new THREE.Color(accentHex).convertSRGBToLinear();
    const accentMat = new THREE.MeshStandardMaterial({ color: accentColorLinear, roughness: 0.62 });
    const outfit = config.outfit || "jacket";

    if (outfit === "dress" || (outfit === "uniform" && isFemale)) {
      const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.49, 0.64, 0.52, 12), outfit === "dress" ? shirtMat : pantsMat);
      skirt.position.set(0, -0.16, 0);
      skirt.castShadow = true;
      waistPivot.add(skirt);
    } else if (outfit === "hoodie") {
      const hood = new THREE.Mesh(makeChamferBox(0.72, 0.28, 0.34, 0.06, 3), shirtMat);
      hood.position.set(0, 0.96, -0.26);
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
      const scarfCol = accentHex === "#ffffff" ? "#dc2626" : accentHex;
      const scarfMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(scarfCol).convertSRGBToLinear(), roughness: 0.75 });
      const ring = new THREE.Mesh(makeChamferBox(0.76, 0.18, 0.62, 0.06, 3), scarfMat);
      ring.position.set(0, 1.02, 0.02);
      const bib = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.42, 4), scarfMat);
      bib.rotation.x = Math.PI;
      bib.rotation.y = Math.PI / 4;
      bib.position.set(0, 0.82, 0.28);
      waistPivot.add(ring, bib);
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

    // Crisp Roblox-Cinema Articulated Arms (chunky chamfered sleeve + cuff + blocky hand, NO sphere balls!)
    const longSleeve = outfit === "jacket" || outfit === "hoodie" || outfit === "suit" || outfit === "labcoat";
    function makeArticulatedArm(xOffset) {
      const shoulder = new THREE.Group();
      shoulder.position.set(xOffset, 0.94, 0);
      const upper = new THREE.Mesh(makeChamferBox(0.4, 0.49, 0.42, 0.05, 3), shirtMat);
      upper.position.y = -0.22;
      upper.castShadow = true;
      shoulder.add(upper);

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.45, 0);
      shoulder.add(elbow);

      const forearm = new THREE.Mesh(
        makeChamferBox(0.38, 0.36, 0.4, 0.045, 3),
        longSleeve ? shirtMat : skinMat
      );
      forearm.position.y = -0.17;
      forearm.castShadow = true;
      const hand = new THREE.Mesh(makeChamferBox(0.36, 0.18, 0.36, 0.045, 3), skinMat);
      hand.position.y = -0.41;
      hand.castShadow = true;
      elbow.add(forearm, hand);
      return { shoulder, elbow };
    }

    const leftArm = makeArticulatedArm(-0.7);
    const rightArm = makeArticulatedArm(0.7);
    waistPivot.add(leftArm.shoulder, rightArm.shoulder);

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
    const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.62 });

    const headMaterials = [skinMat, skinMat, skinMat, skinMat, faceMat, skinMat];
    const headMesh = new THREE.Mesh(makeChamferBox(0.94, 0.9, 0.9, 0.09, 4), headMaterials);
    headMesh.position.y = 0.45;
    headMesh.castShadow = true;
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

    // Sculpted Roblox-Blender Hairstyles (including Jake's iconic messy tousled spikes!)
    const style = config.hair_style || "spiky";
    if (style !== "none" && !isZombie) {
      const topCap = new THREE.Mesh(makeChamferBox(1.0, 0.24, 0.96, 0.06, 3), hairMat);
      topCap.position.set(0, 0.91, -0.01);
      topCap.castShadow = true;
      const backCap = new THREE.Mesh(makeChamferBox(0.98, 0.68, 0.22, 0.05, 3), hairMat);
      backCap.position.set(0, 0.56, -0.42);
      headPivot.add(topCap, backCap);

      // Sideburns framing cheeks cleanly like Blender-Roblox rigs
      for (const sx of [-0.48, 0.48]) {
        const sb = new THREE.Mesh(makeChamferBox(0.1, 0.38, 0.36, 0.03, 2), hairMat);
        sb.position.set(sx, 0.7, -0.18);
        headPivot.add(sb);
      }

      if (style === "spiky" || style === "short") {
        // Sculpted wavy-peak front fringe & tousled top tufts (matches Jake 00:04 & 00:35!)
        for (let i = -2; i <= 2; i++) {
          const peak = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.26, 4), hairMat);
          peak.position.set(i * 0.17, 1.06 + (i % 2 === 0 ? 0.04 : 0), 0.12 - Math.abs(i) * 0.05);
          peak.rotation.z = -i * 0.16;
          peak.rotation.x = 0.2;
          headPivot.add(peak);
        }
        for (let i = -2; i <= 2; i++) {
          const bang = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.2, 4), hairMat);
          bang.position.set(i * 0.16, 0.8, 0.45);
          bang.rotation.x = Math.PI - 0.15;
          headPivot.add(bang);
        }
      } else if (style === "long") {
        const lS = new THREE.Mesh(makeChamferBox(0.18, 0.98, 0.68, 0.05, 3), hairMat);
        lS.position.set(-0.48, 0.36, -0.08);
        const rS = new THREE.Mesh(makeChamferBox(0.18, 0.98, 0.68, 0.05, 3), hairMat);
        rS.position.set(0.48, 0.36, -0.08);
        const bL = new THREE.Mesh(makeChamferBox(0.98, 1.08, 0.22, 0.05, 3), hairMat);
        bL.position.set(0, 0.24, -0.44);
        headPivot.add(lS, rS, bL);
      } else if (style === "ponytail") {
        const tail = new THREE.Mesh(makeChamferBox(0.3, 0.72, 0.28, 0.07, 3), hairMat);
        tail.position.set(0, 0.54, -0.6);
        tail.rotation.x = 0.28;
        headPivot.add(tail);
      } else if (style === "bob") {
        const lB = new THREE.Mesh(makeChamferBox(0.18, 0.64, 0.74, 0.05, 3), hairMat);
        lB.position.set(-0.48, 0.52, -0.06);
        const rB = new THREE.Mesh(makeChamferBox(0.18, 0.64, 0.74, 0.05, 3), hairMat);
        rB.position.set(0.48, 0.52, -0.06);
        headPivot.add(lB, rB);
      } else if (style === "twin_buns") {
        for (const bx of [-0.46, 0.46]) {
          const bun = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 10), hairMat);
          bun.position.set(bx, 1.04, -0.04);
          headPivot.add(bun);
        }
      } else if (style === "bun") {
        const bun = new THREE.Mesh(new THREE.SphereGeometry(0.23, 10, 10), hairMat);
        bun.position.set(0, 1.12, -0.14);
        headPivot.add(bun);
      } else if (style === "curly") {
        for (const [cx, cy, cz] of [[-0.32, 0.98, 0.16], [0.32, 0.98, 0.16], [0, 1.08, 0], [-0.42, 0.76, 0], [0.42, 0.76, 0]]) {
          const puff = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), hairMat);
          puff.position.set(cx, cy, cz);
          headPivot.add(puff);
        }
      } else if (style === "side_part") {
        const sweep = new THREE.Mesh(makeChamferBox(0.8, 0.18, 0.34, 0.05, 3), hairMat);
        sweep.position.set(0.12, 0.96, 0.32);
        sweep.rotation.z = -0.14;
        headPivot.add(sweep);
      } else if (style === "cap") {
        const capMat = new THREE.MeshStandardMaterial({ color: accentColorLinear, roughness: 0.55 });
        const crown = new THREE.Mesh(makeChamferBox(1.02, 0.26, 1.0, 0.06, 3), capMat);
        crown.position.set(0, 0.96, 0);
        const brim = new THREE.Mesh(makeChamferBox(0.92, 0.07, 0.48, 0.02, 2), capMat);
        brim.position.set(0, 0.85, 0.56);
        headPivot.add(crown, brim);
      } else if (style === "beret") {
        const beret = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.52, 0.2, 14), accentMat);
        beret.position.set(0.08, 1.02, -0.02);
        beret.rotation.z = -0.18;
        headPivot.add(beret);
      } else if (style === "bandana") {
        const band = new THREE.Mesh(makeChamferBox(1.0, 0.15, 0.96, 0.04, 3), accentMat);
        band.position.set(0, 0.82, 0);
        headPivot.add(band);
      } else if (style === "straw_hat") {
        const strawMat = new THREE.MeshStandardMaterial({ color: new THREE.Color("#eab308").convertSRGBToLinear(), roughness: 0.85 });
        const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 1.02, 0.08, 16), strawMat);
        brim.position.set(0, 0.92, 0);
        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.54, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), strawMat);
        dome.position.set(0, 0.92, 0);
        headPivot.add(brim, dome);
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
      waistPivot.rotation.set(0, 0, 0);
      headPivot.rotation.set(0, 0, 0);
      leftArm.shoulder.rotation.set(0, 0, 0.05);
      leftArm.elbow.rotation.set(-0.12, 0, 0);
      rightArm.shoulder.rotation.set(0, 0, -0.05);
      rightArm.elbow.rotation.set(-0.12, 0, 0);
      leftLeg.hip.rotation.set(0, 0, 0);
      leftLeg.knee.rotation.set(0, 0, 0);
      rightLeg.hip.rotation.set(0, 0, 0);
      rightLeg.knee.rotation.set(0, 0, 0);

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

      let inSpeechWindow = false;
      if (state.speaking) {
        if (state.speech_window && state.speech_window.length === 2) {
          inSpeechWindow = progress >= state.speech_window[0] && progress <= state.speech_window[1];
        } else {
          inSpeechWindow = progress > 0.12 && progress < 0.84;
        }
      }

      if (effectiveAct === "walk" || effectiveAct === "walk_and_stop" || effectiveAct === "talking_walk") {
        const phase = t * 6.8;
        const s = Math.sin(phase);
        const c = Math.cos(phase);
        leftLeg.hip.rotation.x = s * 0.54;
        leftLeg.knee.rotation.x = Math.max(0, -c) * 0.42;
        rightLeg.hip.rotation.x = -s * 0.54;
        rightLeg.knee.rotation.x = Math.max(0, c) * 0.42;
        leftArm.shoulder.rotation.x = -s * 0.46;
        rightArm.shoulder.rotation.x = s * 0.46;
        bodyGroup.position.y = Math.abs(c) * 0.055;
        waistPivot.rotation.x = 0.06;
        headPivot.rotation.y = gazeYaw * 0.55;
      } else if (effectiveAct === "run" || effectiveAct === "sprint_camera") {
        // Dynamic Roblox-cinema leaning sprint (matches 00:06-00:07 & 00:46!)
        const phase = t * 12.2 + idSeed * 5;
        const s = Math.sin(phase);
        const c = Math.cos(phase);
        leftLeg.hip.rotation.x = s * 0.92;
        leftLeg.knee.rotation.x = Math.max(0, -c) * 0.88;
        rightLeg.hip.rotation.x = -s * 0.92;
        rightLeg.knee.rotation.x = Math.max(0, c) * 0.88;
        leftArm.shoulder.rotation.x = -s * 0.95;
        leftArm.elbow.rotation.x = -0.82;
        rightArm.shoulder.rotation.x = s * 0.95;
        rightArm.elbow.rotation.x = -0.82;
        waistPivot.rotation.x = 0.24;
        bodyGroup.position.y = Math.abs(c) * 0.14;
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
      } else if (effectiveAct === "talk" || effectiveAct === "warn") {
        const lift = inSpeechWindow ? 0.85 : gestureWindow(t, 0.2, 3.0);
        waistPivot.rotation.y = gazeYaw * 0.3;
        rightArm.shoulder.rotation.x = -0.92 * lift;
        rightArm.elbow.rotation.x = -0.65 * lift;
        headPivot.rotation.y = gazeYaw * 0.82;
        headPivot.rotation.x = gazePitch * 0.65;
        bodyGroup.position.y = breath;
      } else if (effectiveAct === "startle_jump" || effectiveAct === "step_back") {
        const tense = smoothstep(reactAt, Math.min(1, reactAt + 0.22), progress);
        waistPivot.rotation.x = -0.1 * tense;
        leftArm.shoulder.rotation.x = -0.78 * tense;
        leftArm.elbow.rotation.x = -0.82 * tense;
        rightArm.shoulder.rotation.x = -0.82 * tense;
        rightArm.elbow.rotation.x = -0.85 * tense;
        headPivot.rotation.y = gazeYaw * 0.82;
        headPivot.rotation.x = gazePitch * 0.7;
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
      } else if (effectiveAct === "wave" || effectiveAct === "celebrate") {
        const waveWin = gestureWindow(t, 0.2, 2.8);
        rightArm.shoulder.rotation.x = -2.15 * waveWin;
        rightArm.shoulder.rotation.z = -0.25 * waveWin + Math.sin(t * 8.0) * 0.2 * waveWin;
        headPivot.rotation.y = gazeYaw * 0.75;
      } else if (effectiveAct === "head_turn") {
        const turnS = smoothstep(0.18, 0.58, progress) * 0.85;
        headPivot.rotation.y = gazeYaw * 0.5 + turnS;
        waistPivot.rotation.y = turnS * 0.25;
        bodyGroup.position.y = breath;
      } else {
        bodyGroup.position.y = breath;
        waistPivot.rotation.y = gazeYaw * 0.26;
        headPivot.rotation.y = gazeYaw * 0.78;
        headPivot.rotation.x = gazePitch * 0.65;
        if (isZombie) {
          leftArm.shoulder.rotation.x = -1.28 + Math.sin(t * 2.5 + idSeed * 5) * 0.08;
          rightArm.shoulder.rotation.x = -1.22 + Math.cos(t * 2.3 + idSeed * 5) * 0.08;
        }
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

      drawLiveFace(faceCtx, rawSkin, {
        expr: activeExpr,
        t,
        blink: computeBlink(t),
        pupilX,
        pupilY,
        talkOpen,
        isZombie,
        isFemale,
      });
      faceTex.needsUpdate = true;
    }

    return {
      id: config.id,
      root,
      updateAnimation,
      getFocusPoint() {
        return new THREE.Vector3(
          root.position.x,
          root.position.y + (2.15 + bodyGroup.position.y) * scale,
          root.position.z
        );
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
