import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

// All dimensions are in the same model space. The front panel faces +Z.
export function createMachine(canvas, keyTarget, display, renderer) {
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-5, 5, 4, -4, 0.1, 100);
  const rig = new T.Group();
  scene.add(rig, new T.HemisphereLight(0xfff8ef, 0xb79b7d, 1.37));
  const sun = new T.DirectionalLight(0xfff6e9, 2.25);
  sun.position.set(-5, 8, 5);
  scene.add(sun);
  const rim = new T.DirectionalLight(0xfff6ef, 1.6);
  rim.position.set(2, 4, -4);
  scene.add(rim);
  const cream = 0xe3d1b6,
    ivory = 0xf2e4d1,
    inset = 0x94816d,
    charcoal = 0x302921,
    orange = 0xff5709;
  const geometries = new Map(),
    materials = new Map();
  function mesh(parent, geo, mat, x, y, z) {
    const obj = new T.Mesh(geo, mat);
    obj.position.set(x, y, z);
    parent.add(obj);
    return obj;
  }
  function box(parent, x, y, z, w, h, d, color = cream, r = 0.04) {
    const id = [w, h, d, r].join();
    if (!geometries.has(id))
      geometries.set(id, new RoundedBoxGeometry(w, h, d, r > 0.08 ? 4 : 1, r));
    if (!materials.has(color))
      materials.set(
        color,
        new T.MeshStandardMaterial({ color, roughness: 0.62 }),
      );
    return mesh(parent, geometries.get(id), materials.get(color), x, y, z);
  }
  function texture(w, h, paint) {
    const el = document.createElement("canvas");
    el.width = w;
    el.height = h;
    paint(el.getContext("2d"), w, h);
    const map = new T.CanvasTexture(el);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = Math.min(
      8,
      renderer.capabilities?.getMaxAnisotropy() ?? 1,
    );
    return new T.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
    });
  }
  function panel(parent, x, y, z, w, h, mat, flat = false) {
    const obj = mesh(parent, new T.PlaneGeometry(w, h), mat, x, y, z);
    if (flat) obj.rotation.x = -Math.PI / 2;
    return obj;
  }
  function print(text, color = "#211c17", bg = null) {
    return texture(384, 96, (c, w, h) => {
      if (bg) {
        c.fillStyle = bg;
        c.fillRect(0, 0, w, h);
      }
      c.fillStyle = color;
      c.font = "bold 68px monospace";
      c.textAlign = "center";
      c.fillText(text, w / 2, 72, w - 18);
    });
  }
  const shadow = texture(256, 256, (c, w, h) => {
    let g = c.createRadialGradient(128, 128, 12, 128, 128, 128);
    g.addColorStop(0, "#30170099");
    g.addColorStop(0.55, "#32160055");
    g.addColorStop(1, "#33160000");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
  function shade(x, z, w, h) {
    panel(rig, x, 0.002, z, w, h, shadow, true);
  }
  shade(0.2, -1, 8.1, 5.8);
  shade(0.05, -0.9, 7, 4);
  // Housing, feet and ventilation
  for (let x of [-2.25, 2.25])
    for (let z of [-2.25, 0.05]) box(rig, x, 0.1, z, 0.54, 0.2, 0.48, charcoal);
  box(rig, 0, 0.43, -1.05, 5.45, 0.64, 3.25, 0xc5b39b, 0.11);
  box(rig, 0, 2.41, -1.24, 6, 3.5, 3.45, cream, 0.19);
  box(rig, 0, 2.41, 0.415, 5.99, 3.47, 0.36, 0xb19d83, 0.15);
  box(rig, 0, 2.41, 0.51, 5.96, 3.44, 0.31, cream, 0.145);
  for (let i = 0; i < 45; i++)
    box(
      rig,
      -2.31 + i * 0.105,
      0.445,
      0.58,
      0.047,
      0.315,
      0.024,
      0x665441,
      0.01,
    );
  for (let s of [-1, 1]) {
    for (let i = 0; i < 19; i++)
      box(
        rig,
        s * 3,
        2.57,
        -2.55 + i * 0.105,
        0.018,
        1.96,
        0.045,
        0x716250,
        0.008,
      );
    for (let i = 0; i < 11; i++)
      box(
        rig,
        s * 1.89,
        1.5 + i * 0.17,
        -2.965,
        1.4,
        0.063,
        0.018,
        0x716250,
        0.008,
      );
  }
  box(rig, 0, 1.44, -2.967, 1.92, 0.77, 0.075, inset);
  for (let i = 0; i < 3; i++)
    box(rig, -0.58 + i * 0.58, 1.45, -3.012, 0.38, 0.28, 0.035, charcoal);
  panel(rig, 0, 2.4, -2.972, 1.4, 0.38, print("RB–01")).rotation.y = Math.PI;
  // Stepped bezel and curved glass
  const cx = -1.06,
    cy = 2.42;
  box(rig, cx, cy, 0.67, 3.43, 2.95, 0.17, 0xf4e4ca, 0.085);
  box(rig, cx, cy, 0.703, 3.32, 2.84, 0.17, 0x98856d, 0.085);
  box(rig, cx, cy, 0.74, 3.21, 2.73, 0.16, 0x51483c, 0.08);
  const face = texture(768, 640, (c, w, h) => {
    const g = c.createRadialGradient(360, 285, 55, 360, 280, 440);
    g.addColorStop(0, "#333632");
    g.addColorStop(0.78, "#212321");
    g.addColorStop(1, "#090909");
    c.fillStyle = g;
    c.beginPath();
    c.roundRect(0, 0, w, h, 64);
    c.fill();
    c.clip();
    c.save();
    c.transform(1, -0.16, -0.32, 1, 0, 0);
    let light = c.createLinearGradient(0, 0, 0, 340);
    light.addColorStop(0, "#ffffff44");
    light.addColorStop(1, "#ffffff00");
    c.fillStyle = light;
    c.fillRect(110, 0, 54, 340);
    c.fillRect(174, 0, 104, 340);
    c.restore();
    c.fillStyle = "#a1fec3";
    c.shadowColor = "#4efa8c";
    c.shadowBlur = 19;
    for (let i = -10; i <= 10; i++)
      for (let j = -10; j <= 10; j++) {
        const d = Math.hypot(i, j);
        if (
          (d > 9.25 && d < 10.4) ||
          (Math.abs(i) === 3 && j >= -4 && j <= -1) ||
          (j === 5 - Math.round((i * i) / 9) && Math.abs(i) <= 4)
        )
          c.fillRect(376 + i * 15, 312 + j * 15, 15, 15);
      }
    c.fillStyle = "#0002";
    for (let i = 0; i < h; i += 4) c.fillRect(0, i, w, 1);
  });
  const glass = new T.PlaneGeometry(3.14, 2.66, 32, 32);
  const pos = glass.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i);
    pos.setXYZ(
      i,
      x * (1 - 0.018 * y * y),
      y * (1 - 0.012 * x * x),
      0.105 * (1 - (x * x) / 2.5) * (1 - (y * y) / 1.8),
    );
  }
  const screen = mesh(rig, glass, face, cx, cy, 0.825);
  box(rig, cx, cy, 0.786, 3.17, 2.7, 0.07, 0x141815);
  // Drives, eject switches and system disk
  for (let y of [3.15, 2.24]) {
    box(rig, 1.78, y, 0.665, 1.93, 0.34, 0.103, 0xa08c70);
    box(rig, 1.78, y, 0.717, 1.83, 0.145, 0.052, 0x241d16);
    box(rig, 2.48, y, 0.765, 0.39, 0.16, 0.125, cream, 0.024);
    box(rig, 2.78, y - 0.14, 0.68, 0.095, 0.08, 0.066, orange, 0.012);
  }
  panel(rig, 2.1, 1.13, 0.673, 1.05, 0.245, print("RB–01"));
  const disk = new T.Group();
  rig.add(disk);
  disk.position.set(1.59, 3.15, 0.86);
  box(disk, 0, 0, 0, 1.28, 0.083, 1.31, orange, 0.025);
  panel(
    disk,
    0,
    0.043,
    0.365,
    1,
    0.46,
    print("Rick OS", "#241908", "#f9ebd2"),
    true,
  );
  // Keyboard and individual keycaps
  shade(-0.32, 2.44, 7.5, 2.8);
  const board = new T.Group();
  rig.add(board);
  board.position.set(-0.5, 0.22, 2.42);
  board.rotation.x = 0.095;
  box(board, 0, 0, 0, 4.98, 0.29, 1.67, cream, 0.085);
  box(board, 0, 0.146, 0, 4.72, 0.026, 1.41, 0x594937);
  let enter;
  const rows = [
    "Esc 1 2 3 4 5 6 7 8 9 0 - + Del 7 8 9",
    "Tab Q W E R T Y U I O P [ ] 4 5 6",
    "Caps A S D F G H J K L ; Enter 1 2 3",
    "Shift Z X C V B N M , . / Shift 0 . +",
    "Ctrl Alt Space Alt Ctrl Left Up Right",
  ];
  rows.forEach((row, i) => {
    let x = -2.32;
    const labels = row.split(" ");
    const width = labels.map(
      (l) =>
        ({
          Enter: 2.9,
          Shift: 1.85,
          Caps: 2,
          Space: 8,
          Tab: 2,
          Ctrl: 1.5,
          Alt: 1.5,
        })[l] || 1,
    );
    const unit = 4.64 / width.reduce((a, b) => a + b);
    labels.forEach((l, j) => {
      const w = width[j] * unit;
      const key = box(
        board,
        x + w / 2,
        0.232,
        (i - 2) * 0.268,
        w - 0.018,
        0.165,
        0.248,
        l === "Enter" || l === "Esc" ? orange : i === 4 ? cream : ivory,
        0.036,
      );
      if (l === "Enter") enter = key;
      if (l !== "Space")
        panel(
          key,
          0,
          0.084,
          0,
          Math.min(w - 0.04, 0.39),
          0.126,
          print(l),
          true,
        );
      x += w;
    });
  });
  shade(2.64, 2.4, 1.5, 2.1);
  box(rig, 2.53, 0.2, 2.4, 0.74, 0.395, 1.17, cream, 0.145);
  box(rig, 2.53, 0.348, 2.14, 0.646, 0.136, 0.5, ivory, 0.063);
  function cable(points) {
    const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
    mesh(
      rig,
      new T.TubeGeometry(path, 48, 0.035, 8, false),
      materials.get(cream),
      0,
      0,
      0,
    );
  }
  cable([
    [2.53, 0.23, 1.95],
    [2.65, 0.073, 1.43],
    [3.37, 0.06, 0.7],
    [3.34, 0.05, -0.32],
    [2.53, 0.22, -1],
  ]);
  cable([
    [-1.9, 0.25, 1.66],
    [-2.2, 0.1, 1.12],
    [-1.86, 0.23, 0.5],
  ]);
  let yaw = -0.32,
    pitch = 0.24,
    frame,
    disposed = false;
  const homeYaw = yaw;
  function project(obj) {
    const p = obj.getWorldPosition(new T.Vector3()).project(camera);
    return [
      ((p.x + 1) * canvas.clientWidth) / 2,
      ((1 - p.y) * canvas.clientHeight) / 2,
    ];
  }
  // The display frame has the glass aspect ratio and covers the viewport
  // at 1:1. The page inside it keeps the browser's actual viewport size.
  let frameWidth, frameHeight;
  function draw() {
    if (disposed) return;
    rig.rotation.y = yaw;
    camera.position.set(0, 1.87 + 20 * Math.sin(pitch), 20 * Math.cos(pitch));
    camera.lookAt(0, 1.87, 0);
    const aspect = canvas.clientWidth / canvas.clientHeight;
    const half = Math.max(3.41 + Math.max(0, pitch - 0.24) * 2, 4.31 / aspect);
    Object.assign(camera, {
      left: -half * aspect,
      right: half * aspect,
      top: half,
      bottom: -half,
    });
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    const [x, y] = project(enter);
    keyTarget.style.left = x + "px";
    keyTarget.style.top = y + "px";
    keyTarget.style.width =
      Math.max(34, (0.77 * canvas.clientHeight) / (2 * half)) + "px";
    keyTarget.hidden = Math.cos(yaw) < 0.35;
    // The orthographic projection of the glass is affine. Match its three
    // corners so the live page stays attached as the computer rotates.
    const rect = canvas.getBoundingClientRect();
    const corner = (x, y) => {
      const point = screen
        .localToWorld(new T.Vector3(x, y, 0.035))
        .project(camera);
      return [
        rect.x + ((1 + point.x) * rect.width) / 2,
        rect.y + ((1 - point.y) * rect.height) / 2,
      ];
    };
    const [left, top] = corner(-1.52, 1.28);
    const [right, tilt] = corner(1.52, 1.28);
    const [bottomX, bottom] = corner(-1.52, -1.28);
    display.style.transform = new DOMMatrix([
      (right - left) / frameWidth,
      (tilt - top) / frameWidth,
      (bottomX - left) / frameHeight,
      (bottom - top) / frameHeight,
      left,
      top,
    ]).toString();
    display.style.visibility = Math.cos(yaw) > 0.1 ? "visible" : "hidden";
  }
  function resize() {
    const aspect = 3.04 / 2.56;
    frameWidth = Math.max(innerWidth, innerHeight * aspect);
    frameHeight = frameWidth / aspect;
    display.style.width = frameWidth + "px";
    display.style.height = frameHeight + "px";
    display.style.setProperty(
      "--cover",
      Math.max(frameWidth / innerWidth, frameHeight / innerHeight),
    );
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    draw();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  return {
    rotate(dx, dy) {
      yaw += dx;
      pitch = T.MathUtils.clamp(pitch + dy, 0.1, 0.85);
      draw();
    },
    reset() {
      yaw = homeYaw;
      pitch = 0.24;
      draw();
    },
    press(active) {
      enter.position.y = active ? 0.162 : 0.232;
      draw();
    },
    async boot() {
      const start = performance.now(),
        delta = Math.atan2(Math.sin(-yaw), Math.cos(-yaw)),
        p = pitch;
      const initial = yaw;
      await new Promise((resolve) => {
        function step(now) {
          const t = Math.min(1, (now - start) / 480),
            ease = 1 - (1 - t) ** 3;
          yaw = initial + delta * ease;
          pitch = p * (1 - ease);
          disk.position.z = 0.86 - 0.93 * t;
          // Dim the standby face only as the phosphor sweep takes over.
          face.opacity = 1 - t ** 6;

          draw();
          if (t < 1 && !disposed) frame = requestAnimationFrame(step);
          else resolve();
        }
        step(start);
      });
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      scene.traverse((obj) => {
        obj.geometry?.dispose();
        obj.material?.map?.dispose();
        obj.material?.dispose();
      });
      renderer.dispose?.();
    },
  };
}

export function gpuRenderer(canvas) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!gl) return null;
  const renderer = new T.WebGLRenderer({
    canvas,
    context: gl,
    alpha: true,
    antialias: true,
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  return renderer;
}
