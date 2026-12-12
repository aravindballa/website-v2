import * as T from "three";
import { ParametricGeometry } from "three/addons/geometries/ParametricGeometry.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const ink = 0x282939,
  graphite = 0x45465a,
  silver = 0xbac3d2,
  cream = 0xfff6df;
const orange = 0xff782d,
  teal = 0x21bca8;
type Point = [number, number, number];

function screen() {
  const canvas = document.createElement("canvas");
  canvas.width = 800;
  canvas.height = 440;
  const ctx = canvas.getContext("2d")!;
  const sky = ctx.createLinearGradient(0, 0, 0, 390);
  sky.addColorStop(0, "#6151bd");
  sky.addColorStop(0.55, "#ff7986");
  sky.addColorStop(1, "#ffcf72");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 800, 440);
  ctx.fillStyle = "#ffedaa";
  ctx.beginPath();
  ctx.arc(613, 190, 74, 0, Math.PI * 2);
  ctx.fill();
  ["#b05286", "#673e84", "#302957"].forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, 440);
    for (let x = 0; x <= 800; x += 20) {
      ctx.lineTo(
        x,
        235 + i * 60 + 44 * Math.sin(x / 70 + i) + 12 * Math.cos(x / 23),
      );
    }
    ctx.lineTo(800, 440);
    ctx.fill();
  });
  ctx.fillStyle = "#191932ed";
  ctx.beginPath();
  ctx.roundRect(65, 52, 402, 330, 18);
  ctx.fill();
  const colors = ["#ff806e", "#ffc562", "#5be9bc", "#cdafff", "#9adaff"];
  colors.slice(0, 3).forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(91 + i * 21, 76, 6, 0, Math.PI * 2);
    ctx.fill();
  });
  [0, 1, 1, 2, 2, 1, 1, 2, 1, 0].forEach((indent, i) => {
    let x = 92 + indent * 28;
    for (let j = 0; j < (i === 9 ? 1 : 3); j++) {
      ctx.fillStyle = colors[(i + j * 3) % colors.length];
      const width = 20 + ((i * 37 + j * 47) % 82);
      ctx.fillRect(x, 110 + i * 26, width, 10);
      x += width + 12;
    }
  });
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshBasicMaterial({ map });
}

