// OrbitUnity command-map engine. Ported from the legacy prototype's
// `initializeGlobalMap`, then re-wired to read user-owned connections from
// Supabase instead of the hardcoded student roster.
//
// Caller contract:
//   initOrbitMap({
//     initialConnections: Connection[]   // from getCurrentUserConnections()
//     onAddConnection: (input) => Promise<Connection>  // server-action-backed
//   })
//
// Returns a cleanup callback that cancels the RAF loop and detaches every
// listener so the engine can be safely remounted (StrictMode, navigation).

/**
 * @param {{
 *   initialConnections?: import("./connections").Connection[],
 *   onAddConnection?: ((input: import("./connections").NewConnectionInput)
 *     => Promise<import("./connections").Connection>) | null
 * }} [options]
 * @returns {() => void}
 */
export function initOrbitMap({
  initialConnections = [],
  onAddConnection = null,
} = {}) {
  const canvas = document.getElementById("orbitCanvas");
  const starfieldCanvas = document.getElementById("orbitStarfield");
  const viewport = document.getElementById("orbitViewport");
  if (!canvas || !viewport) return () => {};

  const tooltip = document.getElementById("orbitTooltip");
  const zoomInBtn = document.getElementById("zoomInBtn");
  const zoomOutBtn = document.getElementById("zoomOutBtn");
  const resetViewBtn = document.getElementById("resetViewBtn");
  const zoomLevel = document.getElementById("zoomLevel");
  const panUpBtn = document.getElementById("panUp");
  const panDownBtn = document.getElementById("panDown");
  const panLeftBtn = document.getElementById("panLeft");
  const panRightBtn = document.getElementById("panRight");
  const panRecenterBtn = document.getElementById("panRecenter");

  const addConnectionForm = document.getElementById("addConnectionForm");
  const connectionNameInput = document.getElementById("connectionName");
  const connectionRoleInput = document.getElementById("connectionRole");
  const connectionFieldInput = document.getElementById("connectionField");
  const connectionSchoolInput = document.getElementById("connectionSchool");

  const campusFilterSelect = document.getElementById("campusFilterSelect");
  const campusSignalSelect = document.getElementById("campusSignalSelect");
  const focusCampusBtn = document.getElementById("focusCampusBtn");
  const campusSignalSummary = document.getElementById("campusSignalSummary");
  const campusMatchList = document.getElementById("campusMatchList");

  const orbitLegend = document.getElementById("orbitLegend");
  const suggestedConnections = document.getElementById("suggestedConnections");
  const suggestedSummary = document.getElementById("suggestedSummary");

  const missionTotalStars = document.getElementById("missionTotalStars");
  const missionActiveCampus = document.getElementById("missionActiveCampus");
  const missionFocusName = document.getElementById("missionFocusName");

  // Empty-state overlay shown on the orbit stage when the user hasn't
  // added any connections yet. The OrbitunityClient renders the markup;
  // we just toggle it based on `studentCount`.
  const emptyOverlay = document.getElementById("orbitEmptyOverlay");
  function syncEmptyOverlay() {
    if (!emptyOverlay) return;
    const studentCount = nodes.filter((n) => n.type === "student").length;
    emptyOverlay.hidden = studentCount > 0;
  }

  const viewModeButtons = [...document.querySelectorAll(".view-mode-opt")];

  const ctx = canvas.getContext("2d");
  const starCtx = starfieldCanvas ? starfieldCanvas.getContext("2d") : null;
  if (!ctx) return () => {};
  let dpr = Math.max(1, window.devicePixelRatio || 1);

  const view = {
    scale: 0.55,
    minScale: 0.12,
    maxScale: 3.2,
    offsetX: 0,
    offsetY: 0,
    initialized: false,
  };

  const FIELD_COLORS = {
    construction: { color: "#FF8C42", glow: "rgba(255, 140, 66, 0.85)", label: "Construction" },
    software: { color: "#4FC3F7", glow: "rgba(79, 195, 247, 0.85)", label: "Software" },
    engineering: { color: "#7AE582", glow: "rgba(122, 229, 130, 0.85)", label: "Engineering" },
    science: { color: "#9EFFBA", glow: "rgba(158, 255, 186, 0.85)", label: "Science" },
    design: { color: "#C7B7FF", glow: "rgba(199, 183, 255, 0.85)", label: "Design" },
    business: { color: "#FFB084", glow: "rgba(255, 176, 132, 0.85)", label: "Business" },
    finance: { color: "#FFD166", glow: "rgba(255, 209, 102, 0.85)", label: "Finance" },
    marketing: { color: "#FF9C8A", glow: "rgba(255, 156, 138, 0.85)", label: "Marketing" },
    other: { color: "#E0E0E0", glow: "rgba(224, 224, 224, 0.7)", label: "Other" },
  };
  const COMPANY_STYLE = { color: "#a78bfa", glow: "rgba(167, 139, 250, 0.85)", label: "Companies" };
  const USER_STYLE = { color: "#8ae9ff", glow: "rgba(138, 233, 255, 0.95)", label: "You" };

  const FIELD_HUB_ANGLES = {
    construction: -Math.PI / 2,
    software: 0,
    engineering: Math.PI / 2,
    science: Math.PI,
    design: -Math.PI / 4,
    business: Math.PI / 4,
    finance: (3 * Math.PI) / 4,
    marketing: (-3 * Math.PI) / 4,
    other: -Math.PI / 6,
  };
  const HUB_DISTANCE = 460;

  function deriveField(role) {
    const r = (role || "").toLowerCase();
    if (r.includes("construction")) return "construction";
    if (
      r.includes("software") || r.includes("data") || r.includes("statistics") ||
      r.includes("cyber") || r.includes("ml ")
    ) return "software";
    if (r.includes("engineer") || r.includes("robotics")) return "engineering";
    if (
      r.includes("chem") || r.includes("biology") || r.includes("pre-med") ||
      r.includes("environmental") || r.includes("geology") || r.includes("materials")
    ) return "science";
    if (r.includes("design") || r.includes("ux") || r.includes("architecture")) return "design";
    if (r.includes("market") || r.includes("communication") || r.includes("journal")) return "marketing";
    if (r.includes("finance") || r.includes("accounting")) return "finance";
    if (r.includes("operations") || r.includes("policy") || r.includes("business")) return "business";
    return "other";
  }

  // Companies remain hardcoded scenery — they're not user data, just the
  // visual constellation backdrop. If we ever want admin-editable employer
  // profiles, that's a future `companies` table.
  const COMPANIES = [
    ["Bryan Construction", "Construction"],
    ["Lockheed Martin", "Aerospace"],
    ["Boeing", "Aerospace"],
    ["Trimble", "Construction Tech"],
    ["Hensel Phelps", "General Contractor"],
    ["Northrop Grumman", "Defense"],
    ["Ball Aerospace", "Aerospace"],
    ["Kiewit", "Construction"],
    ["Mortenson", "Construction"],
    ["Newmont", "Mining"],
    ["Halliburton", "Energy"],
    ["IBM", "Software"],
    ["Salesforce", "Software"],
    ["Adobe", "Software"],
    ["Maxar", "Aerospace"],
    ["Sierra Space", "Aerospace"],
    ["Vail Resorts", "Hospitality"],
    ["Coors", "Manufacturing"],
    ["Comcast", "Telecom"],
    ["Charles Schwab", "Finance"],
  ];

  function clusterPosition(field, jitterScale = 1) {
    const angle = (FIELD_HUB_ANGLES[field] ?? 0) + (Math.random() - 0.5) * 0.55 * jitterScale;
    const dist = HUB_DISTANCE + (Math.random() - 0.5) * 280 * jitterScale;
    return { x: Math.cos(angle) * dist, y: Math.sin(angle) * dist };
  }

  function buildStudentNode(connection) {
    const field = (FIELD_HUB_ANGLES[connection.field] !== undefined)
      ? connection.field
      : "other";
    const pos = clusterPosition(field);
    return {
      id: connection.id,
      type: "student",
      name: connection.name,
      role: connection.role,
      field,
      school: connection.school || "",
      x: pos.x,
      y: pos.y,
      seed: Math.random() * 1000,
      connected: true,
    };
  }

  function buildNodes() {
    const list = [];
    list.push({
      id: "you",
      type: "user",
      name: "You",
      role: "Center Star",
      field: "core",
      school: "",
      x: 0,
      y: 0,
      seed: Math.random() * 1000,
      connected: true,
    });

    initialConnections.forEach((conn) => {
      list.push(buildStudentNode(conn));
    });

    COMPANIES.forEach(([name, role], i) => {
      const field = deriveField(role);
      const angle = (i / COMPANIES.length) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
      const dist = 920 + Math.random() * 240;
      list.push({
        id: `c${i}`,
        type: "company",
        name,
        role,
        field,
        school: "Employer",
        x: Math.cos(angle) * dist,
        y: Math.sin(angle) * dist,
        seed: Math.random() * 1000,
        connected: true,
      });
    });

    return list;
  }

  function rebuildHubsAndEdges() {
    nodes = nodes.filter((n) => n.type !== "hub");

    const fieldCounts = new Map();
    nodes.forEach((n) => {
      if (n.type === "student" && n.connected) {
        fieldCounts.set(n.field, (fieldCounts.get(n.field) || 0) + 1);
      }
    });

    fieldCounts.forEach((count, field) => {
      if (count < 2) return;
      const angle = FIELD_HUB_ANGLES[field] ?? 0;
      nodes.push({
        id: `hub-${field}`,
        type: "hub",
        name: (FIELD_COLORS[field] || FIELD_COLORS.other).label + " Hub",
        role: "Major Hub",
        field,
        school: "Major Hub",
        x: Math.cos(angle) * (HUB_DISTANCE - 90),
        y: Math.sin(angle) * (HUB_DISTANCE - 90),
        seed: Math.random() * 1000,
        connected: true,
      });
    });

    const center = nodes.find((n) => n.id === "you");
    const hubByField = new Map(nodes.filter((n) => n.type === "hub").map((h) => [h.field, h]));
    const connectedStudents = nodes.filter((n) => n.type === "student" && n.connected);

    const list = [];
    hubByField.forEach((hub) => list.push({ a: center, b: hub }));
    connectedStudents.forEach((s) => {
      const hub = hubByField.get(s.field);
      list.push({ a: hub || center, b: s });
    });
    nodes.filter((n) => n.type === "company").forEach((c) => {
      const ranked = connectedStudents
        .map((s) => ({ s, d: Math.hypot(s.x - c.x, s.y - c.y) }))
        .sort((a, b) => a.d - b.d)
        .slice(0, 2);
      ranked.forEach(({ s }) => list.push({ a: c, b: s }));
    });

    edges = list;
  }

  let nodes = buildNodes();
  let edges = [];
  rebuildHubsAndEdges();

  function paletteFor(node) {
    if (node.type === "user") return USER_STYLE;
    if (node.type === "company") return COMPANY_STYLE;
    return FIELD_COLORS[node.field] || FIELD_COLORS.other;
  }

  function styleFor(node, time) {
    const palette = paletteFor(node);
    if (node.type === "user") {
      return {
        radius: 9.5, color: palette.color, glow: palette.glow, blur: 28,
        pulse: 1 + Math.sin(time * 0.0018 + node.seed) * 0.08,
      };
    }
    if (node.type === "hub") {
      return {
        radius: 6.6, color: palette.color, glow: palette.glow, blur: 22,
        pulse: 1 + Math.sin(time * 0.0015 + node.seed) * 0.10,
      };
    }
    if (node.type === "company") {
      return {
        radius: 7.2, color: palette.color, glow: palette.glow, blur: 24,
        pulse: 1 + Math.sin(time * 0.0021 + node.seed) * 0.22,
      };
    }
    return {
      radius: 3.4, color: palette.color, glow: palette.glow, blur: 12,
      pulse: 1 + Math.sin(time * 0.0012 + node.seed) * 0.06,
    };
  }

  const state = {
    hoveredNode: null,
    selectedNode: null,
    activeCampus: "all",
    focusSameCampus: false,
    viewMode: "constellation",
    isDragging: false,
    dragMoved: false,
    dragStartX: 0,
    dragStartY: 0,
    dragOffsetStartX: 0,
    dragOffsetStartY: 0,
    beams: [],
  };

  function isCampusMatch(node) {
    if (state.activeCampus === "all") return true;
    return node.school === state.activeCampus;
  }

  function resizeCanvas() {
    const rect = viewport.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    dpr = Math.max(1, window.devicePixelRatio || 1);

    canvas.width = Math.floor(rect.width * dpr);
    canvas.height = Math.floor(rect.height * dpr);
    canvas.style.width = `${rect.width}px`;
    canvas.style.height = `${rect.height}px`;

    if (starfieldCanvas) {
      starfieldCanvas.width = Math.floor(rect.width * dpr);
      starfieldCanvas.height = Math.floor(rect.height * dpr);
      starfieldCanvas.style.width = `${rect.width}px`;
      starfieldCanvas.style.height = `${rect.height}px`;
      drawStarfield(rect.width, rect.height);
    }

    if (!view.initialized) {
      view.offsetX = rect.width / 2;
      view.offsetY = rect.height / 2;
      view.initialized = true;
    }
  }

  function drawStarfield(w, h) {
    if (!starCtx) return;
    starCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    starCtx.clearRect(0, 0, w, h);

    const grad = starCtx.createRadialGradient(
      w / 2, h / 2, 30,
      w / 2, h / 2, Math.max(w, h) * 0.7,
    );
    grad.addColorStop(0, "rgba(18, 28, 44, 0.85)");
    grad.addColorStop(1, "rgba(3, 4, 5, 1)");
    starCtx.fillStyle = grad;
    starCtx.fillRect(0, 0, w, h);

    const tints = ["rgba(255,255,255,", "rgba(138,233,255,", "rgba(199,183,255,"];
    for (let i = 0; i < 280; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const r = Math.random() < 0.85 ? 0.4 + Math.random() * 1.1 : 1.5 + Math.random() * 1.2;
      const a = 0.12 + Math.random() * 0.55;
      starCtx.fillStyle = tints[Math.floor(Math.random() * tints.length)] + a + ")";
      starCtx.beginPath();
      starCtx.arc(x, y, r, 0, Math.PI * 2);
      starCtx.fill();
    }

    starCtx.shadowColor = "rgba(138, 233, 255, 0.65)";
    starCtx.shadowBlur = 8;
    starCtx.fillStyle = "rgba(255, 255, 255, 0.85)";
    for (let i = 0; i < 10; i++) {
      starCtx.beginPath();
      starCtx.arc(Math.random() * w, Math.random() * h, 1.6, 0, Math.PI * 2);
      starCtx.fill();
    }
    starCtx.shadowBlur = 0;
  }

  function updateZoomLabel() {
    if (zoomLevel) zoomLevel.textContent = `${Math.round(view.scale * 100)}%`;
  }
  function worldToScreen(x, y) {
    return { x: x * view.scale + view.offsetX, y: y * view.scale + view.offsetY };
  }
  function screenToWorld(x, y) {
    return { x: (x - view.offsetX) / view.scale, y: (y - view.offsetY) / view.scale };
  }

  function pickNode(screenX, screenY) {
    const time = performance.now();
    let best = null;
    let bestScreenDist = Infinity;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const p = worldToScreen(n.x, n.y);
      const d = Math.hypot(p.x - screenX, p.y - screenY);
      const hitR = styleFor(n, time).radius * view.scale + 10;
      if (d < hitR && d < bestScreenDist) {
        best = n;
        bestScreenDist = d;
      }
    }
    return best;
  }

  function showTooltip(node, screenX, screenY) {
    if (!tooltip) return;
    tooltip.querySelector("strong").textContent = node.name;
    tooltip.querySelector("span").textContent = node.role;
    tooltip.hidden = false;
    const rect = viewport.getBoundingClientRect();
    const tipRect = tooltip.getBoundingClientRect();
    let left = screenX + 14;
    let top = screenY + 14;
    if (left + tipRect.width > rect.width - 8) left = screenX - tipRect.width - 14;
    if (top + tipRect.height > rect.height - 8) top = screenY - tipRect.height - 14;
    tooltip.style.left = `${Math.max(8, left)}px`;
    tooltip.style.top = `${Math.max(8, top)}px`;
  }
  function hideTooltip() {
    if (tooltip) tooltip.hidden = true;
  }

  function draw(time) {
    const cssWidth = canvas.width / dpr;
    const cssHeight = canvas.height / dpr;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.scale(dpr, dpr);

    const showEdges = state.viewMode === "constellation";

    if (showEdges) {
      ctx.lineWidth = 0.7;
      ctx.shadowBlur = 6;
      ctx.shadowColor = "rgba(138, 233, 255, 0.45)";
      ctx.strokeStyle = "rgba(138, 233, 255, 0.16)";
      ctx.beginPath();
      for (let i = 0; i < edges.length; i++) {
        const e = edges[i];
        const a = worldToScreen(e.a.x, e.a.y);
        const b = worldToScreen(e.b.x, e.b.y);
        if (
          (a.x < -50 && b.x < -50) || (a.x > cssWidth + 50 && b.x > cssWidth + 50) ||
          (a.y < -50 && b.y < -50) || (a.y > cssHeight + 50 && b.y > cssHeight + 50)
        ) continue;
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      const p = worldToScreen(node.x, node.y);
      if (p.x < -40 || p.x > cssWidth + 40 || p.y < -40 || p.y > cssHeight + 40) continue;

      const s = styleFor(node, time);
      const r = Math.max(1.2, s.radius * view.scale * s.pulse);
      const dim =
        state.activeCampus !== "all" &&
        !isCampusMatch(node) &&
        node.type !== "user" &&
        node.type !== "hub";

      ctx.globalAlpha = dim ? 0.22 : 1;
      ctx.shadowBlur = dim ? 0 : s.blur;
      ctx.shadowColor = s.glow;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;

    if (state.beams.length) {
      for (let i = state.beams.length - 1; i >= 0; i--) {
        const beam = state.beams[i];
        const t = (time - beam.startTime) / beam.duration;
        if (t >= 1) {
          state.beams.splice(i, 1);
          continue;
        }
        const a = worldToScreen(beam.fromNode.x, beam.fromNode.y);
        const b = worldToScreen(beam.toNode.x, beam.toNode.y);
        const head = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };

        ctx.lineWidth = 2.2;
        ctx.lineCap = "round";
        ctx.shadowColor = "rgba(138, 233, 255, 0.95)";
        ctx.shadowBlur = 16;
        ctx.strokeStyle = "rgba(138, 233, 255, 0.95)";
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(head.x, head.y);
        ctx.stroke();

        ctx.shadowBlur = 22;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(head.x, head.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    }

    if (state.selectedNode) {
      const p = worldToScreen(state.selectedNode.x, state.selectedNode.y);
      const s = styleFor(state.selectedNode, time);
      ctx.strokeStyle = "rgba(138, 233, 255, 0.95)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(p.x, p.y, s.radius * view.scale * 2.6 + 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "rgba(138, 233, 255, 0.35)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(p.x, p.y, s.radius * view.scale * 3.6 + 12, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (state.hoveredNode && state.hoveredNode !== state.selectedNode) {
      const p = worldToScreen(state.hoveredNode.x, state.hoveredNode.y);
      const s = styleFor(state.hoveredNode, time);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, s.radius * view.scale * 2.2 + 4, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  let cancelled = false;
  let rafId = 0;
  const cleanups = [];
  const timeoutIds = new Set();

  function loop(time) {
    if (cancelled) return;
    draw(time);
    rafId = requestAnimationFrame(loop);
  }

  // ── Pointer interactions ──
  const onPointerDown = (e) => {
    state.isDragging = true;
    state.dragMoved = false;
    state.dragStartX = e.clientX;
    state.dragStartY = e.clientY;
    state.dragOffsetStartX = view.offsetX;
    state.dragOffsetStartY = view.offsetY;
    viewport.classList.add("is-dragging");
    try { canvas.setPointerCapture(e.pointerId); } catch {}
    hideTooltip();
  };
  const onPointerMove = (e) => {
    const rect = viewport.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    if (state.isDragging) {
      const dx = e.clientX - state.dragStartX;
      const dy = e.clientY - state.dragStartY;
      if (Math.abs(dx) + Math.abs(dy) > 4) state.dragMoved = true;
      view.offsetX = state.dragOffsetStartX + dx;
      view.offsetY = state.dragOffsetStartY + dy;
      return;
    }
    const node = pickNode(sx, sy);
    state.hoveredNode = node;
    if (node) {
      showTooltip(node, sx, sy);
      canvas.classList.add("is-hovering");
    } else {
      hideTooltip();
      canvas.classList.remove("is-hovering");
    }
  };
  function endDrag(e) {
    if (!state.isDragging) return;
    const wasMoved = state.dragMoved;
    state.isDragging = false;
    viewport.classList.remove("is-dragging");
    if (e && e.pointerId !== undefined) {
      try { canvas.releasePointerCapture(e.pointerId); } catch {}
    }
    if (!wasMoved) {
      const rect = viewport.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const node = pickNode(sx, sy);
      if (node) selectNode(node);
      else clearSelection();
    }
  }
  const onPointerLeave = () => {
    state.hoveredNode = null;
    hideTooltip();
    canvas.classList.remove("is-hovering");
  };
  const onWheel = (e) => {
    e.preventDefault();
    const rect = viewport.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const factor = Math.exp(-e.deltaY * 0.0015);
    const newScale = Math.min(Math.max(view.scale * factor, view.minScale), view.maxScale);
    if (newScale === view.scale) return;
    const world = screenToWorld(mx, my);
    view.scale = newScale;
    view.offsetX = mx - world.x * view.scale;
    view.offsetY = my - world.y * view.scale;
    updateZoomLabel();
  };

  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);
  canvas.addEventListener("pointerleave", onPointerLeave);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  cleanups.push(() => {
    canvas.removeEventListener("pointerdown", onPointerDown);
    canvas.removeEventListener("pointermove", onPointerMove);
    canvas.removeEventListener("pointerup", endDrag);
    canvas.removeEventListener("pointercancel", endDrag);
    canvas.removeEventListener("pointerleave", onPointerLeave);
    canvas.removeEventListener("wheel", onWheel);
  });

  // ── Camera controls ──
  function zoomBy(factor) {
    const rect = viewport.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const newScale = Math.min(Math.max(view.scale * factor, view.minScale), view.maxScale);
    if (newScale === view.scale) return;
    const world = screenToWorld(cx, cy);
    view.scale = newScale;
    view.offsetX = cx - world.x * view.scale;
    view.offsetY = cy - world.y * view.scale;
    updateZoomLabel();
  }
  function panBy(dx, dy) {
    view.offsetX += dx;
    view.offsetY += dy;
  }
  function recenter() {
    const rect = viewport.getBoundingClientRect();
    view.scale = 0.55;
    view.offsetX = rect.width / 2;
    view.offsetY = rect.height / 2;
    updateZoomLabel();
  }

  const PAN_STEP = 80;
  function bindButton(el, handler) {
    if (!el) return;
    el.addEventListener("click", handler);
    cleanups.push(() => el.removeEventListener("click", handler));
  }
  bindButton(zoomInBtn, () => zoomBy(1.18));
  bindButton(zoomOutBtn, () => zoomBy(0.85));
  bindButton(resetViewBtn, recenter);
  bindButton(panRecenterBtn, recenter);
  bindButton(panUpBtn, () => panBy(0, PAN_STEP));
  bindButton(panDownBtn, () => panBy(0, -PAN_STEP));
  bindButton(panLeftBtn, () => panBy(PAN_STEP, 0));
  bindButton(panRightBtn, () => panBy(-PAN_STEP, 0));

  // ── Add Connection (async, server-backed) ──
  if (addConnectionForm) {
    const submitButton = addConnectionForm.querySelector('button[type="submit"]');
    let submitting = false;

    const onSubmit = async (e) => {
      e.preventDefault();
      if (submitting || !onAddConnection) return;

      const name = (connectionNameInput?.value || "").trim();
      const role = (connectionRoleInput?.value || "").trim();
      if (!name || !role) return;

      const field = connectionFieldInput?.value || deriveField(role);
      const school = connectionSchoolInput?.value || "";

      submitting = true;
      if (submitButton) submitButton.disabled = true;
      addConnectionForm.classList.remove("orbit-form-error");

      try {
        const conn = await onAddConnection({ name, role, field, school });
        if (cancelled) return;
        nodes.push(buildStudentNode(conn));
        rebuildHubsAndEdges();
        if (connectionNameInput) connectionNameInput.value = "";
        if (connectionRoleInput) connectionRoleInput.value = "";
        renderAll();
        syncEmptyOverlay();
      } catch (err) {
        if (cancelled) return;
        addConnectionForm.classList.add("orbit-form-error");
        // Surface the error inline; the form remains populated so the user
        // can retry without re-typing.
        const errEl = addConnectionForm.querySelector(".orbit-form-error-msg");
        if (errEl) {
          errEl.textContent = err instanceof Error ? err.message : "Failed to save.";
        }
      } finally {
        submitting = false;
        if (submitButton && !cancelled) submitButton.disabled = false;
      }
    };
    addConnectionForm.addEventListener("submit", onSubmit);
    cleanups.push(() =>
      addConnectionForm.removeEventListener("submit", onSubmit),
    );
  }

  // ── Campus filter / signal ──
  function applyCampusChange(value) {
    state.activeCampus = value;
    if (campusFilterSelect && campusFilterSelect.value !== value) campusFilterSelect.value = value;
    if (campusSignalSelect && campusSignalSelect.value !== value) campusSignalSelect.value = value;
    renderMissionStats();
    renderCampusSignal();
  }
  if (campusFilterSelect) {
    const h = (e) => applyCampusChange(e.target.value);
    campusFilterSelect.addEventListener("change", h);
    cleanups.push(() => campusFilterSelect.removeEventListener("change", h));
  }
  if (campusSignalSelect) {
    const h = (e) => applyCampusChange(e.target.value);
    campusSignalSelect.addEventListener("change", h);
    cleanups.push(() => campusSignalSelect.removeEventListener("change", h));
  }
  if (focusCampusBtn) {
    const h = () => {
      state.focusSameCampus = !state.focusSameCampus;
      focusCampusBtn.classList.toggle("is-active", state.focusSameCampus);
      focusCampusBtn.textContent = state.focusSameCampus ? "Show Everyone" : "Focus Same Campus";
      if (state.focusSameCampus && state.activeCampus === "all") applyCampusChange("CSU Pueblo");
      else if (!state.focusSameCampus) applyCampusChange("all");
    };
    focusCampusBtn.addEventListener("click", h);
    cleanups.push(() => focusCampusBtn.removeEventListener("click", h));
  }

  // ── View mode ──
  viewModeButtons.forEach((btn) => {
    const h = () => {
      const mode = btn.dataset.mode;
      state.viewMode = mode;
      viewModeButtons.forEach((b) => b.classList.toggle("is-active", b === btn));
      if (mode === "dense") {
        nodes.forEach((n) => {
          if (n.type !== "user" && n.type !== "hub") {
            n.x *= 0.78;
            n.y *= 0.78;
          }
        });
      }
    };
    btn.addEventListener("click", h);
    cleanups.push(() => btn.removeEventListener("click", h));
  });

  // ── Selection ──
  function selectNode(node) {
    state.selectedNode = node;
    renderSuggested();
    renderMissionStats();
  }
  function clearSelection() {
    state.selectedNode = null;
    renderSuggested();
    renderMissionStats();
  }

  function focusOnNode(node) {
    const rect = viewport.getBoundingClientRect();
    const targetScale = Math.max(view.scale, 0.85);
    view.scale = targetScale;
    view.offsetX = rect.width / 2 - node.x * view.scale;
    view.offsetY = rect.height / 2 - node.y * view.scale;
    updateZoomLabel();
  }

  // The legacy "Quick Add" suggestion-pool flow is gone — there's no global
  // student roster to suggest from yet. The Suggested Connections panel
  // renders a "coming soon" empty state until we build a discovery layer.
  if (suggestedConnections) {
    const h = (e) => {
      const row = e.target.closest("[data-target-id]");
      if (!row) return;
      const node = nodes.find((n) => n.id === row.dataset.targetId);
      if (node) {
        selectNode(node);
        focusOnNode(node);
      }
    };
    suggestedConnections.addEventListener("click", h);
    cleanups.push(() => suggestedConnections.removeEventListener("click", h));
  }
  if (campusMatchList) {
    const h = (e) => {
      const row = e.target.closest("[data-target-id]");
      if (!row) return;
      const node = nodes.find((n) => n.id === row.dataset.targetId);
      if (node) {
        selectNode(node);
        focusOnNode(node);
      }
    };
    campusMatchList.addEventListener("click", h);
    cleanups.push(() => campusMatchList.removeEventListener("click", h));
  }

  function rowMarkup(node, opts = {}) {
    const palette = paletteFor(node);
    const tagText = opts.tag || "";
    const tagClass = opts.tagClass || "";
    const tagHtml = tagText ? `<span class="row-tag ${tagClass}">${tagText}</span>` : "";
    const quickAddHtml = opts.quickAdd
      ? `<button type="button" class="quick-add-btn" data-quickadd-id="${node.id}" aria-label="Quick add ${node.name}"><i class="fas fa-plus"></i></button>`
      : "";
    return `
      <div class="intel-row" data-target-id="${node.id}">
        <span class="row-dot" style="background:${palette.color};color:${palette.color};"></span>
        <span class="row-body">
          <span class="row-name">${node.name}</span>
          <span class="row-meta">${node.role} · ${node.school}</span>
        </span>
        ${tagHtml}
        ${quickAddHtml}
      </div>
    `;
  }

  function renderLegend() {
    if (!orbitLegend) return;
    const order = ["construction", "software", "engineering", "science", "design", "business", "finance", "marketing"];
    const items = order.map((f) => {
      const p = FIELD_COLORS[f];
      return `<div class="legend-item"><span class="legend-dot" style="background:${p.color};color:${p.color};"></span><span>${p.label}</span></div>`;
    });
    items.push(`<div class="legend-item"><span class="legend-dot" style="background:${COMPANY_STYLE.color};color:${COMPANY_STYLE.color};"></span><span>${COMPANY_STYLE.label}</span></div>`);
    items.push(`<div class="legend-item"><span class="legend-dot" style="background:${USER_STYLE.color};color:${USER_STYLE.color};"></span><span>${USER_STYLE.label}</span></div>`);
    orbitLegend.innerHTML = items.join("");
  }

  function renderCampusSignal() {
    if (!campusMatchList) return;
    const list = state.activeCampus === "all"
      ? nodes.filter((n) => n.type === "student")
      : nodes.filter((n) => n.school === state.activeCampus && n.type === "student");

    if (campusSignalSummary) {
      campusSignalSummary.textContent = state.activeCampus === "all"
        ? `Browsing the full network (${list.length} students).`
        : `${list.length} matching stars on ${state.activeCampus}.`;
    }
    if (!list.length) {
      campusMatchList.innerHTML = `<div class="intel-empty">No matching stars yet.</div>`;
      return;
    }
    campusMatchList.innerHTML = list.slice(0, 10).map((n) =>
      rowMarkup(n, {
        tag: n.connected ? "Connected" : "Suggested",
        tagClass: n.connected ? "is-connected" : "",
      }),
    ).join("");
  }

  function renderSuggested() {
    if (!suggestedConnections) return;

    const sel = state.selectedNode;
    if (suggestedSummary) {
      suggestedSummary.textContent = sel
        ? `${sel.name} · ${sel.role}${sel.school ? ` (${sel.school})` : ""}`
        : "Friend suggestions are coming soon.";
    }

    suggestedConnections.innerHTML =
      `<div class="intel-empty">We&rsquo;ll surface relevant orbits here once your network grows. ` +
      `For now, add connections manually using the Add Connection panel.</div>`;
  }

  function renderMissionStats() {
    if (missionTotalStars) {
      const visible = nodes.filter((n) => n.type !== "hub").length;
      missionTotalStars.textContent = visible;
    }
    if (missionActiveCampus) {
      missionActiveCampus.textContent = state.activeCampus === "all" ? "All Campuses" : state.activeCampus;
    }
    if (missionFocusName) {
      missionFocusName.textContent = state.selectedNode ? state.selectedNode.name : "No focus";
    }
  }

  function renderAll() {
    renderLegend();
    renderCampusSignal();
    renderSuggested();
    renderMissionStats();
  }

  const onResize = () => resizeCanvas();
  window.addEventListener("resize", onResize);
  cleanups.push(() => window.removeEventListener("resize", onResize));

  resizeCanvas();
  updateZoomLabel();
  renderAll();
  syncEmptyOverlay();
  rafId = requestAnimationFrame(loop);

  return () => {
    cancelled = true;
    cancelAnimationFrame(rafId);
    timeoutIds.forEach((id) => clearTimeout(id));
    timeoutIds.clear();
    cleanups.forEach((fn) => {
      try { fn(); } catch {}
    });
  };
}
