// Multi-Location Textured 3D World Builder:
// 8 Distinct Sets: main_street, town_plaza, house_interior, dark_alley,
// rooftop, control_room, underground_vault, park_bridge

(function (global) {
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // --- Procedural PBR Surface Textures ---
  function makeBrickTexture(baseHex, mortarHex, repeatX, repeatY) {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext("2d");
    ctx.fillStyle = mortarHex || "#cbd5e1";
    ctx.fillRect(0, 0, 256, 256);
    const rows = 8;
    const cols = 4;
    const rh = 256 / rows;
    const cw = 256 / cols;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (cw * 0.5);
      for (let col = -1; col <= cols; col++) {
        ctx.fillStyle = baseHex;
        ctx.fillRect(col * cw + offset + 2, r * rh + 2, cw - 4, rh - 4);
        ctx.fillStyle = (r + col) % 2 === 0 ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.07)";
        ctx.fillRect(col * cw + offset + 2, r * rh + 2, cw - 4, rh - 4);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX || 3, repeatY || 3);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function makeWoodFloorTexture() {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#78350f";
    ctx.fillRect(0, 0, 256, 256);
    const planks = 8;
    const pw = 256 / planks;
    const shades = ["#92400e", "#78350f", "#854d0e", "#713f12"];
    for (let i = 0; i < planks; i++) {
      ctx.fillStyle = shades[i % shades.length];
      ctx.fillRect(i * pw + 1, 0, pw - 2, 256);
      ctx.fillStyle = "rgba(0,0,0,0.22)";
      ctx.fillRect(i * pw, (i * 73) % 256, pw, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(5, 5);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function makeCobbleTexture() {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#475569";
    ctx.fillRect(0, 0, 256, 256);
    const shades = ["#64748b", "#94a3b8", "#52525b", "#71717a"];
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        ctx.fillStyle = shades[(x * 3 + y * 5) % shades.length];
        const ox = (y % 2) * 14;
        ctx.beginPath();
        ctx.roundRect(((x * 32 + ox) % 256) + 2, y * 32 + 2, 28, 28, 6);
        ctx.fill();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(8, 8);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function makeAsphaltTexture() {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#293241";
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      const x = (i * 73) % 256;
      const y = (i * 137) % 256;
      ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.045)" : "rgba(0,0,0,0.12)";
      ctx.fillRect(x, y, 2, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 16);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function makeSignTexture(text, bgColor, textColor) {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext("2d");
    ctx.fillStyle = bgColor || "#facc15";
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = "#18181b";
    ctx.lineWidth = 18;
    ctx.strokeRect(12, 12, 488, 232);
    ctx.fillStyle = textColor || "#111827";
    ctx.font = "900 68px Arial Black, Impact, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText((text || "BAWAL").slice(0, 14), 256, 132);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function makeScreenTexture(titleText, accentHex) {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#020617";
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = accentHex || "#38bdf8";
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, 492, 236);
    // Grid + waveform
    ctx.strokeStyle = "rgba(56, 189, 248, 0.25)";
    ctx.lineWidth = 2;
    for (let x = 40; x < 480; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, 20); ctx.lineTo(x, 236); ctx.stroke();
    }
    ctx.strokeStyle = accentHex || "#38bdf8";
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let x = 24; x < 488; x += 12) {
      const y = 155 + Math.sin(x * 0.06) * 36 * Math.cos(x * 0.02);
      if (x === 24) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.fillStyle = accentHex || "#38bdf8";
    ctx.font = "900 36px Consolas, Arial Black, sans-serif";
    ctx.fillText(titleText || "TOWN MONITOR", 32, 62);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createBlockTown(scene, townConfig) {
    const rand = mulberry32(townConfig.seed || 42);

    // Smooth Sky Gradient Dome
    const skyCanvas = document.createElement("canvas");
    skyCanvas.width = 64;
    skyCanvas.height = 256;
    const skyCtx = skyCanvas.getContext("2d");
    const skyTex = new THREE.CanvasTexture(skyCanvas);
    skyTex.encoding = THREE.sRGBEncoding;
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(175, 24, 16),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
    );
    scene.add(skyDome);

    function paintSkyGradient(topHex, midHex, botHex) {
      const g = skyCtx.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0.0, topHex);
      g.addColorStop(0.52, midHex);
      g.addColorStop(1.0, botHex);
      skyCtx.fillStyle = g;
      skyCtx.fillRect(0, 0, 64, 256);
      skyTex.needsUpdate = true;
    }

    // Core Lights
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x3f6212, 0.85);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.35);
    sunLight.position.set(22, 36, 18);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 1024;
    sunLight.shadow.mapSize.height = 1024;
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = 110;
    sunLight.shadow.camera.left = -34;
    sunLight.shadow.camera.right = 34;
    sunLight.shadow.camera.top = 34;
    sunLight.shadow.camera.bottom = -34;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    // Indoor warm fill light (enabled automatically for indoor sets)
    const indoorPointLight = new THREE.PointLight(0xffedd5, 0.0, 28, 1.4);
    indoorPointLight.position.set(0, 6.8, 1.5);
    scene.add(indoorPointLight);

    // Shared animated collections
    const windowMats = [];
    for (let i = 0; i < 4; i++) {
      windowMats.push(
        new THREE.MeshStandardMaterial({
          color: "#bae6fd",
          emissive: i % 2 === 0 ? "#fef08a" : "#fed7aa",
          emissiveIntensity: 0.0,
          roughness: 0.22,
        })
      );
    }

    const trees = [];
    const tallBuildings = [];
    const bgWalkers = [];
    const streetlights = [];
    const cars = [];
    const animatedWaters = [];
    const animatedTorchFlames = [];

    const asphaltTex = makeAsphaltTexture();
    const cobbleTex = makeCobbleTexture();
    const woodFloorTex = makeWoodFloorTexture();

    const palette =
      townConfig.palette && townConfig.palette.length
        ? townConfig.palette
        : ["#e76f51", "#2a9d8f", "#e9c46a", "#f4a261", "#457b9d", "#6d597a", "#52b788", "#ef476f"];
    const roofColors = ["#991b1b", "#1e3a8a", "#92400e", "#065f46", "#3730a3", "#334155"];

    // Resolve unique town biome per story so no two stories ever share the same town!
    const BIOMES = ["mountain_valley", "coastal_bay", "metro_city", "heritage_pueblo", "forest_barrio"];
    const resolvedBiome =
      townConfig.biome && townConfig.biome !== "auto"
        ? townConfig.biome
        : townConfig.house_style === "tiered_wealth"
        ? "metro_city"
        : BIOMES[Math.floor(rand() * BIOMES.length)];

    // Build distant 3D regional horizon backdrop (mountains, ocean + lighthouse, metro skyline, hills)
    const horizonGroup = new THREE.Group();
    scene.add(horizonGroup);
    if (resolvedBiome === "mountain_valley") {
      const mtnMat1 = new THREE.MeshStandardMaterial({ color: "#334155", roughness: 0.95 });
      const mtnMat2 = new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.95 });
      const snowMat = new THREE.MeshStandardMaterial({ color: "#f1f5f9", roughness: 0.85 });
      for (let i = 0; i < 11; i++) {
        const h = 24 + rand() * 22;
        const r = 14 + rand() * 10;
        const peak = new THREE.Group();
        const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), i % 2 === 0 ? mtnMat1 : mtnMat2);
        cone.position.y = h * 0.5 - 2;
        peak.add(cone);
        if (h > 34) {
          const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.34, h * 0.34, 7), snowMat);
          cap.position.y = h * 0.82 - 2;
          peak.add(cap);
        }
        peak.position.set((i - 5) * 18 + (rand() - 0.5) * 6, 0, -68 - rand() * 18);
        horizonGroup.add(peak);
      }
    } else if (resolvedBiome === "coastal_bay") {
      const ocean = new THREE.Mesh(
        new THREE.BoxGeometry(220, 0.5, 65),
        new THREE.MeshStandardMaterial({ color: "#0284c7", emissive: "#0369a1", emissiveIntensity: 0.22, roughness: 0.16 })
      );
      ocean.position.set(0, -0.1, -72);
      const beach = new THREE.Mesh(
        new THREE.BoxGeometry(220, 0.35, 10),
        new THREE.MeshStandardMaterial({ color: "#fde68a", roughness: 0.92 })
      );
      beach.position.set(0, -0.05, -42);
      // Distant Lighthouse
      const lh = new THREE.Group();
      const lhBody = new THREE.Mesh(
        new THREE.CylinderGeometry(1.4, 2.3, 18, 12),
        new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.6 })
      );
      lhBody.position.y = 9;
      const lhBand = new THREE.Mesh(
        new THREE.CylinderGeometry(1.75, 1.95, 4.5, 12),
        new THREE.MeshStandardMaterial({ color: "#ef4444", roughness: 0.6 })
      );
      lhBand.position.y = 10;
      const lhTop = new THREE.Mesh(
        new THREE.CylinderGeometry(1.5, 1.5, 2.2, 12),
        new THREE.MeshBasicMaterial({ color: "#fef08a" })
      );
      lhTop.position.y = 19;
      lh.add(lhBody, lhBand, lhTop);
      lh.position.set(22, 0, -56);
      horizonGroup.add(ocean, beach, lh);
      animatedWaters.push(ocean);
    } else if (resolvedBiome === "metro_city") {
      const towerMat = new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.45, metalness: 0.35 });
      for (let i = 0; i < 14; i++) {
        const th = 22 + rand() * 28;
        const tw = 7 + rand() * 5;
        const tMesh = new THREE.Mesh(new THREE.BoxGeometry(tw, th, tw), towerMat);
        tMesh.position.set((i - 6.5) * 13, th / 2, -66 - (i % 3) * 8);
        horizonGroup.add(tMesh);
      }
    } else {
      // Rolling lush hills for heritage_pueblo & forest_barrio
      const hillMat = new THREE.MeshStandardMaterial({
        color: resolvedBiome === "forest_barrio" ? "#14532d" : "#365314",
        roughness: 0.95,
      });
      for (let i = 0; i < 9; i++) {
        const hill = new THREE.Mesh(new THREE.SphereGeometry(22 + rand() * 10, 14, 10), hillMat);
        hill.scale.set(1.4, 0.65, 0.8);
        hill.position.set((i - 4) * 22, -2, -68 - (i % 2) * 10);
        horizonGroup.add(hill);
      }
    }

    // Helper: Build a detailed textured building
    function makeDetailedHouse(width, depth, stories, wallColor, faceDirX, winIdx) {
      const group = new THREE.Group();
      const floorHeight = 2.65;
      const totalH = stories * floorHeight;
      const brickTex = makeBrickTexture(wallColor, "rgba(255,255,255,0.22)", 3, stories * 2);
      const wallMat = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.72 });

      const body = new THREE.Mesh(new THREE.BoxGeometry(width, totalH, depth), wallMat);
      body.position.y = totalH / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);

      // Stone foundation plinth + floor cornices
      const trimMat = new THREE.MeshStandardMaterial({ color: "#f1f5f9", roughness: 0.65 });
      const basePlinth = new THREE.Mesh(
        new THREE.BoxGeometry(width + 0.24, 0.45, depth + 0.24),
        new THREE.MeshStandardMaterial({ color: "#64748b", roughness: 0.85 })
      );
      basePlinth.position.y = 0.22;
      group.add(basePlinth);

      for (let s = 1; s < stories; s++) {
        const trim = new THREE.Mesh(
          new THREE.BoxGeometry(width + 0.2, 0.22, depth + 0.2),
          trimMat
        );
        trim.position.y = s * floorHeight;
        group.add(trim);
      }

      const roofColor = roofColors[Math.floor(rand() * roofColors.length)];
      const roofMat = new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.62 });
      if (stories >= 5) {
        const ledge = new THREE.Mesh(new THREE.BoxGeometry(width + 0.45, 0.45, depth + 0.45), trimMat);
        ledge.position.y = totalH + 0.2;
        const crown = new THREE.Mesh(new THREE.BoxGeometry(width * 0.68, 1.35, depth * 0.68), roofMat);
        crown.position.y = totalH + 0.92;
        crown.castShadow = true;
        group.add(ledge, crown);
      } else {
        const r1 = new THREE.Mesh(new THREE.BoxGeometry(width + 0.6, 0.65, depth + 0.6), roofMat);
        r1.position.y = totalH + 0.32;
        r1.castShadow = true;
        const r2 = new THREE.Mesh(new THREE.BoxGeometry(width * 0.74, 0.62, depth * 0.74), roofMat);
        r2.position.y = totalH + 0.92;
        r2.castShadow = true;
        group.add(r1, r2);
      }

      if (faceDirX !== 0) {
        const fx = faceDirX * (width / 2 + 0.05);
        const door = new THREE.Mesh(
          new THREE.BoxGeometry(0.16, 2.0, 1.15),
          new THREE.MeshStandardMaterial({ color: "#78350f", roughness: 0.7 })
        );
        door.position.set(fx, 1.0, 0);
        group.add(door);

        const awning = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.2, 1.65), roofMat);
        awning.position.set(fx + faceDirX * 0.32, 2.12, 0);
        group.add(awning);

        const frameMat = new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.6 });
        for (let s = 0; s < stories; s++) {
          const wy = s * floorHeight + 1.48;
          for (const wz of [-depth * 0.28, depth * 0.28]) {
            if (s === 0 && Math.abs(wz) < 0.85) continue;
            const frame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.16, 1.2), frameMat);
            frame.position.set(fx, wy, wz);
            const pane = new THREE.Mesh(
              new THREE.BoxGeometry(0.18, 0.96, 1.0),
              windowMats[(winIdx + s) % windowMats.length]
            );
            pane.position.set(fx, wy, wz);
            group.add(frame, pane);
          }
        }
      }
      return group;
    }

    function makeTree() {
      const tree = new THREE.Group();
      if (resolvedBiome === "coastal_bay") {
        // Tropical curved palm tree!
        const palmTrunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.2, 0.34, 3.8, 8),
          new THREE.MeshStandardMaterial({ color: "#92400e", roughness: 0.9 })
        );
        palmTrunk.position.y = 1.9;
        palmTrunk.rotation.z = (rand() - 0.5) * 0.18;
        tree.add(palmTrunk);
        const frondMat = new THREE.MeshStandardMaterial({ color: "#16a34a", roughness: 0.78 });
        for (let f = 0; f < 6; f++) {
          const frond = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 0.55), frondMat);
          const ang = (f / 6) * Math.PI * 2;
          frond.position.set(Math.cos(ang) * 0.9, 3.75, Math.sin(ang) * 0.9);
          frond.rotation.y = -ang;
          frond.rotation.z = -0.35;
          tree.add(frond);
        }
        return tree;
      }
      if (resolvedBiome === "mountain_valley") {
        // Alpine pine / cypress tree!
        const pTrunk = new THREE.Mesh(
          new THREE.BoxGeometry(0.45, 2.0, 0.45),
          new THREE.MeshStandardMaterial({ color: "#5c2d16", roughness: 0.9 })
        );
        pTrunk.position.y = 1.0;
        const pineMat = new THREE.MeshStandardMaterial({ color: "#14532d", roughness: 0.85 });
        const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.45, 2.2, 6), pineMat);
        c1.position.y = 2.4;
        const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.05, 1.9, 6), pineMat);
        c2.position.y = 3.6;
        tree.add(pTrunk, c1, c2);
        return tree;
      }

      const trunk = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 2.3, 0.55),
        new THREE.MeshStandardMaterial({ color: "#7c2d12", roughness: 0.9 })
      );
      trunk.position.y = 1.15;
      trunk.castShadow = true;
      tree.add(trunk);

      const leafColors = ["#15803d", "#16a34a", "#22c55e", "#4d7c0f"];
      const leafMat = new THREE.MeshStandardMaterial({
        color: leafColors[Math.floor(rand() * leafColors.length)],
        roughness: 0.82,
      });
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.5, 2.3), leafMat);
      c1.position.y = 2.6;
      c1.castShadow = true;
      const c2 = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.2, 1.65), leafMat);
      c2.position.y = 3.65;
      c2.castShadow = true;
      const c3 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.8, 0.95), leafMat);
      c3.position.y = 4.4;
      tree.add(c1, c2, c3);
      return tree;
    }

    // Streetlight shared materials
    const poleMat = new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.5, metalness: 0.45 });
    const bulbMat = new THREE.MeshStandardMaterial({
      color: townConfig.streetlight_color || "#ffd98a",
      emissive: townConfig.streetlight_color || "#ffd98a",
      emissiveIntensity: 1.8,
    });
    const haloMat = new THREE.MeshBasicMaterial({
      color: townConfig.streetlight_color || "#ffd98a",
      transparent: true,
      opacity: 0.35,
    });
    const coneMat = new THREE.MeshBasicMaterial({
      color: townConfig.streetlight_color || "#ffd98a",
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    function makeStreetlamp(side, withLight) {
      const post = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.BoxGeometry(0.22, 5.4, 0.22), poleMat);
      pole.position.y = 2.7;
      pole.castShadow = true;
      post.add(pole);

      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.18, 0.18), poleMat);
      arm.position.set(-side * 0.65, 5.3, 0);
      post.add(arm);

      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.32, 0.45), bulbMat);
      bulb.position.set(-side * 1.2, 5.1, 0);
      post.add(bulb);

      const halo = new THREE.Mesh(new THREE.SphereGeometry(0.75, 12, 12), haloMat);
      halo.position.copy(bulb.position);
      post.add(halo);

      const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 2.2, 5.0, 12, 1, true), coneMat);
      cone.position.set(-side * 1.2, 2.55, 0);
      post.add(cone);

      let ptLight = null;
      if (withLight) {
        ptLight = new THREE.PointLight(townConfig.streetlight_color || "#ffd98a", 0.0, 18, 1.5);
        ptLight.position.set(-side * 1.2, 4.9, 0);
        post.add(ptLight);
      }
      streetlights.push({ post, bulb, halo, cone, ptLight });
      return post;
    }

    // =========================================================================
    // BUILD ALL 8 DISTINCT 3D STORY LOCATIONS
    // =========================================================================
    const setsMap = {};

    // -------------------------------------------------------------------------
    // SET 1: MAIN STREET (Bustling Barrio Avenue)
    // -------------------------------------------------------------------------
    const setMainStreet = new THREE.Group();
    setsMap.main_street = setMainStreet;
    scene.add(setMainStreet);
    {
      const grassColors = {
        mountain_valley: "#3f6212",
        coastal_bay: "#84cc16",
        metro_city: "#334155",
        heritage_pueblo: "#4d7c0f",
        forest_barrio: "#166534",
      };
      const grass = new THREE.Mesh(
        new THREE.BoxGeometry(150, 0.6, 150),
        new THREE.MeshStandardMaterial({ color: grassColors[resolvedBiome] || "#3f8f4e", roughness: 0.94 })
      );
      grass.position.y = -0.3;
      grass.receiveShadow = true;
      setMainStreet.add(grass);

      const roadSurfaceMat =
        resolvedBiome === "heritage_pueblo"
          ? new THREE.MeshStandardMaterial({ map: cobbleTex, roughness: 0.85 })
          : resolvedBiome === "forest_barrio"
          ? new THREE.MeshStandardMaterial({ color: "#78553a", roughness: 0.95 })
          : new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.88 });
      const road = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.08, 120), roadSurfaceMat);
      road.position.y = 0.02;
      road.receiveShadow = true;
      setMainStreet.add(road);

      const swMat = new THREE.MeshStandardMaterial({ color: "#cbd5e1", roughness: 0.82 });
      for (const side of [-1, 1]) {
        const sw = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.18, 120), swMat);
        sw.position.set(side * 6.0, 0.07, 0);
        sw.receiveShadow = true;
        setMainStreet.add(sw);
      }

      const lineMat = new THREE.MeshBasicMaterial({ color: "#f8fafc" });
      for (let z = -50; z <= 50; z += 5.0) {
        const dash = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.02, 2.2), lineMat);
        dash.position.set(0, 0.07, z);
        setMainStreet.add(dash);
      }
      for (let x = -3.2; x <= 3.2; x += 1.05) {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.025, 2.6), lineMat);
        stripe.position.set(x, 0.075, 4.5);
        setMainStreet.add(stripe);
      }

      let hIdx = 0;
      for (let z = -44; z <= 36; z += 9.5) {
        for (const side of [-1, 1]) {
          let stories = 2;
          if (townConfig.house_height_mode === "uniform") stories = 1 + Math.floor(rand() * 2);
          else if (townConfig.house_height_mode === "tiered_extreme")
            stories = hIdx % 3 === 0 ? 1 : hIdx % 3 === 1 ? 6 + Math.floor(rand() * 5) : 3 + Math.floor(rand() * 2);
          else stories = 1 + Math.floor(rand() * 3);

          const h = makeDetailedHouse(
            5.5 + rand() * 2.2,
            5.8 + rand() * 2.0,
            stories,
            palette[hIdx % palette.length],
            -side,
            hIdx++
          );
          h.position.set(side * (11.8 + rand() * 1.2), 0, z + (rand() - 0.5) * 1.0);
          setMainStreet.add(h);
          if (stories >= 5) tallBuildings.push(h);
        }
      }

      // Overhead Filipino power lines between poles
      const wireMat = new THREE.LineBasicMaterial({ color: 0x1e293b });
      for (let z = -32; z <= 24; z += 14) {
        for (const side of [-1, 1]) {
          const lp = makeStreetlamp(side, Math.abs(z) <= 16);
          lp.position.set(side * 4.85, 0.14, z);
          setMainStreet.add(lp);

          if (z < 24) {
            const pts = [];
            for (let k = 0; k <= 8; k++) {
              const f = k / 8;
              pts.push(new THREE.Vector3(side * 4.85, 5.2 - Math.sin(f * Math.PI) * 0.45, z + f * 14));
            }
            const wireGeo = new THREE.BufferGeometry().setFromPoints(pts);
            setMainStreet.add(new THREE.Line(wireGeo, wireMat));
          }
        }
      }

      for (let z = -38; z <= 32; z += 11.5) {
        for (const side of [-1, 1]) {
          const tr = makeTree();
          tr.position.set(side * 6.9, 0.14, z + side * 2.5);
          setMainStreet.add(tr);
          trees.push(tr);
        }
      }

      // Seed-randomized unique background townspeople per story!
      const crowdShirts = ["#ef4444", "#3b82f6", "#10b981", "#f59e0b", "#8b5cf6", "#ec4899", "#06b6d4", "#84cc16", "#f97316", "#14b8a6"];
      const crowdSkins = ["#f5d0a9", "#f1c27d", "#e0ac69", "#c68642", "#d9a06c"];
      const crowdHairs = ["#18181b", "#3d2314", "#475569", "#78350f", "#e5e7eb"];
      for (let i = 0; i < 8; i++) {
        const w = new THREE.Group();
        const side = i % 2 === 0 ? -1 : 1;
        const pScale = 0.82 + rand() * 0.26;
        w.scale.setScalar(pScale);
        const legM = new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? "#1e293b" : "#374151", roughness: 0.8 });
        const shirtM = new THREE.MeshStandardMaterial({ color: crowdShirts[Math.floor(rand() * crowdShirts.length)], roughness: 0.65 });
        const skinM = new THREE.MeshStandardMaterial({ color: crowdSkins[Math.floor(rand() * crowdSkins.length)], roughness: 0.65 });
        const hairM = new THREE.MeshStandardMaterial({ color: crowdHairs[Math.floor(rand() * crowdHairs.length)], roughness: 0.75 });

        const lLeg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.65, 0.28), legM);
        lLeg.position.set(-0.16, 0.35, 0);
        const rLeg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.65, 0.28), legM);
        rLeg.position.set(0.16, 0.35, 0);
        const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.8, 0.38), shirtM);
        torso.position.y = 1.08;
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.62), skinM);
        head.position.y = 1.82;
        const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.22, 0.66), hairM);
        hairTop.position.y = 2.18;
        w.add(lLeg, rLeg, torso, head, hairTop);

        const dir = rand() > 0.5 ? 1 : -1;
        if (dir < 0) w.rotation.y = Math.PI;
        w.userData = {
          side,
          baseX: side * (5.5 + rand() * 1.1),
          startZ: -34 + i * 9.5,
          speed: dir * (1.5 + rand() * 1.1),
          lLeg,
          rLeg,
        };
        setMainStreet.add(w);
        bgWalkers.push(w);
      }

      // Cars
      const carColors = ["#ef4444", "#3b82f6", "#facc15"];
      for (let i = 0; i < 3; i++) {
        const car = new THREE.Group();
        const chassis = new THREE.Mesh(
          new THREE.BoxGeometry(1.85, 0.72, 3.6),
          new THREE.MeshStandardMaterial({ color: carColors[i], roughness: 0.38 })
        );
        chassis.position.y = 0.58;
        chassis.castShadow = true;
        const cabin = new THREE.Mesh(
          new THREE.BoxGeometry(1.55, 0.68, 1.8),
          new THREE.MeshStandardMaterial({ color: "#e2e8f0", roughness: 0.22 })
        );
        cabin.position.set(0, 1.22, -0.15);
        car.add(chassis, cabin);

        const wheels = [];
        const wheelMat = new THREE.MeshStandardMaterial({ color: "#0f172a", roughness: 0.9 });
        for (const wx of [-0.95, 0.95]) {
          for (const wz of [-1.05, 1.05]) {
            const wh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.52, 0.52), wheelMat);
            wh.position.set(wx, 0.28, wz);
            car.add(wh);
            wheels.push(wh);
          }
        }
        const dir = i % 2 === 0 ? 1 : -1;
        if (dir < 0) car.rotation.y = Math.PI;
        car.userData = { laneX: dir * 2.25, zPos: -32 + i * 24, dir, speed: 5.0 + i * 0.9, chassis, wheels, lastT: 0 };
        car.position.set(car.userData.laneX, 0.06, car.userData.zPos);
        setMainStreet.add(car);
        cars.push(car);
      }
    }

    // -------------------------------------------------------------------------
    // SET 2: TOWN PLAZA (Cobblestone Square, Fountain, Banderitas & Grand Hall)
    // -------------------------------------------------------------------------
    const setPlaza = new THREE.Group();
    setPlaza.visible = false;
    setsMap.town_plaza = setPlaza;
    scene.add(setPlaza);
    {
      const cobble = new THREE.Mesh(
        new THREE.BoxGeometry(90, 0.4, 90),
        new THREE.MeshStandardMaterial({ map: cobbleTex, roughness: 0.85 })
      );
      cobble.position.y = -0.2;
      cobble.receiveShadow = true;
      setPlaza.add(cobble);

      // Seed-randomized Plaza Centerpiece (0=Stone Fountain, 1=Hero Obelisk Monument, 2=Fiesta Bandstand Gazebo)
      const plazaVariant = Math.floor(rand() * 3);
      const centerPiece = new THREE.Group();
      centerPiece.position.set(0, 0, -5.8);
      if (plazaVariant === 0) {
        const basin = new THREE.Mesh(
          new THREE.CylinderGeometry(3.4, 3.7, 0.85, 16),
          new THREE.MeshStandardMaterial({ color: "#e2e8f0", roughness: 0.6 })
        );
        basin.position.y = 0.42;
        basin.castShadow = true;
        const water = new THREE.Mesh(
          new THREE.CylinderGeometry(3.1, 3.1, 0.65, 16),
          new THREE.MeshStandardMaterial({ color: "#38bdf8", emissive: "#0284c7", emissiveIntensity: 0.25, roughness: 0.15 })
        );
        water.position.y = 0.46;
        animatedWaters.push(water);
        const pillar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.65, 0.85, 2.6, 12),
          new THREE.MeshStandardMaterial({ color: "#cbd5e1", roughness: 0.6 })
        );
        pillar.position.y = 1.3;
        const topBowl = new THREE.Mesh(
          new THREE.CylinderGeometry(1.6, 0.9, 0.45, 12),
          new THREE.MeshStandardMaterial({ color: "#f1f5f9", roughness: 0.6 })
        );
        topBowl.position.y = 2.55;
        centerPiece.add(basin, water, pillar, topBowl);
      } else if (plazaVariant === 1) {
        const plinth = new THREE.Mesh(
          new THREE.BoxGeometry(4.4, 1.2, 4.4),
          new THREE.MeshStandardMaterial({ color: "#94a3b8", roughness: 0.72 })
        );
        plinth.position.y = 0.6;
        const obelisk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.45, 1.15, 6.2, 4),
          new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.5 })
        );
        obelisk.position.y = 4.2;
        obelisk.rotation.y = Math.PI / 4;
        const star = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.65, 0),
          new THREE.MeshStandardMaterial({ color: "#facc15", emissive: "#ca8a04", emissiveIntensity: 0.4, metalness: 0.6, roughness: 0.3 })
        );
        star.position.y = 7.7;
        centerPiece.add(plinth, obelisk, star);
      } else {
        const deck = new THREE.Mesh(
          new THREE.CylinderGeometry(3.6, 3.8, 0.7, 8),
          new THREE.MeshStandardMaterial({ color: "#78350f", roughness: 0.78 })
        );
        deck.position.y = 0.35;
        centerPiece.add(deck);
        const postM = new THREE.MeshStandardMaterial({ color: "#fef3c7", roughness: 0.65 });
        for (let a = 0; a < 6; a++) {
          const ang = (a / 6) * Math.PI * 2;
          const p = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 3.6, 8), postM);
          p.position.set(Math.cos(ang) * 3.1, 2.3, Math.sin(ang) * 3.1);
          centerPiece.add(p);
        }
        const gazeboRoof = new THREE.Mesh(
          new THREE.ConeGeometry(4.2, 2.2, 8),
          new THREE.MeshStandardMaterial({ color: palette[0] || "#be123c", roughness: 0.6 })
        );
        gazeboRoof.position.y = 5.1;
        centerPiece.add(gazeboRoof);
      }
      setPlaza.add(centerPiece);

      // Park benches flanking the plaza
      const benchWood = new THREE.MeshStandardMaterial({ color: "#92400e", roughness: 0.8 });
      for (const side of [-1, 1]) {
        const bench = new THREE.Group();
        const seat = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 0.7), benchWood);
        seat.position.y = 0.55;
        const back = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.65, 0.14), benchWood);
        back.position.set(0, 0.92, -0.28);
        bench.add(seat, back);
        bench.position.set(side * 5.2, 0, -1.5);
        bench.rotation.y = -side * 0.45;
        setPlaza.add(bench);

        const tr = makeTree();
        tr.position.set(side * 8.2, 0, -4.5);
        setPlaza.add(tr);
        trees.push(tr);

        const lp = makeStreetlamp(side, false);
        lp.position.set(side * 6.8, 0, 1.5);
        setPlaza.add(lp);
      }

      // Grand Municipio / Church Hall backdrop at z = -17 (color varies per story!)
      const hallColors = ["#fef3c7", "#dbeafe", "#fce7f3", "#dcfce7", "#fed7aa"];
      const hallCol = hallColors[Math.floor(rand() * hallColors.length)];
      const hall = makeDetailedHouse(16, 7, 3, hallCol, 0, 1);
      hall.position.set(0, 0, -17.5);
      setPlaza.add(hall);
      const bellTower = new THREE.Mesh(
        new THREE.BoxGeometry(4.2, 14.5, 4.2),
        new THREE.MeshStandardMaterial({ map: makeBrickTexture("#fde68a", "#cbd5e1", 2, 5), roughness: 0.7 })
      );
      bellTower.position.set(0, 7.25, -16.8);
      setPlaza.add(bellTower);

      // Surrounding plaza shops
      for (let i = 0; i < 3; i++) {
        const leftShop = makeDetailedHouse(6.2, 6.0, 2 + (i % 2), palette[i], 1, i);
        leftShop.position.set(-14.5, 0, -12 + i * 8.5);
        const rightShop = makeDetailedHouse(6.2, 6.0, 2 + ((i + 1) % 2), palette[(i + 3) % palette.length], -1, i + 2);
        rightShop.position.set(14.5, 0, -12 + i * 8.5);
        setPlaza.add(leftShop, rightShop);
      }

      // Colorful Filipino fiesta banderitas overhead!
      const flagColors = ["#ef4444", "#facc15", "#3b82f6", "#22c55e", "#ec4899"];
      for (const zLine of [-8, -2, 4]) {
        for (let x = -9; x <= 9; x += 1.5) {
          const sag = Math.cos((x / 10) * (Math.PI / 2)) * 0.9;
          const flag = new THREE.Mesh(
            new THREE.ConeGeometry(0.32, 0.65, 3),
            new THREE.MeshBasicMaterial({ color: flagColors[Math.abs(Math.round(x * 2)) % flagColors.length] })
          );
          flag.rotation.x = Math.PI;
          flag.position.set(x, 6.8 - sag, zLine);
          setPlaza.add(flag);
        }
      }
    }

    // -------------------------------------------------------------------------
    // SET 3: HOUSE INTERIOR (3-Wall Warm Filipino Home Stage)
    // -------------------------------------------------------------------------
    const setHouseInterior = new THREE.Group();
    setHouseInterior.visible = false;
    setsMap.house_interior = setHouseInterior;
    scene.add(setHouseInterior);
    {
      const floor = new THREE.Mesh(
        new THREE.BoxGeometry(20, 0.3, 18),
        new THREE.MeshStandardMaterial({ map: woodFloorTex, roughness: 0.65 })
      );
      floor.position.set(0, -0.15, -1);
      floor.receiveShadow = true;
      setHouseInterior.add(floor);

      // Seed-randomized interior colors so each story's home feels unique!
      const homeWalls = ["#fef3c7", "#e0f2fe", "#dcfce7", "#fce7f3", "#ffedd5"];
      const homeRugs = ["#b91c1c", "#1d4ed8", "#047857", "#6d28d9", "#b45309"];
      const homeSofas = ["#0f766e", "#9f1239", "#1e40af", "#3f6212", "#7c2d12"];
      const rug = new THREE.Mesh(
        new THREE.BoxGeometry(6.8, 0.04, 4.8),
        new THREE.MeshStandardMaterial({ color: homeRugs[Math.floor(rand() * homeRugs.length)], roughness: 0.92 })
      );
      rug.position.set(0, 0.02, 0.6);
      setHouseInterior.add(rug);

      const wallMat = new THREE.MeshStandardMaterial({ color: homeWalls[Math.floor(rand() * homeWalls.length)], roughness: 0.85 });
      const woodTones = ["#78350f", "#451a03", "#1e293b", "#3f6212", "#7c2d12"];
      const wainscotMat = new THREE.MeshStandardMaterial({ color: woodTones[Math.floor(rand() * woodTones.length)], roughness: 0.75 });

      // Back wall (z = -6.8) with glowing window looking outside!
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(20, 9.5, 0.4), wallMat);
      backWall.position.set(0, 4.75, -6.8);
      backWall.receiveShadow = true;
      const backWainscot = new THREE.Mesh(new THREE.BoxGeometry(20, 2.1, 0.48), wainscotMat);
      backWainscot.position.set(0, 1.05, -6.78);
      setHouseInterior.add(backWall, backWainscot);

      // Left & Right walls
      for (const side of [-1, 1]) {
        const sWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 9.5, 18), wallMat);
        sWall.position.set(side * 9.2, 4.75, -1);
        const sWain = new THREE.Mesh(new THREE.BoxGeometry(0.48, 2.1, 18), wainscotMat);
        sWain.position.set(side * 9.18, 1.05, -1);
        setHouseInterior.add(sWall, sWain);
      }

      // Exposed wooden ceiling beams
      for (let z = -6; z <= 5; z += 3.5) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(20, 0.45, 0.45), wainscotMat);
        beam.position.set(0, 8.9, z);
        setHouseInterior.add(beam);
      }

      // Large Back Window + Curtains
      const winGlass = new THREE.Mesh(
        new THREE.BoxGeometry(4.2, 3.0, 0.12),
        new THREE.MeshBasicMaterial({ color: "#38bdf8" })
      );
      winGlass.position.set(0, 4.3, -6.55);
      winGlass.userData = { isOutdoorWindow: true };
      setHouseInterior.add(winGlass);

      const curtainColors = ["#fb7185", "#0284c7", "#d97706", "#059669", "#7c3aed"];
      const curtainMat = new THREE.MeshStandardMaterial({ color: curtainColors[Math.floor(rand() * curtainColors.length)], roughness: 0.88 });
      for (const cx of [-2.2, 2.2]) {
        const cur = new THREE.Mesh(new THREE.BoxGeometry(0.85, 3.6, 0.22), curtainMat);
        cur.position.set(cx, 4.2, -6.45);
        setHouseInterior.add(cur);
      }

      // Front Door on Left Wall + Framed Family Pictures
      const homeDoor = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 4.2, 2.2),
        new THREE.MeshStandardMaterial({ color: "#451a03", roughness: 0.7 })
      );
      homeDoor.position.set(-8.95, 2.1, 1.2);
      setHouseInterior.add(homeDoor);

      // Cozy Sofa (back-left) & Wooden Table + Lamp (back-right)
      const sofaMat = new THREE.MeshStandardMaterial({ color: homeSofas[Math.floor(rand() * homeSofas.length)], roughness: 0.82 });
      const sofaSeat = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.85, 1.7), sofaMat);
      sofaSeat.position.set(-4.6, 0.45, -4.8);
      const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.7, 0.5), sofaMat);
      sofaBack.position.set(-4.6, 1.1, -5.45);
      setHouseInterior.add(sofaSeat, sofaBack);

      const table = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.25, 1.8), wainscotMat);
      table.position.set(4.8, 0.62, -4.5);
      const tableLamp = new THREE.Mesh(
        new THREE.ConeGeometry(0.55, 0.7, 12),
        new THREE.MeshStandardMaterial({ color: "#fef08a", emissive: "#f59e0b", emissiveIntensity: 1.1 })
      );
      tableLamp.position.set(4.8, 1.75, -4.5);
      setHouseInterior.add(table, tableLamp);
    }

    // -------------------------------------------------------------------------
    // SET 4: DARK ALLEY (Atmospheric Brick Back-Alley / Eskinita)
    // -------------------------------------------------------------------------
    const setAlley = new THREE.Group();
    setAlley.visible = false;
    setsMap.dark_alley = setAlley;
    scene.add(setAlley);
    {
      const alleyFloor = new THREE.Mesh(
        new THREE.BoxGeometry(16, 0.2, 60),
        new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.55 })
      );
      alleyFloor.position.y = -0.1;
      alleyFloor.receiveShadow = true;
      setAlley.add(alleyFloor);

      // Wet reflective puddles
      const puddleMat = new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.08, metalness: 0.7 });
      for (const [px, pz] of [[-1.4, 1.5], [1.6, -3.5], [-0.5, -8.5]]) {
        const pud = new THREE.Mesh(new THREE.CircleGeometry(1.3, 16), puddleMat);
        pud.rotation.x = -Math.PI / 2;
        pud.position.set(px, 0.02, pz);
        setAlley.add(pud);
      }

      // Tall enclosing brick canyon walls (palette randomized per story!)
      const alleyPaletteA = ["#7c2d12", "#334155", "#4c1d95", "#3f6212", "#7f1d1d"];
      const alleyPaletteB = ["#475569", "#292524", "#1e3a8a", "#064e3b", "#581c87"];
      const darkBrick = makeBrickTexture(alleyPaletteB[Math.floor(rand() * alleyPaletteB.length)], "#1e293b", 6, 8);
      const warmBrick = makeBrickTexture(alleyPaletteA[Math.floor(rand() * alleyPaletteA.length)], "#292524", 6, 8);
      const leftCanyon = new THREE.Mesh(
        new THREE.BoxGeometry(3, 22, 55),
        new THREE.MeshStandardMaterial({ map: warmBrick, roughness: 0.85 })
      );
      leftCanyon.position.set(-6.8, 11, -5);
      const rightCanyon = new THREE.Mesh(
        new THREE.BoxGeometry(3, 22, 55),
        new THREE.MeshStandardMaterial({ map: darkBrick, roughness: 0.85 })
      );
      rightCanyon.position.set(6.8, 11, -5);
      setAlley.add(leftCanyon, rightCanyon);

      // Dumpsters & wooden crates for crouch/chase cover
      const dumpMat = new THREE.MeshStandardMaterial({ color: "#065f46", roughness: 0.7 });
      const dumpster = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.8, 3.2), dumpMat);
      dumpster.position.set(-3.9, 0.9, -3.5);
      dumpster.castShadow = true;
      setAlley.add(dumpster);

      const crateMat = new THREE.MeshStandardMaterial({ color: "#92400e", roughness: 0.85 });
      for (const [cx, cy, cz] of [[3.9, 0.6, -1.5], [4.1, 0.6, -3.0], [4.0, 1.7, -2.3]]) {
        const cr = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 1.2), crateMat);
        cr.position.set(cx, cy, cz);
        cr.castShadow = true;
        setAlley.add(cr);
      }

      // Overhead pipes & flickering alley lamps
      for (const z of [-12, -2, 6]) {
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 11, 8), poleMat);
        pipe.rotation.z = Math.PI / 2;
        pipe.position.set(0, 7.5, z);
        setAlley.add(pipe);
      }
      const alleyLamp = makeStreetlamp(-1, true);
      alleyLamp.position.set(-4.9, 0, -2.0);
      setAlley.add(alleyLamp);
    }

    // -------------------------------------------------------------------------
    // SET 5: ROOFTOP (Skyline Overlook High Above the Glowing Town)
    // -------------------------------------------------------------------------
    const setRooftop = new THREE.Group();
    setRooftop.visible = false;
    setsMap.rooftop = setRooftop;
    scene.add(setRooftop);
    {
      const deck = new THREE.Mesh(
        new THREE.BoxGeometry(15, 16, 15),
        new THREE.MeshStandardMaterial({ color: "#475569", roughness: 0.85 })
      );
      deck.position.set(0, -8.0, -0.5);
      deck.receiveShadow = true;
      setRooftop.add(deck);

      // Parapet low ledges around rooftop perimeter (back & sides)
      const ledgeMat = new THREE.MeshStandardMaterial({ color: "#cbd5e1", roughness: 0.7 });
      const backParapet = new THREE.Mesh(new THREE.BoxGeometry(15.2, 1.05, 0.55), ledgeMat);
      backParapet.position.set(0, 0.52, -7.8);
      const leftParapet = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.05, 15.2), ledgeMat);
      leftParapet.position.set(-7.3, 0.52, -0.5);
      const rightParapet = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.05, 15.2), ledgeMat);
      rightParapet.position.set(7.3, 0.52, -0.5);
      setRooftop.add(backParapet, leftParapet, rightParapet);

      // Rooftop AC unit & Water tank
      const acBox = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 1.5, 1.6),
        new THREE.MeshStandardMaterial({ color: "#94a3b8", roughness: 0.5, metalness: 0.3 })
      );
      acBox.position.set(-4.8, 0.75, -5.2);
      setRooftop.add(acBox);

      // Panoramic miniature town skyline down below (y = -14..0)
      for (let i = 0; i < 26; i++) {
        const bx = (i % 6 - 2.5) * 11 + (rand() - 0.5) * 3;
        const bz = -16 - Math.floor(i / 6) * 11;
        const bh = 6 + rand() * 11;
        const bldg = makeDetailedHouse(6.5, 6.5, Math.max(2, Math.round(bh / 3)), palette[i % palette.length], 1, i);
        bldg.position.set(bx, -13.5, bz);
        setRooftop.add(bldg);
      }
    }

    // -------------------------------------------------------------------------
    // SET 6: CONTROL ROOM (Secret Lab / Power & Surveillance Bunker)
    // -------------------------------------------------------------------------
    const setControl = new THREE.Group();
    setControl.visible = false;
    setsMap.control_room = setControl;
    scene.add(setControl);
    {
      const techFloor = new THREE.Mesh(
        new THREE.BoxGeometry(22, 0.3, 18),
        new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.4, metalness: 0.35 })
      );
      techFloor.position.set(0, -0.15, -1);
      techFloor.receiveShadow = true;
      setControl.add(techFloor);

      const bunkerMat = new THREE.MeshStandardMaterial({ color: "#334155", roughness: 0.72 });
      const backBunker = new THREE.Mesh(new THREE.BoxGeometry(22, 9.5, 0.5), bunkerMat);
      backBunker.position.set(0, 4.75, -6.8);
      setControl.add(backBunker);
      for (const side of [-1, 1]) {
        const sw = new THREE.Mesh(new THREE.BoxGeometry(0.5, 9.5, 18), bunkerMat);
        sw.position.set(side * 9.8, 4.75, -1);
        setControl.add(sw);
      }

      // Giant Surveillance Monitor Wall on back wall!
      const monMain = new THREE.Mesh(
        new THREE.BoxGeometry(7.2, 3.6, 0.2),
        new THREE.MeshBasicMaterial({ map: makeScreenTexture("PROJECT SAN ROQUE // LIVE", "#38bdf8") })
      );
      monMain.position.set(0, 4.6, -6.45);
      const monLeft = new THREE.Mesh(
        new THREE.BoxGeometry(3.8, 2.4, 0.2),
        new THREE.MeshBasicMaterial({ map: makeScreenTexture("AUDIO SENSOR: RED", "#ef4444") })
      );
      monLeft.position.set(-6.0, 4.4, -6.45);
      const monRight = new THREE.Mesh(
        new THREE.BoxGeometry(3.8, 2.4, 0.2),
        new THREE.MeshBasicMaterial({ map: makeScreenTexture("SECTOR 09 ACTIVE", "#22c55e") })
      );
      monRight.position.set(6.0, 4.4, -6.45);
      setControl.add(monMain, monLeft, monRight);

      // Control Console Desk with glowing buttons
      const desk = new THREE.Mesh(
        new THREE.BoxGeometry(6.4, 1.25, 1.8),
        new THREE.MeshStandardMaterial({ color: "#0f172a", roughness: 0.4, metalness: 0.5 })
      );
      desk.position.set(0, 0.62, -3.6);
      setControl.add(desk);
      const btnColors = ["#ef4444", "#22c55e", "#38bdf8", "#facc15"];
      for (let b = 0; b < 10; b++) {
        const btn = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.12, 0.32),
          new THREE.MeshBasicMaterial({ color: btnColors[b % btnColors.length] })
        );
        btn.position.set(-2.4 + b * 0.52, 1.28, -3.4);
        setControl.add(btn);
      }
    }

    // -------------------------------------------------------------------------
    // SET 7: UNDERGROUND VAULT (Ancient Stone Chamber & Golden Treasure)
    // -------------------------------------------------------------------------
    const setVault = new THREE.Group();
    setVault.visible = false;
    setsMap.underground_vault = setVault;
    scene.add(setVault);
    {
      const stoneFloor = new THREE.Mesh(
        new THREE.BoxGeometry(24, 0.4, 22),
        new THREE.MeshStandardMaterial({ map: cobbleTex, roughness: 0.82 })
      );
      stoneFloor.position.set(0, -0.2, -1);
      stoneFloor.receiveShadow = true;
      setVault.add(stoneFloor);

      const cavernMat = new THREE.MeshStandardMaterial({ color: "#292524", roughness: 0.92 });
      const backCavern = new THREE.Mesh(new THREE.BoxGeometry(24, 11, 0.8), cavernMat);
      backCavern.position.set(0, 5.5, -8.2);
      setVault.add(backCavern);

      // Stone Columns + Flickering Golden Torches
      const colMat = new THREE.MeshStandardMaterial({ color: "#57534e", roughness: 0.85 });
      for (const side of [-1, 1]) {
        for (const cz of [-5.5, -0.5, 4.0]) {
          const col = new THREE.Mesh(new THREE.BoxGeometry(1.4, 10, 1.4), colMat);
          col.position.set(side * 6.8, 5.0, cz);
          setVault.add(col);

          const flame = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.38, 0),
            new THREE.MeshBasicMaterial({ color: "#f59e0b" })
          );
          flame.position.set(side * 5.9, 3.8, cz);
          setVault.add(flame);
          animatedTorchFlames.push(flame);
        }
      }

      // Gleaming Golden Vault Door & Gold Stacks at z = -6.5
      const goldMat = new THREE.MeshStandardMaterial({
        color: "#fbbf24",
        emissive: "#d97706",
        emissiveIntensity: 0.32,
        roughness: 0.22,
        metalness: 0.75,
      });
      const vaultDoor = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 0.6, 20), goldMat);
      vaultDoor.rotation.x = Math.PI / 2;
      vaultDoor.position.set(0, 3.6, -7.5);
      setVault.add(vaultDoor);

      for (let g = 0; g < 18; g++) {
        const stack = new THREE.Mesh(
          new THREE.BoxGeometry(1.1, 0.45 + (g % 3) * 0.4, 0.7),
          goldMat
        );
        stack.position.set(((g % 6) - 2.5) * 1.65, 0.35, -5.2 - Math.floor(g / 6) * 0.9);
        stack.rotation.y = (g * 0.4) % 0.6;
        setVault.add(stack);
      }
    }

    // -------------------------------------------------------------------------
    // SET 8: PARK & RIVER BRIDGE (Flowing River, Arched Footbridge & Lanterns)
    // -------------------------------------------------------------------------
    const setPark = new THREE.Group();
    setPark.visible = false;
    setsMap.park_bridge = setPark;
    scene.add(setPark);
    {
      const parkGrass = new THREE.Mesh(
        new THREE.BoxGeometry(120, 0.6, 120),
        new THREE.MeshStandardMaterial({ color: "#2d6a4f", roughness: 0.92 })
      );
      parkGrass.position.y = -0.5;
      parkGrass.receiveShadow = true;
      setPark.add(parkGrass);

      // Shimmering River channel running left-to-right at z = -3.8
      const river = new THREE.Mesh(
        new THREE.BoxGeometry(120, 0.25, 7.5),
        new THREE.MeshStandardMaterial({
          color: "#0284c7",
          emissive: "#0369a1",
          emissiveIntensity: 0.25,
          roughness: 0.14,
          metalness: 0.4,
        })
      );
      river.position.set(0, -0.22, -3.8);
      setPark.add(river);
      animatedWaters.push(river);

      // Wooden Footbridge spanning across the river (y = 0.05 so characters stand cleanly on it!)
      const bridgeWood = new THREE.MeshStandardMaterial({ map: woodFloorTex, roughness: 0.75 });
      const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.24, 11.5), bridgeWood);
      bridgeDeck.position.set(0, -0.05, -2.5);
      bridgeDeck.receiveShadow = true;
      setPark.add(bridgeDeck);

      const railMat = new THREE.MeshStandardMaterial({ color: "#78350f", roughness: 0.8 });
      for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 11.5), railMat);
        rail.position.set(side * 2.7, 1.05, -2.5);
        setPark.add(rail);
        for (let z = -7.5; z <= 2.5; z += 2.5) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.15, 0.24), railMat);
          post.position.set(side * 2.7, 0.55, z);
          setPark.add(post);
        }
      }

      for (const [tx, tz] of [[-7.5, 2.0], [7.8, 1.5], [-8.5, -10.5], [8.5, -11.0], [-4.5, -13.0], [4.8, -13.5]]) {
        const tr = makeTree();
        tr.scale.setScalar(1.25);
        tr.position.set(tx, -0.2, tz);
        setPark.add(tr);
        trees.push(tr);
      }
      for (const side of [-1, 1]) {
        const lp = makeStreetlamp(side, false);
        lp.position.set(side * 3.8, -0.2, 2.8);
        setPark.add(lp);
      }
    }

    // -------------------------------------------------------------------------
    // SET 9: SCHOOL CLASSROOM (Filipino Classroom / Library Stage — Indoor)
    // -------------------------------------------------------------------------
    const setSchool = new THREE.Group();
    setSchool.visible = false;
    setsMap.school_classroom = setSchool;
    scene.add(setSchool);
    {
      const tileColors = ["#e2e8f0", "#fef3c7", "#dbeafe", "#d1fae5"];
      const roomWallCols = ["#ecfdf5", "#fefce8", "#eff6ff", "#fff7ed"];
      const clsFloor = new THREE.Mesh(
        new THREE.BoxGeometry(20, 0.3, 18),
        new THREE.MeshStandardMaterial({ color: tileColors[Math.floor(rand() * tileColors.length)], roughness: 0.55 })
      );
      clsFloor.position.set(0, -0.15, -1);
      clsFloor.receiveShadow = true;
      setSchool.add(clsFloor);

      const clsWallMat = new THREE.MeshStandardMaterial({ color: roomWallCols[Math.floor(rand() * roomWallCols.length)], roughness: 0.85 });
      const clsTrimMat = new THREE.MeshStandardMaterial({ color: "#14532d", roughness: 0.78 });
      const backW = new THREE.Mesh(new THREE.BoxGeometry(20, 9.5, 0.4), clsWallMat);
      backW.position.set(0, 4.75, -6.8);
      const backLower = new THREE.Mesh(new THREE.BoxGeometry(20, 1.8, 0.46), clsTrimMat);
      backLower.position.set(0, 0.9, -6.78);
      setSchool.add(backW, backLower);

      for (const side of [-1, 1]) {
        const sw = new THREE.Mesh(new THREE.BoxGeometry(0.4, 9.5, 18), clsWallMat);
        sw.position.set(side * 9.2, 4.75, -1);
        setSchool.add(sw);
      }

      // Giant Green Chalkboard on back wall
      const boardFrame = new THREE.Mesh(
        new THREE.BoxGeometry(8.6, 3.3, 0.16),
        new THREE.MeshStandardMaterial({ color: "#78350f", roughness: 0.75 })
      );
      boardFrame.position.set(0, 4.4, -6.54);
      const boardFace = new THREE.Mesh(
        new THREE.BoxGeometry(8.1, 2.9, 0.2),
        new THREE.MeshBasicMaterial({ map: makeSignTexture("BABALA • PATAKARAN", "#14532d", "#f8fafc") })
      );
      boardFace.position.set(0, 4.4, -6.5);
      setSchool.add(boardFrame, boardFace);

      // Right-wall classroom windows matching live outdoor sky
      for (const wz of [-3.6, 0.4, 4.2]) {
        const win = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 2.8, 2.4),
          new THREE.MeshBasicMaterial({ color: "#38bdf8" })
        );
        win.position.set(8.92, 4.4, wz);
        win.userData = { isOutdoorWindow: true };
        setSchool.add(win);
      }

      // Wooden student desks tucked on left & right wings (center stage open!)
      const deskMat = new THREE.MeshStandardMaterial({ color: "#b45309", roughness: 0.72 });
      const legM = new THREE.MeshStandardMaterial({ color: "#334155", roughness: 0.6 });
      for (const dx of [-5.8, -3.9, 4.2, 6.1]) {
        for (const dz of [-4.2, -1.8]) {
          const top = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.14, 0.95), deskMat);
          top.position.set(dx, 1.08, dz);
          const leg = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.0, 0.7), legM);
          leg.position.set(dx, 0.5, dz);
          setSchool.add(top, leg);
        }
      }
      // Fluorescent ceiling bars
      for (const lz of [-3.5, 1.5]) {
        const tube = new THREE.Mesh(
          new THREE.BoxGeometry(6.5, 0.14, 0.26),
          new THREE.MeshBasicMaterial({ color: "#fefce8" })
        );
        tube.position.set(0, 8.6, lz);
        setSchool.add(tube);
      }
    }

    // -------------------------------------------------------------------------
    // SET 10: NIGHT MARKET / ANTIQUE SHOP STRIP (Palengke & Glowing Stalls)
    // -------------------------------------------------------------------------
    const setMarket = new THREE.Group();
    setMarket.visible = false;
    setsMap.night_market = setMarket;
    scene.add(setMarket);
    {
      const marketGround = new THREE.Mesh(
        new THREE.BoxGeometry(40, 0.3, 85),
        new THREE.MeshStandardMaterial({ map: cobbleTex, roughness: 0.78 })
      );
      marketGround.position.y = -0.15;
      marketGround.receiveShadow = true;
      setMarket.add(marketGround);

      const awningPalette = ["#dc2626", "#f59e0b", "#0ea5e9", "#10b981", "#ec4899", "#8b5cf6"];
      const shopLabels = ["ANTIGO", "TINDAHAN", "PALENGKE", "MANIKA", "KAPEHAN", "RELO"];
      let sIdx = 0;
      for (let z = -28; z <= 16; z += 7.5) {
        for (const side of [-1, 1]) {
          const stall = new THREE.Group();
          const wallC = palette[sIdx % palette.length];
          const awnC = awningPalette[(sIdx + Math.floor(rand() * 3)) % awningPalette.length];
          const body = new THREE.Mesh(
            new THREE.BoxGeometry(4.2, 4.6, 6.2),
            new THREE.MeshStandardMaterial({ color: wallC, roughness: 0.75 })
          );
          body.position.y = 2.3;
          body.castShadow = true;
          const counter = new THREE.Mesh(
            new THREE.BoxGeometry(1.1, 1.25, 5.6),
            new THREE.MeshStandardMaterial({ color: "#78350f", roughness: 0.8 })
          );
          counter.position.set(-side * 2.35, 0.62, 0);
          const awning = new THREE.Mesh(
            new THREE.BoxGeometry(2.4, 0.22, 6.4),
            new THREE.MeshStandardMaterial({ color: awnC, roughness: 0.6 })
          );
          awning.position.set(-side * 2.5, 3.65, 0);
          awning.rotation.z = side * 0.22;

          const winGlowMat = new THREE.MeshStandardMaterial({
            color: "#fef08a",
            emissive: "#f59e0b",
            emissiveIntensity: 1.0,
          });
          windowMats.push(winGlowMat);
          const displayWin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.8, 3.8), winGlowMat);
          displayWin.position.set(-side * 2.15, 2.25, 0);

          const sign = new THREE.Mesh(
            new THREE.BoxGeometry(0.16, 0.85, 3.4),
            new THREE.MeshBasicMaterial({ map: makeSignTexture(shopLabels[sIdx % shopLabels.length], "#0f172a", "#fde047") })
          );
          sign.position.set(-side * 2.25, 4.25, 0);

          stall.add(body, counter, awning, displayWin, sign);
          stall.position.set(side * 8.2, 0, z);
          setMarket.add(stall);
          sIdx++;
        }
      }

      // Overhead glowing paper lanterns strung high across the market street!
      const lanternCols = ["#ef4444", "#facc15", "#fb923c", "#f43f5e"];
      for (let z = -22; z <= 10; z += 6.0) {
        for (let lx = -4.8; lx <= 4.8; lx += 2.4) {
          const lCol = lanternCols[Math.abs(Math.round(lx + z)) % lanternCols.length];
          const lantern = new THREE.Mesh(
            new THREE.SphereGeometry(0.25, 10, 10),
            new THREE.MeshBasicMaterial({ color: lCol })
          );
          lantern.scale.set(1.0, 1.25, 1.0);
          lantern.position.set(lx, 7.6 - Math.cos((lx / 5.5) * 1.3) * 0.55, z);
          setMarket.add(lantern);
        }
      }
      for (const side of [-1, 1]) {
        const lp = makeStreetlamp(side, true);
        lp.position.set(side * 4.9, 0, -4.0);
        setMarket.add(lp);
      }
    }

    // -------------------------------------------------------------------------
    // SET 11: HARBOR PIER (Wooden Seaside Pier, Bangka Boats & Lighthouse)
    // -------------------------------------------------------------------------
    const setHarbor = new THREE.Group();
    setHarbor.visible = false;
    setsMap.harbor_pier = setHarbor;
    scene.add(setHarbor);
    {
      const seaWater = new THREE.Mesh(
        new THREE.BoxGeometry(180, 0.5, 180),
        new THREE.MeshStandardMaterial({
          color: "#0369a1",
          emissive: "#0c4a6e",
          emissiveIntensity: 0.25,
          roughness: 0.16,
          metalness: 0.35,
        })
      );
      seaWater.position.set(0, -1.1, -18);
      setHarbor.add(seaWater);
      animatedWaters.push(seaWater);

      // Long weathered wooden pier deck (top surface at y = 0.0)
      const pierDeck = new THREE.Mesh(
        new THREE.BoxGeometry(7.8, 0.35, 34),
        new THREE.MeshStandardMaterial({ map: woodFloorTex, roughness: 0.8 })
      );
      pierDeck.position.set(0, -0.18, -5);
      pierDeck.receiveShadow = true;
      setHarbor.add(pierDeck);

      const pilingMat = new THREE.MeshStandardMaterial({ color: "#451a03", roughness: 0.9 });
      for (const side of [-1, 1]) {
        for (let z = -20; z <= 10; z += 4.5) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 2.3, 10), pilingMat);
          post.position.set(side * 3.7, 0.15, z);
          setHarbor.add(post);
        }
        const rope = new THREE.Mesh(
          new THREE.BoxGeometry(0.1, 0.1, 32),
          new THREE.MeshStandardMaterial({ color: "#d6d3d1", roughness: 0.9 })
        );
        rope.position.set(side * 3.7, 1.0, -5);
        setHarbor.add(rope);
      }

      // Anchored Filipino outrigger bangka boats floating on both sides
      const boatColors = ["#ef4444", "#facc15", "#10b981", "#38bdf8"];
      for (const [bx, bz, bIdx] of [[-7.2, -3.5, 0], [7.5, -8.5, 1], [-8.0, -14.5, 2]]) {
        const boat = new THREE.Group();
        const hull = new THREE.Mesh(
          new THREE.BoxGeometry(2.0, 0.75, 6.2),
          new THREE.MeshStandardMaterial({ color: boatColors[bIdx % boatColors.length], roughness: 0.6 })
        );
        const outriggerL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 5.2, 6), pilingMat);
        outriggerL.rotation.x = Math.PI / 2;
        outriggerL.position.set(-1.9, -0.1, 0);
        const outriggerR = outriggerL.clone();
        outriggerR.position.set(1.9, -0.1, 0);
        boat.add(hull, outriggerL, outriggerR);
        boat.position.set(bx, -0.68, bz);
        boat.rotation.y = bx < 0 ? 0.15 : -0.18;
        setHarbor.add(boat);
        animatedWaters.push(boat);
      }

      // Harbor Lighthouse at end of bay
      const pierLh = new THREE.Group();
      const lhTower = new THREE.Mesh(
        new THREE.CylinderGeometry(1.5, 2.4, 15, 14),
        new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.6 })
      );
      lhTower.position.y = 6.5;
      const lhStripe = new THREE.Mesh(
        new THREE.CylinderGeometry(1.85, 2.05, 4.0, 14),
        new THREE.MeshStandardMaterial({ color: "#dc2626", roughness: 0.6 })
      );
      lhStripe.position.y = 7.5;
      const lhLamp = new THREE.Mesh(
        new THREE.CylinderGeometry(1.3, 1.3, 2.0, 12),
        new THREE.MeshBasicMaterial({ color: "#fef08a" })
      );
      lhLamp.position.y = 14.8;
      pierLh.add(lhTower, lhStripe, lhLamp);
      pierLh.position.set(9.5, -1.0, -28);
      setHarbor.add(pierLh);

      const pierLamp = makeStreetlamp(-1, true);
      pierLamp.position.set(-3.4, 0, -2.5);
      setHarbor.add(pierLamp);
    }

    // -------------------------------------------------------------------------
    // SET 12: FOREST SHRINE (Misty Provincial Forest Trail & Ancient Arch)
    // -------------------------------------------------------------------------
    const setForest = new THREE.Group();
    setForest.visible = false;
    setsMap.forest_shrine = setForest;
    scene.add(setForest);
    {
      const mossGround = new THREE.Mesh(
        new THREE.BoxGeometry(130, 0.5, 130),
        new THREE.MeshStandardMaterial({ color: "#14532d", roughness: 0.95 })
      );
      mossGround.position.y = -0.25;
      mossGround.receiveShadow = true;
      setForest.add(mossGround);

      // Stepping stone trail down the center
      const stoneMat = new THREE.MeshStandardMaterial({ color: "#94a3b8", roughness: 0.88 });
      for (let z = -16; z <= 10; z += 2.1) {
        const slab = new THREE.Mesh(new THREE.BoxGeometry(3.4 + (z % 2) * 0.4, 0.1, 1.6), stoneMat);
        slab.position.set(Math.sin(z * 0.2) * 0.45, 0.04, z);
        slab.receiveShadow = true;
        setForest.add(slab);
      }

      // Ancient mossy stone shrine / chapel archway at z = -11.5
      const archMat = new THREE.MeshStandardMaterial({ color: "#64748b", roughness: 0.9 });
      const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 7.2, 1.6), archMat);
      leftPillar.position.set(-3.4, 3.6, -11.5);
      const rightPillar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 7.2, 1.6), archMat);
      rightPillar.position.set(3.4, 3.6, -11.5);
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(9.6, 1.3, 2.0), archMat);
      lintel.position.set(0, 7.5, -11.5);
      const shrineTop = new THREE.Mesh(new THREE.ConeGeometry(5.2, 2.2, 4), new THREE.MeshStandardMaterial({ color: "#334155", roughness: 0.85 }));
      shrineTop.rotation.y = Math.PI / 4;
      shrineTop.position.set(0, 9.2, -11.5);
      setForest.add(leftPillar, rightPillar, lintel, shrineTop);

      // Stone lanterns with flickering flames lining the forest path
      for (const side of [-1, 1]) {
        for (const lz of [-7.5, -1.5, 4.0]) {
          const base = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.2, 0.75), stoneMat);
          base.position.set(side * 3.8, 1.1, lz);
          const cap = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.65, 4), stoneMat);
          cap.rotation.y = Math.PI / 4;
          cap.position.set(side * 3.8, 2.9, lz);
          const flame = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.28, 0),
            new THREE.MeshBasicMaterial({ color: "#fde047" })
          );
          flame.position.set(side * 3.8, 2.45, lz);
          setForest.add(base, cap, flame);
          animatedTorchFlames.push(flame);
        }
      }

      // Dense ancient forest canopy flanking both sides
      for (let i = 0; i < 20; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const tr = makeTree();
        tr.scale.setScalar(1.4 + (i % 3) * 0.35);
        tr.position.set(side * (6.5 + (i % 4) * 3.2), 0, -24 + Math.floor(i / 2) * 4.2);
        setForest.add(tr);
        trees.push(tr);
      }
    }

    // =========================================================================
    // WEATHER, SKY CLOUDS/STARS, ANOMALIES & PROPS
    // =========================================================================
    const rainGroup = new THREE.Group();
    const rainMat = new THREE.MeshBasicMaterial({ color: "#bae6fd", transparent: true, opacity: 0.55 });
    for (let i = 0; i < 90; i++) {
      const drop = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.35, 0.05), rainMat);
      drop.position.set((rand() - 0.5) * 34, rand() * 26, -24 + rand() * 38);
      drop.rotation.z = 0.14;
      drop.userData = { baseY: drop.position.y, speed: 24 + rand() * 10 };
      rainGroup.add(drop);
    }
    rainGroup.visible = false;
    scene.add(rainGroup);

    const moteGroup = new THREE.Group();
    const moteMat = new THREE.MeshBasicMaterial({ color: "#fde047", transparent: true, opacity: 0.55 });
    for (let i = 0; i < 48; i++) {
      const mote = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.15), moteMat);
      mote.position.set((rand() - 0.5) * 24, 0.6 + rand() * 12, -18 + rand() * 26);
      mote.userData = { baseX: mote.position.x, baseY: mote.position.y, phase: rand() * Math.PI * 2 };
      moteGroup.add(mote);
    }
    scene.add(moteGroup);

    const cloudGroup = new THREE.Group();
    const cloudMat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.95 });
    for (let i = 0; i < 12; i++) {
      const c = new THREE.Group();
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(5.5, 1.5, 3.0), cloudMat);
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.3, 2.4), cloudMat);
      b2.position.set(0.8, 1.1, 0);
      c.add(b1, b2);
      c.position.set((rand() - 0.5) * 80, 24 + rand() * 10, -45 + rand() * 70);
      cloudGroup.add(c);
    }
    scene.add(cloudGroup);

    const starGroup = new THREE.Group();
    const starMat = new THREE.MeshBasicMaterial({ color: "#fef9c3" });
    for (let i = 0; i < 65; i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.32), starMat);
      s.position.set((rand() - 0.5) * 110, 28 + rand() * 24, -65 + rand() * 60);
      starGroup.add(s);
    }
    scene.add(starGroup);

    // Sky Anomalies
    const anomalyGroup = new THREE.Group();
    scene.add(anomalyGroup);
    let currentAnomaly = "none";

    function buildSkyAnomaly(type) {
      if (type === currentAnomaly) return;
      currentAnomaly = type;
      while (anomalyGroup.children.length > 0) anomalyGroup.remove(anomalyGroup.children[0]);

      if (type === "giant_eye") {
        const eye = new THREE.Group();
        const sclera = new THREE.Mesh(new THREE.BoxGeometry(14, 7.5, 2.2), new THREE.MeshBasicMaterial({ color: "#f8fafc" }));
        const iris = new THREE.Mesh(new THREE.BoxGeometry(5.2, 5.2, 2.5), new THREE.MeshBasicMaterial({ color: "#ef4444" }));
        const pupil = new THREE.Mesh(new THREE.BoxGeometry(2.0, 3.8, 2.8), new THREE.MeshBasicMaterial({ color: "#09090b" }));
        const lidTop = new THREE.Mesh(new THREE.BoxGeometry(14.4, 3.9, 2.9), new THREE.MeshBasicMaterial({ color: "#1e1b4b" }));
        lidTop.position.y = 5.4;
        const lidBot = lidTop.clone();
        lidBot.position.y = -5.4;
        const glow = new THREE.Mesh(
          new THREE.BoxGeometry(17.0, 10.0, 1.4),
          new THREE.MeshBasicMaterial({ color: "#ef4444", transparent: true, opacity: 0.28 })
        );
        eye.add(glow, sclera, iris, pupil, lidTop, lidBot);
        eye.position.set(0, 25.5, -26);
        eye.rotation.x = 0.42;
        eye.userData = { kind: "giant_eye", iris, pupil, lidTop, lidBot };
        anomalyGroup.add(eye);
      } else if (type === "red_moon") {
        const moon = new THREE.Mesh(new THREE.BoxGeometry(9.5, 9.5, 9.5), new THREE.MeshBasicMaterial({ color: "#ef4444" }));
        const halo = new THREE.Mesh(
          new THREE.BoxGeometry(13.5, 13.5, 13.5),
          new THREE.MeshBasicMaterial({ color: "#dc2626", transparent: true, opacity: 0.24 })
        );
        moon.position.set(0, 26, -34);
        halo.position.copy(moon.position);
        anomalyGroup.add(moon, halo);
      } else if (type === "purple_rift") {
        const rift = new THREE.Group();
        for (let i = 0; i < 7; i++) {
          const shard = new THREE.Mesh(
            new THREE.BoxGeometry(3.2, 1.2 + (i % 2) * 0.9, 0.8),
            new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? "#c084fc" : "#38bdf8" })
          );
          shard.position.set((i - 3) * 2.3, Math.sin(i * 1.4) * 1.4, 0);
          shard.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.35;
          rift.add(shard);
        }
        rift.position.set(0, 25, -24);
        anomalyGroup.add(rift);
      }
    }

    // Dynamic Story Props
    const propsGroup = new THREE.Group();
    scene.add(propsGroup);
    let primaryPropPos = null;

    function setProps(propList) {
      while (propsGroup.children.length > 0) propsGroup.remove(propsGroup.children[0]);
      primaryPropPos = null;
      if (!propList || !propList.length) return;

      for (let i = 0; i < propList.length; i++) {
        const p = propList[i];
        const g = new THREE.Group();
        const pos = p.position || [0, 0, 0];
        g.position.set(pos[0], pos[1], pos[2]);
        g.scale.setScalar(p.scale || 1.0);
        if (i === 0) primaryPropPos = new THREE.Vector3(pos[0], pos[1] + 2.5, pos[2]);

        if (p.type === "clock_tower") {
          const tower = new THREE.Mesh(
            new THREE.BoxGeometry(3.4, 11.5, 3.4),
            new THREE.MeshStandardMaterial({ color: "#e2e8f0", roughness: 0.6 })
          );
          tower.position.y = 5.75;
          tower.castShadow = true;
          const roof = new THREE.Mesh(
            new THREE.BoxGeometry(4.0, 1.6, 4.0),
            new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.5 })
          );
          roof.position.y = 12.2;
          const face = new THREE.Mesh(
            new THREE.BoxGeometry(2.6, 1.6, 0.15),
            new THREE.MeshBasicMaterial({ map: makeSignTexture(p.label || "6:00 PM", "#0f172a", "#ef4444") })
          );
          face.position.set(0, 9.2, 1.75);
          const ring = new THREE.Mesh(
            new THREE.RingGeometry(1.4, 1.75, 24),
            new THREE.MeshBasicMaterial({ color: "#ef4444", transparent: true, opacity: 0.5, side: THREE.DoubleSide })
          );
          ring.position.set(0, 9.2, 1.9);
          g.add(tower, roof, face, ring);
          g.userData = { tollRing: ring };
          primaryPropPos = new THREE.Vector3(pos[0], pos[1] + 9.2, pos[2]);
        } else if (p.type === "warning_sign") {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.2, 0.24), poleMat);
          post.position.y = 1.6;
          const board = new THREE.Mesh(
            new THREE.BoxGeometry(2.8, 1.4, 0.18),
            new THREE.MeshBasicMaterial({ map: makeSignTexture(p.label || "BAWAL", p.color || "#facc15", "#111827") })
          );
          board.position.set(0, 3.1, 0);
          g.add(post, board);
        } else if (p.type === "gold_tower") {
          const goldMat = new THREE.MeshStandardMaterial({ color: "#fbbf24", roughness: 0.28, metalness: 0.6 });
          const body = new THREE.Mesh(new THREE.BoxGeometry(5.6, 18.0, 5.6), goldMat);
          body.position.y = 9.0;
          body.castShadow = true;
          const crown = new THREE.Mesh(
            new THREE.BoxGeometry(3.4, 2.2, 3.4),
            new THREE.MeshStandardMaterial({ color: "#fef08a", emissive: "#f59e0b", emissiveIntensity: 0.6 })
          );
          crown.position.y = 19.1;
          g.add(body, crown);
          if (p.label) {
            const badge = new THREE.Mesh(
              new THREE.BoxGeometry(3.6, 1.5, 0.2),
              new THREE.MeshBasicMaterial({ map: makeSignTexture(p.label, "#111827", "#facc15") })
            );
            badge.position.set(0, 14.5, 2.88);
            g.add(badge);
          }
          g.userData = { swayInStorm: true };
          primaryPropPos = new THREE.Vector3(pos[0], pos[1] + 12.0, pos[2]);
        } else if (p.type === "tiny_shack") {
          const shack = new THREE.Mesh(
            new THREE.BoxGeometry(3.2, 2.2, 3.0),
            new THREE.MeshStandardMaterial({ map: woodFloorTex, roughness: 0.88 })
          );
          shack.position.y = 1.1;
          shack.castShadow = true;
          const roof = new THREE.Mesh(
            new THREE.BoxGeometry(3.7, 0.45, 3.5),
            new THREE.MeshStandardMaterial({ color: "#64748b", roughness: 0.85 })
          );
          roof.position.y = 2.35;
          g.add(shack, roof);
        } else if (p.type === "red_signal_beam") {
          const beamColor = p.color || "#ff1e1e";
          const beam = new THREE.Mesh(
            new THREE.CylinderGeometry(0.4, 3.8, 10, 16, 1, true),
            new THREE.MeshBasicMaterial({ color: beamColor, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false })
          );
          beam.position.y = 5.0;
          const orb = new THREE.Mesh(new THREE.SphereGeometry(0.68, 16, 16), new THREE.MeshBasicMaterial({ color: beamColor }));
          orb.position.y = 9.8;
          g.add(beam, orb);
          g.userData = { sweepBeam: beam };
        } else if (p.type === "glowing_shadow") {
          const body = new THREE.Mesh(
            new THREE.BoxGeometry(1.3, 3.6, 0.6),
            new THREE.MeshStandardMaterial({ color: "#09090b", emissive: p.color || "#7e22ce", emissiveIntensity: 0.65 })
          );
          body.position.y = 1.8;
          const eyeMat = new THREE.MeshBasicMaterial({ color: "#f43f5e" });
          const e1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.1), eyeMat);
          e1.position.set(-0.26, 2.95, 0.34);
          const e2 = e1.clone();
          e2.position.x = 0.26;
          g.add(body, e1, e2);
          g.userData = { creepStartZ: pos[2] };
        } else if (p.type === "speech_bubble_x") {
          const bubble = new THREE.Mesh(
            new THREE.BoxGeometry(2.4, 1.1, 0.14),
            new THREE.MeshBasicMaterial({ map: makeSignTexture("✕ TAHIMIK", "#ef4444", "#ffffff") })
          );
          bubble.position.y = 3.6;
          g.add(bubble);
          g.userData = { float: true };
        } else if (p.type === "spotlight") {
          const col = p.color || "#38bdf8";
          const cone = new THREE.Mesh(
            new THREE.CylinderGeometry(0.6, 2.8, 14, 18, 1, true),
            new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false })
          );
          cone.position.y = 7.0;
          g.add(cone);
        } else if (p.type === "glowing_key") {
          const keyMat = new THREE.MeshStandardMaterial({ color: "#38bdf8", emissive: "#0ea5e9", emissiveIntensity: 0.9 });
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.12, 10, 20), keyMat);
          ring.position.y = 1.6;
          const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.95, 0.18), keyMat);
          shaft.position.y = 0.85;
          g.add(ring, shaft);
          g.userData = { float: true, spin: true };
        } else if (p.type === "telescope") {
          const tripod = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.7, 6), poleMat);
          tripod.position.y = 0.85;
          const tube = new THREE.Mesh(
            new THREE.CylinderGeometry(0.2, 0.28, 1.8, 12),
            new THREE.MeshStandardMaterial({ color: "#facc15", metalness: 0.6, roughness: 0.3 })
          );
          tube.position.set(0, 1.85, 0);
          tube.rotation.x = -0.65;
          g.add(tripod, tube);
        } else if (p.type === "treasure_chest") {
          const chest = new THREE.Mesh(
            new THREE.BoxGeometry(1.8, 1.2, 1.2),
            new THREE.MeshStandardMaterial({ color: "#92400e", roughness: 0.7 })
          );
          chest.position.y = 0.6;
          const glowGold = new THREE.Mesh(
            new THREE.BoxGeometry(1.5, 0.4, 0.9),
            new THREE.MeshBasicMaterial({ color: "#fde047" })
          );
          glowGold.position.y = 1.25;
          g.add(chest, glowGold);
        }

        propsGroup.add(g);
      }
    }

    let activeLocation = "main_street";
    let activeMood = "day";

    function isIndoorLocation(loc) {
      return (
        loc === "house_interior" ||
        loc === "control_room" ||
        loc === "underground_vault" ||
        loc === "school_classroom"
      );
    }

    function setLocation(locName) {
      const targetLoc = setsMap[locName] ? locName : "main_street";
      activeLocation = targetLoc;
      for (const k of Object.keys(setsMap)) {
        setsMap[k].visible = k === targetLoc;
      }
    }

    function applyMood(mood, fogDensity, skyAnomaly, streetlightColorOverride, t, locationOverride) {
      if (locationOverride) setLocation(locationOverride);
      activeMood = mood || "day";
      const indoor = isIndoorLocation(activeLocation);

      const slColor = streetlightColorOverride || townConfig.streetlight_color || "#ffd98a";
      bulbMat.color.set(slColor);
      bulbMat.emissive.set(slColor);
      haloMat.color.set(slColor);
      coneMat.color.set(slColor);

      const presets = {
        day: {
          skyTop: "#1d4ed8", skyMid: "#60a5fa", skyBot: "#dbeafe",
          fog: "#bfdbfe", hemiSky: "#e0f2fe", hemiGround: "#4d7c0f", hemiInt: 0.95,
          sunCol: "#fffbeb", sunInt: 1.4, sunPos: [22, 38, 18],
          winGlow: 0.0, slInt: 0.0, stars: false, clouds: true, moteCol: "#fef08a", moteOpacity: 0.3, walkers: true,
        },
        warm_indoor: {
          skyTop: "#1e1b4b", skyMid: "#312e81", skyBot: "#4338ca",
          fog: "#451a03", hemiSky: "#ffedd5", hemiGround: "#451a03", hemiInt: 0.92,
          sunCol: "#fed7aa", sunInt: 0.75, sunPos: [6, 18, 16],
          winGlow: 0.85, slInt: 1.2, stars: false, clouds: false, moteCol: "#fde68a", moteOpacity: 0.35, walkers: false,
        },
        sunset: {
          skyTop: "#311042", skyMid: "#ea580c", skyBot: "#fde047",
          fog: "#fb923c", hemiSky: "#fed7aa", hemiGround: "#431407", hemiInt: 0.82,
          sunCol: "#fdba74", sunInt: 1.35, sunPos: [-28, 12, -16],
          winGlow: 0.65, slInt: 1.2, stars: false, clouds: true, moteCol: "#fdba74", moteOpacity: 0.5, walkers: true,
        },
        night: {
          skyTop: "#020617", skyMid: "#0f172a", skyBot: "#1e293b",
          fog: "#0f172a", hemiSky: "#475569", hemiGround: "#020617", hemiInt: 0.58,
          sunCol: "#93c5fd", sunInt: 0.62, sunPos: [-16, 28, -20],
          winGlow: 1.3, slInt: 2.3, stars: true, clouds: false, moteCol: "#93c5fd", moteOpacity: 0.35, walkers: false,
        },
        eerie: {
          skyTop: "#090414", skyMid: "#2e1065", skyBot: "#701a75",
          fog: "#2e1065", hemiSky: "#a855f7", hemiGround: "#09090b", hemiInt: 0.62,
          sunCol: "#d8b4fe", sunInt: 0.72, sunPos: [10, 24, -18],
          winGlow: 0.95, slInt: 2.6, stars: true, clouds: false, moteCol: "#d8b4fe", moteOpacity: 0.65, walkers: false,
        },
        storm: {
          skyTop: "#0f172a", skyMid: "#334155", skyBot: "#64748b",
          fog: "#334155", hemiSky: "#94a3b8", hemiGround: "#0f172a", hemiInt: 0.6,
          sunCol: "#cbd5e1", sunInt: 0.65, sunPos: [12, 30, 12],
          winGlow: 1.15, slInt: 2.1, stars: false, clouds: true, moteCol: "#cbd5e1", moteOpacity: 0.0, walkers: false,
        },
        red_alert: {
          skyTop: "#0c0204", skyMid: "#450a0a", skyBot: "#991b1b",
          fog: "#450a0a", hemiSky: "#ef4444", hemiGround: "#180404", hemiInt: 0.68,
          sunCol: "#f87171", sunInt: 0.85, sunPos: [0, 26, -12],
          winGlow: 0.4, slInt: 3.4, stars: true, clouds: false, moteCol: "#f87171", moteOpacity: 0.65, walkers: false,
        },
      };

      const p = presets[activeMood] || presets.day;
      paintSkyGradient(p.skyTop, p.skyMid, p.skyBot);
      skyDome.visible = !indoor;
      horizonGroup.visible = !indoor && activeLocation !== "dark_alley";
      scene.background = new THREE.Color(indoor ? "#14110f" : p.skyMid);

      // Update house & classroom interior window glass to match outdoor sky!
      for (const indoorGrp of [setHouseInterior, setSchool]) {
        indoorGrp.traverse((obj) => {
          if (obj.userData && obj.userData.isOutdoorWindow && obj.material) {
            obj.material.color.set(p.skyMid);
          }
        });
      }

      const near = indoor ? 22 : Math.max(10, 38 - fogDensity * 24);
      const far = indoor ? 75 : Math.max(36, 115 - fogDensity * 60);
      scene.fog = new THREE.Fog(indoor ? "#1c1917" : p.fog, near, far);

      hemiLight.color.set(indoor ? "#ffedd5" : p.hemiSky);
      hemiLight.groundColor.set(indoor ? "#292524" : p.hemiGround);
      hemiLight.intensity = indoor ? 0.88 : p.hemiInt;

      indoorPointLight.intensity = indoor ? 1.55 : 0.0;
      indoorPointLight.color.set(
        activeLocation === "control_room" ? "#bae6fd" : activeLocation === "underground_vault" ? "#fde047" : "#ffedd5"
      );

      sunLight.color.set(p.sunCol);
      let sunBoost = 0;
      if (!indoor && activeMood === "storm" && Math.sin(t * 9.5) > 0.92) sunBoost = 3.0;
      sunLight.intensity = (indoor ? 0.55 : p.sunInt) + sunBoost;
      sunLight.position.set(indoor ? 4 : p.sunPos[0], indoor ? 16 : p.sunPos[1], indoor ? 18 : p.sunPos[2]);

      for (let i = 0; i < windowMats.length; i++) {
        let flick = 1.0;
        if (activeMood === "eerie" || activeMood === "red_alert") {
          flick = Math.sin(t * (3.5 + i * 1.9) + i * 2) > -0.35 ? 1.0 : 0.08;
        }
        windowMats[i].emissiveIntensity = p.winGlow * flick;
      }

      starGroup.visible = !indoor && p.stars;
      cloudGroup.visible = !indoor && p.clouds;
      rainGroup.visible = !indoor && activeMood === "storm";
      moteMat.color.set(
        activeLocation === "underground_vault" || activeLocation === "forest_shrine"
          ? "#fde047"
          : p.moteCol
      );
      moteMat.opacity =
        activeLocation === "underground_vault" || activeLocation === "forest_shrine"
          ? 0.68
          : p.moteOpacity;
      moteGroup.visible = moteMat.opacity > 0.01;
      anomalyGroup.visible = !indoor;

      for (const w of bgWalkers) w.visible = activeLocation === "main_street" && p.walkers;

      const pulse =
        activeMood === "red_alert"
          ? 0.62 + 0.38 * Math.sin(t * 8.5)
          : activeMood === "eerie" && Math.sin(t * 17.0) > 0.88
          ? 0.25
          : 1.0;

      haloMat.opacity = p.slInt > 0 ? 0.36 * pulse : 0.08;
      coneMat.opacity = p.slInt > 0 ? 0.09 * pulse : 0.0;
      for (const sl of streetlights) {
        if (sl.ptLight) {
          sl.ptLight.color.set(slColor);
          sl.ptLight.intensity = indoor ? 0.0 : p.slInt * pulse;
        }
      }

      buildSkyAnomaly(indoor ? "none" : skyAnomaly || "none");
    }

    function updateEnvironment(t, localTimeSec, activeCharPositions) {
      cloudGroup.position.x = Math.sin(t * 0.09) * 6.5;

      const windAmp = activeMood === "storm" ? 0.11 : 0.028;
      const windFreq = activeMood === "storm" ? 5.5 : 1.5;
      for (let i = 0; i < trees.length; i++) {
        trees[i].rotation.z = Math.sin(t * windFreq + i) * windAmp;
      }

      for (let i = 0; i < tallBuildings.length; i++) {
        tallBuildings[i].rotation.z = activeMood === "storm" ? Math.sin(t * 3.8 + i) * 0.032 : 0;
      }

      for (let i = 0; i < animatedWaters.length; i++) {
        animatedWaters[i].position.y += Math.sin(t * 4.0 + i) * 0.002;
      }
      for (let i = 0; i < animatedTorchFlames.length; i++) {
        const s = 0.9 + Math.sin(t * 14.0 + i * 2) * 0.2;
        animatedTorchFlames[i].scale.set(s, s * 1.25, s);
      }

      if (activeLocation === "main_street") {
        for (const w of bgWalkers) {
          if (!w.visible) continue;
          const d = w.userData;
          let z = d.startZ + t * d.speed;
          z = ((((z + 40) % 80) + 80) % 80) - 40;
          w.position.set(d.baseX, 0.16, z);
          const swing = Math.sin(t * 6.5 + d.startZ) * 0.55;
          d.lLeg.rotation.x = swing;
          d.rLeg.rotation.x = -swing;
        }

        for (const car of cars) {
          const d = car.userData;
          const dt = Math.max(0, Math.min(0.1, t - (d.lastT || t)));
          d.lastT = t;
          let brakeFactor = 1.0;
          if (activeCharPositions && activeCharPositions.length) {
            for (const cp of activeCharPositions) {
              if (Math.abs(cp.x - d.laneX) < 2.6) {
                const distAhead = (cp.z - d.zPos) * d.dir;
                if (distAhead > 1.5 && distAhead < 8.5) {
                  brakeFactor = Math.max(0, (distAhead - 3.2) / 5.3);
                }
              }
            }
          }
          d.zPos += dt * d.speed * d.dir * brakeFactor;
          if (d.zPos > 45) d.zPos = -45;
          if (d.zPos < -45) d.zPos = 45;
          car.position.z = d.zPos;
          d.chassis.position.y = 0.58 + Math.sin(t * 16.0) * 0.015 * brakeFactor;
          for (const w of d.wheels) w.rotation.x += dt * d.speed * 2.2 * brakeFactor;
        }
      }

      if (rainGroup.visible) {
        for (const drop of rainGroup.children) {
          const y = drop.userData.baseY - ((t * drop.userData.speed) % 26);
          drop.position.y = y < 0 ? y + 26 : y;
        }
      }

      if (moteGroup.visible) {
        for (const m of moteGroup.children) {
          m.position.y = ((m.userData.baseY + t * 0.75) % 10) + 0.5;
          m.position.x = m.userData.baseX + Math.sin(t * 1.4 + m.userData.phase) * 0.75;
          m.rotation.y = t * 1.5;
        }
      }

      for (const child of anomalyGroup.children) {
        if (child.userData && child.userData.kind === "giant_eye") {
          let targetX = Math.sin(t * 1.4) * 1.5;
          if (activeCharPositions && activeCharPositions.length) {
            targetX = Math.max(-2.5, Math.min(2.5, activeCharPositions[0].x * 0.45));
          }
          child.userData.iris.position.x = targetX;
          child.userData.pupil.position.x = targetX * 1.15;
          const blinkCycle = (localTimeSec || t) % 2.6;
          const closeAmt =
            blinkCycle > 1.85 && blinkCycle < 2.15
              ? Math.sin(((blinkCycle - 1.85) / 0.3) * Math.PI)
              : 0;
          child.userData.lidTop.position.y = 5.4 - closeAmt * 3.5;
          child.userData.lidBot.position.y = -5.4 + closeAmt * 3.5;
        }
      }

      for (const prop of propsGroup.children) {
        const ud = prop.userData || {};
        if (ud.float) prop.position.y = 0.25 + Math.sin(t * 4.5) * 0.16;
        if (ud.spin) prop.rotation.y = t * 2.4;
        if (ud.tollRing) {
          const ringPhase = (t * 1.2) % 1;
          ud.tollRing.scale.setScalar(1 + ringPhase * 2.8);
          ud.tollRing.material.opacity = (1 - ringPhase) * 0.55;
        }
        if (ud.swayInStorm && activeMood === "storm") prop.rotation.z = Math.sin(t * 4.2) * 0.055;
        if (ud.sweepBeam) prop.rotation.z = Math.sin(t * 2.8) * 0.22;
        if (ud.creepStartZ !== undefined) {
          prop.position.z = ud.creepStartZ + Math.min(2.2, (localTimeSec || 0) * 0.48);
          const s = 1.0 + Math.sin(t * 5.5) * 0.06;
          prop.scale.set(s, 1.0 + Math.sin(t * 3.8) * 0.08, s);
        }
      }
    }

    return {
      applyMood,
      setLocation,
      setProps,
      updateEnvironment,
      isIndoor() {
        return isIndoorLocation(activeLocation);
      },
      getPrimaryPropPosition() {
        return primaryPropPos;
      },
    };
  }

  global.createBlockTown = createBlockTown;
})(window);
