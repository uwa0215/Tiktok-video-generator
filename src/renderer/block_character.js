// Sleek Rounded 3D Character Engine with Exact Multi-Voice Speech-Window Lip-Sync

(function (global) {
  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / Math.max(0.0001, edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function gestureWindow(t, startSec, endSec) {
    if (t <= startSec || t >= endSec) return 0;
    const mid = (startSec + endSec) * 0.5;
    if (t < mid) return smoothstep(startSec, mid, t);
    return 1 - smoothstep(mid, endSec, t);
  }

  function hashId(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0) / 4294967295;
  }

  // Smooth Rounded-Corner BoxGeometry that preserves all 6 Three.js material groups & UVs!
  function makeRoundedBox(w, h, d, radius, segs) {
    const s = segs || 5;
    const r = Math.min(radius, w * 0.45, h * 0.45, d * 0.45);
    const geo = new THREE.BoxGeometry(w, h, d, s, s, s);
    const pos = geo.attributes.position;
    const hx = w * 0.5 - r;
    const hy = h * 0.5 - r;
    const hz = d * 0.5 - r;
    const v = new THREE.Vector3();
    const core = new THREE.Vector3();
    const dir = new THREE.Vector3();

    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      core.set(clamp(v.x, -hx, hx), clamp(v.y, -hy, hy), clamp(v.z, -hz, hz));
      dir.subVectors(v, core);
      const len = dir.length();
      if (len > 0.00001) {
        dir.multiplyScalar(r / len);
        v.copy(core).add(dir);
        pos.setXYZ(i, v.x, v.y, v.z);
      }
    }
    geo.computeVertexNormals();
    return geo;
  }

  function drawLiveFace(ctx, skinColor, irisColor, params) {
    const W = 512;
    const H = 512;
    const { expr, t, blink, pupilX, pupilY, talkOpen, intensity } = params;

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = skinColor;
    ctx.fillRect(0, 0, W, H);

    // Soft studio highlight in center while keeping outer edges seamless with 3D head skinMat
    const faceGrad = ctx.createRadialGradient(256, 235, 60, 256, 256, 256);
    faceGrad.addColorStop(0, "rgba(255, 255, 255, 0.07)");
    faceGrad.addColorStop(1, "rgba(0, 0, 0, 0.0)");
    ctx.fillStyle = faceGrad;
    ctx.fillRect(0, 0, W, H);

    if (expr === "happy" || expr === "laugh") {
      ctx.fillStyle = "rgba(255, 95, 105, 0.22)";
      ctx.beginPath();
      ctx.ellipse(112, 304, 38, 22, 0, 0, Math.PI * 2);
      ctx.ellipse(400, 304, 38, 22, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (expr === "scared" || expr === "panic") {
      const grad = ctx.createLinearGradient(0, 0, 0, 175);
      grad.addColorStop(0, "rgba(15, 23, 42, 0.32)");
      grad.addColorStop(1, "rgba(15, 23, 42, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, 175);
    }

    const px = clamp(pupilX, -1, 1) * 17;
    const py = clamp(pupilY, -1, 1) * 13;
    const jitterX = expr === "panic" ? Math.sin(t * 28) * 2.0 : 0;

    ctx.strokeStyle = "#18181b";
    ctx.fillStyle = "#18181b";
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    const leftX = 160;
    const rightX = 352;
    const eyeY = 220;

    if (blink > 0.82 && expr !== "shocked" && expr !== "panic") {
      ctx.lineWidth = 17;
      ctx.beginPath();
      ctx.moveTo(leftX - 42, eyeY + 6);
      ctx.quadraticCurveTo(leftX, eyeY + 20, leftX + 42, eyeY + 6);
      ctx.moveTo(rightX - 42, eyeY + 6);
      ctx.quadraticCurveTo(rightX, eyeY + 20, rightX + 42, eyeY + 6);
      ctx.stroke();
    } else if (expr === "happy" || expr === "laugh") {
      ctx.lineWidth = 20;
      ctx.beginPath();
      ctx.arc(leftX, eyeY + 12, 42, Math.PI * 1.14, Math.PI * 1.86);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rightX, eyeY + 12, 42, Math.PI * 1.14, Math.PI * 1.86);
      ctx.stroke();
    } else if (expr === "shocked" || expr === "panic" || expr === "scared") {
      const radiusY = expr === "panic" ? 58 : 52;
      const radiusX = 48;
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#18181b";
      ctx.lineWidth = 12;
      for (const ex of [leftX, rightX]) {
        ctx.beginPath();
        ctx.ellipse(ex, eyeY, radiusX, radiusY * (1 - blink * 0.4), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      const pSize = expr === "panic" ? 13 : 16;
      for (const ex of [leftX, rightX]) {
        ctx.fillStyle = irisColor;
        ctx.beginPath();
        ctx.arc(ex + px + jitterX, eyeY + py, pSize + 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#09090b";
        ctx.beginPath();
        ctx.arc(ex + px + jitterX, eyeY + py, pSize, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(ex + px + jitterX + 6, eyeY + py - 6, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (expr === "suspicious") {
      for (const ex of [leftX, rightX]) {
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = "#18181b";
        ctx.lineWidth = 11;
        ctx.beginPath();
        ctx.roundRect(ex - 48, eyeY - 14, 96, 42, 16);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = irisColor;
        ctx.beginPath();
        ctx.arc(ex + px, eyeY + 7, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#09090b";
        ctx.beginPath();
        ctx.arc(ex + px, eyeY + 7, 12, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      const openScale = clamp(1 - blink, 0.15, 1);
      for (let i = 0; i < 2; i++) {
        const ex = i === 0 ? leftX : rightX;
        const curiousBoost = expr === "curious" && i === 1 ? 6 : 0;
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = "#18181b";
        ctx.lineWidth = 11;
        ctx.beginPath();
        ctx.ellipse(ex, eyeY, 42, (44 + curiousBoost) * openScale, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = irisColor;
        ctx.beginPath();
        ctx.arc(ex + px, eyeY + py * openScale, 25, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#09090b";
        ctx.beginPath();
        ctx.arc(ex + px, eyeY + py * openScale, 15, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(ex + px + 8, eyeY + py * openScale - 9, 7.5, 0, Math.PI * 2);
        ctx.arc(ex + px - 7, eyeY + py * openScale + 8, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Eyebrows
    ctx.strokeStyle = "#18181b";
    ctx.lineWidth = 18;
    if (expr === "shocked") {
      const lift = 10 + intensity * 12;
      ctx.beginPath();
      ctx.arc(leftX, 152 - lift, 46, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rightX, 152 - lift, 46, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    } else if (expr === "scared" || expr === "panic" || expr === "whisper") {
      ctx.beginPath();
      ctx.moveTo(108, 162);
      ctx.quadraticCurveTo(160, 150, 210, 126);
      ctx.moveTo(404, 162);
      ctx.quadraticCurveTo(352, 150, 302, 126);
      ctx.stroke();
    } else if (expr === "angry") {
      ctx.lineWidth = 21;
      ctx.beginPath();
      ctx.moveTo(108, 144);
      ctx.lineTo(212, 186);
      ctx.moveTo(404, 144);
      ctx.lineTo(300, 186);
      ctx.stroke();
    } else if (expr === "suspicious") {
      ctx.beginPath();
      ctx.moveTo(108, 180);
      ctx.lineTo(212, 188);
      ctx.moveTo(300, 174);
      ctx.quadraticCurveTo(352, 148, 404, 168);
      ctx.stroke();
    } else if (expr === "curious") {
      ctx.beginPath();
      ctx.moveTo(110, 166);
      ctx.lineTo(208, 168);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rightX, 146, 48, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    } else {
      const talkLift = talkOpen * 8;
      ctx.beginPath();
      ctx.moveTo(112, 158 - talkLift);
      ctx.quadraticCurveTo(leftX, 146 - talkLift, 208, 158 - talkLift);
      ctx.moveTo(304, 158 - talkLift);
      ctx.quadraticCurveTo(rightX, 146 - talkLift, 400, 158 - talkLift);
      ctx.stroke();
    }

    // Mouth (positioned cleanly below the 3D sculpted nose)
    if (talkOpen > 0.08) {
      const openH = 16 + talkOpen * 44;
      const openW = 72 + (1 - talkOpen * 0.3) * 32;
      ctx.fillStyle = "#27131a";
      ctx.strokeStyle = "#18181b";
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.roundRect(256 - openW / 2, 354 - openH * 0.3, openW, openH, 22);
      ctx.fill();
      ctx.stroke();

      if (openH > 30) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(256 - openW * 0.34, 358 - openH * 0.3, openW * 0.68, 11);
      }
      ctx.fillStyle = "#fb7185";
      ctx.beginPath();
      ctx.ellipse(256, 354 + openH * 0.42, openW * 0.26, Math.max(6, openH * 0.2), 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (expr === "laugh" || expr === "happy") {
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.arc(256, 322, 56, 0.16 * Math.PI, 0.84 * Math.PI);
      ctx.stroke();
    } else if (expr === "shocked" || expr === "panic") {
      const rx = expr === "panic" ? 42 : 34;
      const ry = (expr === "panic" ? 48 : 38) * clamp(0.6 + intensity * 0.4, 0.6, 1.0);
      ctx.fillStyle = "#27131a";
      ctx.strokeStyle = "#18181b";
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.ellipse(256, 368, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (expr === "scared") {
      ctx.lineWidth = 15;
      ctx.beginPath();
      ctx.moveTo(198, 370);
      ctx.quadraticCurveTo(256, 346, 314, 370);
      ctx.stroke();
    } else if (expr === "suspicious" || expr === "angry") {
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.moveTo(198, 362);
      ctx.lineTo(314, 356);
      ctx.stroke();
    } else if (expr === "curious" || expr === "whisper") {
      ctx.fillStyle = "#18181b";
      ctx.beginPath();
      ctx.arc(256, 362, 15, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.lineWidth = 15;
      ctx.beginPath();
      ctx.arc(256, 326, 46, 0.22 * Math.PI, 0.78 * Math.PI);
      ctx.stroke();
    }
  }

  function createBlockCharacter(config) {
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    const scale = config.scale || 1.0;
    root.scale.setScalar(scale);
    const idSeed = hashId((config.id || "") + "_" + (config.name || "char"));

    const irisPalette = ["#4a2c11", "#6b3e1b", "#244761", "#3b5228", "#582f0e"];
    const irisColor = irisPalette[Math.floor(idSeed * irisPalette.length) % irisPalette.length];

    const skinColorLinear = new THREE.Color(config.skin_color || "#f1c27d").convertSRGBToLinear();
    const skinMat = new THREE.MeshStandardMaterial({ color: skinColorLinear, roughness: 0.54 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: config.shirt_color || "#3a86ff", roughness: 0.48 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: config.pants_color || "#2b2d42", roughness: 0.64 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: "#18181b", roughness: 0.72 });
    const soleMat = new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.55 });
    const hairMat = new THREE.MeshStandardMaterial({ color: config.hair_color || "#1d1d1f", roughness: 0.68 });

    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.66, 24),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    root.add(shadow);

    // Smooth Rounded Articulated Legs with Knee Spheres
    function makeArticulatedLeg(xOffset) {
      const hip = new THREE.Group();
      hip.position.set(xOffset, 0.96, 0);
      const thigh = new THREE.Mesh(makeRoundedBox(0.41, 0.46, 0.43, 0.11, 4), pantsMat);
      thigh.position.y = -0.21;
      thigh.castShadow = true;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.set(0, -0.42, 0);
      hip.add(knee);

      const shin = new THREE.Mesh(makeRoundedBox(0.39, 0.44, 0.41, 0.1, 4), pantsMat);
      shin.position.y = -0.21;
      shin.castShadow = true;
      knee.add(shin);

      const shoe = new THREE.Mesh(makeRoundedBox(0.43, 0.16, 0.56, 0.06, 4), shoeMat);
      shoe.position.set(0, -0.45, 0.05);
      shoe.castShadow = true;
      const sole = new THREE.Mesh(makeRoundedBox(0.45, 0.06, 0.58, 0.02, 3), soleMat);
      sole.position.set(0, -0.52, 0.05);
      knee.add(shoe, sole);
      return { hip, knee };
    }

    const leftLeg = makeArticulatedLeg(-0.24);
    const rightLeg = makeArticulatedLeg(0.24);
    bodyGroup.add(leftLeg.hip, rightLeg.hip);

    const waistPivot = new THREE.Group();
    waistPivot.position.set(0, 0.96, 0);
    bodyGroup.add(waistPivot);

    const torso = new THREE.Mesh(makeRoundedBox(0.96, 1.06, 0.52, 0.14, 5), shirtMat);
    torso.position.y = 0.52;
    torso.castShadow = true;
    torso.receiveShadow = true;
    waistPivot.add(torso);

    const belt = new THREE.Mesh(
      makeRoundedBox(0.98, 0.11, 0.54, 0.04, 3),
      new THREE.MeshStandardMaterial({ color: "#18181b", roughness: 0.5 })
    );
    belt.position.y = 0.07;
    waistPivot.add(belt);

    const accentColor = config.accent_color || "#ffffff";
    const accentMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.55 });
    const collar = new THREE.Mesh(makeRoundedBox(0.48, 0.12, 0.54, 0.04, 3), accentMat);
    collar.position.set(0, 1.0, 0);
    waistPivot.add(collar);

    const outfit = config.outfit || "casual";
    if (outfit === "jacket" || outfit === "vest") {
      const outerMat = new THREE.MeshStandardMaterial({
        color: outfit === "jacket" ? accentColor : "#1e293b",
        roughness: 0.58,
      });
      for (const vx of [-0.31, 0.31]) {
        const panel = new THREE.Mesh(makeRoundedBox(0.32, 1.02, 0.56, 0.08, 4), outerMat);
        panel.position.set(vx, 0.52, 0);
        panel.castShadow = true;
        waistPivot.add(panel);
      }
      if (outfit === "vest") {
        const btnMat = new THREE.MeshStandardMaterial({ color: "#fbbf24", roughness: 0.3, metalness: 0.6 });
        for (const by of [0.34, 0.54, 0.74]) {
          const btn = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), btnMat);
          btn.position.set(0, by, 0.28);
          waistPivot.add(btn);
        }
      }
    } else if (outfit === "hoodie") {
      const kanga = new THREE.Mesh(makeRoundedBox(0.62, 0.34, 0.08, 0.03, 3), accentMat);
      kanga.position.set(0, 0.3, 0.25);
      const hood = new THREE.Mesh(makeRoundedBox(0.76, 0.32, 0.36, 0.12, 4), shirtMat);
      hood.position.set(0, 0.96, -0.26);
      waistPivot.add(kanga, hood);
    } else if (outfit === "uniform") {
      const tieMat = new THREE.MeshStandardMaterial({ color: accentColor === "#ffffff" ? "#dc2626" : accentColor, roughness: 0.5 });
      if (config.gender === "female") {
        const bowL = new THREE.Mesh(makeRoundedBox(0.18, 0.12, 0.06, 0.03, 3), tieMat);
        bowL.position.set(-0.09, 0.9, 0.28);
        bowL.rotation.z = 0.22;
        const bowR = new THREE.Mesh(makeRoundedBox(0.18, 0.12, 0.06, 0.03, 3), tieMat);
        bowR.position.set(0.09, 0.9, 0.28);
        bowR.rotation.z = -0.22;
        const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.62, 0.52, 12), pantsMat);
        skirt.position.set(0, -0.14, 0);
        waistPivot.add(bowL, bowR, skirt);
      } else {
        const tie = new THREE.Mesh(makeRoundedBox(0.14, 0.56, 0.06, 0.02, 3), tieMat);
        tie.position.set(0, 0.66, 0.27);
        waistPivot.add(tie);
      }
    } else if (outfit === "dress") {
      const dressHem = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.66, 0.62, 14), shirtMat);
      dressHem.position.set(0, -0.18, 0);
      dressHem.castShadow = true;
      const sash = new THREE.Mesh(makeRoundedBox(0.99, 0.14, 0.56, 0.04, 3), accentMat);
      sash.position.set(0, 0.14, 0);
      waistPivot.add(dressHem, sash);
    } else if (outfit === "apron") {
      const apronFront = new THREE.Mesh(makeRoundedBox(0.76, 0.88, 0.07, 0.03, 3), accentMat);
      apronFront.position.set(0, 0.42, 0.26);
      const apronSkirt = new THREE.Mesh(makeRoundedBox(0.78, 0.36, 0.07, 0.03, 3), accentMat);
      apronSkirt.position.set(0, -0.12, 0.25);
      waistPivot.add(apronFront, apronSkirt);
    } else {
      const outfitVariant = Math.floor(idSeed * 3);
      if (outfitVariant === 1) {
        const stripe = new THREE.Mesh(makeRoundedBox(0.98, 0.18, 0.54, 0.05, 3), accentMat);
        stripe.position.set(0, 0.62, 0);
        waistPivot.add(stripe);
      } else {
        const pocket = new THREE.Mesh(
          makeRoundedBox(0.22, 0.22, 0.05, 0.02, 3),
          new THREE.MeshStandardMaterial({ color: "#e2e8f0", roughness: 0.6 })
        );
        pocket.position.set(0.24, 0.68, 0.26);
        waistPivot.add(pocket);
      }
    }

    // 3D Character Accessories (Backpack, Scarf, Authority Badge)
    if (config.accessory === "backpack") {
      const packMat = new THREE.MeshStandardMaterial({ color: accentColor === "#ffffff" ? "#d97706" : accentColor, roughness: 0.65 });
      const pack = new THREE.Mesh(makeRoundedBox(0.72, 0.8, 0.34, 0.1, 4), packMat);
      pack.position.set(0, 0.55, -0.38);
      pack.castShadow = true;
      waistPivot.add(pack);
      for (const sx of [-0.34, 0.34]) {
        const strap = new THREE.Mesh(makeRoundedBox(0.11, 0.96, 0.58, 0.03, 3), packMat);
        strap.position.set(sx, 0.54, -0.01);
        waistPivot.add(strap);
      }
    } else if (config.accessory === "scarf") {
      const scarfMat = new THREE.MeshStandardMaterial({ color: accentColor === "#ffffff" ? "#e11d48" : accentColor, roughness: 0.78 });
      const ring = new THREE.Mesh(makeRoundedBox(0.64, 0.18, 0.6, 0.07, 4), scarfMat);
      ring.position.set(0, 1.03, 0);
      const tail = new THREE.Mesh(makeRoundedBox(0.18, 0.48, 0.08, 0.03, 3), scarfMat);
      tail.position.set(0.22, 0.75, 0.28);
      waistPivot.add(ring, tail);
    } else if (config.accessory === "badge") {
      const badge = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.09, 0.04, 8),
        new THREE.MeshStandardMaterial({ color: "#facc15", roughness: 0.25, metalness: 0.8 })
      );
      badge.rotation.x = Math.PI / 2;
      badge.position.set(-0.24, 0.72, 0.28);
      waistPivot.add(badge);
    }

    // Smooth Rounded Articulated Arms
    function makeArticulatedArm(xOffset) {
      const shoulder = new THREE.Group();
      shoulder.position.set(xOffset, 0.95, 0);
      const sleeve = new THREE.Mesh(makeRoundedBox(0.33, 0.44, 0.35, 0.11, 4), shirtMat);
      sleeve.position.y = -0.19;
      sleeve.castShadow = true;
      shoulder.add(sleeve);

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.38, 0);
      shoulder.add(elbow);

      const forearm = new THREE.Mesh(makeRoundedBox(0.28, 0.38, 0.3, 0.1, 4), skinMat);
      forearm.position.y = -0.18;
      forearm.castShadow = true;
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), skinMat);
      hand.position.y = -0.4;
      hand.castShadow = true;
      elbow.add(forearm, hand);
      return { shoulder, elbow };
    }

    const leftArm = makeArticulatedArm(-0.65);
    const rightArm = makeArticulatedArm(0.65);
    waistPivot.add(leftArm.shoulder, rightArm.shoulder);

    // Cylindrical Neck + Smooth Rounded 3D Head + Sculpted 3D Nose!
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.2, 12), skinMat);
    neck.position.set(0, 1.07, 0);
    waistPivot.add(neck);

    const headPivot = new THREE.Group();
    headPivot.position.set(0, 1.1, 0);
    waistPivot.add(headPivot);

    const faceCanvas = document.createElement("canvas");
    faceCanvas.width = 512;
    faceCanvas.height = 512;
    const faceCtx = faceCanvas.getContext("2d");

    const faceTex = new THREE.CanvasTexture(faceCanvas);
    faceTex.encoding = THREE.sRGBEncoding;
    const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.54 });

    const headMaterials = [skinMat, skinMat, skinMat, skinMat, faceMat, skinMat];
    const headMesh = new THREE.Mesh(makeRoundedBox(0.92, 0.9, 0.88, 0.2, 6), headMaterials);
    headMesh.position.y = 0.45;
    headMesh.castShadow = true;
    headPivot.add(headMesh);

    // Sculpted 3D Nose & Rounded 3D Ears
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), skinMat);
    nose.scale.set(0.85, 1.05, 1.15);
    nose.position.set(0, 0.42, 0.45);
    headPivot.add(nose);

    for (const ex of [-0.47, 0.47]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), skinMat);
      ear.scale.set(0.55, 1.1, 0.85);
      ear.position.set(ex, 0.43, 0.02);
      headPivot.add(ear);
    }

    if (config.glasses) {
      const frameMat = new THREE.MeshStandardMaterial({ color: "#111827", roughness: 0.3 });
      for (const gx of [-0.19, 0.19]) {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.022, 8, 18), frameMat);
        rim.position.set(gx, 0.5, 0.45);
        headPivot.add(rim);
      }
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.025, 0.03), frameMat);
      bridge.position.set(0, 0.5, 0.45);
      headPivot.add(bridge);
    }

    // Sculpted Rounded Hairstyles
    const style = config.hair_style || "short";
    if (style !== "none") {
      const topHair = new THREE.Mesh(makeRoundedBox(0.98, 0.26, 0.94, 0.11, 5), hairMat);
      topHair.position.set(0, 0.92, 0);
      topHair.castShadow = true;
      const backHair = new THREE.Mesh(makeRoundedBox(0.95, 0.65, 0.24, 0.09, 4), hairMat);
      backHair.position.set(0, 0.57, -0.4);
      headPivot.add(topHair, backHair);

      if (style === "spiky") {
        for (let i = -1; i <= 1; i++) {
          const spike = new THREE.Mesh(makeRoundedBox(0.25, 0.26, 0.26, 0.08, 4), hairMat);
          spike.position.set(i * 0.27, 1.07, 0.12);
          spike.rotation.z = -i * 0.22;
          headPivot.add(spike);
        }
      } else if (style === "long") {
        const lS = new THREE.Mesh(makeRoundedBox(0.2, 0.95, 0.72, 0.08, 4), hairMat);
        lS.position.set(-0.47, 0.33, -0.06);
        const rS = new THREE.Mesh(makeRoundedBox(0.2, 0.95, 0.72, 0.08, 4), hairMat);
        rS.position.set(0.47, 0.33, -0.06);
        const bL = new THREE.Mesh(makeRoundedBox(0.95, 1.05, 0.24, 0.09, 4), hairMat);
        bL.position.set(0, 0.23, -0.42);
        headPivot.add(lS, rS, bL);
      } else if (style === "ponytail") {
        const tail = new THREE.Mesh(makeRoundedBox(0.32, 0.72, 0.32, 0.12, 4), hairMat);
        tail.position.set(0, 0.52, -0.6);
        tail.rotation.x = 0.32;
        headPivot.add(tail);
      } else if (style === "curly") {
        for (const [cx, cy, cz] of [[-0.35, 0.95, 0.18], [0.35, 0.95, 0.18], [0, 1.08, 0], [-0.45, 0.72, 0], [0.45, 0.72, 0]]) {
          const puff = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), hairMat);
          puff.position.set(cx, cy, cz);
          headPivot.add(puff);
        }
      } else if (style === "cap") {
        const capColors = ["#e63946", "#2563eb", "#ca8a04", "#059669"];
        const capMat = new THREE.MeshStandardMaterial({ color: capColors[Math.floor(idSeed * capColors.length)], roughness: 0.5 });
        const crown = new THREE.Mesh(makeRoundedBox(1.0, 0.28, 0.98, 0.12, 4), capMat);
        crown.position.set(0, 0.96, 0);
        const brim = new THREE.Mesh(makeRoundedBox(0.92, 0.08, 0.5, 0.03, 3), capMat);
        brim.position.set(0, 0.85, 0.56);
        headPivot.add(crown, brim);
      } else if (style === "straw_hat") {
        const strawMat = new THREE.MeshStandardMaterial({ color: "#eab308", roughness: 0.85 });
        const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 1.02, 0.08, 16), strawMat);
        brim.position.set(0, 0.92, 0);
        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.54, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), strawMat);
        dome.position.set(0, 0.92, 0);
        headPivot.add(brim, dome);
      } else if (style === "bun") {
        const bun = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), hairMat);
        bun.position.set(0, 1.14, -0.15);
        headPivot.add(bun);
      } else if (style === "twin_buns") {
        for (const bx of [-0.46, 0.46]) {
          const bun = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), hairMat);
          bun.position.set(bx, 1.04, -0.05);
          headPivot.add(bun);
        }
      } else if (style === "bob") {
        const lB = new THREE.Mesh(makeRoundedBox(0.22, 0.62, 0.78, 0.08, 4), hairMat);
        lB.position.set(-0.46, 0.52, -0.04);
        const rB = new THREE.Mesh(makeRoundedBox(0.22, 0.62, 0.78, 0.08, 4), hairMat);
        rB.position.set(0.46, 0.52, -0.04);
        headPivot.add(lB, rB);
      } else if (style === "side_part") {
        const sweep = new THREE.Mesh(makeRoundedBox(0.76, 0.2, 0.34, 0.08, 4), hairMat);
        sweep.position.set(0.14, 0.98, 0.32);
        sweep.rotation.z = -0.14;
        headPivot.add(sweep);
      } else if (style === "beret") {
        const beretMat = new THREE.MeshStandardMaterial({ color: accentColor === "#ffffff" ? "#be123c" : accentColor, roughness: 0.65 });
        const beret = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.52, 0.2, 14), beretMat);
        beret.position.set(0.08, 1.02, -0.02);
        beret.rotation.z = -0.18;
        headPivot.add(beret);
      } else if (style === "bandana") {
        const bandMat = new THREE.MeshStandardMaterial({ color: accentColor === "#ffffff" ? "#dc2626" : accentColor, roughness: 0.72 });
        const band = new THREE.Mesh(makeRoundedBox(0.99, 0.16, 0.95, 0.06, 4), bandMat);
        band.position.set(0, 0.82, 0);
        headPivot.add(band);
      }
    }

    // 3D Sculpted Facial Hair (Mustache / Beard for elders, dads & distinct male characters)
    if (config.facial_hair === "mustache" || config.facial_hair === "beard") {
      const stache = new THREE.Mesh(makeRoundedBox(0.38, 0.08, 0.08, 0.03, 3), hairMat);
      stache.position.set(0, 0.32, 0.45);
      headPivot.add(stache);
    }
    if (config.facial_hair === "beard") {
      const beard = new THREE.Mesh(makeRoundedBox(0.48, 0.22, 0.14, 0.06, 3), hairMat);
      beard.position.set(0, 0.12, 0.4);
      headPivot.add(beard);
    }

    function computeBlink(t) {
      const period = 3.2 + idSeed * 1.4;
      const local = (t + idSeed * 5.0) % period;
      return local < 0.14 ? Math.sin((local / 0.14) * Math.PI) : 0;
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

        const stopPoint = act === "walk_and_stop" ? 0.52 : act === "run" ? 0.82 : 0.88;
        const mProg = smoothstep(0.0, stopPoint, progress);
        root.position.set(
          startPos[0] + dx * mProg,
          startPos[1] + dy * mProg,
          startPos[2] + dz * mProg
        );

        if (dist > 0.2 && progress < stopPoint - 0.02) {
          baseRotY = Math.atan2(dx, dz);
          isMoving = true;
        }
      } else {
        root.position.set(startPos[0], startPos[1], startPos[2]);
      }

      if (act === "step_back" || act === "startle_jump") {
        const recoilAmt = act === "step_back" ? 0.65 : 0.35;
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
      leftArm.shoulder.rotation.set(0, 0, 0);
      leftArm.elbow.rotation.set(0, 0, 0);
      rightArm.shoulder.rotation.set(0, 0, 0);
      rightArm.elbow.rotation.set(0, 0, 0);
      leftLeg.hip.rotation.set(0, 0, 0);
      leftLeg.knee.rotation.set(0, 0, 0);
      rightLeg.hip.rotation.set(0, 0, 0);
      rightLeg.knee.rotation.set(0, 0, 0);

      leftArm.shoulder.rotation.z = 0.06;
      leftArm.elbow.rotation.x = -0.18;
      rightArm.shoulder.rotation.z = -0.06;
      rightArm.elbow.rotation.x = -0.18;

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

      const breath = Math.sin(t * 2.1 + idSeed * 6) * 0.018;

      let effectiveAct = act;
      if ((act === "walk" || act === "walk_and_stop" || act === "talking_walk" || act === "run") && state.move_to && !isMoving) {
        effectiveAct = state.speaking ? "talk" : "idle";
      }

      // Exact Speech Window Detection (syncs gesture & lips strictly to the character's spoken line!)
      let inSpeechWindow = false;
      if (state.speaking) {
        if (state.speech_window && state.speech_window.length === 2) {
          inSpeechWindow = progress >= state.speech_window[0] && progress <= state.speech_window[1];
        } else {
          inSpeechWindow = progress > 0.12 && progress < 0.84;
        }
      }

      if (effectiveAct === "walk" || effectiveAct === "walk_and_stop" || effectiveAct === "talking_walk") {
        const phase = t * 6.4;
        const s = Math.sin(phase);
        const c = Math.cos(phase);
        leftLeg.hip.rotation.x = s * 0.46;
        leftLeg.knee.rotation.x = Math.max(0, -c) * 0.45;
        rightLeg.hip.rotation.x = -s * 0.46;
        rightLeg.knee.rotation.x = Math.max(0, c) * 0.45;
        leftArm.shoulder.rotation.x = -s * 0.34;
        leftArm.elbow.rotation.x = -0.22 - Math.max(0, -s) * 0.2;
        rightArm.shoulder.rotation.x = s * 0.34;
        rightArm.elbow.rotation.x = -0.22 - Math.max(0, s) * 0.2;
        waistPivot.rotation.y = s * 0.07;
        bodyGroup.position.y = Math.abs(c) * 0.05;
        headPivot.rotation.y = gazeYaw * 0.65;
        headPivot.rotation.x = gazePitch * 0.5;
      } else if (effectiveAct === "run") {
        const phase = t * 11.5;
        const s = Math.sin(phase);
        const c = Math.cos(phase);
        leftLeg.hip.rotation.x = s * 0.88;
        leftLeg.knee.rotation.x = 0.15 + Math.max(0, -c) * 0.85;
        rightLeg.hip.rotation.x = -s * 0.88;
        rightLeg.knee.rotation.x = 0.15 + Math.max(0, c) * 0.85;
        leftArm.shoulder.rotation.x = -s * 0.85;
        leftArm.elbow.rotation.x = -0.82;
        rightArm.shoulder.rotation.x = s * 0.85;
        rightArm.elbow.rotation.x = -0.82;
        waistPivot.rotation.x = 0.2;
        waistPivot.rotation.y = s * 0.12;
        bodyGroup.position.y = Math.abs(c) * 0.12;
        headPivot.rotation.x = -0.1;
      } else if (effectiveAct === "talk") {
        const gLift = inSpeechWindow ? 0.65 + 0.35 * Math.sin(t * 3.8) : gestureWindow(t, 0.6, 2.8);
        waistPivot.rotation.y = gazeYaw * 0.32;
        rightArm.shoulder.rotation.x = -0.52 * gLift;
        rightArm.shoulder.rotation.z = -0.08 - 0.1 * gLift;
        rightArm.elbow.rotation.x = -0.18 - 0.68 * gLift;
        headPivot.rotation.y = gazeYaw * 0.78;
        headPivot.rotation.x = gazePitch * 0.65 + Math.sin(t * 4.5) * 0.03 * gLift;
        bodyGroup.position.y = breath;
      } else if (effectiveAct === "warn") {
        const lift = inSpeechWindow ? 0.85 : gestureWindow(t, 0.2, 3.6);
        waistPivot.rotation.x = 0.08 * lift;
        waistPivot.rotation.y = gazeYaw * 0.35;
        rightArm.shoulder.rotation.x = -1.02 * lift;
        rightArm.shoulder.rotation.z = -0.14;
        rightArm.elbow.rotation.x = -0.72 * lift - 0.18;
        headPivot.rotation.y = gazeYaw * 0.82;
        headPivot.rotation.x = gazePitch * 0.65;
        bodyGroup.position.y = breath;
      } else if (effectiveAct === "startle_jump" || effectiveAct === "step_back") {
        const tense = smoothstep(reactAt, Math.min(1, reactAt + 0.24), progress);
        const flinchDip = gestureWindow(progress, reactAt, Math.min(1, reactAt + 0.26)) * -0.08;
        bodyGroup.position.y = flinchDip;
        waistPivot.rotation.x = -0.1 * tense;
        waistPivot.rotation.y = gazeYaw * 0.3;
        leftLeg.hip.rotation.x = -0.14 * tense;
        leftLeg.knee.rotation.x = 0.26 * tense;
        rightLeg.hip.rotation.x = 0.1 * tense;
        rightLeg.knee.rotation.x = 0.22 * tense;
        leftArm.shoulder.rotation.x = -0.82 * tense;
        leftArm.elbow.rotation.x = -0.88 * tense - 0.18;
        rightArm.shoulder.rotation.x = -0.88 * tense;
        rightArm.elbow.rotation.x = -0.92 * tense - 0.18;
        headPivot.rotation.y = gazeYaw * 0.82;
        headPivot.rotation.x = gazePitch * 0.7;
      } else if (effectiveAct === "sit") {
        bodyGroup.position.y = -0.42;
        leftLeg.hip.rotation.x = -1.45;
        leftLeg.knee.rotation.x = 1.45;
        rightLeg.hip.rotation.x = -1.45;
        rightLeg.knee.rotation.x = 1.45;
        leftArm.shoulder.rotation.x = -0.42;
        leftArm.elbow.rotation.x = -0.62;
        rightArm.shoulder.rotation.x = -0.42;
        rightArm.elbow.rotation.x = -0.62;
        headPivot.rotation.y = gazeYaw * 0.8;
        headPivot.rotation.x = gazePitch * 0.6;
      } else if (effectiveAct === "kneel") {
        const down = smoothstep(0.0, 0.32, progress);
        bodyGroup.position.y = -0.44 * down;
        leftLeg.hip.rotation.x = -1.1 * down;
        leftLeg.knee.rotation.x = 1.65 * down;
        rightLeg.hip.rotation.x = -0.35 * down;
        rightLeg.knee.rotation.x = 1.55 * down;
        waistPivot.rotation.x = 0.2 * down;
        leftArm.shoulder.rotation.x = -0.55 * down;
        leftArm.elbow.rotation.x = -0.65 * down;
        rightArm.shoulder.rotation.x = -0.55 * down;
        rightArm.elbow.rotation.x = -0.65 * down;
        headPivot.rotation.y = gazeYaw * 0.8;
        headPivot.rotation.x = gazePitch * 0.6 + 0.1;
      } else if (effectiveAct === "knock_door") {
        const knockActive = t < 1.8 ? 1 : 0;
        const knockTap = knockActive ? Math.max(0, Math.sin(t * 14.0)) * 0.25 : 0;
        const raise = smoothstep(0.0, 0.25, t) * (t < 2.2 ? 1 : 1 - smoothstep(2.2, 2.8, t));
        waistPivot.rotation.x = 0.1 * raise;
        rightArm.shoulder.rotation.x = -1.35 * raise + knockTap;
        rightArm.elbow.rotation.x = -1.05 * raise - 0.18;
        headPivot.rotation.y = gazeYaw * 0.75;
      } else if (effectiveAct === "crouch_hide") {
        const crouch = smoothstep(0.0, 0.3, progress);
        bodyGroup.position.y = -0.34 * crouch;
        waistPivot.rotation.x = 0.32 * crouch;
        leftLeg.hip.rotation.x = -0.82 * crouch;
        leftLeg.knee.rotation.x = 1.42 * crouch;
        rightLeg.hip.rotation.x = -0.82 * crouch;
        rightLeg.knee.rotation.x = 1.42 * crouch;
        leftArm.shoulder.rotation.x = -0.65 * crouch;
        leftArm.elbow.rotation.x = -0.85 * crouch;
        rightArm.shoulder.rotation.x = -0.65 * crouch;
        rightArm.elbow.rotation.x = -0.85 * crouch;
        const glance = gestureWindow(t, 1.5, 4.5) * 0.45;
        headPivot.rotation.y = gazeYaw * 0.6 + glance;
        headPivot.rotation.x = -0.2 * crouch;
      } else if (effectiveAct === "inspect" || effectiveAct === "peek") {
        const lean = smoothstep(0.05, 0.35, progress);
        waistPivot.rotation.x = 0.34 * lean;
        bodyGroup.position.y = -0.1 * lean;
        leftLeg.hip.rotation.x = -0.25 * lean;
        leftLeg.knee.rotation.x = 0.45 * lean;
        rightLeg.hip.rotation.x = -0.25 * lean;
        rightLeg.knee.rotation.x = 0.45 * lean;
        rightArm.shoulder.rotation.x = -0.95 * lean;
        rightArm.elbow.rotation.x = -0.55 * lean;
        headPivot.rotation.x = 0.18 * lean;
        headPivot.rotation.y = gazeYaw * 0.75;
      } else if (effectiveAct === "look_up") {
        const tilt = smoothstep(0.08, 0.48, progress) * -0.74;
        headPivot.rotation.x = tilt;
        waistPivot.rotation.x = tilt * 0.22;
        bodyGroup.position.y = breath;
      } else if (effectiveAct === "point_up") {
        const raise = smoothstep(0.08, 0.38, progress);
        headPivot.rotation.x = -0.55 * raise;
        headPivot.rotation.y = gazeYaw * 0.5;
        rightArm.shoulder.rotation.x = -2.35 * raise;
        rightArm.shoulder.rotation.z = -0.12;
        rightArm.elbow.rotation.x = -0.12;
        bodyGroup.position.y = breath;
      } else if (effectiveAct === "cover_mouth") {
        const flinch = smoothstep(0.0, 0.22, progress);
        leftArm.shoulder.rotation.x = -1.58 * flinch;
        leftArm.shoulder.rotation.z = -0.38 * flinch;
        leftArm.elbow.rotation.x = -1.32 * flinch;
        rightArm.shoulder.rotation.x = -1.58 * flinch;
        rightArm.shoulder.rotation.z = 0.38 * flinch;
        rightArm.elbow.rotation.x = -1.32 * flinch;
        headPivot.rotation.y = gazeYaw * 0.7;
        bodyGroup.position.y = breath;
      } else if (effectiveAct === "wave" || effectiveAct === "celebrate") {
        const waveWin = gestureWindow(t, 0.3, 2.8);
        rightArm.shoulder.rotation.x = -2.15 * waveWin;
        rightArm.shoulder.rotation.z = -0.28 * waveWin + Math.sin(t * 8.0) * 0.22 * waveWin;
        rightArm.elbow.rotation.x = -0.35 * waveWin - 0.18;
        headPivot.rotation.y = gazeYaw * 0.78;
        bodyGroup.position.y = breath;
      } else if (effectiveAct === "shiver") {
        waistPivot.rotation.x = 0.12;
        leftArm.shoulder.rotation.x = -0.95;
        leftArm.shoulder.rotation.z = -0.38;
        leftArm.elbow.rotation.x = -1.1;
        rightArm.shoulder.rotation.x = -0.95;
        rightArm.shoulder.rotation.z = 0.38;
        rightArm.elbow.rotation.x = -1.1;
        headPivot.rotation.y = gazeYaw * 0.75;
        headPivot.rotation.x = gazePitch * 0.6;
        bodyGroup.position.x = Math.sin(t * 24.0) * 0.012;
      } else if (effectiveAct === "head_turn") {
        const lookSide = gestureWindow(t, 0.8, 3.6) * 0.52;
        headPivot.rotation.y = gazeYaw * 0.65 + lookSide;
        waistPivot.rotation.y = gazeYaw * 0.25 + lookSide * 0.25;
        bodyGroup.position.y = breath;
      } else {
        bodyGroup.position.y = breath;
        waistPivot.rotation.y = gazeYaw * 0.28;
        headPivot.rotation.y = gazeYaw * 0.78;
        headPivot.rotation.x = gazePitch * 0.65;
      }

      const activeExpr = resolveActiveExpression(state, progress);
      let talkOpen = 0;
      if (inSpeechWindow) {
        talkOpen = clamp(
          0.38 + 0.34 * Math.sin(t * 16.0 + idSeed * 8) + 0.24 * Math.cos(t * 10.3),
          0,
          0.92
        );
        // Natural Filipino conversational head cadence while speaking (subtle syllable nod & tilt)
        headPivot.rotation.x += Math.sin(t * 5.4 + idSeed * 4) * 0.048;
        headPivot.rotation.z += Math.sin(t * 2.9 + idSeed * 6) * 0.032;
      } else if (!isMoving && state.look_at && state.look_at !== "sky" && state.look_at !== "prop") {
        // Subtle attentive listener micro-nod so listening characters feel alive & engaged
        headPivot.rotation.x += Math.sin(t * 1.8 + idSeed * 5) * 0.024;
      }

      let pupilX = clamp(gazeYaw * 1.1, -1, 1);
      let pupilY = clamp(gazePitch * 1.2, -1, 1);
      if (effectiveAct === "look_up" || effectiveAct === "point_up") {
        pupilY = -0.8;
      }

      const reactIntensity = state.start_expression
        ? smoothstep(reactAt, Math.min(1, reactAt + 0.25), progress)
        : smoothstep(0.0, 0.25, progress);

      drawLiveFace(faceCtx, config.skin_color || "#f1c27d", irisColor, {
        expr: activeExpr,
        t,
        blink: computeBlink(t),
        pupilX,
        pupilY,
        talkOpen,
        intensity: reactIntensity,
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
          root.position.y + (2.18 + bodyGroup.position.y) * scale,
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
