import * as THREE from 'three';
import { CharacterId } from '../types';

export type PlushMood = 'happy' | 'normal' | 'munching' | 'angry' | 'dizzy';

export interface PlushRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  earL: THREE.Group;
  earR: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  tailGroup: THREE.Group;
  contactShadow: THREE.Mesh;
  batGroup: THREE.Group;
  dizzyStars: THREE.Group;
  angryBrows: THREE.Group;
  puffedCheeks: THREE.Group;
  angerMark: THREE.Group;
  crumbDots: THREE.Group;
  bonkBump: THREE.Mesh;
  hatSlot: THREE.Group;
  glassesSlot: THREE.Group;
  outfitSlot: THREE.Group;
  shoesSlot: THREE.Group;
  shoeSlotL: THREE.Group;
  shoeSlotR: THREE.Group;
  pantSlotL: THREE.Group;
  pantSlotR: THREE.Group;
  sleeveSlotL: THREE.Group;
  sleeveSlotR: THREE.Group;
  bareFootL: THREE.Group;
  bareFootR: THREE.Group;
  charId: CharacterId;
  equippedOutfitId?: string | null;
  equippedHatId?: string | null;
  equippedShoesId?: string | null;
  setExpression: (mood: PlushMood) => void;
  setDarkGlow: (intensity: number) => void;
}

let cachedPlushBumpTexture: THREE.CanvasTexture | null = null;

/**
 * Generates a soft, tileable micro-plush fur bump texture so MeshPhysicalMaterial
 * catches studio lighting like tactile Pixar-style stuffed fleece/plush fur.
 */
function getPlushBumpTexture(): THREE.CanvasTexture {
  if (cachedPlushBumpTexture) return cachedPlushBumpTexture;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);

    // Deterministic soft felt & plush fiber speckles
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 4800; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const len = 2.0 + rand() * 4.5;
      const ang = (rand() - 0.5) * 1.4 + Math.PI * 0.5;
      const shade = Math.floor(96 + rand() * 112);
      ctx.strokeStyle = `rgba(${shade}, ${shade}, ${shade}, 0.42)`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  cachedPlushBumpTexture = tex;
  return tex;
}

function createPlushMaterial(hexColor: number, sheenTint = 0xfff8f2): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: hexColor,
    roughness: 0.85,
    metalness: 0.0,
    sheen: 0.65,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(sheenTint),
    bumpMap: getPlushBumpTexture(),
    bumpScale: 0.014,
    envMapIntensity: 0.55,
  });
}

/**
 * Builds a true 3D sculpted Pixar-style soft plush toy model for Mochi (Polar Bear)
 * or Smochi (Ash-Grey & Cream Raccoon-Cat), with zero harsh 2D outlines.
 */
