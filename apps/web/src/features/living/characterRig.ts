import * as T from 'three';

export type Appearance = { skin: string; hair: string; eyes: string; beard: boolean; stature: number; hood: boolean };
export const initialAppearance: Appearance = { skin:'#b67e59', hair:'#30241f', eyes:'#7faff0', beard:true, stature:1, hood:true };
export type Loadout = { necklace: boolean; shield: boolean; companion: boolean; aura: boolean };
export type Stance = 'idle' | 'guard' | 'channel';

export function forgeRig() {
  const root = new T.Group();
  const torso = new T.Group();
  torso.position.y = 1.77;
  root.add(torso);
  const palette = (color: string, metalness = 0, roughness = .62) => new T.MeshStandardMaterial({ color, metalness, roughness });
  const gold = palette('#e1ad61', .78, .35);
  const metal = palette('#373047', .75, .36);
  const cloth = palette('#21152f');
  const leather = palette('#3d252b');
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
  const sphere = (parent:T.Object3D, material:T.Material, x:number,y:number,z:number, a:number,b:number,c:number) => {
    const object = mesh(new T.SphereGeometry(1,20,16),material,parent,x,y,z);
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
  mesh(lathe([[0,0],[.56,0],[.54,.21],[.42,.66],[.31,1.04],[.30,1.19],[.31,1.31],[.38,1.58],[.45,1.82],[.32,1.95],[0,2.01]]),
    cloth,root,0,.16);
  const hem = ring(root,gold,.56,.022,0,.18,0); hem.rotation.x = Math.PI / 2;
  const belt = ring(root,leather,.318,.053,0,1.47,0); belt.rotation.x = Math.PI/2;
  sphere(root,gold,0,1.46,.32,.115,.08,.04);
  for (const x of [-.14,.14]) {
    sphere(root,metal,x,.105,.15,.13,.105,.23);
    mesh(new T.BoxGeometry(.045,.76,.045), gold,root,x,.62,.40).rotation.z = Math.sign(x)*.12;
  }
  sphere(torso, metal,0,.12,.02,.37,.31,.225);
  const collar = ring(torso,gold,.19,.031,0,.365,0); collar.rotation.x=Math.PI/2;
  const head = pivot(torso,0,.59,.025);
  sphere(head,skin,0,0,.05,.171,.221,.15);
  for (const x of [-.062,.062]) {
    sphere(head,leather,x,.038,.181,.036,.014,.017);
    sphere(head,eye,x,.037,.193,.018,.009,.007);
    sphere(head,hair,x,.066,.188,.041,.009,.01);
  }
  sphere(head,skin,0,-.013,.191,.036,.051,.035);
  const beard = sphere(head,hair,0,-.102,.154,.116,.104,.062);
  sphere(head,hair,0,.147,.024,.163,.098,.145);
  const hood = pivot(head,0,0,0);
  sphere(hood,cloth,0,.035,-.054,.225,.244,.173);
  const rim = ring(hood,gold,.183,.019,0,.022,.117); rim.scale.set(1,1.19,1);
  const inset = ring(hood,metal,.202,.03,0,.025,.095); inset.scale.set(1,1.17,1);
  const arms = [-1,1].map(side => {
    const shoulder = pivot(torso, side*.37,.24,0);
    sphere(shoulder,metal,side*.052,0,.001,.205,.135,.173);
    const edge = ring(shoulder,gold,.14,.017,side*.055,-.032,0); edge.rotation.x = Math.PI/2;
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
  ring(staff,gold,.095,.020,0,.89,0);
  mesh(new T.OctahedronGeometry(.071),amber,staff,0,.89,0);
  const pendant = pivot(torso,0,.04,.245);
  for (const x of [-.095,.095]) mesh(new T.CylinderGeometry(.008,.008,.28,8),gold,pendant,x,.135,0).rotation.z = -x*5;
  ring(pendant,gold,.049,.015,0,0,.015);
  mesh(new T.OctahedronGeometry(.038),amber,pendant,0,0,.025);
  const shield = pivot(arms[1].elbow,.014,-.15,.095);
  const shieldShape = new T.Shape().moveTo(-.225,.25).quadraticCurveTo(0,.35,.225,.25)
    .lineTo(.188,-.04).quadraticCurveTo(.12,-.225,0,-.31).quadraticCurveTo(-.12,-.225,-.188,-.04).closePath();
  const shieldGeometry = new T.ExtrudeGeometry(shieldShape,{depth:.052,bevelEnabled:true,bevelSize:.014,bevelThickness:.014,bevelSegments:2});
  mesh(shieldGeometry,gold,shield);
  const plate = mesh(shieldGeometry,metal,shield,0,0,.054); plate.scale.set(.85,.85,.36);
  mesh(new T.OctahedronGeometry(.095),gold,shield,0,.025,.085).scale.set(.8,1.4,.33);
  const companion = pivot(root,-.79,1.26,.15);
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
  const platform = mesh(new T.CylinderGeometry(.91,.97,.105,48),metal,root,0,-.065);
  const plinthTrim = ring(root,gold,.91,.018,0,-.025,0); plinthTrim.rotation.x = Math.PI/2;
  platform.castShadow = false;

  return {
    root,
    setAppearance(value:Appearance) {
      skin.color.set(value.skin); hair.color.set(value.hair); eye.color.set(value.eyes); eye.emissive.set(value.eyes);
      root.scale.y = value.stature; beard.visible=value.beard; hood.visible=value.hood;
    },
    setLoadout(value:Loadout) {
      pendant.visible=value.necklace; shield.visible=value.shield; companion.visible=value.companion; aura.visible=value.aura;
    },
    animate(seconds:number, stance:Stance) {
      const breath = Math.sin(seconds*1.65);
      torso.scale.y = 1 + .014*breath;
      torso.position.y = 1.77 + .023*breath;
      head.rotation.y = Math.sin(seconds*.79)*.09;
      arms[0].shoulder.rotation.z = .10 + .035*breath;
      arms[1].shoulder.rotation.z = stance === 'guard' ? -.53 : stance === 'channel' ? -.38 : -.16;
      arms[1].elbow.rotation.x = stance === 'guard' ? -1.12 : stance === 'channel' ? -1.47 : -.12 + .04*breath;
      arms[0].elbow.rotation.x = -.105 + .02*breath;
      staff.rotation.x = stance === 'channel' ? -.35 : .04;
      companion.position.y=1.26+.12*Math.sin(seconds*2.7);
      wings.forEach((wing,index)=> { wing.rotation.z=(index ? 1 : -1)*.84*Math.sin(seconds*5.2); });
      aura.scale.setScalar(1+.035*breath);
    },
  };
}
