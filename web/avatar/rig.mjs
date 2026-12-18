// Original character. +Y is up, +Z faces the learner, anatomical left is +X.
// All listed bone orientations are local. Approved motions multiply neutral × delta.
export function createTeacher(THREE) {
  const group = new THREE.Group();
  group.name = 'ishara-teacher-v1';
  const bones = {};
  const face = {};
  const neutralPose = {};
  const sphere = new THREE.SphereGeometry(1, 28, 20);
  const material = (color, roughness = .78, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const skin = material(0xc98b65, .78);
  const earSkin = material(0xa76246), lip = material(0x934c42), lipLight = material(0xbc7463);
  const hair = material(0x34251f), browHair = material(0x3b2a21);
  const cloth = material(0xf2eee3), scarf = material(0xfff9e9), ivory = material(0xfffdf4);
  const clothShade = material(0xdad7c9), piping = material(0xbeb7a7);
  const band = material(0x292421, .94), sole = material(0x473c33), leather = material(0x594837);
  const white = material(0xfff6e3, .38), iris = material(0x78502d, .35), irisRim = material(0x403323, .36);
  const pupil = material(0x1d1b17, .26), mouthDark = material(0x61382f);
  const buttons = material(0xe9debd, .42, .12);
  const glint = new THREE.MeshBasicMaterial({ color: 0xfffdf4 });
  const nail = material(0xcf9373, .58);

  function node(parent, name, x = 0, y = 0, z = 0) {
    const value = name ? new THREE.Bone() : new THREE.Group();
    parent.add(value);
    value.position.set(x,y,z);
    if (name) { value.name = name; bones[name] = value; }
    return value;
  }
  function mesh(parent, geometry, mat, x = 0, y = 0, z = 0) {
    const value = new THREE.Mesh(geometry, mat);
    parent.add(value); value.position.set(x,y,z); value.castShadow = true; value.receiveShadow = true;
    return value;
  }
  function oval(parent, mat, x,y,z, rx,ry,rz) {
    const value = mesh(parent, sphere, mat,x,y,z);
    value.scale.set(rx,ry,rz); return value;
  }
  // Each row is [height, half-width, half-depth, optional front offset].
  function shell(parent, mat, rows, count = 36, pleats = 0) {
    const pos = [], idx = [];
    for (const [y,rx,rz,offset = 0] of rows) {
      for (let j = 0; j < count; j++) {
        const a = 2 * Math.PI * j/count;
        const fold = 1 + pleats * Math.cos(10*a);
        pos.push(rx * Math.sin(a) * fold, y, offset + rz * Math.cos(a) * fold);
      }
    }
    for (let i=1;i<rows.length;i++) for (let j=0;j<count;j++) {
      const a=(i-1)*count+j, b=(i-1)*count+(j+1)%count, c=a+count, d=b+count;
      idx.push(a,b,c,b,d,c);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geometry.setIndex(idx); geometry.computeVertexNormals();
    return mesh(parent,geometry,mat);
  }
  function cord(parent, mat, points, radius, segments = 14) {
    const curve = new THREE.CatmullRomCurve3(points.map(([x,y,z]) => new THREE.Vector3(x,y,z)));
    return mesh(parent,new THREE.TubeGeometry(curve,segments,radius,7,false),mat);
  }
  function ring(parent, mat, y, rx,rz, rad) {
    const points = Array.from({length:32},(_,i) => {
      const a=Math.PI*2*i/32; return new THREE.Vector3(rx*Math.sin(a),y,rz*Math.cos(a));
    });
    return mesh(parent,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points,true),48,rad,9,true),mat);
  }

  const hips = node(group,'hips',0,.95,0);
  const spine = node(hips,'spine',0,.23,0);
  const chest = node(spine,'chest',0,.37,0);
  const neck = node(chest,'neck',0,.435,0);
  const head = node(neck,'head',0,.365,.014);
  // Long, softly pleated dishdasha with a closely fitted stand collar.
  for (const s of [-1,1]) {
    oval(hips,sole,s*.177,-.907,.067,.119,.044,.208);
    oval(hips,leather,s*.177,-.867,.058,.115,.065,.195);
  }
  // A single cloth surface spans hip, spine and chest. Blended skin weights let
  // the torso turn and lean without exposing a hard seam across the waist.
  const robeSurface=shell(group,cloth,[
    [.126,.006,.004],[.13,.356,.215],[.15,.363,.22],[.37,.351,.215],[.73,.309,.191],
    [.95,.276,.176],[1.08,.263,.168],[1.16,.266,.172],[1.4,.284,.187],
    [1.67,.324,.198],[1.81,.37,.205],[1.864,.364,.197],[1.91,.297,.16],[1.959,.146,.124]
  ],48,.007);
  const clothPoints=robeSurface.geometry.attributes.position;
  const skinIndices=[],skinWeights=[];
  for(let i=0;i<clothPoints.count;i++) {
    const y=clothPoints.getY(i);
    const lowerWeight=1-THREE.MathUtils.smoothstep(y,.93,1.23);
    const upperWeight=THREE.MathUtils.smoothstep(y,1.23,1.57);
    skinIndices.push(0,1,2,0);skinWeights.push(lowerWeight,1-lowerWeight-upperWeight,upperWeight,0);
  }
  robeSurface.geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(skinIndices,4));
  robeSurface.geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(skinWeights,4));
  group.remove(robeSurface);
  const robe=new THREE.SkinnedMesh(robeSurface.geometry,cloth);
  robe.name='Dishdasha';
  group.add(robe);robe.castShadow=true;robe.receiveShadow=true;group.updateMatrixWorld(true);
  robe.bind(new THREE.Skeleton([hips,spine,chest]));
  ring(hips,clothShade,-.795,.359,.216,.004);
  oval(neck,skin,0,.076,-.004,.134,.175,.123);
  shell(chest,ivory,[[.352,.148,.126],[.373,.15,.131],[.461,.126,.119],[.472,.121,.114]],36);
  ring(chest,clothShade,.461,.126,.118,.004);
  cord(chest,clothShade,[[.004,.45,.12],[.005,.35,.167],[.006,.255,.202],[.008,.025,.2]],.008);
  cord(chest,ivory,[[-.009,.447,.122],[-.01,.352,.171],[-.01,.24,.205],[-.01,.025,.2]],.008);
  for (const [y,z] of [[.4,.151],[.29,.199],[.18,.204],[.07,.204]]) oval(chest,buttons,.004,y,z,.011,.011,.005);
  // Breast pocket and a pen clipped inside it.
  cord(chest,clothShade,[[.106,.237,.194],[.158,.232,.185],[.216,.225,.165]],.006);
  cord(chest,piping,[[.106,.237,.193],[.107,.157,.181],[.157,.137,.176],[.21,.16,.153],[.216,.225,.165]],.0028);
  cord(chest,band,[[.172,.223,.181],[.171,.251,.18],[.172,.259,.177]],.005);

  // Sculpt a continuous facial surface, including cheek planes and the bridge
  // and wings of the nose. Tint the jaw subtly for short, groomed facial hair.
  const profile = [
    [-.288,.001,.035,.031],[-.268,.1,.129,.034],[-.235,.16,.163,.026],
    [-.17,.211,.206,.013],[-.09,.24,.228,.005],[.01,.251,.239,0],
    [.10,.253,.244,0],[.186,.24,.225,0],[.256,.203,.198,0],[.31,.129,.153,0],[.337,.001,.018,0]
  ];
  const faceRows = [];
  for(let i=0;i<profile.length-1;i++) {
    for(let j=0;j<6;j++) {
      const t=j/6;
      faceRows.push(profile[i].map((v,k)=>v*(1-t)+profile[i+1][k]*t));
    }
  }
  faceRows.push(profile.at(-1));
  const faceMat=skin.clone(); faceMat.vertexColors=true;
  const headSurface=shell(head,faceMat,faceRows,100);
  const position=headSurface.geometry.attributes.position;
  const colors = [];
  const cheekTone=new THREE.Color(0xeab8a5);
  const beardTone=new THREE.Color(0x806956);
  const neutralColor=new THREE.Color(0xffffff);
  const feature=(x,y,cx,cy,w,h)=>Math.exp(-1*((x-cx)/w)**2-((y-cy)/h)**2);
  for(let i=0;i<position.count;i++) {
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    const front=THREE.MathUtils.smoothstep(z,.07,.17);
    const cheek=feature(Math.abs(x),y,.135,-.062,.068,.08);
    const nose=.035*feature(x,y,0,.013,.034,.092)+.049*feature(x,y,0,-.051,.046,.038)
      +.018*feature(Math.abs(x),y,.044,-.061,.023,.02);
    position.setZ(i,z+front*(nose+.018*cheek));
    const mouthZone=feature(x,y,0,-.148,.13,.055);
    const jawEdge=-.159+.06*Math.min(1,Math.abs(x)/.2);
    const beard=front*(1-THREE.MathUtils.smoothstep(y,jawEdge-.04,jawEdge+.028))*(1-.9*mouthZone);
    const softStache=feature(Math.abs(x),y,.036,-.115-.008*Math.abs(x)/.06,.039,.009);
    const color=neutralColor.clone().lerp(cheekTone,front*cheek*.26).lerp(beardTone,Math.min(1,beard*.60+softStache*front*.42));
    colors.push(color.r,color.g,color.b);
  }
  headSurface.geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  position.needsUpdate=true; headSurface.geometry.computeVertexNormals();
  for (const s of [-1,1]) {
    oval(head,skin,s*.242,-.024,.004,.042,.077,.05);
    oval(head,earSkin,s*.262,-.017,.035,.018,.042,.013);
    oval(head,skin,s*.258,-.036,.043,.012,.019,.008);
    oval(head,earSkin,s*.029,-.072,.269,.009,.0045,.003);
  }
  // A shallow smile follows the curve of the muzzle. The tapered lip line
  // stays joined at the corners when the jaw opens for reviewed expressions.
  const lips=node(head,null,0,-.146,.222);
  const mouthRows=24;
  const mouthGeometry=new THREE.BufferGeometry();
  const mouthVertices=new Float32Array((mouthRows+1)*2*3);
  const mouthIndices=[];
  for(let i=0;i<mouthRows;i++){const p=i*2;mouthIndices.push(p,p+1,p+2,p+2,p+1,p+3);}
  mouthGeometry.setAttribute('position',new THREE.BufferAttribute(mouthVertices,3));
  mouthGeometry.setIndex(mouthIndices);
  const inside=mouthDark.clone(); inside.side=THREE.DoubleSide;
  const cavity=mesh(lips,mouthGeometry,inside);
  const lower = cord(lips,lipLight,[[-.059,.001,-.007],[-.03,-.01,.003],[0,-.012,.006],[.03,-.01,.003],[.059,.001,-.007]],.0035);
  function mouthShape(jaw,wide,round) {
    const attr=mouthGeometry.attributes.position;
    for(let i=0;i<=mouthRows;i++){
      const t=2*i/mouthRows-1, middle=1-t*t;
      const x=t*(.077+.012*wide-.03*round);
      const z=.007-.014*t*t, center=.016*t*t-.004;
      attr.setXYZ(2*i,x,center+middle*(.002+.009*jaw+.004*round),z);
      attr.setXYZ(2*i+1,x,center-middle*(.004+.032*jaw+.017*round),z);
    }
    attr.needsUpdate=true; mouthGeometry.computeVertexNormals();
    mouthGeometry.computeBoundingSphere();
    lower.position.y=-.023*jaw-.01*round;
    lower.scale.x=1+.055*wide-.26*round;
  }
  mouthShape(0,0,0);
  // Soft tapered brows and a natural iris-to-sclera ratio.
  for (const [side,s] of [['Left',1],['Right',-1]]) {
    const eye = node(head,null,s*.103,.037,.217);
    eye.rotation.y=s*.29;
    oval(eye,white,0,0,0,.061,.029,.022);
    oval(eye,irisRim,-s*.003,-.001,.018,.0255,.027,.008);
    oval(eye,iris,-s*.003,-.001,.023,.022,.024,.006);
    oval(eye,pupil,-s*.003,-.001,.027,.0128,.0165,.004);
    oval(eye,glint,-.009,.009,.031,.005,.005,.002);
    oval(eye,glint,.008,-.009,.031,.002,.002,.001);
    cord(eye,browHair,[[-.057,.003,.005],[-.033,.022,.013],[0,.029,.014],[.033,.023,.013],[.057,.003,.005]],.0029);
    const brow=node(head,null,s*.103,.101,.224);
    brow.rotation.y=s*.28;
    const shape=new THREE.Shape();
    shape.moveTo(-s*.065,-.006);
    shape.quadraticCurveTo(-s*.06,.008,-s*.017,.014);
    shape.quadraticCurveTo(s*.032,.02,s*.066,-.002);
    shape.quadraticCurveTo(s*.075,-.009,s*.056,-.005);
    shape.quadraticCurveTo(s*.02,.001,-s*.018,0);
    shape.quadraticCurveTo(-s*.053,-.012,-s*.065,-.006);
    const geom=new THREE.ExtrudeGeometry(shape,{depth:.004,bevelEnabled:true,bevelThickness:.003,bevelSize:.003,bevelSegments:2});
    mesh(brow,geom,browHair);
    face['eye'+side]=eye; face['brow'+side]=brow;
  }

  // The ghutra is an open-front drape. Its edge stays behind the shoulders
  // to preserve a clear signing space from both side and front views.
  const fabricPos=[], fabricIdx=[], cols=48, rows=12;
  for (let i=0;i<=rows;i++) {
    const t=i/rows;
    for (let j=0;j<=cols;j++) {
      const u=j/cols, a=1.08+u*(2*Math.PI-2.16);
      const ripple=(.004+.012*t)*Math.sin(u*Math.PI*10+.55*t);
      const width=.251+.115*t*t+ripple;
      const height=.198-(.6+.072*Math.pow(Math.abs(Math.cos(u*Math.PI)),5))*t;
      fabricPos.push(width*Math.sin(a),height,.002+(.245+.085*t+ripple)*Math.cos(a)-.035*t);
      if(i && j) {
        const d=i*(cols+1)+j,c=d-1,b=d-(cols+1),p=b-1;
        fabricIdx.push(p,c,b,b,c,d);
      }
    }
  }
  const fabricGeom=new THREE.BufferGeometry();
  fabricGeom.setAttribute('position',new THREE.Float32BufferAttribute(fabricPos,3)); fabricGeom.setIndex(fabricIdx);
  fabricGeom.computeVertexNormals();
  const doubleScarf=scarf.clone(); doubleScarf.side=THREE.DoubleSide;
  mesh(head,fabricGeom,doubleScarf);
  for(const end of [0,cols]) {
    const edge=[];
    for(let i=0;i<=rows;i++){const j=(i*(cols+1)+end)*3;edge.push(fabricPos.slice(j,j+3));}
    cord(head,ivory,edge,.009);
  }
  shell(head,scarf,[[.136,.253,.238],[.171,.266,.256],[.244,.252,.25],[.303,.21,.2],[.35,.143,.139],[.377,.05,.05],[.378,.003,.003]],56);
  cord(head,clothShade,[[-.24,.181,.094],[-.17,.177,.197],[-.071,.157,.242],[.04,.181,.251],[.16,.176,.209],[.242,.177,.115]],.006);
  ring(head,band,.215,.255,.247,.018);
  ring(head,band,.245,.248,.243,.017);

  // Joint anchors for both hands share the same longitudinal local axis (-Y).
  // Larger palms and separated fingertips stay legible at learning distance.
  const fingerLengths = {
    Index:[.064,.047,.038], Middle:[.073,.052,.04], Ring:[.066,.047,.037], Pinky:[.049,.035,.031],
  };
  // One blended skin per digit. Rings cross each hinge and flex with both
  // neighbouring bones, so a bent finger never separates into three pieces.
  function skinDigit(joints, lengths, radius) {
    joints[0].updateWorldMatrix(true,true);
    const positions=[],indices=[],weights=[],skinIndices=[];
    const sides=20;
    const point=new THREE.Vector3();
    for (let seg=0; seg<3; seg++) {
      const final=seg===2;
      const steps=final ? [0,.18,.45,.67,.80,.89,.96,1] : [0,.18,.42,.68,.86];
      for (const t of steps) {
        const progress=(seg+t)/3;
        const shaft=radius*(1-.27*progress+.04*Math.cos(Math.PI*2*t));
        const cap=final && t>.70 ? Math.sqrt(Math.max(.003,1-((t-.70)/.30)**2)) : 1;
        let neighbour=seg,blend=0;
        if(seg>0 && t<.24) { neighbour=seg-1; blend=.5*(1-t/.24); }
        if(!final && t>.73) { neighbour=seg+1; blend=.5*(t-.73)/.27; }
        for(let j=0;j<sides;j++) {
          const angle=2*Math.PI*j/sides;
          point.set(shaft*cap*Math.sin(angle),-lengths[seg]*t,shaft*cap*.91*Math.cos(angle));
          point.applyMatrix4(joints[seg].matrixWorld);
          positions.push(point.x,point.y,point.z);
          skinIndices.push(seg,neighbour,0,0);weights.push(1-blend,blend,0,0);
        }
      }
    }
    for(let i=1;i<positions.length/(sides*3);i++) for(let j=0;j<sides;j++) {
      const a=(i-1)*sides+j,b=(i-1)*sides+(j+1)%sides,c=a+sides,d=b+sides;
      indices.push(a,c,b,b,c,d);
    }
    const geom=new THREE.BufferGeometry();
    geom.setIndex(indices);geom.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geom.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(skinIndices,4));
    geom.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));geom.computeVertexNormals();
    const surface=new THREE.SkinnedMesh(geom,skin);
    surface.name=joints[0].name.slice(0,-1)+'Skin';
    surface.castShadow=true;surface.receiveShadow=true;surface.frustumCulled=false;
    group.add(surface);surface.bind(new THREE.Skeleton(joints));
    // Nails remain on the dorsal surface; palm-facing counts expose the pads.
    oval(joints[2],nail,0,-lengths[2]*.61,-radius*.64,radius*.48,lengths[2]*.215,radius*.11);
  }
  // Blend the thumb pad into the palm and carry a single smooth surface to
  // the sleeve, avoiding a separate spherical "wrist joint" in the silhouette.
  function makePalm(parent, side) {
    const outline=[
      [-.161,.021,.013],[-.154,.069,.024],[-.144,.09,.033],[-.125,.1,.041],
      [-.1,.104,.044],[-.077,.101,.045],[-.052,.09,.044],[-.028,.07,.039],
      [-.008,.053,.035],[.018,.05,.033],[.035,.045,.031],[.042,.028,.022]
    ];
    const profile=new THREE.CatmullRomCurve3(outline.map(row=>new THREE.Vector3(...row)));
    const sections=profile.getPoints(45).map(p=>[p.x,p.y,p.z]);
    const palmMat=skin.clone();palmMat.vertexColors=true;
    const palm=shell(parent,palmMat,sections,52);
    const positions=palm.geometry.attributes.position,colors=[];
    const blush=new THREE.Color(0xe6a793),natural=new THREE.Color(0xffffff);
    for(let i=0;i<positions.count;i++){
      const x=positions.getX(i), y=positions.getY(i),z=positions.getZ(i);
      const forward=THREE.MathUtils.smoothstep(z,.002,.024);
      const pad=feature(x*side,y,.043,-.061,.043,.037);
      const creaseA=feature(x*side,y,0,-.103-.13*x*side,.077,.0031);
      const creaseB=feature(x*side,y,.035,-.074+.4*x*side,.042,.0028);
      const crease=forward*(creaseA+.75*creaseB);
      positions.setZ(i,z+forward*.009*pad-.0018*crease);
      const shade=natural.clone().lerp(blush,forward*(.12+.09*pad)).multiplyScalar(1-.10*crease);
      colors.push(shade.r,shade.g,shade.b);
    }
    palm.geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    positions.needsUpdate=true;palm.geometry.computeVertexNormals();
  }
  for (const [side,s] of [['left',1],['right',-1]]) {
    const shoulder=node(chest,side+'Shoulder',s*.273,.292,0);
    const upperArm=node(shoulder,side+'UpperArm',s*.077,-.004,0);
    upperArm.rotation.set(-.045,0,s*.265);
    shell(upperArm,cloth,[[-.351,.098,.096],[-.337,.104,.103],[-.18,.11,.115],[-.045,.119,.124],[.025,.104,.115],[.05,.043,.063]],32);
    oval(upperArm,cloth,0,-.005,0,.115,.09,.113);
    const elbow=node(upperArm,side+'LowerArm',0,-.33,0);
    elbow.rotation.set(-.30,-s*.07,-s*.075);
    oval(elbow,cloth,0,-.002,0,.099,.068,.095);
    shell(elbow,cloth,[[-.324,.069,.074],[-.31,.082,.083],[-.19,.093,.095],[-.075,.098,.096],[.029,.097,.098]],32);
    shell(elbow,ivory,[[-.328,.071,.075],[-.318,.078,.081],[-.273,.08,.082]],32);
    ring(elbow,clothShade,-.276,.08,.082,.0035);
    const hand=node(elbow,side+'Hand',0,-.317,.002);
    hand.rotation.set(.14,-s*.16,-s*.13);
    hand.scale.setScalar(1.28);
    makePalm(hand,s);
    const fingers=[['Index',-.067,-.085],['Middle',-.021,-.028],['Ring',.028,.035],['Pinky',.073,.12]];
    for (const [finger,offset,spread] of fingers) {
      let parent=hand, previous=0;
      const lengths=fingerLengths[finger], joints=[];
      for(let j=0;j<3;j++) {
        const joint=node(parent,side+finger+(j+1),j===0?-s*offset:0,j===0?(-.139+(finger==='Pinky'?.022:0)):-previous,j===0?.004:0);
        joint.rotation.x=j===0?-.08:-.13;
        if(j===0) joint.rotation.z=-s*spread;
        joints.push(joint);
        parent=joint;previous=lengths[j];
      }
      skinDigit(joints,lengths,finger==='Pinky'?.0167:.0208);
    }
    const thumbLengths=[.059,.047,.036], thumbJoints=[];
    let parent=hand;
    for(let j=0;j<3;j++) {
      const joint=node(parent,side+'Thumb'+(j+1),j===0?s*.066:0,j===0?-.048:-thumbLengths[j-1],j===0?.021:0);
      joint.rotation.set(j===0?-.25:-.14,0,j===0?s*.82:-s*.13);
      thumbJoints.push(joint);
      parent=joint;
    }
    skinDigit(thumbJoints,thumbLengths,.026);
  }
  for(const [name,bone] of Object.entries(bones)) neutralPose[name]=bone.quaternion.clone();

  function setFace(channels = {}) {
    const value = key => Math.max(0,Math.min(1,Number.isFinite(channels[key])?channels[key]:0));
    for(const [side,s] of [['Left',1],['Right',-1]]) {
      face['eye'+side].scale.y=1-.952*value('blink'+side);
      const brow=face['brow'+side];
      brow.position.set(s*(.103-.011*value('browFurrow')),.101+.028*value('browRaise'+side)-.01*value('browFurrow'),.224);
      brow.rotation.z=s*.22*value('browFurrow');
    }
    const jaw=value('jawOpen'), wide=value('mouthWide'), round=value('mouthRound');
    mouthShape(jaw,wide,round);
  }
  function resetPose() {
    for (const [name,bone] of Object.entries(bones)) bone.quaternion.copy(neutralPose[name]);
    setFace();
  }
  function setBoardPose(side,weight = 1) {
    if(side!=='left' && side!=='right') return;
    const sign=side==='left'?1:-1, t=THREE.MathUtils.clamp(weight,0,1);
    for(const [name,rx,ry,rz] of [
      ['UpperArm',-.16,0,sign*1.1],['LowerArm',-.26,0,sign*.11],['Hand',.08,0,-sign*.18],
    ]) {
      const bone=bones[side+name], rest=neutralPose[side+name];
      const offset=new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz));
      bone.quaternion.copy(rest).slerp(rest.clone().multiply(offset),t);
    }
  }
  // An ordinary visual counting pose. Local -Y follows the arm; the wrist
  // frames leave both palms facing the learner and the thumbs toward the centre.
  function aimDown(direction, referenceX) {
    const y=direction.clone().normalize().negate();
    const x=referenceX.clone().addScaledVector(y,-referenceX.dot(y)).normalize();
    const z=new THREE.Vector3().crossVectors(x,y);
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));
  }
  const countFrames={};
  for(const [side,s] of [['left',1],['right',-1]]) {
    const upper=aimDown(new THREE.Vector3(s*.48,-.76,.43),new THREE.Vector3(-.05,0,s));
    const forearm=aimDown(new THREE.Vector3(-s*.17,.84,.52),new THREE.Vector3(-1,0,s*.13));
    const palm=new THREE.Quaternion().setFromEuler(new THREE.Euler(-.07,-s*.08,Math.PI+s*.06));
    countFrames[side]={
      UpperArm:upper,LowerArm:upper.clone().invert().multiply(forearm),Hand:forearm.clone().invert().multiply(palm)
    };
  }
  const countDigits=['Thumb','Index','Middle','Ring','Pinky'];
  const curlEuler=new THREE.Euler(), curlQ=new THREE.Quaternion();
  function setCountingPose({left=[],right=[],weight=1}={}) {
    const t=THREE.MathUtils.clamp(Number.isFinite(weight)?weight:0,0,1);
    for(const [side,s,values] of [['left',1,left],['right',-1,right]]) {
      for(const [segment,target] of Object.entries(countFrames[side])) {
        const key=side+segment;
        bones[key].quaternion.copy(neutralPose[key]).slerp(target,t);
      }
      for(let finger=0;finger<countDigits.length;finger++) {
        const raw=values?.[finger];
        const open=THREE.MathUtils.clamp(Number.isFinite(raw)?raw:0,0,1);
        const closed=1-open, digit=countDigits[finger];
        for(let joint=0;joint<3;joint++) {
          const key=side+digit+(joint+1);
          if(finger===0) {
            const flex=[-.19,-.08,-.04][joint]-closed*[.48,.22,.26][joint];
            const opposition=joint===0?s*closed*.22:0;
            const spread=s*([.97,-.12,-.12][joint]-closed*[1.64,.39,.22][joint]);
            curlEuler.set(flex,opposition,spread);
          } else {
            const flex=[-.025,-.045,-.025][joint]-closed*[1.25,1.59,1.02][joint];
            const spread=joint===0?s*[0,.22,.07,-.08,-.245][finger]*(.28+.72*open):0;
            curlEuler.set(flex,0,spread);
          }
          bones[key].quaternion.copy(neutralPose[key]).slerp(curlQ.setFromEuler(curlEuler),t);
        }
      }
    }
  }
  face.mouth=lips; face.jaw=cavity;
  return { group,bones,face,neutralPose,resetPose,setFace,setBoardPose,setCountingPose };
}