export function createPlushRig(char: CharacterId, isChaser = false): PlushRig {
  const isSmochi = char === 'smochi';
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  const headGroup = new THREE.Group();
  root.add(bodyGroup);
  bodyGroup.add(headGroup);

  // Subtle scale balance matching character heights
  root.scale.setScalar(isSmochi ? 0.9 : 0.96);

  // ==================== SOFT PLUSH PBR MATERIALS ====================
  const mochiFurMat = createPlushMaterial(0xf5f3f0, 0xffffff);
  const smochiFurMat = createPlushMaterial(0x7d8087, 0xd4d7dd);
  const smochiPawTipMat = createPlushMaterial(0x5b5e66, 0xb8bcc4);
  const creamMat = createPlushMaterial(0xefece6, 0xffffff);
  const charcoalMaskMat = createPlushMaterial(0x3a3c42, 0x6b6e78);
  const innerPinkMat = createPlushMaterial(0xf7b2bd, 0xffe4e8);
  const cheekBlushMat = createPlushMaterial(0xf79ea8, 0xffd6dc);
  const darkGlowMaterials: { mat: THREE.MeshPhysicalMaterial; baseColor: THREE.Color }[] = [
    mochiFurMat,
    smochiFurMat,
    smochiPawTipMat,
    creamMat,
    charcoalMaskMat,
    innerPinkMat,
    cheekBlushMat,
  ].map((mat) => ({ mat, baseColor: mat.color.clone() }));

  const eyeGlossMat = new THREE.MeshStandardMaterial({
    color: 0x2d1c14,
    roughness: 0.12,
    metalness: 0.06,
    envMapIntensity: 1.15,
  });
  const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const noseMat = new THREE.MeshStandardMaterial({
    color: 0x2d1c14,
    roughness: 0.32,
    metalness: 0.04,
  });
  const mouthCavityMat = new THREE.MeshStandardMaterial({
    color: 0x2d1c14,
    roughness: 0.65,
  });
  const tongueMat = new THREE.MeshStandardMaterial({
    color: 0xf472b6,
    roughness: 0.45,
  });

  const furMat = isSmochi ? smochiFurMat : mochiFurMat;

  // ==================== GROUNDED CONTACT SHADOW ====================
  const shadowGeo = new THREE.CircleGeometry(0.54, 24);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x24140a,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.scale.set(1.05, 1.0, 0.88);
  contactShadow.position.set(0, 0.015, 0);
  contactShadow.renderOrder = 3;
  root.add(contactShadow);

  // ==================== CHUBBY PLUSH TORSO ====================
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.45, 26, 20), furMat);
  torso.scale.set(1.08, 1.12, 0.96);
  torso.position.set(0, 0.62, 0);
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyGroup.add(torso);

  // Subtle plush tummy softness (Cream belly patch on Smochi)
  if (isSmochi) {
    const bellyPatch = new THREE.Mesh(new THREE.SphereGeometry(0.36, 22, 18), creamMat);
    bellyPatch.scale.set(0.92, 1.02, 0.48);
    bellyPatch.position.set(0, 0.58, 0.27);
    bellyPatch.castShadow = false;
    bellyPatch.receiveShadow = true;
    bodyGroup.add(bellyPatch);
  }

  // ==================== STUBBY PLUSH LEGS & FEET ====================
  const createPlushLeg = (
    side: -1 | 1,
  ): { leg: THREE.Group; bareFoot: THREE.Group; shoeSlot: THREE.Group; pantSlot: THREE.Group } => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.21, 0.22, 0);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.126, 0.09, 12, 16), furMat);
    thigh.position.set(0, 0.04, 0);
    thigh.castShadow = true;
    leg.add(thigh);

    const pantSlot = new THREE.Group();
    pantSlot.position.set(0, 0.04, 0);
    leg.add(pantSlot);

    const bareFoot = new THREE.Group();
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.132, 20, 16), furMat);
    foot.scale.set(1.04, 0.76, 1.28);
    foot.position.set(0, -0.105, 0.055);
    foot.castShadow = true;
    foot.receiveShadow = true;
    bareFoot.add(foot);

    // Subtle sculpted plush toe puffs (no harsh 2D lines)
    [-0.048, 0, 0.048].forEach((tx, tIdx) => {
      const toe = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), furMat);
      toe.scale.set(0.9, 0.85, 1.1);
      toe.position.set(tx, -0.125, tIdx === 1 ? 0.185 : 0.17);
      bareFoot.add(toe);
    });
    leg.add(bareFoot);

    const shoeSlot = new THREE.Group();
    shoeSlot.position.set(0, -0.1, 0.06);
    leg.add(shoeSlot);

    return { leg, bareFoot, shoeSlot, pantSlot };
  };

  const legBuiltL = createPlushLeg(-1);
  const legBuiltR = createPlushLeg(1);
  const legL = legBuiltL.leg;
  const legR = legBuiltR.leg;
  const bareFootL = legBuiltL.bareFoot;
  const bareFootR = legBuiltR.bareFoot;
  const shoeSlotL = legBuiltL.shoeSlot;
  const shoeSlotR = legBuiltR.shoeSlot;
  const pantSlotL = legBuiltL.pantSlot;
  const pantSlotR = legBuiltR.pantSlot;
  bodyGroup.add(legL, legR);

  // ==================== STUBBY PLUSH ARMS & PAW PADS ====================
  const createPlushArm = (side: -1 | 1): { arm: THREE.Group; sleeveSlot: THREE.Group } => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.44, 0.84, 0.02);

    const limbMat = isSmochi ? smochiFurMat : mochiFurMat;
    const armMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.22, 10, 14), limbMat);
    armMesh.position.set(side * 0.05, -0.14, 0.03);
    armMesh.rotation.z = -side * 0.28;
    armMesh.castShadow = true;
    arm.add(armMesh);

    const sleeveSlot = new THREE.Group();
    sleeveSlot.position.set(side * 0.05, -0.14, 0.03);
    sleeveSlot.rotation.z = -side * 0.28;
    arm.add(sleeveSlot);

    const pawTip = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 16, 12),
      isSmochi ? smochiPawTipMat : mochiFurMat,
    );
    pawTip.scale.set(1.0, 0.95, 1.05);
    pawTip.position.set(side * 0.09, -0.27, 0.06);
    pawTip.castShadow = true;
    arm.add(pawTip);

    // Cute pink paw pads on Mochi's palms (visible when waving!)
    if (!isSmochi) {
      const palmPad = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), innerPinkMat);
      palmPad.scale.set(1.1, 0.9, 0.45);
      palmPad.position.set(side * 0.09, -0.27, 0.158);
      arm.add(palmPad);

      [
        [-0.036, 0.048],
        [0, 0.06],
        [0.036, 0.048],
      ].forEach(([bx, by]) => {
        const bean = new THREE.Mesh(new THREE.SphereGeometry(0.019, 8, 8), innerPinkMat);
        bean.scale.set(1, 1, 0.5);
        bean.position.set(side * 0.09 + bx, -0.27 + by, 0.165);
        arm.add(bean);
      });
    }

    return { arm, sleeveSlot };
  };

  const armBuiltL = createPlushArm(-1);
  const armBuiltR = createPlushArm(1);
  const armL = armBuiltL.arm;
  const armR = armBuiltR.arm;
  const sleeveSlotL = armBuiltL.sleeveSlot;
  const sleeveSlotR = armBuiltR.sleeveSlot;
  bodyGroup.add(armL, armR);

  // ==================== LARGE FLUFFY 3D PLUSH TAIL ====================
  const tailGroup = new THREE.Group();
  if (!isSmochi) {
    // Mochi: Big fluffy snow-white squirrel-bear tail!
    tailGroup.position.set(0, 0.44, -0.34);
    const puffSpecs: [number, number, number, number][] = [
      [0, 0.02, -0.06, 0.21],
      [0, 0.16, -0.18, 0.25],
      [0.11, 0.24, -0.2, 0.2],
      [-0.11, 0.24, -0.2, 0.2],
      [0, 0.34, -0.24, 0.22],
      [0, 0.14, -0.28, 0.21],
    ];
    puffSpecs.forEach(([tx, ty, tz, tr]) => {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(tr, 16, 12), mochiFurMat);
      puff.position.set(tx, ty, tz);
      puff.castShadow = true;
      tailGroup.add(puff);
    });
  } else {
    // Smochi: Large fluffy grey tail with dark-charcoal horizontal stripes!
    tailGroup.position.set(0, 0.42, -0.32);
    const segments: { y: number; z: number; r: number; dark: boolean; rotX: number }[] = [
      { y: 0.0, z: -0.06, r: 0.18, dark: false, rotX: 0.2 },
      { y: 0.12, z: -0.19, r: 0.21, dark: true, rotX: 0.35 },
      { y: 0.26, z: -0.31, r: 0.23, dark: false, rotX: 0.45 },
      { y: 0.42, z: -0.4, r: 0.24, dark: true, rotX: 0.55 },
      { y: 0.58, z: -0.46, r: 0.225, dark: false, rotX: 0.6 },
      { y: 0.72, z: -0.48, r: 0.195, dark: true, rotX: 0.65 },
      { y: 0.84, z: -0.46, r: 0.15, dark: false, rotX: 0.7 },
    ];
    segments.forEach((seg) => {
      const ring = new THREE.Mesh(
        new THREE.SphereGeometry(seg.r, 18, 14),
        seg.dark ? charcoalMaskMat : smochiFurMat,
      );
      ring.scale.set(1.06, 0.82, 1.06);
      ring.position.set(0, seg.y, seg.z);
      ring.rotation.x = seg.rotX;
      ring.castShadow = true;
      tailGroup.add(ring);
    });
  }
  bodyGroup.add(tailGroup);

  // ==================== CHUBBY PLUSH HEAD & EARS ====================
  headGroup.position.set(0, 1.28, 0.02);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.49, 30, 24), furMat);
  headMesh.scale.set(1.12, 0.94, 0.97);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headGroup.add(headMesh);

  // Articulated Ears
  const earL = new THREE.Group();
  const earR = new THREE.Group();

  if (!isSmochi) {
    // Mochi: Round snow-white bear ears with soft pastel-pink inner ears
    const buildBearEar = (group: THREE.Group, side: -1 | 1) => {
      group.position.set(side * 0.38, 0.37, -0.02);
      const outer = new THREE.Mesh(new THREE.SphereGeometry(0.165, 20, 16), mochiFurMat);
      outer.scale.set(1.0, 1.0, 0.56);
      outer.castShadow = true;
      const inner = new THREE.Mesh(new THREE.SphereGeometry(0.105, 16, 12), innerPinkMat);
      inner.scale.set(1.0, 1.0, 0.42);
      inner.position.set(0, -0.008, 0.058);
      group.add(outer, inner);
    };
    buildBearEar(earL, -1);
    buildBearEar(earR, 1);
  } else {
    // Smochi: Pointed ash-grey cat-raccoon ears with soft pink inner ears
    const buildCatEar = (group: THREE.Group, side: -1 | 1) => {
      group.position.set(side * 0.34, 0.38, 0.0);
      const tiltPivot = new THREE.Group();
      tiltPivot.rotation.z = -side * 0.34;

      const outer = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.31, 18), smochiFurMat);
      outer.scale.set(1.0, 1.0, 0.58);
      outer.position.set(0, 0.09, 0);
      outer.castShadow = true;

      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 10), smochiFurMat);
      tip.scale.set(1.0, 0.9, 0.6);
      tip.position.set(0, 0.225, 0);

      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.102, 0.19, 14), innerPinkMat);
      inner.scale.set(1.0, 1.0, 0.38);
      inner.position.set(0, 0.07, 0.048);

      tiltPivot.add(outer, tip, inner);
      group.add(tiltPivot);
    };
    buildCatEar(earL, -1);
    buildCatEar(earR, 1);
  }
  headGroup.add(earL, earR);

  // ==================== FACIAL ANATOMY (MUZZLE, MASKS, EYES, MOUTH) ====================
  if (isSmochi) {
    // Smochi's Cream Lower Cheeks & Muzzle (#EFECE6)
    const lowerCream = new THREE.Mesh(new THREE.SphereGeometry(0.24, 22, 18), creamMat);
    lowerCream.scale.set(1.58, 0.78, 0.72);
    lowerCream.position.set(0, -0.11, 0.29);
    headGroup.add(lowerCream);

    [-1, 1].forEach((side) => {
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), creamMat);
      cheek.scale.set(1.25, 0.88, 0.75);
      cheek.position.set(side * 0.23, -0.095, 0.34);
      headGroup.add(cheek);

      // Distinctive Dark-Charcoal Raccoon Eye-Mask Patches (#3A3C42)
      const mask = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 16), charcoalMaskMat);
      mask.scale.set(1.28, 0.94, 0.34);
      mask.position.set(side * 0.195, 0.045, 0.405);
      mask.rotation.z = -side * 0.18;
      mask.rotation.y = side * 0.26;
      headGroup.add(mask);
    });
  }

  // Protruding Soft Plush Muzzle
  const muzzle = new THREE.Mesh(
    new THREE.SphereGeometry(0.165, 20, 16),
    isSmochi ? creamMat : mochiFurMat,
  );
  muzzle.scale.set(1.24, 0.86, 0.84);
  muzzle.position.set(0, -0.095, 0.405);
  headGroup.add(muzzle);

  // Small Dark-Brown Rounded Triangle Nose (#2D1C14)
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.056, 16, 12), noseMat);
  nose.scale.set(1.28, 0.85, 0.85);
  nose.position.set(0, -0.025, 0.52);
  headGroup.add(nose);

  // Soft Pink Oval Blush Cheeks on Mochi (#F79EA8)
  if (!isSmochi) {
    [-1, 1].forEach((side) => {
      const blush = new THREE.Mesh(new THREE.SphereGeometry(0.088, 16, 12), cheekBlushMat);
      blush.scale.set(1.32, 0.72, 0.32);
      blush.position.set(side * 0.295, -0.068, 0.385);
      blush.rotation.y = side * 0.36;
      headGroup.add(blush);
    });
  }

  // Normal Glossy Dark-Brown Eyes + Bright White Catchlights
  const normalEyesGroup = new THREE.Group();
  [-1, 1].forEach((side) => {
    const eyeSocket = new THREE.Group();
    eyeSocket.position.set(side * 0.185, 0.05, 0.44);
    eyeSocket.rotation.y = side * 0.18;

    const eyeBall = new THREE.Mesh(new THREE.SphereGeometry(0.068, 18, 14), eyeGlossMat);
    eyeBall.scale.set(0.96, 1.08, 0.72);
    eyeSocket.add(eyeBall);

    const catchBig = new THREE.Mesh(new THREE.SphereGeometry(0.021, 10, 8), catchlightMat);
    catchBig.position.set(-0.02, 0.025, 0.044);
    eyeSocket.add(catchBig);

    const catchSmall = new THREE.Mesh(new THREE.SphereGeometry(0.01, 8, 8), catchlightMat);
    catchSmall.position.set(0.02, -0.018, 0.044);
    eyeSocket.add(catchSmall);

    normalEyesGroup.add(eyeSocket);
  });
  headGroup.add(normalEyesGroup);

  // Dizzy Squeezed Plush Eyes (> <) shown on Bonk / Hammer Save
  const dizzyEyesGroup = new THREE.Group();
  [-1, 1].forEach((side) => {
    const xPos = side * 0.185;
    const bar1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.015, 0.085, 6, 8), noseMat);
    bar1.position.set(xPos, 0.068, 0.468);
    bar1.rotation.z = side * 1.15;
    const bar2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.015, 0.085, 6, 8), noseMat);
    bar2.position.set(xPos, 0.028, 0.468);
    bar2.rotation.z = -side * 1.15;
    dizzyEyesGroup.add(bar1, bar2);
  });
  dizzyEyesGroup.visible = false;
  headGroup.add(dizzyEyesGroup);

  // Happy Open-Smile Mouth + Cute Pink Tongue
  const happyMouthGroup = new THREE.Group();
  const mouthCavity = new THREE.Mesh(new THREE.SphereGeometry(0.088, 16, 12), mouthCavityMat);
  mouthCavity.scale.set(1.22, 0.92, 0.48);
  mouthCavity.position.set(0, -0.145, 0.478);
  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.056, 14, 10), tongueMat);
  tongue.scale.set(1.15, 0.68, 0.55);
  tongue.position.set(0, -0.175, 0.498);
  happyMouthGroup.add(mouthCavity, tongue);
  headGroup.add(happyMouthGroup);

  // Subtle Closed/Focused Smile for Normal / Angry Running
  const closedMouthGroup = new THREE.Group();
  [-1, 1].forEach((side) => {
    const lip = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.048, 4, 6), noseMat);
    lip.position.set(side * 0.032, -0.125, 0.51);
    lip.rotation.z = side * 1.15;
    closedMouthGroup.add(lip);
  });
  closedMouthGroup.visible = false;
  headGroup.add(closedMouthGroup);

  // ==================== MODULAR COSTUME ANCHORS ====================
  const hatSlot = new THREE.Group();
  hatSlot.position.set(0, 0.52, 0);
  headGroup.add(hatSlot);

  const glassesSlot = new THREE.Group();
  glassesSlot.position.set(0, 0.05, 0.48);
  headGroup.add(glassesSlot);

  const outfitSlot = new THREE.Group();
  outfitSlot.position.set(0, 0.65, 0);
  bodyGroup.add(outfitSlot);

  const shoesSlot = new THREE.Group();
  shoesSlot.position.set(0, 0, 0);
  bodyGroup.add(shoesSlot);

  // ==================== SOFT SCULPTED BASEBALL BAT ====================
  const batGroup = new THREE.Group();
  const batWoodMat = new THREE.MeshStandardMaterial({
    color: isSmochi ? 0xd99b52 : 0xf9a8d4,
    roughness: 0.42,
    metalness: 0.05,
  });
  const batHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.034, 0.34, 14), batWoodMat);
  batHandle.position.set(0, 0.16, 0);
  const batBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.052, 0.54, 16), batWoodMat);
  batBarrel.position.set(0, 0.54, 0);
  const batTip = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), batWoodMat);
  batTip.scale.set(1, 0.45, 1);
  batTip.position.set(0, 0.81, 0);
  batGroup.add(batHandle, batBarrel, batTip);
  batGroup.position.set(0.08, -0.22, 0.16);
  batGroup.rotation.x = 0.75;
  batGroup.visible = isChaser;
  armR.add(batGroup);

  // ==================== COMIC & EMOTION OVERLAYS ====================
  // Angry Brows for Chaser
  const angryBrows = new THREE.Group();
  [-1, 1].forEach((side) => {
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.13, 6, 8), noseMat);
    brow.position.set(side * 0.19, 0.16, 0.455);
    brow.rotation.z = side * 1.18;
    angryBrows.add(brow);
  });
  angryBrows.visible = isChaser;
  headGroup.add(angryBrows);

  // Orbiting 3D Golden Stars on BONK
  const dizzyStars = new THREE.Group();
  const starMat = new THREE.MeshStandardMaterial({
    color: 0xffd166,
    emissive: 0xffb703,
    emissiveIntensity: 0.55,
    roughness: 0.25,
  });
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI * 2) / 4;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), starMat);
    star.position.set(Math.cos(a) * 0.48, 0.62, Math.sin(a) * 0.48);
    dizzyStars.add(star);
  }
  dizzyStars.visible = false;
  headGroup.add(dizzyStars);

  // Cute 3D Bonk Bump on Head
  const bonkBump = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 16, 12),
    createPlushMaterial(0xfb7185, 0xffd6de),
  );
  bonkBump.scale.set(1.0, 1.2, 1.0);
  bonkBump.position.set(0, 0.47, 0.04);
  bonkBump.visible = false;
  headGroup.add(bonkBump);

  // Puffed Bright-Crimson Angry Cheeks
  const puffedCheeks = new THREE.Group();
  const angryCheekMat = createPlushMaterial(0xef4444, 0xffb4b4);
  [-1, 1].forEach((side) => {
    const pc = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 12), angryCheekMat);
    pc.scale.set(1.22, 0.88, 0.52);
    pc.position.set(side * 0.32, -0.075, 0.39);
    puffedCheeks.add(pc);
  });
  puffedCheeks.visible = false;
  headGroup.add(puffedCheeks);

  // 3D Comic Red Anger Mark
  const angerMark = new THREE.Group();
  const angerMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].forEach((ang) => {
    const corner = new THREE.Group();
    const barA = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.08, 4, 8), angerMat);
    barA.position.set(0.052, 0.052, 0);
    barA.rotation.z = -Math.PI / 4;
    const barB = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.08, 4, 8), angerMat);
    barB.position.set(0.052, 0.052, 0);
    barB.rotation.z = Math.PI / 4;
    corner.add(barA, barB);
    corner.rotation.z = ang;
    angerMark.add(corner);
  });
  angerMark.position.set(0.46, 0.56, 0.24);
  angerMark.scale.setScalar(1.15);
  angerMark.visible = false;
  headGroup.add(angerMark);

  // Empty crumb group kept for rig interface compatibility (clean spotless face)
  const crumbDots = new THREE.Group();
  crumbDots.visible = false;
  headGroup.add(crumbDots);

  let currentMood: PlushMood = isChaser ? 'angry' : 'happy';

  const setExpression = (mood: PlushMood) => {
    if (mood === currentMood) return;
    currentMood = mood;

    const isDizzy = mood === 'dizzy';
    const isHappyOrMunch = mood === 'happy' || mood === 'munching';
    const isAngry = mood === 'angry';

    normalEyesGroup.visible = !isDizzy;
    dizzyEyesGroup.visible = isDizzy;
    bonkBump.visible = isDizzy;

    happyMouthGroup.visible = isHappyOrMunch;
    closedMouthGroup.visible = !isHappyOrMunch;

    angryBrows.visible = isAngry;
  };

  // Apply initial mood cleanly
  normalEyesGroup.visible = true;
  dizzyEyesGroup.visible = false;
  happyMouthGroup.visible = !isChaser;
  closedMouthGroup.visible = isChaser;
  angryBrows.visible = isChaser;

  let lastGlowIntensity = -1;
  const setDarkGlow = (intensity: number) => {
    const clamped = Math.max(0, Math.min(0.6, intensity));
    if (Math.abs(clamped - lastGlowIntensity) < 0.004) return;
    lastGlowIntensity = clamped;
    for (let i = 0; i < darkGlowMaterials.length; i++) {
      const entry = darkGlowMaterials[i];
      if (clamped <= 0.005) {
        entry.mat.emissive.setHex(0x000000);
        entry.mat.emissiveIntensity = 0;
      } else {
        entry.mat.emissive.copy(entry.baseColor);
        entry.mat.emissiveIntensity = clamped;
      }
    }
  };

  return {
    root,
    bodyGroup,
    headGroup,
    earL,
    earR,
    armL,
    armR,
    legL,
    legR,
    tailGroup,
    contactShadow,
    batGroup,
    dizzyStars,
    angryBrows,
    puffedCheeks,
    angerMark,
    crumbDots,
    bonkBump,
    hatSlot,
    glassesSlot,
    outfitSlot,
    shoesSlot,
    shoeSlotL,
    shoeSlotR,
    pantSlotL,
    pantSlotR,
    sleeveSlotL,
    sleeveSlotR,
    bareFootL,
    bareFootR,
    charId: char,
    equippedOutfitId: null,
    equippedHatId: null,
    equippedShoesId: null,
    setExpression,
    setDarkGlow,
  };
}

export { applyLoadoutToPlushRig, applyOutfitToPlushRig } from './plushOutfits';

