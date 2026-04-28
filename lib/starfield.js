// Legacy starfield animation, ported verbatim from InternStellar/script.js.
// Exposed as an init function so it can be called from a React useEffect shim.
// Returns a cleanup callback that cancels the RAF loop and detaches listeners.

export function initStarfield() {
  const canvas = document.getElementById("starfield");
  if (!canvas) return () => {};

  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};

  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  const stars = [];
  const numStars = 1250;
  const nebulaClouds = [];
  const shootingStars = [];

  let isPageVisible = !document.hidden;
  let lastFrameTime = performance.now();
  let shootingStarSpawnTimer = 0;
  let shootingStarSpawnDelay = getRandomShootingStarDelay();
  let rafId = 0;
  let cancelled = false;

  function getRandomShootingStarDelay() {
    return 2800 + Math.random() * 4200;
  }

  const freeConstellationPalettes = [
    { fill: [200, 220, 255], glow: [200, 220, 255], line: "rgba(200,220,255,0.16)" },
    { fill: [255, 236, 210], glow: [255, 236, 210], line: "rgba(255,236,210,0.14)" },
    { fill: [225, 210, 255], glow: [225, 210, 255], line: "rgba(225,210,255,0.15)" },
  ];

  for (let i = 0; i < numStars; i++) {
    stars.push({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      radius: Math.random() * 1.4 + 0.4,
      speedX: (Math.random() - 0.5) * 0.16,
      speedY: (Math.random() - 0.5) * 0.06,
      twinkle: Math.random() * 100,
    });
  }

  for (let i = 0; i < 12; i++) {
    nebulaClouds.push({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: 100 + Math.random() * 220,
      speedX: (Math.random() - 0.5) * 0.012,
      speedY: (Math.random() - 0.5) * 0.008,
    });
  }

  const leftStars = stars.slice(0, numStars / 2);

  function createShootingStar() {
    shootingStars.push({
      x: Math.random() * canvas.width * 0.85,
      y: Math.random() * canvas.height * 0.45,
      length: Math.random() * 35 + 55,
      speed: Math.random() * 10 + 10,
      alpha: Math.random() * 0.12 + 0.18,
      lineWidth: Math.random() * 0.8 + 0.7,
    });
  }

  function createShootingStarsGroup() {
    const groupSize = Math.floor(Math.random() * 2) + 1;
    for (let i = 0; i < groupSize; i++) {
      createShootingStar();
    }
  }

  function updateShootingStarSpawning(deltaMs) {
    if (!isPageVisible) return;
    shootingStarSpawnTimer += deltaMs;
    if (shootingStarSpawnTimer >= shootingStarSpawnDelay) {
      createShootingStarsGroup();
      shootingStarSpawnTimer = 0;
      shootingStarSpawnDelay = getRandomShootingStarDelay();
    }
  }

  const gradCapShape = [
    { x: -120, y: 0 }, { x: -96, y: -8 }, { x: -74, y: -16 }, { x: -52, y: -26 },
    { x: -28, y: -36 }, { x: 0, y: -46 }, { x: 28, y: -36 }, { x: 52, y: -26 },
    { x: 74, y: -16 }, { x: 96, y: -8 }, { x: 120, y: 0 },
    { x: 94, y: 12 }, { x: 70, y: 22 }, { x: 40, y: 32 }, { x: 0, y: 42 },
    { x: -40, y: 32 }, { x: -70, y: 22 }, { x: -94, y: 12 },
    { x: -62, y: 34 }, { x: -30, y: 38 }, { x: 0, y: 40 }, { x: 30, y: 38 }, { x: 62, y: 34 },
    { x: 86, y: 6 }, { x: 98, y: 18 }, { x: 108, y: 34 }, { x: 114, y: 50 }, { x: 118, y: 68 },
    { x: -34, y: -2 }, { x: 0, y: 6 }, { x: 34, y: -2 },
  ];

  const aPlusShape = [
    { x: -60, y: 58 }, { x: -34, y: 8 }, { x: 0, y: -54 }, { x: 34, y: 8 }, { x: 60, y: 58 },
    { x: -24, y: 12 }, { x: 0, y: 12 }, { x: 24, y: 12 },
    { x: 104, y: -18 }, { x: 104, y: 18 }, { x: 86, y: 0 }, { x: 122, y: 0 },
  ];

  const rocketShape = [
    { x: 0, y: -88 },
    { x: -22, y: -52 },
    { x: -30, y: -12 },
    { x: -30, y: 28 },
    { x: -16, y: 58 },
    { x: -34, y: 86 },
    { x: 0, y: 72 },
    { x: 34, y: 86 },
    { x: 16, y: 58 },
    { x: 30, y: 28 },
    { x: 30, y: -12 },
    { x: 22, y: -52 },
    { x: 0, y: -24 },
    { x: -10, y: -8 },
    { x: 10, y: -8 },
    { x: 0, y: 8 },
    { x: -10, y: 104 },
    { x: 0, y: 126 },
    { x: 10, y: 104 },
  ];

  const gradCapConnections = [
    [0, 1], [1, 2], [2, 3], [3, 4], [4, 5],
    [5, 6], [6, 7], [7, 8], [8, 9], [9, 10],
    [10, 11], [11, 12], [12, 13], [13, 14],
    [14, 15], [15, 16], [16, 17], [17, 0],
    [18, 19], [19, 20], [20, 21], [21, 22],
    [17, 18], [16, 19], [14, 20], [12, 21], [11, 22],
    [10, 23], [23, 24], [24, 25], [25, 26], [26, 27],
    [28, 29], [29, 30],
  ];

  const aPlusConnections = [
    [0, 1], [1, 2], [2, 3], [3, 4],
    [5, 6], [6, 7],
    [5, 1], [7, 3],
    [8, 9], [10, 11],
  ];

  const rocketConnections = [
    [0, 1], [1, 2], [2, 3], [3, 4], [4, 5],
    [0, 11], [11, 10], [10, 9], [9, 8], [8, 7],
    [4, 6], [6, 8],
    [12, 13], [13, 15], [15, 14], [14, 12],
    [6, 16], [16, 17], [17, 18], [18, 6],
  ];

  function createShapeConstellation(points, quadrant, symbolType) {
    const group = {
      stars: [],
      centerX: 0,
      centerY: 0,
      speedX: (Math.random() - 0.5) * 0.15,
      speedY: (Math.random() - 0.5) * 0.15,
      quadrant,
      symbolType,
      pulseOffset: Math.random() * Math.PI * 2,
      palette: { fill: [220, 235, 255], glow: [220, 235, 255], line: "rgba(255,255,255,0.22)" },
    };

    const boundaryPercentage = 0.8;
    const boundaryWidth = canvas.width * boundaryPercentage;
    const boundaryHeight = canvas.height * boundaryPercentage;
    const offsetX = (canvas.width - boundaryWidth) / 2;
    const offsetY = (canvas.height - boundaryHeight) / 2;

    if (quadrant === "top-left") {
      group.centerX = offsetX + boundaryWidth * 0.2;
      group.centerY = offsetY + boundaryHeight * 0.2;
    } else if (quadrant === "top-right") {
      group.centerX = offsetX + boundaryWidth * 0.8;
      group.centerY = offsetY + boundaryHeight * 0.2;
    } else if (quadrant === "bottom-left") {
      group.centerX = offsetX + boundaryWidth * 0.22;
      group.centerY = offsetY + boundaryHeight * 0.72;
    } else if (quadrant === "bottom-right") {
      group.centerX = offsetX + boundaryWidth * 0.78;
      group.centerY = offsetY + boundaryHeight * 0.72;
    }

    points.forEach((p) => {
      group.stars.push({
        relativeX: p.x,
        relativeY: p.y,
        radius: 2 + Math.random() * 1.4,
        independentSpeedX: 0,
        independentSpeedY: 0,
        initialRelativeX: p.x,
        initialRelativeY: p.y,
        twinkle: Math.random() * 100,
      });
    });

    return group;
  }

  function generateConstellations() {
    window.constellationGroups = [];
    window.branchGroups = [];

    function createConstellation(starCount, quadrant = "free", paletteIndex = 0) {
      const group = {
        stars: [],
        centerX: 0,
        centerY: 0,
        speedX: (Math.random() - 0.5) * 0.28,
        speedY: (Math.random() - 0.5) * 0.28,
        quadrant,
        symbolType: null,
        pulseOffset: Math.random() * Math.PI * 2,
        palette: freeConstellationPalettes[paletteIndex % freeConstellationPalettes.length],
      };

      const boundaryPercentage = 0.8;
      const boundaryWidth = canvas.width * boundaryPercentage;
      const boundaryHeight = canvas.height * boundaryPercentage;
      const offsetX = (canvas.width - boundaryWidth) / 2;
      const offsetY = (canvas.height - boundaryHeight) / 2;

      group.centerX = offsetX + Math.random() * boundaryWidth;
      group.centerY = offsetY + Math.random() * boundaryHeight;

      const maxSpread = Math.min(canvas.width, canvas.height) * 0.32;
      const spread = maxSpread * (starCount / 20);

      for (let i = 0; i < starCount; i++) {
        const initialRelativeX = (Math.random() - 0.5) * spread;
        const initialRelativeY = (Math.random() - 0.5) * spread;

        group.stars.push({
          relativeX: initialRelativeX,
          relativeY: initialRelativeY,
          radius: 2 + Math.random() * 1.4,
          independentSpeedX: (Math.random() - 0.5) * 0.03,
          independentSpeedY: (Math.random() - 0.5) * 0.03,
          initialRelativeX,
          initialRelativeY,
          twinkle: Math.random() * 100,
        });
      }

      return group;
    }

    window.constellationGroups.push(createConstellation(14 + Math.floor(Math.random() * 4), "free", 0));
    window.constellationGroups.push(createConstellation(10 + Math.floor(Math.random() * 3), "free", 1));
    window.constellationGroups.push(createConstellation(10 + Math.floor(Math.random() * 3), "free", 2));

    window.constellationGroups.push(createShapeConstellation(gradCapShape, "top-left", "cap"));
    window.constellationGroups.push(createShapeConstellation(aPlusShape, "top-right", "aplus"));
    window.constellationGroups.push(createShapeConstellation(rocketShape, "bottom-left", "rocket"));

    window.constellationGroups.forEach((group) => {
      const branchStars = [];

      if (group.symbolType) {
        window.branchGroups.push(branchStars);
        return;
      }

      group.stars.forEach((root) => {
        const numBranches = 1 + Math.floor(Math.random() * 2);

        for (let i = 0; i < numBranches; i++) {
          const angle = Math.random() * Math.PI * 2;
          const dist = 16 + Math.random() * 28;

          const branch = {
            relativeX: root.relativeX + Math.cos(angle) * dist,
            relativeY: root.relativeY + Math.sin(angle) * dist,
            radius: 0.8 + Math.random() * 1.0,
            alpha: 0.22 + Math.random() * 0.16,
            parent: root,
          };

          branchStars.push(branch);

          if (Math.random() < 0.45) {
            const angle2 = angle + (Math.random() - 0.5) * 0.8;
            const dist2 = 12 + Math.random() * 18;

            branchStars.push({
              relativeX: branch.relativeX + Math.cos(angle2) * dist2,
              relativeY: branch.relativeY + Math.sin(angle2) * dist2,
              radius: 0.65 + Math.random() * 0.8,
              alpha: 0.16 + Math.random() * 0.12,
              parent: branch,
            });
          }
        }
      });

      window.branchGroups.push(branchStars);
    });
  }

  generateConstellations();

  const onVisibilityChange = () => {
    isPageVisible = !document.hidden;
    if (isPageVisible) {
      lastFrameTime = performance.now();
      shootingStarSpawnTimer = 0;
      shootingStarSpawnDelay = getRandomShootingStarDelay();
    }
  };
  document.addEventListener("visibilitychange", onVisibilityChange);

  function drawBackground() {
    const gradient = ctx.createLinearGradient(0, 0, canvas.width, 0);
    gradient.addColorStop(0, "#0b0033");
    gradient.addColorStop(0.8, "#330011");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  function drawNebulaClouds() {
    nebulaClouds.forEach((cloud) => {
      const grad = ctx.createRadialGradient(cloud.x, cloud.y, 0, cloud.x, cloud.y, cloud.r);
      grad.addColorStop(0, "rgba(120,0,180,0.10)");
      grad.addColorStop(0.5, "rgba(50,0,70,0.06)");
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(cloud.x - cloud.r, cloud.y - cloud.r, cloud.r * 2, cloud.r * 2);

      cloud.x += cloud.speedX;
      cloud.y += cloud.speedY;

      if (cloud.x - cloud.r < 0 || cloud.x + cloud.r > canvas.width) cloud.speedX *= -1;
      if (cloud.y - cloud.r < 0 || cloud.y + cloud.r > canvas.height) cloud.speedY *= -1;
    });
  }

  function drawMistyStars() {
    leftStars.forEach((star) => {
      const alpha = 0.45 + Math.sin(star.twinkle) * 0.28;
      ctx.fillStyle = `rgba(255,255,255,${alpha})`;
      ctx.shadowBlur = 5;
      ctx.shadowColor = "white";
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
      ctx.fill();

      star.x += star.speedX;
      star.y += star.speedY;

      if (star.x < 0) star.x = canvas.width;
      if (star.x > canvas.width) star.x = 0;
      if (star.y < 0) star.y = canvas.height;
      if (star.y > canvas.height) star.y = 0;

      star.twinkle += 0.02;
    });
  }

  function drawManualConnections(group, pulseStrength) {
    const connections =
      group.symbolType === "cap" ? gradCapConnections :
      group.symbolType === "aplus" ? aPlusConnections :
      group.symbolType === "rocket" ? rocketConnections :
      [];

    connections.forEach(([aIndex, bIndex]) => {
      const a = group.stars[aIndex];
      const b = group.stars[bIndex];
      if (!a || !b) return;

      ctx.beginPath();
      ctx.moveTo(group.centerX + a.relativeX, group.centerY + a.relativeY);
      ctx.lineTo(group.centerX + b.relativeX, group.centerY + b.relativeY);
      ctx.strokeStyle = `rgba(255,255,255,${0.18 + pulseStrength * 0.22})`;
      ctx.lineWidth = 0.6 + pulseStrength * 0.2;
      ctx.stroke();
    });
  }

  function drawFreeConnections(group, pulseStrength) {
    ctx.lineWidth = 0.45 + pulseStrength * 0.12;

    group.stars.forEach((star) => {
      const absoluteX = group.centerX + star.relativeX;
      const absoluteY = group.centerY + star.relativeY;

      const neighbors = group.stars
        .map((otherStar) => ({
          star: otherStar,
          distance: Math.sqrt(
            Math.pow(star.relativeX - otherStar.relativeX, 2) +
            Math.pow(star.relativeY - otherStar.relativeY, 2)
          ),
        }))
        .sort((a, b) => a.distance - b.distance)
        .slice(1, 2);

      neighbors.forEach((neighbor) => {
        ctx.beginPath();
        ctx.moveTo(absoluteX, absoluteY);
        ctx.lineTo(
          group.centerX + neighbor.star.relativeX,
          group.centerY + neighbor.star.relativeY
        );
        ctx.strokeStyle = group.palette.line;
        ctx.stroke();
      });
    });
  }

  function drawConstellations(now) {
    const boundaryPercentage = 0.8;
    const boundaryWidth = canvas.width * boundaryPercentage;
    const boundaryHeight = canvas.height * boundaryPercentage;
    const minX = (canvas.width - boundaryWidth) / 2;
    const minY = (canvas.height - boundaryHeight) / 2;
    const maxX = minX + boundaryWidth;
    const maxY = minY + boundaryHeight;

    window.constellationGroups.forEach((group) => {
      group.centerX += group.speedX;
      group.centerY += group.speedY;

      let localMinX = minX;
      let localMaxX = maxX;
      let localMinY = minY;
      let localMaxY = maxY;

      if (group.quadrant === "top-left") {
        localMaxX = minX + boundaryWidth * 0.4;
        localMaxY = minY + boundaryHeight * 0.4;
      }
      if (group.quadrant === "top-right") {
        localMinX = maxX - boundaryWidth * 0.4;
        localMaxY = minY + boundaryHeight * 0.4;
      }
      if (group.quadrant === "bottom-left") {
        localMaxX = minX + boundaryWidth * 0.4;
        localMinY = maxY - boundaryHeight * 0.4;
      }
      if (group.quadrant === "bottom-right") {
        localMinX = maxX - boundaryWidth * 0.4;
        localMinY = maxY - boundaryHeight * 0.4;
      }

      if (group.centerX < localMinX || group.centerX > localMaxX) group.speedX *= -1;
      if (group.centerY < localMinY || group.centerY > localMaxY) group.speedY *= -1;

      const pulseStrength = (Math.sin(now * 0.002 + group.pulseOffset) + 1) / 2;

      group.stars.forEach((s) => {
        if (!group.symbolType) {
          s.relativeX += s.independentSpeedX;
          s.relativeY += s.independentSpeedY;

          const distanceToInitial = Math.sqrt(
            Math.pow(s.relativeX - s.initialRelativeX, 2) +
            Math.pow(s.relativeY - s.initialRelativeY, 2)
          );

          if (distanceToInitial > 26) {
            s.independentSpeedX *= -1;
            s.independentSpeedY *= -1;
          }
        }

        const fillRgb = group.symbolType ? [220, 235, 255] : group.palette.fill;
        const glowRgb = group.symbolType ? [220, 235, 255] : group.palette.glow;

        const baseAlpha = group.symbolType ? 0.74 : 0.40;
        const alphaSwing = group.symbolType ? 0.2 : 0.18;
        const alpha = baseAlpha + Math.sin(s.twinkle) * alphaSwing + pulseStrength * 0.18;

        s.twinkle += group.symbolType ? 0.03 : 0.025;

        const absoluteX = group.centerX + s.relativeX;
        const absoluteY = group.centerY + s.relativeY;

        const glowBlur = group.symbolType ? 9 + pulseStrength * 12 : 5 + pulseStrength * 5;
        const glowAlpha = group.symbolType ? 1 : 0.8;

        ctx.fillStyle = `rgba(${fillRgb[0]},${fillRgb[1]},${fillRgb[2]},${Math.min(alpha, 1)})`;
        ctx.shadowBlur = glowBlur;
        ctx.shadowColor = `rgba(${glowRgb[0]},${glowRgb[1]},${glowRgb[2]},${glowAlpha})`;
        ctx.beginPath();
        ctx.arc(absoluteX, absoluteY, s.radius, 0, Math.PI * 2);
        ctx.fill();
      });

      if (group.symbolType) {
        drawManualConnections(group, pulseStrength);
      } else {
        drawFreeConnections(group, pulseStrength);
      }
    });

    window.branchGroups.forEach((branch, groupIndex) => {
      const sourceGroup = window.constellationGroups[groupIndex];
      const palette = sourceGroup && !sourceGroup.symbolType ? sourceGroup.palette : null;

      branch.forEach((b) => {
        let parentGroup = null;
        let parentX = 0;
        let parentY = 0;

        window.constellationGroups.forEach((g) => {
          if (g.stars.includes(b.parent)) {
            parentGroup = g;
            parentX = g.centerX + b.parent.relativeX;
            parentY = g.centerY + b.parent.relativeY;
          }
        });

        if (!parentGroup) {
          branch.forEach((candidate) => {
            if (candidate === b.parent) {
              parentGroup = sourceGroup || null;
            }
          });
        }

        if (!parentGroup) return;

        const absoluteX = parentGroup.centerX + b.relativeX;
        const absoluteY = parentGroup.centerY + b.relativeY;

        if (!parentX && !parentY && b.parent.relativeX !== undefined) {
          parentX = parentGroup.centerX + b.parent.relativeX;
          parentY = parentGroup.centerY + b.parent.relativeY;
        }

        const lineColor = palette ? palette.line.replace(/0\.\d+\)$/, "0.10)") : "rgba(255,255,255,0.05)";
        const glowRgb = palette ? palette.glow : [255, 255, 255];
        const branchPulse = (Math.sin(now * 0.002 + (sourceGroup?.pulseOffset || 0)) + 1) / 2;

        ctx.strokeStyle = lineColor;
        ctx.lineWidth = 0.35 + branchPulse * 0.08;
        ctx.beginPath();
        ctx.moveTo(parentX, parentY);
        ctx.lineTo(absoluteX, absoluteY);
        ctx.stroke();

        ctx.fillStyle = palette
          ? `rgba(${glowRgb[0]},${glowRgb[1]},${glowRgb[2]},${b.alpha + branchPulse * 0.08})`
          : `rgba(255,255,255,${b.alpha})`;

        ctx.shadowBlur = 4 + branchPulse * 4;
        ctx.shadowColor = palette
          ? `rgba(${glowRgb[0]},${glowRgb[1]},${glowRgb[2]},0.7)`
          : "rgba(255,255,255,0.7)";

        ctx.beginPath();
        ctx.arc(absoluteX, absoluteY, b.radius, 0, Math.PI * 2);
        ctx.fill();
      });
    });
  }

  function drawShootingStars() {
    for (let i = shootingStars.length - 1; i >= 0; i--) {
      const s = shootingStars[i];

      const tailX = s.x + s.length;
      const tailY = s.y + s.length;

      const gradient = ctx.createLinearGradient(s.x, s.y, tailX, tailY);
      gradient.addColorStop(0, `rgba(255,255,255,${s.alpha})`);
      gradient.addColorStop(0.45, `rgba(190,220,255,${s.alpha * 0.45})`);
      gradient.addColorStop(1, "rgba(190,220,255,0)");

      ctx.strokeStyle = gradient;
      ctx.lineWidth = s.lineWidth;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(tailX, tailY);
      ctx.stroke();

      s.x += s.speed;
      s.y += s.speed;
      s.alpha -= 0.006;

      if (s.alpha <= 0 || s.x - s.length > canvas.width || s.y - s.length > canvas.height) {
        shootingStars.splice(i, 1);
      }
    }
  }

  function animate(now = performance.now()) {
    if (cancelled) return;

    const deltaMs = Math.min(now - lastFrameTime, 32);
    lastFrameTime = now;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.shadowBlur = 0;
    ctx.shadowColor = "transparent";

    drawBackground();
    drawNebulaClouds();
    drawMistyStars();
    drawConstellations(now);
    updateShootingStarSpawning(deltaMs);
    drawShootingStars();

    rafId = requestAnimationFrame(animate);
  }

  rafId = requestAnimationFrame(animate);

  const onResize = () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    generateConstellations();
  };
  window.addEventListener("resize", onResize);

  return () => {
    cancelled = true;
    cancelAnimationFrame(rafId);
    document.removeEventListener("visibilitychange", onVisibilityChange);
    window.removeEventListener("resize", onResize);
  };
}
