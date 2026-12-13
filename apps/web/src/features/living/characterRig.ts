import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { initialAppearance, type Appearance } from './characterAppearance';

export { initialAppearance, type Appearance } from './characterAppearance';
export type Loadout = { necklace: boolean; shield: boolean; sigil?: boolean; companion: boolean; aura: boolean };
export type Stance = 'idle' | 'guard' | 'channel';

function tailoredRobe() {
  const outline = [[0,0],[.49,0],[.48,.21],[.41,.63],[.32,1.01],[.28,1.23],
    [.31,1.44],[.37,1.67],[.42,1.8],[.31,1.94],[0,2.01]];
  const geometry = new T.LatheGeometry(outline.map(([x,y]) => new T.Vector2(x,y)),32);
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    const z = positions.getZ(i);
    const folds = 1 + .052 * Math.max(0, 1 - y / 1.65) * Math.cos(Math.atan2(x, z) * 8 + y * 1.1);
    positions.setXYZ(i, x * folds, y, z * folds * .78);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function drapedCloak() {
  const geometry = new T.PlaneGeometry(1,1,18,14);
  const positions = geometry.attributes.position;
  const hem = positions.array.slice();
  for (let i = 0; i < positions.count; i++) {
    const across = (positions.getX(i) + .5) * 2 - 1;
    const down = .5 - positions.getY(i);
    const angle = across * (1.41 - .22 * down);
    const radius = .32 + .26 * down + .035 * down * Math.cos(across * 15);
    const x = Math.sin(angle) * radius;
    const y = 2.13 - 1.91 * down - .10 * Math.abs(across) * (1 - down) + .13 * across ** 2 * down;
    const z = -.05 - Math.cos(angle) * radius * .85;
    positions.setXYZ(i,x,y,z);
    hem.set([x + .038 * down ** 2, y + .026 * down ** 2 * across, z - .078 * down ** 2 * Math.sin(across * 4 + .3)], i * 3);
  }
  geometry.computeVertexNormals();
  geometry.morphAttributes.position = [new T.BufferAttribute(hem,3)];
  return geometry;
}

function mergeStationaryParts(parent: T.Group, moving: T.Object3D[] = []) {
  const groups = new Map<string,T.Mesh<T.BufferGeometry,T.Material>[]>();
  for (const child of parent.children) {
    if (!(child instanceof T.Mesh) || Array.isArray(child.material) || moving.includes(child)) continue;
    const key = [child.material.id, !!child.geometry.index, child.castShadow, child.receiveShadow].join(':');
    const parts = groups.get(key) ?? [];
    parts.push(child as T.Mesh<T.BufferGeometry,T.Material>);
    groups.set(key,parts);
  }
  for (const parts of groups.values()) {
    if (parts.length < 2) continue;
    const localGeometry = parts.map(part => {
      part.updateMatrix();
      return part.geometry.clone().applyMatrix4(part.matrix);
    });
    const geometry = mergeGeometries(localGeometry);
    localGeometry.forEach(part => part.dispose());
    if (!geometry) continue;
    const reference = parts[0];
    const mesh = new T.Mesh(geometry,reference.material);
    mesh.castShadow = reference.castShadow;
    mesh.receiveShadow = reference.receiveShadow;
    parent.remove(...parts);
    parent.add(mesh);
  }
}

export function forgeRig() {
  const root = new T.Group();
  const torso = new T.Group();
  torso.position.y = 1.77;
  root.add(torso);
  const palette = (color: string, metalness = 0, roughness = .62) => new T.MeshStandardMaterial({ color, metalness, roughness });
  const gold = palette('#c28c42', .58, .36);
  const metal = palette('#24222d', .51, .38);
  const cloth = palette('#17131c', .02, .83);
  const lining = palette('#332738', .1, .7);
  lining.side = T.DoubleSide;
  const leather = palette('#362725', .04, .77);
  const skin = palette(initialAppearance.skin);
  const hair = palette(initialAppearance.hair);
  const eye = new T.MeshStandardMaterial({ color:initialAppearance.eyes, emissive:initialAppearance.eyes, emissiveIntensity:.3 });
  const amber = new T.MeshStandardMaterial({ color:'#ffc06a', emissive:'#ff681b', emissiveIntensity:1.6 });
  const mesh = (geometry:T.BufferGeometry, material:T.Material, parent:T.Object3D, x=0, y=0, z=0) => {
    const object = new T.Mesh(geometry,material);
    object.position.set(x,y,z);
    object.castShadow = true;
    object.receiveShadow = true;
    parent.add(object);
    return object;
  };
  const sphereGeometry = new T.SphereGeometry(1,16,12);
  const eyeGeometry = new T.SphereGeometry(1,10,8);
  const sphere = (parent:T.Object3D, material:T.Material, x:number,y:number,z:number, a:number,b:number,c:number) => {
    const object = mesh(a > .055 ? sphereGeometry : eyeGeometry,material,parent,x,y,z);
    object.scale.set(a,b,c);
    return object;
  };
  const lathe = (points:number[][]) => new T.LatheGeometry(points.map(([x,y])=>new T.Vector2(x,y)),32);
  const ring = (parent:T.Object3D, material:T.Material, radius:number, thickness:number, x:number,y:number,z:number) =>
    mesh(new T.TorusGeometry(radius,thickness,8,36),material,parent,x,y,z);
  const pivot = (parent:T.Object3D,x:number,y:number,z:number) => {
    const object = new T.Group();
    object.position.set(x,y,z);
    parent.add(object);
    return object;
  };
  mesh(tailoredRobe(),cloth,root,0,.17);
  const cloak = mesh(drapedCloak(),lining,root);
  cloak.name = 'draped-cloak';
  const hem = ring(root,gold,.488,.013,0,.185,0);
  hem.rotation.x = Math.PI / 2;
  hem.scale.y = .79;
  const belt = ring(root,leather,.29,.043,0,1.398,0);
  belt.rotation.x = Math.PI/2;
  belt.scale.y = .83;
  const buckle = mesh(new T.OctahedronGeometry(.073),gold,root,0,1.40,.267);
  buckle.scale.set(1,.72,.24);
  for (const x of [-.14,.14]) {
    sphere(root,leather,x,.099,.18,.102,.087,.215);
    const seam = new T.CatmullRomCurve3([
      new T.Vector3(x * 1.52,.23,.369), new T.Vector3(x * 1.31,.48,.357),
      new T.Vector3(x * 1.12,.73,.331), new T.Vector3(x * .88,1.15,.269),
    ]);
    mesh(new T.TubeGeometry(seam,10,.008,5),gold,root);
    mesh(new T.OctahedronGeometry(.037),gold,root,x,.845,.332).scale.set(.64,1,.36);
  }
  sphere(torso, cloth,0,-.045,.016,.32,.315,.172);
  for (const side of [-1,1]) {
    const lapel = mesh(new T.BoxGeometry(.069,.43,.022), metal,torso, side*.111,.132,.2);
    lapel.rotation.z = side*.37;
    sphere(torso,gold,side*.18,.255,.2,.031,.034,.02);
  }
  const seal = mesh(new T.TorusGeometry(.046,.008,6,13),gold,torso,0,.137,.217);
  seal.scale.y=1.28;
  const collar = ring(torso,gold,.19,.031,0,.365,0); collar.rotation.x=Math.PI/2;
  const head = pivot(torso,0,.59,.025);
  const face = mesh(lathe([[0,-.202],[.054,-.193],[.095,-.162],[.128,-.113],[.145,-.057],
    [.155,.002],[.151,.053],[.144,.109],[.122,.16],[.073,.187],[0,.197]]),skin,head,0,0,.045);
  face.scale.z = .88;
  for (const x of [-.062,.062]) {
    sphere(head,skin,Math.sign(x)*.143,-.016,.031,.023,.042,.024);
    sphere(head,leather,x,.031,.159,.033,.011,.014);
    sphere(head,eye,x,.032,.17,.011,.008,.006);
    sphere(head,hair,x,.059,.161,.037,.008,.008).rotation.z = Math.sign(x) * .16;
  }
  sphere(head,skin,0,-.002,.177,.019,.053,.028);
  sphere(head,skin,0,-.035,.184,.023,.015,.022);
  sphere(head,leather,0,-.088,.159,.031,.006,.006);
  const beard = pivot(head,0,-.125,.129);
  sphere(beard,hair,0,-.027,.023,.08,.072,.036);
  for (const x of [-.062,.062]) sphere(beard,hair,x,.024,.01,.027,.059,.035).rotation.z = x * 4;
  const cropped = sphere(head,hair,0,.131,.018,.153,.079,.133);
  const swept = pivot(head,0,.109,.04);
  sphere(swept,hair,-.019,.038,-.014,.159,.1,.132).rotation.z = -.26;
  const long = pivot(head,0,0,0);
  sphere(long,hair,0,.123,-.042,.157,.1,.137);
  for (const side of [-1,1]) sphere(long,hair,side*.117,-.063,-.032,.046,.169,.069).rotation.z = -side*.12;
  const hood = pivot(head,0,0,0);
  sphere(hood,cloth,0,.035,-.054,.225,.244,.173);
  const rim = ring(hood,gold,.183,.019,0,.022,.117); rim.scale.set(1,1.19,1);
  const inset = ring(hood,metal,.202,.03,0,.025,.095); inset.scale.set(1,1.17,1);
  const arms = [-1,1].map(side => {
    const shoulder = pivot(torso, side*.37,.24,0);
    sphere(shoulder,metal,side*.037,0,.001,.149,.106,.137).rotation.z = -side*.2;
    const edge = ring(shoulder,gold,.103,.012,side*.045,-.038,0); edge.rotation.x = Math.PI/2;
    mesh(new T.CapsuleGeometry(.085,.29,5,14),cloth,shoulder,side*.06,-.212,0).rotation.z = side*.11;
    const elbow = pivot(shoulder,side*.089,-.38,0);
    mesh(new T.CapsuleGeometry(.077,.16,5,12),metal,elbow,side*.011,-.107,0);
    const cuff = ring(elbow,gold,.079,.016,0,-.18,0); cuff.rotation.x = Math.PI/2;
    sphere(elbow,leather,0,-.23,0,.061,.084,.057);
    return {shoulder,elbow};
  });
  const staff = pivot(arms[0].elbow,-.026,-.23,.046);
  mesh(new T.CylinderGeometry(.026,.031,1.8,12),leather,staff,0,-.06,0);
  for (const y of [-.78,.53,.73]) mesh(new T.CylinderGeometry(.04,.04,.055,12),gold,staff,0,y,0);
  const staffRing = ring(staff,gold,.095,.013,0,.89,0);
  mesh(new T.OctahedronGeometry(.071),amber,staff,0,.89,0);
  const pendant = pivot(torso,0,.04,.245);
  pendant.name = 'forge-warden';
  for (const x of [-.095,.095]) mesh(new T.CylinderGeometry(.008,.008,.28,8),gold,pendant,x,.135,0).rotation.z = -x*5;
  ring(pendant,gold,.049,.015,0,0,.015);
  mesh(new T.OctahedronGeometry(.038),amber,pendant,0,0,.025);
  const shield = pivot(arms[1].elbow,.014,-.15,.095);
  shield.name = 'forged-shield';
  const shieldShape = new T.Shape().moveTo(-.225,.25).quadraticCurveTo(0,.35,.225,.25)
    .lineTo(.188,-.04).quadraticCurveTo(.12,-.225,0,-.31).quadraticCurveTo(-.12,-.225,-.188,-.04).closePath();
  const shieldGeometry = new T.ExtrudeGeometry(shieldShape,{depth:.052,bevelEnabled:true,bevelSize:.014,bevelThickness:.014,bevelSegments:2});
  mesh(shieldGeometry,gold,shield);
  const plate = mesh(shieldGeometry,metal,shield,0,0,.054); plate.scale.set(.85,.85,.36);
  mesh(new T.OctahedronGeometry(.095),gold,shield,0,.025,.085).scale.set(.8,1.4,.33);
  const sigil = pivot(torso,.158,.093,.233);
  sigil.name = 'boss-victory-sigil';
  const mount = mesh(new T.CylinderGeometry(.065,.065,.016,6),gold,sigil);
  mount.rotation.x = Math.PI / 2;
  const enamel = mesh(new T.CylinderGeometry(.054,.054,.009,6),metal,sigil,0,0,.01);
  enamel.rotation.x = Math.PI / 2;
  const gleam = new T.Shape().moveTo(0,.044).lineTo(.011,.013).lineTo(.035,0).lineTo(.011,-.013)
    .lineTo(0,-.044).lineTo(-.011,-.013).lineTo(-.035,0).lineTo(-.011,.013).closePath();
  mesh(new T.ShapeGeometry(gleam),gold,sigil,0,0,.016);
  sigil.visible = false;
  const companion = pivot(root,-.79,1.26,.15);
  companion.name = 'obsidian-whelp';
  sphere(companion,metal,0,0,0,.11,.08,.15);
  sphere(companion,metal,0,.035,.15,.075,.062,.084);
  for (const x of [-.035,.035]) sphere(companion,amber,x,.049,.213,.013,.012,.008);
  const wings = [-1,1].map(side => {
    const wing = pivot(companion,side*.078,.025,0);
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute([0,0,.08,side*.30,.055,-.025,side*.14,-.045,-.145,0,0,.08,side*.14,-.045,-.145,0,0,-.085],3));
    geometry.computeVertexNormals();
    const membrane = palette('#563375',.23,.44); membrane.side=T.DoubleSide;
    mesh(geometry,membrane,wing);
    return wing;
  });
  const auraMaterial = new T.MeshBasicMaterial({color:'#ad75ff',transparent:true,opacity:.35,depthWrite:false});
  const aura = ring(root,auraMaterial,.76,.009,0,.08,0); aura.rotation.x = Math.PI/2;
  const platform = mesh(new T.CylinderGeometry(.91,.97,.105,40),metal,root,0,-.065);
  const plinthTrim = ring(root,gold,.91,.018,0,-.025,0); plinthTrim.rotation.x = Math.PI/2;
  platform.castShadow = false;
  for (const part of [torso,hood,beard,swept,long,pendant,shield,sigil,companion]) mergeStationaryParts(part);
  mergeStationaryParts(root,[cloak,aura]);
  mergeStationaryParts(head,[cropped]);
  mergeStationaryParts(staff,[staffRing]);

  return {
    root,
    setAppearance(value:Appearance) {
      skin.color.set(value.skin); hair.color.set(value.hair); eye.color.set(value.eyes); eye.emissive.set(value.eyes);
      root.scale.y = value.stature; beard.visible=value.beard; hood.visible=value.hood;
      cropped.visible=value.hairStyle==='cropped'; swept.visible=value.hairStyle==='swept'; long.visible=value.hairStyle==='long';
    },
    setLoadout(value:Loadout) {
      pendant.visible=value.necklace; shield.visible=value.shield; sigil.visible=!!value.sigil;
      companion.visible=value.companion; aura.visible=value.aura;
    },
    animate(seconds:number, stance:Stance) {
      const breath = Math.sin(seconds*1.34);
      const shift = Math.sin(seconds*.69);
      torso.scale.y = 1 + .012*breath;
      torso.position.y = 1.77 + .014*breath;
      torso.rotation.z = .015*shift;
      head.rotation.y = .045*shift + Math.sin(seconds*.89)*.037;
      head.rotation.x = stance === 'channel' ? -.07 : .022 * Math.sin(seconds*.83);
      if (cloak.morphTargetInfluences) cloak.morphTargetInfluences[0] = .45 + .22 * Math.sin(seconds*1.3);
      arms[0].shoulder.rotation.z = .10 + .035*breath;
      arms[1].shoulder.rotation.z = stance === 'guard' ? -.53 : stance === 'channel' ? -.38 : -.16;
      arms[1].elbow.rotation.x = stance === 'guard' ? -1.12 : stance === 'channel' ? -1.47 : -.12 + .04*breath;
      arms[0].elbow.rotation.x = -.105 + .02*breath;
      staff.rotation.x = stance === 'channel' ? -.35 : .04;
      staffRing.rotation.y = stance === 'channel' ? seconds * 1.7 : .16 * shift;
      amber.emissiveIntensity = stance === 'channel' ? 1.85 + .44 * breath : 1.3;
      companion.position.y=1.26+.12*Math.sin(seconds*2.7);
      wings.forEach((wing,index)=> { wing.rotation.z=(index ? 1 : -1)*.84*Math.sin(seconds*5.2); });
      aura.scale.setScalar(1+.035*breath);
      auraMaterial.opacity = .33 + .09 * breath;
    },
  };
}
