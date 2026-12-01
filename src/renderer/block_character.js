// Intelligent, Grounded 3D Character Acting Engine
// Principles: Purposeful anticipation -> single clear human gesture -> calm active stillness.
// Listeners hold attentive eye contact; mouths only move during actual spoken dialogue.

(function (global) {
  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / Math.max(0.0001, edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  // Smooth bell curve (0 -> 1 -> 0) between t0 and t1 for finite, non-looping gestures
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

  function drawLiveFace(ctx, skinColor, irisColor, params) {
    const W = 256;
    const H = 256;
    const { expr, t, blink, pupilX, pupilY, talkOpen, intensity } = params;

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = skinColor;
    ctx.fillRect(0, 0, W, H);

    // Subtle nose shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.07)";
    ctx.beginPath();
    ctx.roundRect(119, 126, 18, 14, 6);
    ctx.fill();

    if (expr === "happy" || expr === "laugh") {
      ctx.fillStyle = "rgba(255, 100, 105, 0.22)";
      ctx.beginPath();
      ctx.ellipse(58, 152, 20, 12, 0, 0, Math.PI * 2);
      ctx.ellipse(198, 152, 20, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (expr === "scared" || expr === "panic") {
      const grad = ctx.createLinearGradient(0, 0, 0, 88);
      grad.addColorStop(0, "rgba(15, 23, 42, 0.28)");
      grad.addColorStop(1, "rgba(15, 23, 42, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, 88);
    }

    const px = clamp(pupilX, -1, 1) * 8.5;
    const py = clamp(pupilY, -1, 1) * 6.5;
    // Very subtle eye tension only when panicked (no exaggerated buzzing)
    const jitterX = expr === "panic" ? Math.sin(t * 28) * 1.0 : 0;

    ctx.strokeStyle = "#18181b";
    ctx.fillStyle = "#18181b";
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    const leftX = 80;
    const rightX = 176;
    const eyeY = 112;

    if (blink > 0.82 && expr !== "shocked" && expr !== "panic") {
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(leftX - 21, eyeY + 3);
      ctx.quadraticCurveTo(leftX, eyeY + 10, leftX + 21, eyeY + 3);
      ctx.moveTo(rightX - 21, eyeY + 3);
      ctx.quadraticCurveTo(rightX, eyeY + 10, rightX + 21, eyeY + 3);
      ctx.stroke();
    } else if (expr === "happy" || expr === "laugh") {
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.arc(leftX, eyeY + 6, 21, Math.PI * 1.14, Math.PI * 1.86);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rightX, eyeY + 6, 21, Math.PI * 1.14, Math.PI * 1.86);
      ctx.stroke();
    } else if (expr === "shocked" || expr === "panic" || expr === "scared") {
      const radiusY = expr === "panic" ? 30 : 27;
      const radiusX = 25;
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#18181b";
      ctx.lineWidth = 6.5;
      for (const ex of [leftX, rightX]) {
        ctx.beginPath();
        ctx.ellipse(ex, eyeY, radiusX, radiusY * (1 - blink * 0.4), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      const pSize = expr === "panic" ? 7.0 : 8.5;
      for (const ex of [leftX, rightX]) {
        ctx.fillStyle = irisColor;
        ctx.beginPath();
        ctx.arc(ex + px + jitterX, eyeY + py, pSize + 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#09090b";
        ctx.beginPath();
        ctx.arc(ex + px + jitterX, eyeY + py, pSize, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(ex + px + jitterX + 3, eyeY + py - 3, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (expr === "suspicious") {
      for (const ex of [leftX, rightX]) {
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = "#18181b";
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.roundRect(ex - 24, eyeY - 7, 48, 21, 8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = irisColor;
        ctx.beginPath();
        ctx.arc(ex + px, eyeY + 3.5, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#09090b";
        ctx.beginPath();
        ctx.arc(ex + px, eyeY + 3.5, 6.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      const openScale = clamp(1 - blink, 0.15, 1);
      for (let i = 0; i < 2; i++) {
        const ex = i === 0 ? leftX : rightX;
        const curiousBoost = expr === "curious" && i === 1 ? 3 : 0;
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = "#18181b";
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.ellipse(ex, eyeY, 21, (22 + curiousBoost) * openScale, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = irisColor;
        ctx.beginPath();
        ctx.arc(ex + px, eyeY + py * openScale, 12.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#09090b";
        ctx.beginPath();
        ctx.arc(ex + px, eyeY + py * openScale, 7.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(ex + px + 3.8, eyeY + py * openScale - 4.5, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Eyebrows (clean, expressive, no jittery oscillation)
    ctx.strokeStyle = "#18181b";
    ctx.lineWidth = 9.5;

    if (expr === "shocked") {
      const lift = 5 + intensity * 6;
      ctx.beginPath();
      ctx.arc(leftX, 77 - lift, 23, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rightX, 77 - lift, 23, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    } else if (expr === "scared" || expr === "panic" || expr === "whisper") {
      ctx.beginPath();
      ctx.moveTo(54, 82);
      ctx.quadraticCurveTo(80, 76, 105, 64);
      ctx.moveTo(202, 82);
      ctx.quadraticCurveTo(176, 76, 151, 64);
      ctx.stroke();
    } else if (expr === "angry") {
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(54, 73);
      ctx.lineTo(106, 94);
      ctx.moveTo(202, 73);
      ctx.lineTo(150, 94);
      ctx.stroke();
    } else if (expr === "suspicious") {
      ctx.beginPath();
      ctx.moveTo(54, 91);
      ctx.lineTo(106, 95);
      ctx.moveTo(150, 88);
      ctx.quadraticCurveTo(176, 75, 202, 85);
      ctx.stroke();
    } else if (expr === "curious") {
      ctx.beginPath();
      ctx.moveTo(55, 84);
      ctx.lineTo(104, 85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rightX, 74, 24, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    } else {
      const talkLift = talkOpen * 4;
      ctx.beginPath();
      ctx.moveTo(56, 80 - talkLift);
      ctx.quadraticCurveTo(leftX, 75 - talkLift, 104, 80 - talkLift);
      ctx.moveTo(152, 80 - talkLift);
      ctx.quadraticCurveTo(rightX, 75 - talkLift, 200, 80 - talkLift);
      ctx.stroke();
    }

    // Mouth: only moves when `talkOpen > 0.08`, otherwise holds clean natural expression
    if (talkOpen > 0.08) {
      const openH = 8 + talkOpen * 22;
      const openW = 36 + (1 - talkOpen * 0.3) * 16;
      ctx.fillStyle = "#27131a";
      ctx.strokeStyle = "#18181b";
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.roundRect(128 - openW / 2, 173 - openH * 0.3, openW, openH, 12);
      ctx.fill();
      ctx.stroke();

      if (openH > 16) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(128 - openW * 0.34, 175 - openH * 0.3, openW * 0.68, 6);
      }
    } else if (expr === "laugh" || expr === "happy") {
      ctx.lineWidth = 8.5;
      ctx.beginPath();
      ctx.arc(128, 155, 29, 0.16 * Math.PI, 0.84 * Math.PI);
      ctx.stroke();
    } else if (expr === "shocked" || expr === "panic") {
      const rx = expr === "panic" ? 22 : 18;
      const ry = (expr === "panic" ? 25 : 20) * clamp(0.6 + intensity * 0.4, 0.6, 1.0);
      ctx.fillStyle = "#27131a";
      ctx.strokeStyle = "#18181b";
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.ellipse(128, 180, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (expr === "scared") {
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(98, 182);
      ctx.quadraticCurveTo(128, 170, 158, 182);
      ctx.stroke();
    } else if (expr === "suspicious" || expr === "angry") {
      ctx.lineWidth = 8.5;
      ctx.beginPath();
      ctx.moveTo(98, 178);
      ctx.lineTo(158, 175);
      ctx.stroke();
    } else if (expr === "curious" || expr === "whisper") {
      ctx.fillStyle = "#18181b";
      ctx.beginPath();
      ctx.arc(128, 177, 8, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Calm natural closed mouth
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(128, 158, 24, 0.22 * Math.PI, 0.78 * Math.PI);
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

    const skinMat = new THREE.MeshStandardMaterial({ color: config.skin_color || "#f1c27d", roughness: 0.62 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: config.shirt_color || "#3a86ff", roughness: 0.52 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: config.pants_color || "#2b2d42", roughness: 0.68 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: "#18181b", roughness: 0.78 });
    const soleMat = new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.6 });
    const hairMat = new THREE.MeshStandardMaterial({ color: config.hair_color || "#1d1d1f", roughness: 0.74 });

    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.65, 24),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    root.add(shadow);

    function makeArticulatedLeg(xOffset) {
      const hip = new THREE.Group();
      hip.position.set(xOffset, 0.96, 0);
      const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.44), pantsMat);
      thigh.position.y = -0.21;
      thigh.castShadow = true;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.set(0, -0.42, 0);
      hip.add(knee);

      const shin = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.42, 0.42), pantsMat);
      shin.position.y = -0.21;
      shin.castShadow = true;
      knee.add(shin);

      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.14, 0.54), shoeMat);
      shoe.position.set(0, -0.45, 0.05);
      shoe.castShadow = true;
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.05, 0.56), soleMat);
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

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.96, 1.05, 0.52), shirtMat);
    torso.position.y = 0.52;
    torso.castShadow = true;
    torso.receiveShadow = true;
    waistPivot.add(torso);

    const belt = new THREE.Mesh(
      new THREE.BoxGeometry(0.98, 0.1, 0.54),
      new THREE.MeshStandardMaterial({ color: "#18181b", roughness: 0.5 })
    );
    belt.position.y = 0.06;
    waistPivot.add(belt);

    const accentMat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.55 });
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.12, 0.55), accentMat);
    collar.position.set(0, 1.0, 0);
    waistPivot.add(collar);

    const outfitVariant = Math.floor(idSeed * 3);
    if (outfitVariant === 0) {
      const vestMat = new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.65 });
      for (const vx of [-0.32, 0.32]) {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.02, 0.55), vestMat);
        panel.position.set(vx, 0.52, 0);
        waistPivot.add(panel);
      }
    } else if (outfitVariant === 1) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.18, 0.54), accentMat);
      stripe.position.set(0, 0.62, 0);
      waistPivot.add(stripe);
    } else {
      const pocket = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.22, 0.04),
        new THREE.MeshStandardMaterial({ color: "#e2e8f0", roughness: 0.6 })
      );
      pocket.position.set(0.24, 0.68, 0.27);
      waistPivot.add(pocket);
    }

    function makeArticulatedArm(xOffset) {
      const shoulder = new THREE.Group();
      shoulder.position.set(xOffset, 0.96, 0);
      const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.42, 0.36), shirtMat);
      sleeve.position.y = -0.19;
      sleeve.castShadow = true;
      shoulder.add(sleeve);

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.38, 0);
      shoulder.add(elbow);

      const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.36, 0.31), skinMat);
      forearm.position.y = -0.18;
      forearm.castShadow = true;
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.16, 0.33), skinMat);
      hand.position.y = -0.4;
      hand.castShadow = true;
      elbow.add(forearm, hand);
      return { shoulder, elbow };
    }

    const leftArm = makeArticulatedArm(-0.66);
    const rightArm = makeArticulatedArm(0.66);
    waistPivot.add(leftArm.shoulder, rightArm.shoulder);

    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.36), skinMat);
    neck.position.set(0, 1.06, 0);
    waistPivot.add(neck);

    const headPivot = new THREE.Group();
    headPivot.position.set(0, 1.08, 0);
    waistPivot.add(headPivot);

    const faceCanvas = document.createElement("canvas");
    faceCanvas.width = 256;
    faceCanvas.height = 256;
    const faceCtx = faceCanvas.getContext("2d");

    const faceTex = new THREE.CanvasTexture(faceCanvas);
    faceTex.encoding = THREE.sRGBEncoding;
    const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.58 });

    const headMaterials = [skinMat, skinMat, skinMat, skinMat, faceMat, skinMat];
    const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.88, 0.88), headMaterials);
    headMesh.position.y = 0.45;
    headMesh.castShadow = true;
    headPivot.add(headMesh);

    for (const ex of [-0.49, 0.49]) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.18), skinMat);
      ear.position.set(ex, 0.42, 0.02);
      headPivot.add(ear);
    }

    if (config.glasses) {
      const frameMat = new THREE.MeshStandardMaterial({ color: "#111827", roughness: 0.3 });
      for (const gx of [-0.2, 0.2]) {
        const rim = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.05), frameMat);
        rim.position.set(gx, 0.5, 0.46);
        headPivot.add(rim);
      }
    }

    const style = config.hair_style || "short";
    if (style !== "none") {
      const topHair = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.24, 0.94), hairMat);
      topHair.position.set(0, 0.93, 0);
      topHair.castShadow = true;
      const backHair = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.65, 0.2), hairMat);
      backHair.position.set(0, 0.57, -0.42);
      headPivot.add(topHair, backHair);

      if (style === "spiky") {
        for (let i = -1; i <= 1; i++) {
          const spike = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.24), hairMat);
          spike.position.set(i * 0.28, 1.08, 0.14);
          spike.rotation.z = -i * 0.22;
          headPivot.add(spike);
        }
      } else if (style === "long") {
        const lS = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.95, 0.72), hairMat);
        lS.position.set(-0.48, 0.33, -0.08);
        const rS = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.95, 0.72), hairMat);
        rS.position.set(0.48, 0.33, -0.08);
        const bL = new THREE.Mesh(new THREE.BoxGeometry(0.96, 1.05, 0.22), hairMat);
        bL.position.set(0, 0.23, -0.44);
        headPivot.add(lS, rS, bL);
      } else if (style === "ponytail") {
        const tail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.72, 0.32), hairMat);
        tail.position.set(0, 0.52, -0.62);
        tail.rotation.x = 0.32;
        headPivot.add(tail);
      } else if (style === "curly") {
        for (const [cx, cy, cz] of [[-0.36, 0.95, 0.2], [0.36, 0.95, 0.2], [0, 1.08, 0], [-0.46, 0.72, 0], [0.46, 0.72, 0]]) {
          const puff = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), hairMat);
          puff.position.set(cx, cy, cz);
          headPivot.add(puff);
        }
      } else if (style === "cap") {
        const capColors = ["#e63946", "#2563eb", "#ca8a04", "#059669"];
        const capMat = new THREE.MeshStandardMaterial({ color: capColors[Math.floor(idSeed * capColors.length)], roughness: 0.5 });
        const crown = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.28, 0.98), capMat);
        crown.position.set(0, 0.97, 0);
        const brim = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.08, 0.5), capMat);
        brim.position.set(0, 0.86, 0.58);
        headPivot.add(crown, brim);
      } else if (style === "straw_hat") {
        const strawMat = new THREE.MeshStandardMaterial({ color: "#eab308", roughness: 0.85 });
        const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 1.02, 0.08, 14), strawMat);
        brim.position.set(0, 0.92, 0);
        const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.62, 0.34, 12), strawMat);
        dome.position.set(0, 1.1, 0);
        headPivot.add(brim, dome);
      } else if (style === "bun") {
        const bun = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 0.42), hairMat);
        bun.position.set(0, 1.15, -0.15);
        headPivot.add(bun);
      }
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

        // Walk/run finishes cleanly instead of sliding endlessly; `walk_and_stop` stops halfway through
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

      // Grounded defensive step-back (0.55u once, then holds firm)
      if (act === "step_back" || act === "startle_jump") {
        const recoilAmt = act === "step_back" ? 0.65 : 0.35;
        const recoil = smoothstep(reactAt, Math.min(1, reactAt + 0.28), progress) * recoilAmt;
        root.position.x -= Math.sin(baseRotY) * recoil;
        root.position.z -= Math.cos(baseRotY) * recoil;
      }

      root.rotation.set(0, baseRotY, 0);

      // Reset joints cleanly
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

      // Natural Relaxed Arm Resting Pose (slight 10-degree elbow bend at sides)
      leftArm.shoulder.rotation.z = 0.06;
      leftArm.elbow.rotation.x = -0.18;
      rightArm.shoulder.rotation.z = -0.06;
      rightArm.elbow.rotation.x = -0.18;

      // Attentive Gaze Computation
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

      // Subtle breathing (barely perceptible chest/shoulder life: 0.018u)
      const breath = Math.sin(t * 2.1 + idSeed * 6) * 0.018;

      // Determine effective action: once movement completes, settle into calm posture!
      let effectiveAct = act;
      if ((act === "walk" || act === "walk_and_stop" || act === "talking_walk" || act === "run") && state.move_to && !isMoving) {
        effectiveAct = state.speaking ? "talk" : "idle";
      }

      // --- INTELLIGENT, RESTRAINED ACT-AND-SETTLE CHOREOGRAPHY ---
      if (effectiveAct === "walk" || effectiveAct === "walk_and_stop" || effectiveAct === "talking_walk") {
        // Grounded natural human stride (no exaggerated high-knees or heavy bouncing)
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
        // Restrained conversational acting: ONE modest waist-level hand gesture for ~2.2s, then rests calmly!
        const gBeat1 = gestureWindow(t, 0.5, 2.8);
        const gBeat2 = gestureWindow(t, 4.2, 6.2);
        const handLift = Math.max(gBeat1, gBeat2 * 0.8);

        waistPivot.rotation.y = gazeYaw * 0.32;
        rightArm.shoulder.rotation.x = -0.52 * handLift;
        rightArm.shoulder.rotation.z = -0.08 - 0.1 * handLift;
        rightArm.elbow.rotation.x = -0.18 - 0.68 * handLift;

        // Subtle natural nod only during active gesture window
        headPivot.rotation.y = gazeYaw * 0.78;
        headPivot.rotation.x = gazePitch * 0.65 + Math.sin(t * 4.5) * 0.035 * handLift;
        bodyGroup.position.y = breath;
      } else if (effectiveAct === "warn") {
        // Serious, grounded warning: leans slightly forward, raises ONE hand to chest/shoulder height, holds steady!
        const lift = gestureWindow(t, 0.2, 3.8);
        waistPivot.rotation.x = 0.08 * lift;
        waistPivot.rotation.y = gazeYaw * 0.35;

        rightArm.shoulder.rotation.x = -1.05 * lift;
        rightArm.shoulder.rotation.z = -0.14;
        rightArm.elbow.rotation.x = -0.75 * lift - 0.18;

        headPivot.rotation.y = gazeYaw * 0.82;
        headPivot.rotation.x = gazePitch * 0.65;
        bodyGroup.position.y = breath;
      } else if (effectiveAct === "startle_jump" || effectiveAct === "step_back") {
        // Realistic human startle/recoil (NO cartoon mid-air jumping!): quick 0.28s flinch, then tense still hold!
        const tense = smoothstep(reactAt, Math.min(1, reactAt + 0.24), progress);
        const flinchDip = gestureWindow(progress, reactAt, Math.min(1, reactAt + 0.26)) * -0.08;

        bodyGroup.position.y = flinchDip;
        waistPivot.rotation.x = -0.1 * tense;
        waistPivot.rotation.y = gazeYaw * 0.3;

        leftLeg.hip.rotation.x = -0.14 * tense;
        leftLeg.knee.rotation.x = 0.26 * tense;
        rightLeg.hip.rotation.x = 0.1 * tense;
        rightLeg.knee.rotation.x = 0.22 * tense;

        // Hands come up modestly in front of chest defensively and HOLD steady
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
        // Knocks 3 times cleanly in the first 1.8 seconds, then waits anxiously!
        const knockActive = t < 1.8 ? 1 : 0;
        const knockTap = knockActive ? Math.max(0, Math.sin(t * 14.0)) * 0.25 : 0;
        const raise = smoothstep(0.0, 0.25, t) * (t < 2.2 ? 1 : 1 - smoothstep(2.2, 2.8, t));
        waistPivot.rotation.x = 0.1 * raise;
        rightArm.shoulder.rotation.x = -1.35 * raise + knockTap;
        rightArm.elbow.rotation.x = -1.05 * raise - 0.18;
        headPivot.rotation.y = gazeYaw * 0.75;
      } else if (effectiveAct === "crouch_hide") {
        // Settles smoothly into low cover and holds still, making one slow cautious glance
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
        // Smooth deliberate lean in to examine object, then holds steady focus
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
        // Deliberate, steady upward gaze (no bobbing)
        const tilt = smoothstep(0.08, 0.48, progress) * -0.74;
        headPivot.rotation.x = tilt;
        waistPivot.rotation.x = tilt * 0.22;
        bodyGroup.position.y = breath;
      } else if (effectiveAct === "point_up") {
        // Deliberate single-arm point held steady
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
        // Warm, grounded 2-second friendly wave, then relaxes arm down cleanly!
        const waveWin = gestureWindow(t, 0.3, 2.8);
        rightArm.shoulder.rotation.x = -2.15 * waveWin;
        rightArm.shoulder.rotation.z = -0.28 * waveWin + Math.sin(t * 8.0) * 0.22 * waveWin;
        rightArm.elbow.rotation.x = -0.35 * waveWin - 0.18;
        headPivot.rotation.y = gazeYaw * 0.78;
        bodyGroup.position.y = breath;
      } else if (effectiveAct === "shiver") {
        // Restrained tense posture: arms crossed protectively close to chest, minimal subtle tension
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
        // ONE deliberate cautious look to the side (1.0s..3.5s), then settles forward—no pendulum oscillation!
        const lookSide = gestureWindow(t, 0.8, 3.6) * 0.52;
        headPivot.rotation.y = gazeYaw * 0.65 + lookSide;
        waistPivot.rotation.y = gazeYaw * 0.25 + lookSide * 0.25;
        bodyGroup.position.y = breath;
      } else {
        // Calm, attentive listener / grounded idle stance
        bodyGroup.position.y = breath;
        waistPivot.rotation.y = gazeYaw * 0.28;
        headPivot.rotation.y = gazeYaw * 0.78;
        headPivot.rotation.x = gazePitch * 0.65;
      }

      // Live Face Update: Mouth ONLY moves when character explicitly has `speaking: true`
      // AND within natural spoken phrasing windows (pausing briefly between sentences!)
      const activeExpr = resolveActiveExpression(state, progress);
      let talkOpen = 0;
      if (state.speaking && progress > 0.08 && progress < 0.86) {
        const phraseGate = Math.sin(t * 2.2 + idSeed) > -0.35 ? 1 : 0;
        talkOpen =
          phraseGate *
          clamp(
            0.38 + 0.32 * Math.sin(t * 15.0 + idSeed * 8) + 0.22 * Math.cos(t * 9.7),
            0,
            0.9
          );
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
          root.position.y + (2.15 + bodyGroup.position.y) * scale,
          root.position.z
        );
      },
    };
  }

  global.createBlockCharacter = createBlockCharacter;
})(window);
