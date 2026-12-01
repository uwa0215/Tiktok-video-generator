// Composed, Purposeful Cinema Camera Rig
// Steady dolly/tripod motion with brief decaying impact shake only on shock beats.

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

  function updateCamera(camera, camCfg, charactersMap, t, progress, isIndoor) {
    const p = clamp(progress, 0, 1);
    const e = easeInOutCubic(p);
    const eOut = easeOutCubic(p);

    let target = new THREE.Vector3(
      (camCfg.target && camCfg.target[0]) || 0,
      (camCfg.target && camCfg.target[1]) || 2.15,
      (camCfg.target && camCfg.target[2]) || 0
    );

    if (camCfg.target_character && charactersMap[camCfg.target_character]) {
      target = charactersMap[camCfg.target_character].getFocusPoint();
    }

    if (
      camCfg.secondary_character &&
      charactersMap[camCfg.secondary_character] &&
      camCfg.target_character &&
      charactersMap[camCfg.target_character]
    ) {
      const p1 = charactersMap[camCfg.target_character].getFocusPoint();
      const p2 = charactersMap[camCfg.secondary_character].getFocusPoint();
      target = p1.clone().lerp(p2, 0.48);
    }

    const rawDist = camCfg.distance || 15.5;
    const rawHeight = camCfg.height || 6.8;
    const dist = isIndoor ? Math.min(rawDist, 10.2) : rawDist;
    const height = isIndoor ? Math.min(rawHeight, 4.8) : rawHeight;
    const shot = camCfg.shot || "wide_establishing";

    const pos = new THREE.Vector3();
    const lookAt = target.clone();
    let fov = isIndoor ? 50 : 47;

    if (shot === "wide_establishing") {
      // Composed, steady establishing glide
      const zStart = target.z + dist * (isIndoor ? 0.9 : 1.08);
      const zEnd = target.z + dist * (isIndoor ? 0.78 : 0.84);
      pos.set(
        target.x - 0.8 + e * 1.6,
        height * (1.04 - 0.08 * e),
        zStart + (zEnd - zStart) * e
      );
      lookAt.y += isIndoor ? 0.25 : 0.9;
    } else if (shot === "two_shot_interaction") {
      // Calm, subtle conversational dolly (keeps both speakers steadily framed)
      const arc = -0.12 + e * 0.24;
      const curDist = dist * (1.02 - 0.06 * e);
      pos.set(
        target.x + Math.sin(arc) * curDist,
        height * 0.85,
        target.z + Math.cos(arc) * curDist
      );
      lookAt.y -= 0.12;
    } else if (shot === "push_in") {
      const curDist = dist * (1.12 - 0.26 * eOut);
      pos.set(target.x + 0.5 * (1 - eOut), height * (0.98 - 0.08 * eOut), target.z + curDist);
    } else if (shot === "pull_out") {
      const curDist = dist * (0.78 + 0.34 * e);
      pos.set(target.x - 0.5 * e, height * (0.88 + 0.18 * e), target.z + curDist);
    } else if (shot === "orbit") {
      const maxArc = isIndoor ? 0.22 : 0.32;
      const angle = -maxArc + e * (maxArc * 2);
      pos.set(
        target.x + Math.sin(angle) * dist,
        height,
        target.z + Math.cos(angle) * dist
      );
    } else if (shot === "over_shoulder") {
      const curDist = Math.max(4.4, dist * (0.94 - 0.12 * e));
      pos.set(target.x + 2.1, target.y + 1.15, target.z + curDist);
      lookAt.set(
        target.x - 0.5,
        target.y + 0.5 + e * (isIndoor ? 0.4 : 0.9),
        target.z - (isIndoor ? 6.0 : 12.0)
      );
    } else if (shot === "closeup_reaction") {
      // Restrained, intense cinema push-in on face without disorienting wobble
      const curDist = Math.max(3.8, dist * (1.08 - 0.2 * eOut));
      fov = 45;
      pos.set(target.x, target.y + 0.16, target.z + curDist);
      lookAt.set(target.x, target.y + 0.08, target.z);
    } else if (shot === "low_angle_sky") {
      pos.set(target.x + 1.6 - e * 0.8, 1.4, target.z + dist * 0.72);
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
      pos.set(target.x + 3.6 - e * 1.2, height * 0.84, target.z + dist * 0.78);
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

    // Brief, exponentially decaying impact jolt ONLY in the first ~0.65s of a shock beat!
    const rawShake = camCfg.shake || 0.0;
    const impactDecay = rawShake > 0 ? Math.exp(-t * 5.2) : 0.0;
    const shakeX = rawShake * impactDecay * Math.sin(t * 38.0) * 0.18;
    const shakeY = rawShake * impactDecay * Math.cos(t * 43.0) * 0.18;

    camera.up.set(0, 1, 0);
    camera.position.set(pos.x + shakeX, pos.y + shakeY, pos.z);
    camera.lookAt(lookAt);
  }

  global.updateCamera = updateCamera;
})(window);
