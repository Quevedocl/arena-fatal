import * as THREE from './vendor/three.module.js';

const GRADIENT = (() => {
  const tex = new THREE.DataTexture(new Uint8Array([70, 145, 235]), 3, 1, THREE.RedFormat);
  tex.minFilter = tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
})();

const C = (v, fallback = '#ffffff') => new THREE.Color(v || fallback);
const toon = (color, opts = {}) => new THREE.MeshToonMaterial({
  color: C(color), gradientMap: GRADIENT,
  emissive: C(opts.emissive || '#000000'), emissiveIntensity: opts.emissiveIntensity || 0
});

function outline(mesh, amount = 1.055) {
  const m = new THREE.Mesh(mesh.geometry, new THREE.MeshBasicMaterial({ color: 0x070910, side: THREE.BackSide }));
  m.scale.setScalar(amount);
  m.castShadow = false;
  mesh.add(m);
  return mesh;
}

function faceTexture(data) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  const p = data.palette || {};
  g.fillStyle = p.skin || '#c99068'; g.fillRect(0, 0, 256, 256);
  // Volumen anime y línea de pelo, derivados del color real de la skin.
  const hair = p.hair || '#211a16';
  g.fillStyle = hair;
  g.beginPath(); g.arc(128, 82, 88, Math.PI, Math.PI * 2); g.fill();
  g.beginPath(); g.moveTo(45, 84); g.lineTo(78, 116); g.lineTo(104, 78); g.lineTo(128, 112); g.lineTo(155, 76); g.lineTo(183, 116); g.lineTo(215, 84); g.lineTo(205, 35); g.lineTo(54, 35); g.closePath(); g.fill();
  const dark = '#11151c';
  g.fillStyle = dark;
  g.beginPath(); g.ellipse(88, 132, 17, 11, 0, 0, Math.PI * 2); g.ellipse(168, 132, 17, 11, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = p.accent || '#ff8a3c';
  g.beginPath(); g.arc(88, 132, 5, 0, Math.PI * 2); g.arc(168, 132, 5, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#7e493b'; g.lineWidth = 5; g.lineCap = 'round';
  g.beginPath(); g.moveTo(110, 185); g.quadraticCurveTo(128, 198, 146, 185); g.stroke();
  if (data.accessory === 'beard' || data.hair === 'bald') {
    g.fillStyle = hair; g.beginPath(); g.moveTo(76, 172); g.quadraticCurveTo(128, 244, 180, 172); g.lineTo(170, 210); g.quadraticCurveTo(128, 250, 86, 210); g.closePath(); g.fill();
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.needsUpdate = true; return tex;
}

function limb(parent, name, length, radius, material, bones, x = 0, y = 0, z = 0, rot = 0) {
  const b = new THREE.Bone(); b.name = name; b.position.set(x, y, z); b.rotation.z = rot; parent.add(b); bones[name] = b;
  const mesh = outline(new THREE.Mesh(new THREE.CapsuleGeometry(radius, Math.max(0.08, length - radius * 2), 6, 10), material));
  mesh.position.y = -length * 0.5; b.add(mesh); mesh.castShadow = mesh.receiveShadow = true;
  return b;
}

function gear(parent, geo, material, pos, scale = 1, rot = [0, 0, 0]) {
  const m = outline(new THREE.Mesh(geo, material), 1.045);
  m.position.set(...pos); m.rotation.set(...rot); m.scale.setScalar(scale); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
}

function makeHair(head, data) {
  const p = data.palette || {}, m = toon(p.hair || '#201a16'), accent = toon(p.accent || '#ff8a3c');
  const group = new THREE.Group(); group.name = 'hairFX'; head.add(group);
  const style = data.hair || 'short';
  const cap = style === 'afro' ? new THREE.SphereGeometry(.31, 12, 8) : new THREE.SphereGeometry(.245, 16, 10);
  gear(group, cap, m, [0, .07, -.02], style === 'afro' ? 1.18 : 1.02);
  if (style === 'spiky') for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    gear(group, new THREE.ConeGeometry(.055, .28 + (i % 3) * .06, 5), m, [Math.cos(a) * .19, .14 + (i % 2) * .03, Math.sin(a) * .13], 1, [Math.cos(a) * .55, 0, -Math.sin(a) * .55]);
  }
  if (style === 'long' || style === 'ponytail') gear(group, new THREE.BoxGeometry(.36, .66, .20), m, [0, -.35, -.12], 1, [.08, 0, 0]);
  if (style === 'ponytail') gear(group, new THREE.ConeGeometry(.10, .48, 8), m, [0, -.08, -.38], 1, [2.55, 0, 0]);
  if (style === 'bun') gear(group, new THREE.SphereGeometry(.12, 12, 8), m, [0, .10, -.27]);
  if (style === 'cap' || style === 'beanie') {
    gear(group, new THREE.SphereGeometry(.285, 16, 8, 0, Math.PI * 2, 0, Math.PI * .52), accent, [0, .09, -.01]);
    gear(group, new THREE.BoxGeometry(.38, .04, .20), accent, [0, .05, .24]);
  }
  if (style === 'bald') group.visible = false;
  return group;
}

function makeAccessory(head, data) {
  const g = new THREE.Group(); g.name = 'accessoryFX'; head.add(g);
  const dark = toon('#131820'), acc = toon(data.palette?.accent || '#ff8a3c'), metal = toon('#b9c7d4');
  if (data.accessory === 'glasses' || data.accessory === 'glasses2') {
    for (const s of [-1, 1]) gear(g, new THREE.BoxGeometry(.115, .065, .025), dark, [.11 * s, -.005, .245]);
    gear(g, new THREE.BoxGeometry(.08, .02, .025), dark, [0, 0, .245]);
  }
  if (data.accessory === 'beard') gear(g, new THREE.ConeGeometry(.12, .22, 6), toon(data.palette?.hair), [0, -.20, .15], 1, [.1, 0, 0]);
  if (data.accessory === 'headband') { gear(g, new THREE.TorusGeometry(.245, .025, 6, 18), acc, [0, .02, 0], 1, [Math.PI / 2, 0, 0]); gear(g, new THREE.BoxGeometry(.12, .10, .025), metal, [0, .02, .245]); }
  if (data.accessory === 'scarf' || data.accessory === 'sash') gear(g, new THREE.TorusGeometry(.18, .045, 8, 16), acc, [0, -.19, 0], 1, [Math.PI / 2, 0, 0]);
  return g;
}

function makeOutfit(b, data) {
  const p = data.palette || {}, kind = data.outfit || 'shirt';
  const top = toon(p.top || '#536070'), inner = toon(p.inner || '#e9e9ec'), accent = toon(p.accent || '#ff8a3c');
  const g = new THREE.Group(); g.name = 'outfitFX'; b.chest.add(g);
  if (kind === 'coat') { gear(g, new THREE.BoxGeometry(.62, .72, .30), top, [0, -.05, 0]); gear(g, new THREE.BoxGeometry(.08, .8, .08), accent, [.23, -.06, .20]); gear(g, new THREE.BoxGeometry(.08, .8, .08), accent, [-.23, -.06, .20]); }
  else if (kind === 'hoodie') gear(g, new THREE.SphereGeometry(.37, 12, 8, 0, Math.PI * 2, 0, Math.PI * .60), top, [0, .10, -.18], 1, [.55, 0, 0]);
  else if (kind === 'vest' || kind === 'armor') { gear(g, new THREE.BoxGeometry(.74, .55, .50), top, [0, -.02, 0]); gear(g, new THREE.BoxGeometry(.24, .25, .04), accent, [0, .02, .28]); }
  else if (kind === 'jersey' || kind === 'shirt') { gear(g, new THREE.BoxGeometry(.52, .42, .04), accent, [0, -.04, .30]); gear(g, new THREE.BoxGeometry(.07, .36, .03), inner, [0, -.06, .325]); }
  else if (kind === 'suit') { gear(g, new THREE.BoxGeometry(.08, .48, .04), accent, [.13, -.04, .30]); gear(g, new THREE.BoxGeometry(.08, .48, .04), accent, [-.13, -.04, .30]); }
  else if (kind === 'apron') gear(g, new THREE.BoxGeometry(.52, .62, .035), inner, [0, -.18, .31]);
  else if (kind === 'skirt') gear(g, new THREE.CylinderGeometry(.27, .48, .34, 12, 1, true), top, [0, -.38, 0]);
  else gear(g, new THREE.BoxGeometry(.62, .45, .42), top, [0, -.03, 0]);
  return g;
}

export function buildProceduralCharacter(data) {
  const root = new THREE.Group(); root.name = `FenixProcedural_${data.id}`;
  const bones = {};
  const p = data.palette || {};
  const height = 3.10 * (data.height || 1) * (data.scale || 1);
  const build = data.build || 1;
  const skin = toon(p.skin || '#c99068'), top = toon(p.top || '#536070'), bottom = toon(p.bottom || '#303844'), shoe = toon(p.shoe || '#1b1d22');
  const rootBone = new THREE.Bone(); rootBone.name = 'root'; root.add(rootBone); bones.root = rootBone;
  const hips = new THREE.Bone(); hips.name = 'hips'; hips.position.y = .98 * height / 3.1; rootBone.add(hips); bones.hips = hips;
  const spine = new THREE.Bone(); spine.name = 'spine'; spine.position.y = .28; hips.add(spine); bones.spine = spine;
  const chest = new THREE.Bone(); chest.name = 'chest'; chest.position.y = .38; spine.add(chest); bones.chest = chest;
  const neck = new THREE.Bone(); neck.name = 'neck'; neck.position.y = .28; chest.add(neck); bones.neck = neck;
  const head = new THREE.Bone(); head.name = 'head'; head.position.y = .20; neck.add(head); bones.head = head;
  const hairBone = new THREE.Bone(); hairBone.name = 'hair'; hairBone.position.y = .05; head.add(hairBone); bones.hair = hairBone;

  const torso = outline(new THREE.Mesh(new THREE.CapsuleGeometry(.28 * build, .48 * (data.height || 1), 8, 12), top)); torso.position.y = .08; torso.castShadow = torso.receiveShadow = true; chest.add(torso);
  const neckMesh = outline(new THREE.Mesh(new THREE.CylinderGeometry(.095, .11, .18, 8), skin)); neckMesh.position.y = -.02; neck.add(neckMesh);
  const headMesh = outline(new THREE.Mesh(new THREE.SphereGeometry(.22, 16, 12), skin)); headMesh.scale.set(1.02 * build, 1.15, .92); headMesh.position.z = .01; headMesh.castShadow = headMesh.receiveShadow = true; head.add(headMesh);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(.31, .31), new THREE.MeshBasicMaterial({ map: faceTexture(data), transparent: true })); face.position.set(0, -.01, .215); face.name = 'faceTexture'; head.add(face);
  makeHair(hairBone, data); makeAccessory(head, data); makeOutfit({ chest, hips }, data);

  const shoulders = [.22 * build, -.22 * build];
  for (const s of [1, -1]) {
    const side = s > 0 ? 'R' : 'L';
    const arm = limb(chest, 'upperArm' + side, .36, .075 * build, top, bones, shoulders[s > 0 ? 0 : 1], .16, 0, s * .08);
    limb(arm, 'foreArm' + side, .34, .065 * build, skin, bones, 0, -.34, 0);
    limb(bones['foreArm' + side], 'hand' + side, .18, .07 * build, skin, bones, 0, -.30, 0);
    const thigh = limb(hips, 'thigh' + side, .48, .12 * build, bottom, bones, s * .13 * build, -.08, 0, 0);
    const shin = limb(thigh, 'shin' + side, .47, .095 * build, bottom, bones, 0, -.47, 0, 0);
    const foot = limb(shin, 'foot' + side, .25, .085 * build, shoe, bones, 0, -.46, .055, 0);
    foot.rotation.x = -0.10;
  }
  // Detalles de ropa y suela para que la silueta no sea un maniquí genérico.
  gear(hips, new THREE.BoxGeometry(.44 * build, .10, .40), toon(p.accent || '#ff8a3c'), [0, .02, .01]);
  gear(chest, new THREE.BoxGeometry(.12, .10, .04), toon(p.accent || '#ff8a3c'), [0, .13, .29]);

  root.scale.setScalar(1);
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { root, bones, body: torso, mat: torso.material, height };
}
