// Multi-Camera Sub-Cut Film Editor & Cinema Camera Rig
// Automatically cuts every ~2.8-3.3s within scenes (Establishing -> Speaker/Prop -> Reaction Close-up)

(function (global) {
  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function easeInOutCubic(x) {
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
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

  function resolveSubCut(camCfg, sceneObj, progress, durationSec) {
    const dur = durationSec || 8.0;
    if (camCfg.auto_subcuts === false || dur < 4.8) {
      return {
        shot: camCfg.shot || "wide_establishing",
        subProgress: progress,
        focusCharId: camCfg.target_character || null,
        secondCharId: camCfg.secondary_character || null,
        distScale: 1.0,
        angleSide: 0,
      };
    }

    const chars = (sceneObj && sceneObj.characters) || [];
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

    // Audio-driven Shot-Reverse-Shot: if a front-facing character is actively speaking their quote after establishing beat, cut directly to them!
    if (progress >= 0.24) {
      const liveSpeakerIdx = chars.findIndex(
        (c) =>
          c.speaking &&
          c.speech_window &&
          c.speech_window.length === 2 &&
          progress >= c.speech_window[0] - 0.015 &&
          progress <= c.speech_window[1] + 0.02 &&
          isCharacterFrontViable(c)
      );
      if (liveSpeakerIdx >= 0) {
        const sp = chars[liveSpeakerIdx];
        const w0 = sp.speech_window[0];
        const w1 = Math.max(w0 + 0.05, sp.speech_window[1]);
        return {
          shot: "mcu_character",
          subProgress: clamp((progress - w0) / (w1 - w0), 0, 1),
          focusCharId: sp.id,
          secondCharId: null,
          distScale: 0.6,
          angleSide: liveSpeakerIdx % 2 === 0 ? 0.22 : -0.22,
        };
      }
    }

    // 3 crisp cinema beats per ~9s scene (~3.0s per shot!)
    if (progress < 0.34) {
      // Beat 1: Scene's establishing / two-shot geography
      return {
        shot: camCfg.shot || "wide_establishing",
        subProgress: progress / 0.34,
        focusCharId: camCfg.target_character || leadId,
        secondCharId: camCfg.secondary_character || null,
        distScale: 1.0,
        angleSide: 0,
      };
    } else if (progress < 0.68) {
      // Beat 2: Speaker / Primary Front-3/4 MCU, Clue OTS, or Action Track
      const subP = (progress - 0.34) / 0.34;
      if (frontSpeaker) {
        return {
          shot: "mcu_character",
          subProgress: subP,
          focusCharId: frontSpeaker.id,
          secondCharId: null,
          distScale: 0.62,
          angleSide: 0.22,
        };
      }
      if (frontLead && camCfg.shot === "two_shot_interaction") {
        return {
          shot: "mcu_character",
          subProgress: subP,
          focusCharId: frontLead.id,
          secondCharId: null,
          distScale: 0.62,
          angleSide: 0.22,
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
      const subP = (progress - 0.68) / 0.32;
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

    const rawDist = (camCfg.distance || 15.0) * sub.distScale;
    const rawHeight = camCfg.height || 6.6;
    const dist = isIndoor ? Math.min(rawDist, 10.0) : rawDist;
    const height = isIndoor ? Math.min(rawHeight, 4.7) : rawHeight;
    const shot = sub.shot;

    const focusChar = sub.focusCharId && charactersMap[sub.focusCharId];
    const charFacingYaw = focusChar && focusChar.getFacingYaw ? focusChar.getFacingYaw() : 0;

    const pos = new THREE.Vector3();
    const lookAt = target.clone();
    let fov = isIndoor ? 50 : 47;
    let isCloseup = false;

    if (shot === "mcu_character") {
      // Classic Hollywood 180-degree rule Front-3/4 Medium Close-Up
      const mcuDist = clamp(dist, 4.3, 5.6);
      fov = 44;
      isCloseup = true;
      const baseYaw = Math.abs(charFacingYaw) > 0.28 ? charFacingYaw * 0.58 : charFacingYaw + sub.angleSide;
      const yaw = clamp(baseYaw, -0.92, 0.92) + (e - 0.5) * 0.07;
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
      const arc = -0.12 + e * 0.24;
      const curDist = dist * (1.02 - 0.06 * e);
      pos.set(
        target.x + Math.sin(arc) * curDist,
        height * 0.85,
        target.z + Math.cos(arc) * curDist
      );
      lookAt.y -= 0.12;
    } else if (shot === "push_in") {
      const curDist = clamp(dist * (1.1 - 0.22 * eOut), 4.8, 22);
      pos.set(
        target.x + sub.angleSide * 3.0 + 0.4 * (1 - eOut),
        Math.min(height * 0.88, target.y + 1.4),
        target.z + curDist
      );
    } else if (shot === "pull_out") {
      const curDist = dist * (0.78 + 0.34 * e);
      pos.set(target.x - 0.5 * e, height * (0.88 + 0.18 * e), target.z + curDist);
    } else if (shot === "orbit") {
      const maxArc = isIndoor ? 0.22 : 0.32;
      const angle = -maxArc + e * (maxArc * 2);
      pos.set(target.x + Math.sin(angle) * dist, height, target.z + Math.cos(angle) * dist);
    } else if (shot === "over_shoulder") {
      const curDist = clamp(dist * (0.94 - 0.12 * e), 4.5, 11.0);
      pos.set(target.x + 2.0, target.y + 1.1, target.z + curDist);
      lookAt.set(
        target.x - 0.5,
        target.y + 0.45 + e * (isIndoor ? 0.35 : 0.85),
        target.z - (isIndoor ? 6.0 : 12.0)
      );
    } else if (shot === "closeup_reaction") {
      const curDist = clamp(dist * (1.05 - 0.16 * eOut), 3.7, 5.1);
      fov = 43;
      isCloseup = true;
      const baseYaw = Math.abs(charFacingYaw) > 0.28 ? charFacingYaw * 0.56 : charFacingYaw + sub.angleSide;
      const yaw = clamp(baseYaw, -0.88, 0.88) + (e - 0.5) * 0.05;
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

    if (isIndoor) {
      pos.x = clamp(pos.x, -6.4, 6.4);
      pos.y = clamp(pos.y, 1.3, 6.0);
      pos.z = clamp(pos.z, -2.5, 9.2);
    }

    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }

    const rawShake = camCfg.shake || 0.0;
    const impactDecay = rawShake > 0 ? Math.exp(-t * 5.2) : 0.0;
    const shakeX = rawShake * impactDecay * Math.sin(t * 38.0) * 0.18;
    const shakeY = rawShake * impactDecay * Math.cos(t * 43.0) * 0.18;

    camera.up.set(0, 1, 0);
    camera.position.set(pos.x + shakeX, pos.y + shakeY, pos.z);
    camera.lookAt(lookAt);

    return { isCloseup };
  }

  global.updateCamera = updateCamera;
})(window);
