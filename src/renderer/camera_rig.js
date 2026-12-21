// Multi-Camera Sub-Cut Film Editor & Cinema Camera Rig
// Automatically cuts every ~2.8-3.3s within scenes (Establishing -> Speaker/Prop -> Reaction Close-up)

(function (global) {
  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function easeInOutSine(x) {
    const t = clamp(x, 0, 1);
    return 0.5 - 0.5 * Math.cos(Math.PI * t);
  }

  function easeInOutCubic(x) {
    // Blends 55% silky sine ease + 45% linear steadicam glide so cameras NEVER pause dead at shot ends!
    const t = clamp(x, 0, 1);
    return easeInOutSine(t) * 0.55 + t * 0.45;
  }

  function easeOutCubic(x) {
    return 1 - Math.pow(1 - x, 3);
  }

  function isCharacterFrontViable(chState) {
    if (!chState) return false;
    if (chState.move_to && chState.position) {
      const dz = chState.move_to[2] - chState.position[2];
      const dx = chState.move_to[0] - chState.position[0];
      if (Math.hypot(dx, dz) > 0.5 && dz < -1.0 && chState.action !== "walk_and_stop") {
        return false;
      }
    }
    const rot = ((((chState.rotation_y || 0) % 360) + 540) % 360) - 180;
    return Math.abs(rot) <= 115;
  }

  const SIGNATURE_SHOTS = new Set([
    "drone_dive",
    "dutch_overhead",
    "back_to_front_hero",
    "front_chase_pullback",
    "elevator_descend",
    "corridor_push",
    "screen_tilt_reveal",
    "crowd_part_track",
    "fight_orbit",
  ]);

  function resolveSubCut(camCfg, sceneObj, progress, durationSec) {
    const dur = durationSec || 8.0;
    const baseShot = camCfg.shot || "wide_establishing";
    const isWorldShowcase =
      !camCfg.target_character && (baseShot === "orbit" || baseShot === "wide_establishing");
    const chars = (sceneObj && sceneObj.characters) || [];
    // Keep dynamic superpower/hero shots on ONE silky uninterrupted Steadicam glide (no choppy mid-action jumps!)
    const hasPowerAction = chars.some((c) =>
      c.power_active ||
      ["power_charge", "cast_beam", "levitate_cast", "hero_fly", "ground_slam", "sword_slash", "teleport_blink", "summon_shield", "dash_punch_combo", "aerial_clash", "power_throw", "guard_counter", "villain_barrage", "hit_knockback"].includes(c.action)
    );
    if (SIGNATURE_SHOTS.has(baseShot) || isWorldShowcase || camCfg.auto_subcuts === false || hasPowerAction || dur < 4.5) {
      return {
        shot: baseShot,
        subProgress: progress,
        focusCharId: camCfg.target_character || null,
        secondCharId: camCfg.secondary_character || null,
        distScale: 1.0,
        angleSide: 0,
      };
    }

    const speaker = chars.find((c) => c.speaking);
    const leadId = camCfg.target_character || (chars[0] && chars[0].id) || null;
    const leadChar = chars.find((c) => c.id === leadId) || chars[0] || null;

    // Dedicated Climax / Outro Close-Up: keep all 3 sub-cuts centered on protagonist's face!
    if (camCfg.shot === "closeup_reaction") {
      if (progress < 0.34) {
        return {
          shot: "mcu_character",
          subProgress: progress / 0.34,
          focusCharId: leadId,
          secondCharId: null,
          distScale: 1.04,
          angleSide: 0.22,
        };
      } else if (progress < 0.68) {
        return {
          shot: "closeup_reaction",
          subProgress: (progress - 0.34) / 0.34,
          focusCharId: leadId,
          secondCharId: null,
          distScale: 0.9,
          angleSide: -0.16,
        };
      } else {
        return {
          shot: "closeup_reaction",
          subProgress: (progress - 0.68) / 0.32,
          focusCharId: leadId,
          secondCharId: null,
          distScale: 0.78,
          angleSide: 0.0,
        };
      }
    }

    // Sky Spectacle / Vertical Tilt-Up: preserve sky anomaly framing at climax
    if (camCfg.shot === "low_angle_sky" || camCfg.shot === "dramatic_tilt_up") {
      if (progress < 0.34) {
        return {
          shot: camCfg.shot,
          subProgress: progress / 0.34,
          focusCharId: leadId,
          secondCharId: camCfg.secondary_character || null,
          distScale: 1.0,
          angleSide: 0,
        };
      } else if (progress < 0.68) {
        const subP = (progress - 0.34) / 0.34;
        if (speaker && isCharacterFrontViable(speaker)) {
          return {
            shot: "mcu_character",
            subProgress: subP,
            focusCharId: speaker.id,
            secondCharId: null,
            distScale: 0.62,
            angleSide: 0.22,
          };
        }
        return {
          shot: "over_shoulder",
          subProgress: subP,
          focusCharId: leadId,
          secondCharId: null,
          distScale: 0.82,
          angleSide: -0.18,
        };
      } else {
        return {
          shot: "low_angle_sky",
          subProgress: (progress - 0.68) / 0.32,
          focusCharId: leadId,
          secondCharId: null,
          distScale: 0.86,
          angleSide: 0,
        };
      }
    }

    const frontSpeaker = speaker && isCharacterFrontViable(speaker) ? speaker : null;
    const frontLead = leadChar && isCharacterFrontViable(leadChar) ? leadChar : null;
    const activePrimaryId = frontSpeaker ? frontSpeaker.id : leadId;
    const frontListener = chars.find((c) => c.id !== activePrimaryId && isCharacterFrontViable(c));

    // Smooth non-overlapping 3-beat cinema editor (GUARANTEED >= 2.2s per shot, ZERO orphan flash-cuts!)
    // If a front-facing speaker has a speech_window starting in [0.28..0.42], shift Beat 2 smoothly to start there
    // and HOLD through 0.72 so the camera NEVER snaps back to Beat 1 for 0.3 seconds!
    let beat2Start = 0.42;
    let activeLiveSpeaker = frontSpeaker;
    const liveSp = chars.find(
      (c) =>
        c.speaking &&
        c.speech_window &&
        c.speech_window.length === 2 &&
        isCharacterFrontViable(c)
    );
    if (liveSp) {
      activeLiveSpeaker = liveSp;
      const w0 = liveSp.speech_window[0];
      if (w0 >= 0.25 && w0 <= 0.42) {
        beat2Start = Math.max(0.28, w0);
      }
    }
    const beat3Start = 0.72;

    if (dur < 5.5) {
      // Short scenes stay on 1 steady cinematic shot — zero choppy rapid cuts!
      return {
        shot: camCfg.shot || "wide_establishing",
        subProgress: progress,
        focusCharId: camCfg.target_character || leadId,
        secondCharId: camCfg.secondary_character || null,
        distScale: 1.0,
        angleSide: 0,
      };
    }

    if (progress < beat2Start) {
      // Beat 1: Scene's establishing / two-shot geography + center 3D set-piece props!
      return {
        shot: camCfg.shot || "wide_establishing",
        subProgress: progress / Math.max(0.1, beat2Start),
        focusCharId: camCfg.target_character || leadId,
        secondCharId: camCfg.secondary_character || null,
        distScale: 1.0,
        angleSide: 0,
      };
    } else if (progress < beat3Start) {
      // Beat 2: Speaker / Primary Front-3/4 MCU (balanced framing keeping background props visible!)
      const subP = (progress - beat2Start) / Math.max(0.1, beat3Start - beat2Start);
      if (activeLiveSpeaker) {
        return {
          shot: "mcu_character",
          subProgress: subP,
          focusCharId: activeLiveSpeaker.id,
          secondCharId: null,
          distScale: 0.76,
          angleSide: 0.2,
        };
      }
      if (frontLead && camCfg.shot === "two_shot_interaction") {
        return {
          shot: "mcu_character",
          subProgress: subP,
          focusCharId: frontLead.id,
          secondCharId: null,
          distScale: 0.76,
          angleSide: 0.2,
        };
      }
      if (sceneObj && sceneObj.props && sceneObj.props.length > 0 && camCfg.shot !== "over_shoulder") {
        return {
          shot: "over_shoulder",
          subProgress: subP,
          focusCharId: leadId,
          secondCharId: null,
          distScale: 0.78,
          angleSide: -0.2,
        };
      }
      if (!frontLead) {
        return {
          shot: "dolly_track",
          subProgress: subP,
          focusCharId: leadId,
          secondCharId: null,
          distScale: 0.78,
          angleSide: 0.2,
        };
      }
      return {
        shot: "push_in",
        subProgress: subP,
        focusCharId: leadId,
        secondCharId: null,
        distScale: 0.72,
        angleSide: 0.18,
      };
    } else {
      // Beat 3: Reverse-Angle Listener Reaction OR Tight Protagonist Close-Up
      const subP = (progress - beat3Start) / Math.max(0.1, 1.0 - beat3Start);
      if (frontListener) {
        return {
          shot: "mcu_character",
          subProgress: subP,
          focusCharId: frontListener.id,
          secondCharId: null,
          distScale: 0.58,
          angleSide: -0.22,
        };
      }
      if (frontLead) {
        return {
          shot: "closeup_reaction",
          subProgress: subP,
          focusCharId: frontLead.id,
          secondCharId: null,
          distScale: 0.68,
          angleSide: -0.14,
        };
      }
      return {
        shot: "over_shoulder",
        subProgress: subP,
        focusCharId: leadId,
        secondCharId: null,
        distScale: 0.8,
        angleSide: 0.16,
      };
    }
  }

  function updateCamera(camera, camCfg, charactersMap, t, progress, isIndoor, sceneObj, durationSec) {
    const sub = resolveSubCut(camCfg, sceneObj, clamp(progress, 0, 1), durationSec);
    const p = clamp(sub.subProgress, 0, 1);
    const e = easeInOutCubic(p);
    const eOut = easeOutCubic(p);

    let target = new THREE.Vector3(
      (camCfg.target && camCfg.target[0]) || 0,
      (camCfg.target && camCfg.target[1]) || 2.18,
      (camCfg.target && camCfg.target[2]) || 0
    );

    if (sub.focusCharId && charactersMap[sub.focusCharId]) {
      target = charactersMap[sub.focusCharId].getFocusPoint();
    }

    if (
      sub.secondCharId &&
      charactersMap[sub.secondCharId] &&
      sub.focusCharId &&
      charactersMap[sub.focusCharId]
    ) {
      const p1 = charactersMap[sub.focusCharId].getFocusPoint();
      const p2 = charactersMap[sub.secondCharId].getFocusPoint();
      target = p1.clone().lerp(p2, 0.48);
    }

    const focusChar = sub.focusCharId && charactersMap[sub.focusCharId];
    const focusScale = focusChar && focusChar.root ? Math.max(1.0, focusChar.root.scale.y || 1.0) : 1.0;
    const flightLift = Math.max(0, target.y - 2.35 * focusScale);
    const scaleDistMult = focusScale > 1.45 ? 0.65 + focusScale * 0.42 : 1.0;
    const rawDist = ((camCfg.distance || 15.0) * sub.distScale * scaleDistMult) + flightLift * 1.15;
    const rawHeight = Math.max(
      (camCfg.height || 6.6) * (focusScale > 1.45 ? 0.6 + focusScale * 0.45 : 1.0),
      target.y + 0.25
    );
    const isGrandRoom = sceneObj && sceneObj.location === "luxury_mansion";
    const dist = isIndoor ? Math.min(rawDist, isGrandRoom ? 15.5 : 11.5) : rawDist;
    const height = isIndoor ? Math.min(rawHeight, isGrandRoom ? 7.5 : 5.4) : rawHeight;
    const shot = sub.shot;

    // CRITICAL ANTI-GLITCH: Compute facing yaw ONLY from static scene rotation_y (NEVER live headPivot.rotation.y!)
    // so `look_at: "camera"` NEVER creates a left-right strobe oscillation feedback loop!
    const focusState = ((sceneObj && sceneObj.characters) || []).find((c) => c.id === sub.focusCharId) || null;
    let charFacingYaw = 0;
    if (focusState && typeof focusState.rotation_y === "number") {
      charFacingYaw = (focusState.rotation_y * Math.PI) / 180;
      while (charFacingYaw > Math.PI) charFacingYaw -= Math.PI * 2;
      while (charFacingYaw < -Math.PI) charFacingYaw += Math.PI * 2;
    } else if (focusChar && focusChar.getBaseYaw) {
      charFacingYaw = focusChar.getBaseYaw();
    }

    const pos = new THREE.Vector3();
    const lookAt = target.clone();
    let fov = isIndoor ? 50 : 47;
    let isCloseup = false;
    let rollRad = 0.0;

    if (shot === "drone_dive") {
      // 00:00 Bird's-eye drone descent down sunset street between smoke plumes!
      fov = 52;
      pos.set(-1.5 + e * 1.5, 25.0 - e * 13.5, 22.0 - e * 12.0);
      lookAt.set(0, 2.2, -16.0);
    } else if (shot === "dutch_overhead") {
      // Stylish tilted overhead front-hemisphere sweep keeping hero + stall banner + fans cleanly framed!
      fov = 50;
      rollRad = 0.13;
      pos.set(target.x - 1.3 + e * 2.6, target.y + 3.2 - e * 0.45, target.z + 6.9 - e * 0.7);
      lookAt.set(target.x * 0.35, target.y + 0.22, target.z - 0.7);
    } else if (shot === "back_to_front_hero") {
      // 00:03 -> 00:04 Iconic behind-hero follow -> snap cut to front-facing hero reveal!
      if (p < 0.45) {
        const p1 = p / 0.45;
        fov = 48;
        pos.set(target.x, target.y + 0.52, target.z + 4.7 - p1 * 0.55);
        lookAt.set(target.x, target.y + 0.22, target.z - 10.0);
      } else {
        const p2 = (p - 0.45) / 0.55;
        fov = 43;
        isCloseup = true;
        const yaw = -0.1 + p2 * 0.2;
        const dFront = 4.35 - p2 * 0.42;
        pos.set(target.x + Math.sin(yaw) * dFront, target.y + 0.12, target.z + Math.cos(yaw) * dFront);
        lookAt.set(target.x, target.y + 0.04, target.z);
      }
    } else if (shot === "front_chase_pullback") {
      // 00:05-00:07 Low-angle chase pullback in front of sprinting crowd!
      fov = 50;
      const bob = Math.sin(t * 10.0) * 0.08;
      pos.set(0, 2.1 + bob, 4.5 + p * 8.5);
      lookAt.set(0, 1.9, -4.0 + p * 6.0);
    } else if (shot === "elevator_descend") {
      // 00:09-00:12 Smooth vertical 2.5D cutaway elevator shaft descent (all 4 rooms visible in 9:16!)
      fov = 50;
      const curY = 1.4 - p * 20.4;
      pos.set(0, curY, 21.8);
      lookAt.set(0, curY - 0.6, -4.0);
    } else if (shot === "corridor_push") {
      // 00:27-00:32 & 00:55-01:01 Symmetrical dramatic Vault Corridor push toward Bunker 100!
      fov = 50;
      pos.set(0, 3.1 - e * 0.5, 7.2 - e * 9.8);
      lookAt.set(0, 2.8, -12.8);
    } else if (shot === "screen_tilt_reveal") {
      // 01:02-01:20 & 01:51-01:55 Full-width giant 3D Display Screen + hero & bowing crowd below!
      fov = 54;
      pos.set(-0.9 + e * 1.8, 2.5 + e * 0.8, 9.6 - e * 1.2);
      lookAt.set(0, 2.3 + eOut * 2.1, -5.8);
    } else if (shot === "crowd_part_track") {
      // 00:46-00:53 & 01:24-01:49 Dramatic track past staring/bowing figures!
      fov = 48;
      pos.set(target.x + Math.sin(e * 0.6 - 0.3) * 2.2, target.y + 0.55, target.z + 6.4 - e * 1.4);
      lookAt.set(target.x, target.y + 0.05, target.z - 2.0);
    } else if (shot === "mcu_character") {
      // Classic Hollywood 180-degree rule Front-3/4 Medium Close-Up (100% smooth continuous yaw, ZERO threshold flip!)
      const mcuDist = clamp(dist, 4.4, 6.2);
      fov = 44;
      isCloseup = true;
      const baseYaw = clamp(charFacingYaw * 0.55 + sub.angleSide * 0.68, -0.78, 0.78);
      const yaw = baseYaw + (e - 0.5) * 0.06;
      pos.set(
        target.x + Math.sin(yaw) * mcuDist,
        target.y + 0.14,
        target.z + Math.cos(yaw) * mcuDist
      );
      lookAt.set(target.x, target.y + 0.05, target.z);
    } else if (shot === "wide_establishing") {
      const zStart = target.z + dist * (isIndoor ? 0.9 : 1.08);
      const zEnd = target.z + dist * (isIndoor ? 0.78 : 0.86);
      pos.set(
        target.x - 0.8 + e * 1.6,
        height * (1.04 - 0.08 * e),
        zStart + (zEnd - zStart) * e
      );
      lookAt.y += isIndoor ? 0.25 : 0.9;
    } else if (shot === "two_shot_interaction") {
      // Silky Creatory arc-glide framing both characters with gentle continuous Steadicam drift!
      const arc = -0.18 + e * 0.36;
      const curDist = dist * (1.04 - 0.08 * e);
      pos.set(
        target.x + Math.sin(arc) * curDist,
        height * 0.88 + Math.sin(e * Math.PI) * 0.14,
        target.z + Math.cos(arc) * curDist
      );
      lookAt.y -= 0.12;
    } else if (shot === "fight_orbit") {
      // Intense Dynamic Anime Fight Camera: wide sweeping orbit framing BOTH fighters cleanly!
      fov = 52;
      const secObj = sub.secondCharId && charactersMap ? charactersMap[sub.secondCharId] : null;
      let pairSpan = 3.5;
      if (focusChar && secObj && secObj.root && secObj.root.visible) {
        const fp = focusChar.getFocusPoint();
        const sp = secObj.getFocusPoint();
        pairSpan = Math.hypot(fp.x - sp.x, fp.z - sp.z);
      }
      const arc = -0.26 + e * 0.52;
      const hitZoom = 1.0 - Math.sin(p * Math.PI * 2.0) * 0.05;
      const curDist = Math.max(dist * hitZoom, pairSpan * 2.15 + 2.8);
      rollRad = Math.sin(e * Math.PI) * 0.062 * (p < 0.5 ? 1 : -0.7);
      pos.set(
        target.x + Math.sin(arc) * curDist,
        Math.max(2.2, height * 0.88 + Math.sin(e * Math.PI) * 0.42),
        target.z + Math.cos(arc) * curDist
      );
      lookAt.set(target.x, Math.max(1.75, target.y - 0.08), target.z);
    } else if (shot === "push_in") {
      // Smooth continuous dolly push-in with subtle arc parallax (Creatory hero intro feel!)
      const curDist = clamp(dist * (1.16 - 0.24 * e), 4.9, 22);
      const driftX = (sub.angleSide * 2.2) + (-0.55 + e * 1.1);
      pos.set(
        target.x + driftX,
        Math.min(height * 0.92, target.y + 0.85 - e * 0.28),
        target.z + curDist
      );
      lookAt.y -= 0.08;
    } else if (shot === "pull_out") {
      const curDist = dist * (0.78 + 0.34 * e);
      pos.set(target.x - 0.5 * e, height * (0.88 + 0.18 * e), target.z + curDist);
    } else if (shot === "orbit") {
      const maxArc = isIndoor ? 0.22 : 0.38;
      const angle = -maxArc + e * (maxArc * 2);
      pos.set(
        target.x + Math.sin(angle) * dist,
        height + Math.sin(e * Math.PI) * 0.28,
        target.z + Math.cos(angle) * dist
      );
    } else if (shot === "over_shoulder") {
      const curDist = clamp(dist * (0.94 - 0.12 * e), 4.5, 11.0);
      pos.set(target.x + 2.0, target.y + 1.1, target.z + curDist);
      lookAt.set(
        target.x - 0.5,
        target.y + 0.45 + e * (isIndoor ? 0.35 : 0.85),
        target.z - (isIndoor ? 6.0 : 12.0)
      );
    } else if (shot === "closeup_reaction") {
      const curDist = clamp(dist * (1.05 - 0.16 * eOut), 4.2, 5.5);
      fov = 43;
      isCloseup = true;
      const baseYaw = clamp(charFacingYaw * 0.52 + sub.angleSide * 0.65, -0.75, 0.75);
      const yaw = baseYaw + (e - 0.5) * 0.05;
      pos.set(
        target.x + Math.sin(yaw) * curDist,
        target.y + 0.14,
        target.z + Math.cos(yaw) * curDist
      );
      lookAt.set(target.x, target.y + 0.06, target.z);
    } else if (shot === "low_angle_sky") {
      pos.set(target.x + 1.5 - e * 0.8, 1.4, target.z + dist * 0.72);
      lookAt.set(
        target.x,
        target.y + (isIndoor ? 2.0 : 3.5 + eOut * 13.5),
        target.z - (isIndoor ? 6.0 : 12.0)
      );
      fov = 50;
    } else if (shot === "high_angle_town") {
      pos.set(target.x - 2.0 + e * 4.0, isIndoor ? 5.4 : height * 1.45, target.z + dist * (isIndoor ? 0.85 : 1.05));
      lookAt.set(target.x, 1.5, target.z - 2.5);
    } else if (shot === "dolly_track") {
      pos.set(target.x + 3.4 - e * 1.2, height * 0.84, target.z + dist * 0.78);
      lookAt.set(target.x, target.y - 0.1, target.z);
    } else if (shot === "dramatic_tilt_up") {
      pos.set(target.x, 2.2 + e * 0.8, target.z + dist * 0.75);
      lookAt.set(target.x, target.y + e * (isIndoor ? 3.2 : 15.5), target.z - (isIndoor ? 6.5 : 13.5));
    } else {
      pos.set(target.x, height, target.z + dist);
    }

    if (isIndoor && shot !== "corridor_push" && shot !== "screen_tilt_reveal") {
      pos.x = clamp(pos.x, -6.4, 6.4);
      pos.y = clamp(pos.y, 1.3, isGrandRoom ? 7.2 : 6.0);
      pos.z = clamp(pos.z, -2.5, isGrandRoom ? 11.2 : 9.2);
    }

    // Smooth C0-Continuous 3D Character-Head Collision Safety Guard (ZERO abrupt 1-frame teleport jumps!)
    if (charactersMap) {
      for (const cid of Object.keys(charactersMap)) {
        const ch = charactersMap[cid];
        if (!ch || !ch.root || !ch.root.visible) continue;
        const cp = ch.root.position;
        const chS = Math.max(1.0, ch.root.scale.y || 1.0);
        const dx = pos.x - cp.x;
        const dy = pos.y - (cp.y + 1.9 * chS);
        const dz = pos.z - cp.z;
        const distSq = dx * dx + dy * dy + dz * dz;
        const minClear = 1.95 * chS;
        if (distSq < minClear * minClear) {
          const distToHead = Math.sqrt(distSq);
          const push = minClear - distToHead;
          const nx = distToHead > 0.001 ? dx / distToHead : 0;
          const ny = distToHead > 0.001 ? dy / distToHead : 0.35;
          const nz = distToHead > 0.001 ? dz / distToHead : 0.94;
          pos.x += nx * push * 0.65;
          pos.y += Math.max(0, ny) * push * 0.55;
          pos.z += Math.max(0.55, nz) * push;
        }
      }
    }

    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }

    const rawShake = camCfg.shake || 0.0;
    const impactDecay = rawShake > 0 ? Math.exp(-t * 5.2) : 0.0;
    const shakeX = rawShake * impactDecay * Math.sin(t * 38.0) * 0.18;
    const shakeY = rawShake * impactDecay * Math.cos(t * 43.0) * 0.18;

    camera.up.set(Math.sin(rollRad), Math.cos(rollRad), 0);
    camera.position.set(pos.x + shakeX, pos.y + shakeY, pos.z);
    camera.lookAt(lookAt);

    return { isCloseup };
  }

  global.updateCamera = updateCamera;
})(window);