export function renderDesk(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
  });
  renderer.setSize(1500, 1350, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-6.45, 6.45, 5.82, -5.79, 0.1, 60);
  const key = new T.DirectionalLight(0xffead2, 1.9);
  key.position.set(-5, 10, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7 });
  key.shadow.normalBias = 0.012;
  key.shadow.radius = 11;
  const rim = new T.DirectionalLight(0xffddbd, 2);
  rim.position.set(3, 4, -6);
  scene.add(key, rim, new T.HemisphereLight(0xfffaff, 0xe2c1e0, 1.65));

  function group(parent: T.Object3D, ...position: Point) {
    const g = new T.Group();
    parent.add(g);
    g.position.set(...position);
    return g;
  }

  function mesh(
    parent: T.Object3D,
    geometry: T.BufferGeometry,
    color: number | T.Material,
    position: Point,
  ) {
    const material =
      typeof color === "number" ? new T.MeshStandardMaterial({ color }) : color;
    const object = new T.Mesh(geometry, material);
    object.position.set(...position);
    object.castShadow = object.receiveShadow = true;
    parent.add(object);
    return object;
  }

  function box(
    parent: T.Object3D,
    size: Point,
    position: Point,
    color: number | T.Material,
    radius = 0.05,
  ) {
    return mesh(
      parent,
      new RoundedBoxGeometry(...size, 2, radius),
      color,
      position,
    );
  }

  function rod(
    parent: T.Object3D,
    start: Point,
    end: Point,
    radius: number,
    color: number,
  ) {
    const a = new T.Vector3(...start),
      b = new T.Vector3(...end);
    const center = a.clone().lerp(b, 0.5);
    const bar = mesh(
      parent,
      new T.CylinderGeometry(radius, radius, a.distanceTo(b), 32),
      color,
      center.toArray(),
    );
    bar.quaternion.setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      b.sub(a).normalize(),
    );
    return bar;
  }

  function cable(
    parent: T.Object3D,
    points: Point[],
    radius: number,
    color: number,
  ) {
    const curve = new T.CatmullRomCurve3(
      points.map((p) => new T.Vector3(...p)),
    );
    mesh(parent, new T.TubeGeometry(curve, 40, radius, 8), color, [0, 0, 0]);
  }

  const desk = group(scene, 0, 0, 0);
  box(desk, [9.8, 0.42, 4.65], [0, -0.21, 0], 0xe89b55, 0.19);
  box(desk, [9.48, 0.17, 4.34], [0, -0.46, 0], 0xa4522c, 0.08);
  const base = group(scene, 0, 0, 0);
  const middleStage = group(scene, 0, 0, 0);
  box(desk, [7.9, 0.25, 0.44], [0, -0.64, 0], ink);
  for (const x of [-3.94, 3.94]) {
    box(desk, [0.65, 0.21, 3.64], [x, -0.62, 0], ink);
    box(base, [0.68, 0.24, 3.94], [x, -2.02, 0], ink, 0.1);
    box(base, [0.58, 1.62, 0.69], [x, -1.11, 0], ink);
    box(base, [0.6, 0.08, 0.71], [x, -0.31, 0], graphite);
    box(middleStage, [0.51, 1.62, 0.61], [x, -2.04, 0], 0x393a4a);
    box(middleStage, [0.53, 0.065, 0.63], [x, -1.25, 0], ink);
    box(desk, [0.44, 1.62, 0.54], [x, -1.43, 0], graphite);
    for (const z of [-1.64, 1.64])
      box(base, [0.51, 0.09, 0.51], [x, -2.17, z], graphite);
  }
  box(desk, [0.98, 0.25, 0.27], [3.28, -0.48, 2.13], ink);
  box(desk, [0.32, 0.1, 0.02], [3.09, -0.47, 2.27], teal);
  for (const x of [3.42, 3.6])
    rod(desk, [x, -0.47, 2.26], [x, -0.47, 2.29], 0.057, silver);

  const shade = document.createElement("canvas");
  shade.width = shade.height = 128;
  const ctx = shade.getContext("2d")!;
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, "#22132a");
  gradient.addColorStop(1, "#22132a00");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const shadowMap = new T.CanvasTexture(shade);
  function shadow(
    position: Point,
    width: number,
    depth: number,
    opacity: number,
  ) {
    const material = new T.MeshBasicMaterial({
      map: shadowMap,
      transparent: true,
      opacity,
      depthWrite: false,
    });
    const plane = mesh(
      position[1] < 0 ? base : desk,
      new T.PlaneGeometry(width, depth),
      material,
      position,
    );
    plane.rotation.x = -Math.PI / 2;
    plane.castShadow = false;
  }
  shadow([0, -2.22, 0], 11, 6, 0.26);
  for (const x of [-3.94, 3.94]) {
    for (const z of [-1.65, 1.65]) shadow([x, -2.22, z], 1.65, 1.4, 0.36);
  }
  shadow([-3.3, 0.01, 0.14], 3.2, 3.6, 0.55);
  shadow([0.65, 0.01, -1.28], 3.5, 1.85, 0.42);
  shadow([4.14, 0.01, 1.2], 1.47, 1.43, 0.48);
  shadow([0.56, 0.07, 1.04], 4.8, 2, 0.6);
  shadow([2.98, 0.07, 1.09], 1.3, 1.5, 0.5);

  const monitor = group(desk, 0.65, 0, -1.41);
  box(monitor, [1.65, 0.11, 0.93], [0, 0.065, 0.13], silver);
  box(monitor, [0.42, 1.35, 0.28], [0, 0.72, 0], silver);
  box(monitor, [4.1, 2.38, 0.25], [0, 1.98, 0.18], ink, 0.12);
  box(monitor, [3.89, 2.16, 0.025], [0, 1.99, 0.31], screen());
  box(monitor, [0.11, 0.025, 0.02], [0, 0.855, 0.31], teal);
  const laptop = group(desk, -1.73, 0, -0.9);
  const aluminum = new T.MeshStandardMaterial({
    color: 0xe2e6eb,
    metalness: 0.18,
    roughness: 0.35,
  });
  const macBookOutline = new T.Shape();
  macBookOutline.moveTo(-0.52, -0.78);
  macBookOutline.lineTo(0.52, -0.78);
  macBookOutline.quadraticCurveTo(0.6, -0.78, 0.6, -0.7);
  macBookOutline.lineTo(0.6, 0.7);
  macBookOutline.quadraticCurveTo(0.6, 0.78, 0.52, 0.78);
  macBookOutline.lineTo(-0.52, 0.78);
  macBookOutline.quadraticCurveTo(-0.6, 0.78, -0.6, 0.7);
  macBookOutline.lineTo(-0.6, -0.7);
  macBookOutline.quadraticCurveTo(-0.6, -0.78, -0.52, -0.78);
  function laptopLayer(
    x: number,
    depth: number,
    material: number | T.Material,
  ) {
    const plate = new T.ExtrudeGeometry(macBookOutline, {
      depth,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2,
    });
    mesh(laptop, plate, material, [x, 0.87, 0]).rotation.y = Math.PI / 2;
  }
  laptopLayer(-0.052, 0.056, aluminum);
  laptopLayer(0.012, 0.006, ink);
  laptopLayer(0.026, 0.019, aluminum);

  const emblem = new T.Shape();
  emblem.moveTo(0, 0.074);
  emblem.bezierCurveTo(-0.135, 0.14, -0.125, -0.065, -0.048, -0.11);
  emblem.quadraticCurveTo(0, -0.09, 0.045, -0.11);
  emblem.quadraticCurveTo(0.08, -0.11, 0.11, -0.04);
  emblem.bezierCurveTo(0.066, -0.027, 0.062, 0.025, 0.1, 0.05);
  emblem.quadraticCurveTo(0.074, 0.102, 0, 0.074);
  const leaf = new T.Shape();
  leaf.moveTo(0, 0.09);
  leaf.quadraticCurveTo(0, 0.15, 0.06, 0.158);
  leaf.quadraticCurveTo(0.06, 0.097, 0, 0.09);
  const logo = mesh(
    laptop,
    new T.ShapeGeometry([emblem, leaf]),
    0x212226,
    [0.051, 0.87, 0],
  );
  logo.rotation.set(0, Math.PI / 2, Math.PI / 2);
  box(laptop, [0.43, 0.065, 0.96], [0, 0.035, 0], aluminum);
  for (const side of [-1, 1]) {
    box(laptop, [0.05, 0.145, 0.79], [side * 0.083, 0.12, 0], aluminum, 0.018);
  }
  box(desk, [5.26, 0.06, 1.91], [1, 0.035, 1.05], 0x304052);
  const black = 0x16171d;
  const underglow = [
    0x459fff, 0x6565ef, 0xb569ff, 0xf85b89, 0xff754c, 0xffba54, 0x62d994,
  ];
  for (const side of [-1, 1]) {
    const half = group(desk, 0.5 + side * 0.99, 0.07, 0.76);
    half.rotation.y = side * 0.19;
    box(half, [1.47, 0.105, 1.13], [0, 0.055, 0], black);
    box(half, [1.05, 0.105, 0.68], [side * 0.21, 0.055, 0.92], 0x24252b, 0.05);
    for (const x of [-0.51, 0.11])
      rod(half, [side * x, 0.06, 0.54], [side * x, 0.06, 0.62], 0.045, ink);
    for (let col = 0; col < 7; col++) {
      const x = side * (3 - col) * 0.202;
      const offset = [0.04, 0.04, 0, -0.055, -0.025, 0.02, 0.02][col];
      const rows = col === 6 ? 3 : col === 5 ? 4 : 5;
      box(
        half,
        [0.18, 0.03, rows * 0.2],
        [x, 0.113, offset + (rows - 5) * 0.1],
        new T.MeshBasicMaterial({ color: underglow[col] }),
      );
      for (let row = 0; row < rows; row++) {
        const z = (row - 2) * 0.2 + offset;
        box(half, [0.182, 0.12, 0.179], [x, 0.178, z], 0x292a30, 0.027);
      }
    }
    const thumb = group(half, -side * 0.61, 0.01, 0.64);
    thumb.rotation.y = -side * 0.72;
    box(thumb, [0.63, 0.11, 0.55], [0, 0.06, 0], black);
    box(thumb, [0.4, 0.13, 0.18], [-side * 0.096, 0.18, -0.157], 0xff2820);
    for (const x of [-0.2, 0, 0.2])
      box(thumb, [0.177, 0.125, 0.29], [x, 0.17, 0.09], 0x25262c, 0.025);
  }
  cable(
    desk,
    [
      [-0.06, 0.16, 0.2],
      [0.12, 0.13, -0.17],
      [0.88, 0.13, -0.17],
      [1.06, 0.16, 0.2],
    ],
    0.024,
    black,
  );
  const mouse = group(desk, 2.98, 0.07, 1.09);
  mouse.rotation.y = 0.85;
  const mouseShell = 0x424449;
  const rubber = 0x222328;
  const wing = mesh(
    mouse,
    new T.SphereGeometry(1, 32, 16),
    rubber,
    [-0.25, 0.065, 0.08],
  );
  wing.scale.set(0.27, 0.064, 0.33);
  wing.rotation.y = -0.3;
  for (let i = 0; i < 5; i++) {
    const z = 0.015 + i * 0.044;
    cable(
      mouse,
      [
        [-0.447, 0.102, z],
        [-0.4, 0.12, z - 0.025],
        [-0.26, 0.14, z - 0.04],
      ],
      0.007,
      mouseShell,
    );
  }
  const contour = new T.CatmullRomCurve3([
    // Half-width, crown height and distance along the mouse.
    new T.Vector3(0.001, 0.095, -0.598),
    new T.Vector3(0.24, 0.18, -0.566),
    new T.Vector3(0.29, 0.245, -0.4),
    new T.Vector3(0.295, 0.36, -0.13),
    new T.Vector3(0.32, 0.455, 0.12),
    new T.Vector3(0.336, 0.406, 0.34),
    new T.Vector3(0.25, 0.27, 0.53),
    new T.Vector3(0.001, 0.075, 0.62),
  ]);
  const curve = (x: number) => Math.sign(x) * Math.pow(Math.abs(x), 0.58);
  const shell = new ParametricGeometry(
    (u, v, point) => {
      const { x: width, y: height, z } = contour.getPoint(v);
      const a = u * Math.PI * 2;
      const x = width * curve(Math.cos(a));
      const top = (curve(Math.sin(a)) + 1) / 2;
      point.set(x, 0.012 + top * (height - 0.012 - 0.23 * x), z + 0.13 * x);
    },
    48,
    48,
  );
  const finish = new T.MeshStandardMaterial({
    color: mouseShell,
    roughness: 0.54,
    side: T.DoubleSide,
  });
  mesh(mouse, shell, finish, [0, 0, 0]);
  cable(
    mouse,
    [
      [0, 0.18, -0.567],
      [0, 0.248, -0.4],
      [0, 0.36, -0.13],
    ],
    0.011,
    black,
  );
  cable(
    mouse,
    [
      [-0.284, 0.34, -0.11],
      [-0.2, 0.404, -0.11],
      [0, 0.362, -0.13],
      [0.21, 0.278, -0.14],
      [0.284, 0.2, -0.13],
    ],
    0.011,
    black,
  );
  box(mouse, [0.13, 0.06, 0.24], [0, 0.277, -0.322], black, 0.027).rotation.x =
    -0.4;
  rod(mouse, [-0.046, 0.294, -0.328], [0.046, 0.294, -0.328], 0.095, silver);
  rod(mouse, [-0.012, 0.294, -0.328], [0.012, 0.294, -0.328], 0.097, graphite);
  rod(mouse, [-0.31, 0.305, -0.04], [-0.31, 0.305, 0.133], 0.062, silver);
  rod(mouse, [-0.31, 0.305, 0.031], [-0.31, 0.305, 0.055], 0.064, graphite);
  box(mouse, [0.079, 0.033, 0.1], [0, 0.408, -0.035], black, 0.016).rotation.x =
    -0.4;
  rod(mouse, [0, 0.436, 0.046], [0, 0.456, 0.046], 0.017, 0x47ee82);

  const printer = group(desk, -3.3, 0, 0.14);
  box(printer, [2.39, 0.44, 2.29], [0, 0.25, 0], cream, 0.13);
  box(printer, [1.95, 0.18, 2.1], [0, 0.52, 0.24], graphite);
  box(printer, [2.14, 0.07, 2.13], [0, 0.65, 0.26], 0xc68e47);
  for (const x of [-1.09, 1.09]) {
    box(printer, [0.24, 2.65, 0.34], [x, 1.65, -0.29], cream);
    box(printer, [0.105, 2.43, 0.06], [x, 1.67, -0.1], silver);
    box(printer, [0.34, 0.48, 0.46], [x, 2, -0.23], graphite);
  }
  box(printer, [2.42, 0.25, 0.36], [0, 3, -0.29], cream);
  box(printer, [2.29, 0.24, 0.21], [0, 2, 0.01], silver);
  box(printer, [0.63, 0.79, 0.54], [-0.25, 1.93, 0.26], cream, 0.1);
  rod(printer, [-0.25, 1.91, 0.52], [-0.25, 1.91, 0.58], 0.2, graphite);
  rod(printer, [-0.25, 1.91, 0.58], [-0.25, 1.91, 0.59], 0.09, teal);
  box(printer, [0.19, 0.15, 0.21], [-0.25, 1.49, 0.26], ink);
  rod(printer, [0.65, 3, 0], [0.65, 3.69, 0], 0.07, ink);
  rod(printer, [0.29, 3.63, 0], [1, 3.63, 0], 0.45, orange);
  for (const x of [0.28, 1])
    rod(printer, [x, 3.63, 0], [x + 0.06, 3.63, 0], 0.52, graphite);
  rod(printer, [1.06, 3.63, 0], [1.12, 3.63, 0], 0.15, silver);
  cable(
    printer,
    [
      [0.46, 4, 0],
      [-0.65, 4.08, 0],
      [-0.7, 3.45, 0.16],
      [-0.25, 2.32, 0.26],
    ],
    0.034,
    ink,
  );
  box(printer, [0.71, 0.47, 0.13], [0.89, 0.45, 1.29], ink).rotation.x = -0.55;
  box(printer, [0.55, 0.31, 0.025], [0.89, 0.5, 1.36], teal).rotation.x = -0.55;
  for (const x of [-0.98, 0.98]) {
    for (const z of [-0.72, 1.24])
      rod(printer, [x, 0.685, z], [x, 0.69, z], 0.026, graphite);
  }

  const arm = group(desk, 4.48, 0, -1.39);
  rod(arm, [0, 0, 0], [0, 0.56, 0], 0.19, ink);
  const joints: Point[] = [
    [0, 0.42, 0],
    [0.08, 2.52, 0.34],
    [-1.06, 1.94, 1.31],
  ];
  for (const [i, [x, y, z]] of joints.entries()) {
    if (i) rod(arm, joints[i - 1], joints[i], 0.102, ink);
    rod(arm, [x, y, z - 0.16], [x, y, z + 0.16], 0.18, graphite);
    rod(arm, [x, y, z + 0.16], [x, y, z + 0.18], 0.085, silver);
  }
  cable(
    arm,
    [
      [0, 0.31, 0.13],
      [-0.12, 2.56, 0.5],
      [-0.98, 2.1, 1.38],
      [-0.88, 1.68, 1.21],
    ],
    0.031,
    ink,
  );
  const yoke = group(arm, -1.06, 1.35, 1.31);
  yoke.rotation.y = 0.76;
  rod(yoke, [0, 0.39, 0], [0, 0.6, 0], 0.093, black);
  box(yoke, [0.17, 0.09, 0.71], [0, 0.4, 0], black);
  for (const side of [-1, 1]) {
    box(yoke, [0.16, 0.43, 0.07], [0, 0.2, side * 0.32], black);
    rod(yoke, [0, 0, side * 0.22], [0, 0, side * 0.37], 0.14, black);
    rod(yoke, [0, 0, side * 0.37], [0, 0, side * 0.394], 0.105, graphite);
    rod(yoke, [0, 0, side * 0.394], [0, 0, side * 0.4], 0.072, black);
  }
  const mic = group(yoke, 0, 0, 0);
  mic.rotation.z = -0.24;
  rod(mic, [-0.42, 0, 0], [0.58, 0, 0], 0.242, black);
  rod(mic, [0.58, 0, 0], [0.61, 0, 0], 0.225, graphite);
  rod(mic, [-0.91, 0, 0], [-0.39, 0, 0], 0.262, 0x34353b);
  for (const x of [-0.91, -0.64, -0.42])
    rod(mic, [x, 0, 0], [x + 0.042, 0, 0], 0.274, black);
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12;
    const y = 0.26 * Math.sin(a),
      z = 0.26 * Math.cos(a);
    rod(mic, [-0.9, y, z], [-0.41, y, z], 0.009, black);
  }
  rod(mic, [-0.29, 0, 0.23], [-0.29, 0, 0.25], 0.062, graphite);
  rod(mic, [-0.29, 0, 0.25], [-0.29, 0, 0.26], 0.043, black);
  cable(
    mic,
    [
      [0.6, 0, 0],
      [0.82, 0, 0],
      [0.77, 0.41, 0],
      [0.24, 0.55, 0],
    ],
    0.033,
    black,
  );
  const plant = group(desk, 4.14, 0, 1.2);
  mesh(
    plant,
    new T.CylinderGeometry(0.39, 0.29, 0.56, 32),
    cream,
    [0, 0.28, 0],
  );
  rod(plant, [0, 0.55, 0], [0, 0.57, 0], 0.35, 0x654334);
  for (let i = 0; i < 10; i++) {
    const angle = i * 2.4;
    const leaf = mesh(
      plant,
      new T.SphereGeometry(1, 16, 12),
      i % 2 ? 0x269877 : 0x8bc94f,
      [0.2 * Math.cos(angle), 0.79, 0.2 * Math.sin(angle)],
    );
    leaf.scale.set(0.142, 0.38, 0.114);
    leaf.rotation.order = "YXZ";
    leaf.rotation.y = -angle;
    leaf.rotation.z = -0.25 - i * 0.085;
  }

  let angle = 0.46;
  let height = 0;
  let target = 0;
  let frame = 0;
  let lastTime = 0;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  function draw(time: number) {
    frame = 0;
    const step = reducedMotion.matches ? 1 : Math.max(time - lastTime, 0) / 850;
    lastTime = time;
    height += T.MathUtils.clamp(target - height, -step, step);
    const lift = 1.4 * T.MathUtils.smoothstep(height, 0, 1);
    base.position.y = -1.4 - lift;
    middleStage.position.y = -lift / 2;
    camera.position.set(20 * Math.sin(angle), 11 - lift, 20 * Math.cos(angle));
    camera.lookAt(0, 0.66 - lift, 0);
    renderer.render(scene, camera);
    if (height !== target) schedule();
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  draw(performance.now());
  renderer.shadowMap.autoUpdate = false;
  canvas.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" || reducedMotion.matches) return;
    angle = 0.46 + (event.offsetX / canvas.clientWidth - 0.5) * 0.28;
    schedule();
  });
  canvas.addEventListener("pointerleave", () => {
    angle = 0.46;
    schedule();
  });
  return (standing: boolean) => {
    target = Number(standing);
    lastTime = performance.now();
    schedule();
  };
}
