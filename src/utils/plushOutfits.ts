import * as THREE from 'three';
import type { PlushRig } from './plushModels';

function clearSlot(slot: THREE.Group) {
  for (let i = slot.children.length - 1; i >= 0; i--) {
    const child = slot.children[i];
    slot.remove(child);
    child.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) {
          m.material.forEach((mat) => mat.dispose());
        } else {
          m.material?.dispose();
        }
      }
    });
  }
}

function matStd(
  color: number,
  roughness = 0.48,
  metalness = 0.05,
  extra?: Partial<THREE.MeshStandardMaterialParameters>,
) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
}

// ==================== FULL-BODY ARTICULATED HELPERS ====================

function addFullSleeves(
  rig: PlushRig,
  sleeveColor: number,
  cuffColor: number,
  opts?: {
    glossy?: boolean;
    emissive?: number;
    stripeColor?: number;
    goldPauldrons?: boolean;
  },
) {
  const sleeveMat = matStd(sleeveColor, opts?.glossy ? 0.28 : 0.78, opts?.glossy ? 0.14 : 0.04, {
    emissive: opts?.emissive ?? 0x000000,
    emissiveIntensity: opts?.emissive ? 0.24 : 0,
  });
  const cuffMat = matStd(cuffColor, 0.42, opts?.goldPauldrons ? 0.65 : 0.08);

  [rig.sleeveSlotL, rig.sleeveSlotR].forEach((slot) => {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.128, 0.26, 14), sleeveMat);
    tube.position.set(0, 0.01, 0);
    slot.add(tube);

    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.132, 12, 10), sleeveMat);
    shoulderCap.position.set(0, 0.13, 0);
    slot.add(shoulderCap);

    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.124, 0.025, 8, 16), cuffMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(0, -0.105, 0);
    slot.add(cuff);

    if (opts?.stripeColor !== undefined) {
      const stripe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.134, 0.134, 0.04, 14, 1, true),
        matStd(opts.stripeColor, 0.4, 0.15),
      );
      stripe.position.set(0, -0.02, 0);
      slot.add(stripe);
    }

    if (opts?.goldPauldrons) {
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.155, 12, 10),
        matStd(cuffColor, 0.24, 0.75),
      );
      cap.scale.set(1.1, 0.65, 1.05);
      cap.position.set(0, 0.15, 0);
      slot.add(cap);
    }
  });
}

function addFullTrousers(
  rig: PlushRig,
  pantsColor: number,
  cuffColor: number,
  opts?: { glossy?: boolean; stripeColor?: number; bootsBlend?: boolean },
) {
  const pantsMat = matStd(pantsColor, opts?.glossy ? 0.3 : 0.78, opts?.glossy ? 0.12 : 0.04);
  const cuffMat = matStd(cuffColor, 0.55, 0.08);

  // Full pelvis/hip brief bridge on torso bottom so zero plush fur gaps show
  const pelvis = new THREE.Mesh(
    new THREE.SphereGeometry(0.465, 20, 12, 0, Math.PI * 2, 1.48, 1.05),
    pantsMat,
  );
  pelvis.scale.set(1.08, 1.04, 0.98);
  pelvis.position.set(0, -0.04, 0);
  rig.outfitSlot.add(pelvis);

  [rig.pantSlotL, rig.pantSlotR].forEach((slot) => {
    const legTube = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.142, 0.24, 16), pantsMat);
    legTube.position.set(0, -0.01, 0);
    slot.add(legTube);

    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.024, 8, 16), cuffMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(0, -0.115, 0);
    slot.add(cuff);

    if (opts?.stripeColor !== undefined) {
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.153, 0.148, 0.045, 16, 1, true),
        matStd(opts.stripeColor, 0.45, 0.15),
      );
      band.position.set(0, -0.05, 0);
      slot.add(band);
    }

    if (opts?.bootsBlend) {
      const shinBoot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.146, 0.152, 0.11, 16),
        cuffMat,
      );
      shinBoot.position.set(0, -0.09, 0);
      slot.add(shinBoot);
    }
  });
}

function addFullTorso(
  outfitSlot: THREE.Group,
  color: number,
  trimColor: number,
  opts?: {
    withHood?: boolean;
    stripesColor?: number;
    buttonsColor?: number;
    coatFlare?: boolean;
    openFrontColor?: number;
    glossy?: boolean;
    emissive?: number;
    beltColor?: number;
  },
) {
  const fabricMat = matStd(color, opts?.glossy ? 0.26 : 0.78, opts?.glossy ? 0.14 : 0.04, {
    emissive: opts?.emissive ?? 0x000000,
    emissiveIntensity: opts?.emissive ? 0.24 : 0,
  });
  const trimMat = matStd(trimColor, 0.45, 0.22);

  // Full upper-to-hip torso coverage
  const bodyWrap = new THREE.Mesh(
    new THREE.SphereGeometry(0.482, 24, 18, 0, Math.PI * 2, 0.36, 2.08),
    fabricMat,
  );
  bodyWrap.scale.set(1.1, 1.07, 1.01);
  bodyWrap.position.set(0, -0.025, 0);
  outfitSlot.add(bodyWrap);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.056, 10, 24), trimMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.37, 0.01);

  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.044, 8, 24), trimMat);
  hem.rotation.x = Math.PI / 2;
  hem.position.set(0, -0.34, 0.01);
  outfitSlot.add(collar, hem);

  if (opts?.beltColor !== undefined) {
    const belt = new THREE.Mesh(
      new THREE.TorusGeometry(0.478, 0.044, 8, 24),
      matStd(opts.beltColor, 0.35, 0.35),
    );
    belt.rotation.x = Math.PI / 2;
    belt.position.set(0, -0.1, 0.01);
    const buckle = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.09, 0.04),
      matStd(0xfacc15, 0.22, 0.78),
    );
    buckle.position.set(0, -0.1, 0.49);
    outfitSlot.add(belt, buckle);
  }

  if (opts?.stripesColor !== undefined) {
    const stripeMat = matStd(opts.stripesColor, 0.55, 0.1);
    [-0.14, 0.04, 0.2].forEach((sy, idx) => {
      const r = idx === 1 ? 0.486 : 0.452;
      const ring = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r * 0.99, 0.05, 22, 1, true),
        stripeMat,
      );
      ring.scale.set(1.1, 1, 1.01);
      ring.position.set(0, sy - 0.04, 0);
      outfitSlot.add(ring);
    });
  }

  if (opts?.withHood) {
    const hoodBack = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 12), fabricMat);
    hoodBack.scale.set(1.16, 0.72, 0.82);
    hoodBack.position.set(0, 0.36, -0.34);
    [-0.08, 0.08].forEach((dx) => {
      const string = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.22, 6), trimMat);
      string.position.set(dx, 0.25, 0.44);
      outfitSlot.add(string);
    });
    outfitSlot.add(hoodBack);
  }

  if (opts?.openFrontColor !== undefined) {
    const underShirt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.15, 0.54, 10),
      matStd(opts.openFrontColor, 0.65, 0.05),
    );
    underShirt.scale.set(1.25, 1, 0.45);
    underShirt.position.set(0, 0.02, 0.445);
    outfitSlot.add(underShirt);
  }

  if (opts?.buttonsColor !== undefined) {
    const btnMat = matStd(opts.buttonsColor, 0.26, 0.62);
    [-0.15, 0.01, 0.17].forEach((by) => {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), btnMat);
      btn.scale.set(1, 1, 0.55);
      btn.position.set(0, by, 0.488);
      outfitSlot.add(btn);
    });
  }

  if (opts?.coatFlare) {
    const skirt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.475, 0.58, 0.38, 22, 1, true),
      fabricMat,
    );
    skirt.scale.set(1.08, 1, 0.99);
    skirt.position.set(0, -0.38, 0);
    outfitSlot.add(skirt);
  }
}

function addFullLengthGown(
  rig: PlushRig,
  bodiceColor: number,
  skirtColor: number,
  trimColor: number,
  opts?: {
    glossy?: boolean;
    emissive?: number;
    dotsColor?: number;
    tiered?: boolean;
    pantsColor?: number;
  },
) {
  const bodiceMat = matStd(bodiceColor, opts?.glossy ? 0.28 : 0.72, opts?.glossy ? 0.14 : 0.05, {
    emissive: opts?.emissive ?? 0x000000,
    emissiveIntensity: opts?.emissive ? 0.24 : 0,
  });
  const skirtMat = matStd(skirtColor, opts?.glossy ? 0.3 : 0.7, 0.06, {
    side: THREE.DoubleSide,
    emissive: opts?.emissive ?? 0x000000,
    emissiveIntensity: opts?.emissive ? 0.2 : 0,
  });
  const trimMat = matStd(trimColor, 0.34, 0.48);

  const bodice = new THREE.Mesh(
    new THREE.SphereGeometry(0.48, 24, 16, 0, Math.PI * 2, 0.36, 1.45),
    bodiceMat,
  );
  bodice.scale.set(1.1, 1.05, 1.01);
  bodice.position.set(0, 0.0, 0);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.05, 10, 24), trimMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.37, 0.01);

  // Full ankle-sweeping skirt gown (covers down to feet)
  const skirt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.68, 0.56, 26, 1, true),
    skirtMat,
  );
  skirt.scale.set(1.07, 1, 0.99);
  skirt.position.set(0, -0.33, 0);

  const sash = new THREE.Mesh(new THREE.TorusGeometry(0.465, 0.044, 10, 24), trimMat);
  sash.rotation.x = Math.PI / 2;
  sash.position.set(0, -0.06, 0.01);

  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.038, 8, 24), trimMat);
  hem.rotation.x = Math.PI / 2;
  hem.position.set(0, -0.6, 0);

  rig.outfitSlot.add(bodice, collar, skirt, sash, hem);

  if (opts?.tiered) {
    const midTrim = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.032, 8, 24), trimMat);
    midTrim.rotation.x = Math.PI / 2;
    midTrim.position.set(0, -0.33, 0);
    rig.outfitSlot.add(midTrim);
  }

  if (opts?.dotsColor !== undefined) {
    const dotMat = matStd(opts.dotsColor, 0.4, 0.35);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI * 2) / 8;
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), dotMat);
      dot.scale.set(1, 1, 0.45);
      dot.position.set(Math.sin(a) * 0.57, -0.32 + (i % 2) * 0.1, Math.cos(a) * 0.55);
      dot.lookAt(Math.sin(a) * 1.2, -0.32, Math.cos(a) * 1.2);
      rig.outfitSlot.add(dot);
    }
  }

  // Matching full-length leggings underneath the gown so stride/jump has zero bare legs
  addFullTrousers(rig, opts?.pantsColor ?? skirtColor, trimColor);
}

function addCape(
  outfitSlot: THREE.Group,
  color: number,
  collarColor: number,
  shortCape = false,
  ermineTrim = false,
) {
  const capeMat = matStd(color, 0.62, 0.06, { side: THREE.DoubleSide });
  const trimMat = matStd(collarColor, 0.28, 0.6);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.345, 0.056, 10, 22), trimMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.37, 0.02);

  const capeHeight = shortCape ? 0.58 : 0.84;
  const cape = new THREE.Mesh(
    new THREE.CylinderGeometry(
      0.3,
      shortCape ? 0.48 : 0.6,
      capeHeight,
      16,
      1,
      true,
      Math.PI * 0.68,
      Math.PI * 0.64,
    ),
    capeMat,
  );
  cape.position.set(0, 0.35 - capeHeight * 0.5, -0.2);
  cape.rotation.x = 0.24;

  const clasp = new THREE.Mesh(new THREE.OctahedronGeometry(0.064, 0), trimMat);
  clasp.position.set(0, 0.36, 0.36);

  outfitSlot.add(collar, cape, clasp);

  if (ermineTrim) {
    const furMat = matStd(0xe2e8f0, 0.85, 0);
    const dotMat = matStd(0x0f172a, 0.7, 0);
    for (let i = -3; i <= 3; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), furMat);
      const ang = i * 0.42;
      puff.position.set(Math.sin(ang) * 0.37, 0.38, Math.cos(ang) * 0.34);
      outfitSlot.add(puff);
    }
    const frontPin = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), dotMat);
    frontPin.position.set(0, 0.38, 0.39);
    outfitSlot.add(frontPin);
  }
}

function addApronOverlay(outfitSlot: THREE.Group, color: number, pocketColor: number) {
  const apronMat = matStd(color, 0.65, 0.05, { side: THREE.DoubleSide });
  const pocketMat = matStd(pocketColor, 0.55, 0.1);

  const bib = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.55, 0.58, 18, 1, true, -0.66, 1.32),
    apronMat,
  );
  bib.position.set(0, -0.05, 0.02);

  const waistTie = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.036, 8, 24), pocketMat);
  waistTie.rotation.x = Math.PI / 2;
  waistTie.position.set(0, 0.14, 0);

  const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.04), pocketMat);
  pocket.position.set(0, -0.1, 0.51);

  outfitSlot.add(bib, waistTie, pocket);
}

function addWings(outfitSlot: THREE.Group, wingColor: number, shimmer = false, goldTrim = false) {
  const wingMat = matStd(wingColor, shimmer ? 0.2 : 0.45, shimmer ? 0.3 : 0.15, {
    transparent: shimmer,
    opacity: shimmer ? 0.86 : 1,
    emissive: shimmer || goldTrim ? wingColor : 0x000000,
    emissiveIntensity: shimmer ? 0.36 : goldTrim ? 0.28 : 0,
    side: THREE.DoubleSide,
  });

  [-1, 1].forEach((side) => {
    const upper = new THREE.Mesh(new THREE.SphereGeometry(0.31, 14, 10), wingMat);
    upper.scale.set(1.32, 0.76, 0.14);
    upper.position.set(side * 0.46, 0.22, -0.46);
    upper.rotation.z = side * 0.48;
    upper.rotation.y = -side * 0.35;

    const lower = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), wingMat);
    lower.scale.set(1.08, 0.66, 0.14);
    lower.position.set(side * 0.37, -0.05, -0.44);
    lower.rotation.z = side * 0.12;
    lower.rotation.y = -side * 0.35;

    outfitSlot.add(upper, lower);
  });
}

// ==================== 12 MOCHI + 12 SMOCHI FULL-BODY DARK-RICH OUTFITS ====================

function buildOutfitSlot(rig: PlushRig, outfitId: string | null) {
  clearSlot(rig.outfitSlot);
  clearSlot(rig.glassesSlot);
  clearSlot(rig.sleeveSlotL);
  clearSlot(rig.sleeveSlotR);
  clearSlot(rig.pantSlotL);
  clearSlot(rig.pantSlotR);
  if (!outfitId) return;

  switch (outfitId) {
    // -------------------- MOCHI 12 FULL-BODY DARK-RICH OUTFITS --------------------
    case 'mochi_outfit_hoodie': {
      // 1. Midnight-Navy Full Tracksuit (#0F172A & #1E3A8A)
      addFullTorso(rig.outfitSlot, 0x1e3a8a, 0x0f172a, {
        stripesColor: 0xe2e8f0,
        buttonsColor: 0xfacc15,
      });
      addFullSleeves(rig, 0x1e3a8a, 0x0f172a, { stripeColor: 0xe2e8f0 });
      addFullTrousers(rig, 0x0f172a, 0x1e3a8a, { stripeColor: 0xe2e8f0 });
      break;
    }
    case 'mochi_outfit_striped_tee': {
      // 2. Deep-Crimson Full Hoodie & Pants (#7F1D1D & #450A0A)
      addFullTorso(rig.outfitSlot, 0x7f1d1d, 0xfacc15, {
        withHood: true,
        stripesColor: 0x450a0a,
      });
      addFullSleeves(rig, 0x7f1d1d, 0x450a0a, { stripeColor: 0xfacc15 });
      addFullTrousers(rig, 0x450a0a, 0x7f1d1d);
      break;
    }
    case 'mochi_outfit_raincoat': {
      // 3. Forest-Emerald Full Raincoat & Boots (#064E3B)
      addFullTorso(rig.outfitSlot, 0x064e3b, 0xd97706, {
        withHood: true,
        glossy: true,
        coatFlare: true,
        buttonsColor: 0xfacc15,
      });
      addFullSleeves(rig, 0x064e3b, 0x065f46, { glossy: true });
      addFullTrousers(rig, 0x022c22, 0xd97706, { glossy: true, bootsBlend: true });
      break;
    }
    case 'mochi_outfit_varsity': {
      // 4. Dark-Burgundy Varsity Jacket & Jeans (#831843 & #1E3A8A)
      addFullTorso(rig.outfitSlot, 0x831843, 0xfacc15, {
        buttonsColor: 0xfacc15,
        beltColor: 0x4c0519,
      });
      const crest = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.16, 0.04),
        matStd(0xfacc15, 0.3, 0.45),
      );
      crest.position.set(0.2, 0.12, 0.475);
      crest.rotation.y = 0.25;
      rig.outfitSlot.add(crest);
      addFullSleeves(rig, 0x4c0519, 0xfacc15);
      addFullTrousers(rig, 0x1e3a8a, 0x0f172a);
      break;
    }
    case 'mochi_outfit_chef': {
      // 5. Charcoal-Black Master Chef Full Uniform (#18181B)
      addFullTorso(rig.outfitSlot, 0x18181b, 0x7f1d1d, {
        buttonsColor: 0xfacc15,
        beltColor: 0x7f1d1d,
      });
      addApronOverlay(rig.outfitSlot, 0x27272a, 0x9f1239);
      addFullSleeves(rig, 0x18181b, 0x7f1d1d);
      addFullTrousers(rig, 0x09090b, 0x27272a);
      break;
    }
    case 'mochi_outfit_detective': {
      // 6. Dark-Chocolate Detective Long Trench Coat (#78350F & #451A03)
      addFullTorso(rig.outfitSlot, 0x78350f, 0x451a03, {
        openFrontColor: 0x18181b,
        coatFlare: true,
        buttonsColor: 0xfbbf24,
        beltColor: 0x451a03,
      });
      addFullSleeves(rig, 0x78350f, 0x451a03);
      addFullTrousers(rig, 0x451a03, 0x292524);

      // Gold detective spectacles
      const goldMat = matStd(0xfbbf24, 0.22, 0.82);
      const glassMat = matStd(0xbae6fd, 0.1, 0.1, { transparent: true, opacity: 0.45 });
      [-0.175, 0.175].forEach((lx) => {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.015, 8, 20), goldMat);
        rim.position.set(lx, 0, 0.02);
        const glass = new THREE.Mesh(new THREE.CircleGeometry(0.082, 16), glassMat);
        glass.position.set(lx, 0, 0.02);
        rig.glassesSlot.add(rim, glass);
      });
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, 0.02), goldMat);
      bridge.position.set(0, 0.01, 0.02);
      rig.glassesSlot.add(bridge);
      break;
    }
    case 'mochi_outfit_pirate': {
      // 7. Deep-Navy Pirate Captain Full Coat (#1E3A8A & #7F1D1D)
      addFullTorso(rig.outfitSlot, 0x1e3a8a, 0xfacc15, {
        openFrontColor: 0x7f1d1d,
        coatFlare: true,
        buttonsColor: 0xfacc15,
        beltColor: 0x0f172a,
      });
      addFullSleeves(rig, 0x1e3a8a, 0xfacc15, { goldPauldrons: true });
      addFullTrousers(rig, 0x0f172a, 0xfacc15, { bootsBlend: true });
      break;
    }
    case 'mochi_outfit_ninja': {
      // 8. Obsidian-Black Full Ninja Suit (#0F172A & #7F1D1D)
      addFullTorso(rig.outfitSlot, 0x0f172a, 0x7f1d1d, { beltColor: 0x991b1b });
      const katana = new THREE.Mesh(
        new THREE.CylinderGeometry(0.026, 0.026, 0.8, 8),
        matStd(0x94a3b8, 0.25, 0.85),
      );
      katana.position.set(0.05, 0.18, -0.47);
      katana.rotation.z = -0.62;
      rig.outfitSlot.add(katana);
      addFullSleeves(rig, 0x0f172a, 0x7f1d1d, { stripeColor: 0x991b1b });
      addFullTrousers(rig, 0x0f172a, 0x7f1d1d, { stripeColor: 0x991b1b });
      break;
    }
    case 'mochi_outfit_superhero': {
      // 9. Royal-Blue & Crimson Full Superhero Suit (#1E3A8A & #7F1D1D)
      addFullTorso(rig.outfitSlot, 0x1e3a8a, 0xfacc15, {
        glossy: true,
        beltColor: 0xfacc15,
      });
      addCape(rig.outfitSlot, 0x7f1d1d, 0xfacc15, false);
      const emblem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.115, 0),
        matStd(0xfacc15, 0.2, 0.65, { emissive: 0xf59e0b, emissiveIntensity: 0.38 }),
      );
      emblem.scale.set(1.1, 1.1, 0.35);
      emblem.position.set(0, 0.14, 0.49);
      rig.outfitSlot.add(emblem);
      addFullSleeves(rig, 0x1e3a8a, 0x7f1d1d, { glossy: true });
      addFullTrousers(rig, 0x1e3a8a, 0x7f1d1d, { glossy: true, bootsBlend: true });
      break;
    }
    case 'mochi_outfit_astronaut': {
      // 10. Deep-Indigo Galaxy Astronaut Full Suit (#312E81 & #1E1B4B)
      addFullTorso(rig.outfitSlot, 0x312e81, 0x38bdf8, {
        stripesColor: 0xd97706,
        glossy: true,
        beltColor: 0x0f172a,
      });
      const pack = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.44, 0.18),
        matStd(0x1e1b4b, 0.32, 0.25),
      );
      pack.position.set(0, 0.06, -0.47);
      const panel = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.16, 0.04),
        matStd(0x38bdf8, 0.18, 0.3, { emissive: 0x0284c7, emissiveIntensity: 0.4 }),
      );
      panel.position.set(0, 0.12, 0.49);
      rig.outfitSlot.add(pack, panel);
      addFullSleeves(rig, 0x312e81, 0xd97706, { glossy: true, stripeColor: 0x38bdf8 });
      addFullTrousers(rig, 0x1e1b4b, 0x38bdf8, { glossy: true });
      break;
    }
    case 'mochi_outfit_king': {
      // 11. Imperial-Purple & Gold Full King Robe (#4C1D95)
      addFullTorso(rig.outfitSlot, 0x4c1d95, 0xfacc15, {
        coatFlare: true,
        buttonsColor: 0xfacc15,
        beltColor: 0xfacc15,
      });
      addCape(rig.outfitSlot, 0x3b0764, 0xfacc15, false, true);
      addFullSleeves(rig, 0x4c1d95, 0xfacc15, { goldPauldrons: true });
      addFullTrousers(rig, 0x2e1065, 0xfacc15);
      break;
    }
    case 'mochi_outfit_dragon': {
      // 12. Obsidian & Gold Full Dragon Armor (#0F172A & #D97706)
      addFullTorso(rig.outfitSlot, 0x0f172a, 0xf59e0b, {
        glossy: true,
        beltColor: 0xd97706,
      });
      addWings(rig.outfitSlot, 0xf59e0b, false, true);
      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.115, 0),
        matStd(0xef4444, 0.12, 0.25, { emissive: 0xef4444, emissiveIntensity: 0.6 }),
      );
      gem.scale.set(1, 1.2, 0.45);
      gem.position.set(0, 0.14, 0.5);
      rig.outfitSlot.add(gem);
      addFullSleeves(rig, 0x0f172a, 0xf59e0b, { glossy: true, goldPauldrons: true });
      addFullTrousers(rig, 0x0f172a, 0xd97706, { glossy: true, bootsBlend: true });
      break;
    }

    // -------------------- SMOCHI 12 FULL-BODY DARK-RICH OUTFITS --------------------
    case 'smochi_outfit_sweater': {
      // 1. Deep-Plum Full Knit Sweater & Pants (#4C1D95 & #1E1B4B)
      addFullTorso(rig.outfitSlot, 0x4c1d95, 0xf472b6, { stripesColor: 0x3b0764 });
      addFullSleeves(rig, 0x4c1d95, 0xf472b6);
      addFullTrousers(rig, 0x1e1b4b, 0x4c1d95);
      break;
    }
    case 'smochi_outfit_sundress': {
      // 2. Dark-Maroon Long-Sleeve Maxi Dress (#7F1D1D & #831843)
      addFullLengthGown(rig, 0x7f1d1d, 0x831843, 0xfacc15, {
        dotsColor: 0xfef08a,
        pantsColor: 0x450a0a,
      });
      addFullSleeves(rig, 0x7f1d1d, 0xfacc15);
      break;
    }
    case 'smochi_outfit_sailor': {
      // 3. Midnight-Navy Sailor Full Uniform (#0F172A & #1E3A8A)
      addFullLengthGown(rig, 0x0f172a, 0x1e3a8a, 0xfacc15, {
        pantsColor: 0x0f172a,
      });
      const redMat = matStd(0x9f1239, 0.45, 0.08);
      [-0.09, 0.09].forEach((bx) => {
        const bow = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.12, 8), redMat);
        bow.rotation.z = bx < 0 ? -Math.PI / 2 : Math.PI / 2;
        bow.position.set(bx, 0.3, 0.45);
        rig.outfitSlot.add(bow);
      });
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), redMat);
      knot.position.set(0, 0.3, 0.47);
      rig.outfitSlot.add(knot);
      addFullSleeves(rig, 0x0f172a, 0x9f1239);
      break;
    }
    case 'smochi_outfit_cardigan': {
      // 4. Deep-Emerald Full Velvet Cardigan Set (#064E3B & #0F172A)
      addFullTorso(rig.outfitSlot, 0x064e3b, 0xfacc15, {
        openFrontColor: 0x0f172a,
        buttonsColor: 0xfacc15,
        coatFlare: true,
      });
      addFullSleeves(rig, 0x064e3b, 0xfacc15);
      addFullTrousers(rig, 0x0f172a, 0x064e3b);
      break;
    }
    case 'smochi_outfit_strawberry': {
      // 5. Ruby-Crimson Full-Length Frill Gown (#9F1239 & #7F1D1D)
      addFullLengthGown(rig, 0x9f1239, 0x7f1d1d, 0xfacc15, {
        tiered: true,
        dotsColor: 0xfde047,
        pantsColor: 0x450a0a,
      });
      addFullSleeves(rig, 0x9f1239, 0xfacc15);
      break;
    }
    case 'smochi_outfit_baker': {
      // 6. Dark-Berry Baker Full Apron & Long Dress (#831843 & #4C1D95)
      addFullLengthGown(rig, 0x831843, 0x500724, 0xfacc15, {
        pantsColor: 0x3b0764,
      });
      addApronOverlay(rig.outfitSlot, 0x4c1d95, 0xfacc15);
      addFullSleeves(rig, 0x831843, 0xfacc15);
      break;
    }
    case 'smochi_outfit_popstar': {
      // 7. Royal-Indigo Pop-Star Full Jacket & Pants (#312E81 & #1E1B4B)
      addFullTorso(rig.outfitSlot, 0x312e81, 0xec4899, {
        glossy: true,
        emissive: 0x312e81,
        buttonsColor: 0xfacc15,
        beltColor: 0xec4899,
      });
      const visorMat = matStd(0x06b6d4, 0.15, 0.3, {
        transparent: true,
        opacity: 0.78,
        emissive: 0x0891b2,
        emissiveIntensity: 0.5,
      });
      const visor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.5, 0.5, 0.12, 20, 1, true, -0.72, 1.44),
        visorMat,
      );
      visor.position.set(0, 0, -0.44);
      rig.glassesSlot.add(visor);
      addFullSleeves(rig, 0x312e81, 0xec4899, { glossy: true, stripeColor: 0x22d3ee });
      addFullTrousers(rig, 0x1e1b4b, 0xec4899, { glossy: true });
      break;
    }
    case 'smochi_outfit_witch': {
      // 8. Midnight-Violet Full Witch Cloak & Gown (#4C1D95 & #2E1065)
      addFullLengthGown(rig, 0x4c1d95, 0x2e1065, 0xfacc15, {
        tiered: true,
        pantsColor: 0x1e1b4b,
      });
      addCape(rig.outfitSlot, 0x3b0764, 0xfacc15, false);
      addFullSleeves(rig, 0x4c1d95, 0xfacc15);
      break;
    }
    case 'smochi_outfit_fairy': {
      // 9. Deep-Teal Enchanted Forest Full Gown (#115E59 & #064E3B)
      addFullLengthGown(rig, 0x115e59, 0x064e3b, 0xfacc15, {
        tiered: true,
        emissive: 0x0f766e,
        pantsColor: 0x022c22,
      });
      addWings(rig.outfitSlot, 0x2dd4bf, true);
      addFullSleeves(rig, 0x115e59, 0xfacc15, { emissive: 0x0f766e });
      break;
    }
    case 'smochi_outfit_cyber': {
      // 10. Black & Neon-Magenta Cyber Full Hoodie Set (#0F172A & #DB2777)
      addFullTorso(rig.outfitSlot, 0x0f172a, 0xdb2777, {
        withHood: true,
        stripesColor: 0x06b6d4,
        emissive: 0x831843,
        beltColor: 0xdb2777,
      });
      addFullSleeves(rig, 0x0f172a, 0xdb2777, { emissive: 0x831843, stripeColor: 0x06b6d4 });
      addFullTrousers(rig, 0x09090b, 0xdb2777, { stripeColor: 0x06b6d4 });
      break;
    }
    case 'smochi_outfit_princess': {
      // 11. Royal-Burgundy & Gold Full Princess Ballgown (#831843 & #500724)
      addFullLengthGown(rig, 0x831843, 0x500724, 0xfacc15, {
        tiered: true,
        glossy: true,
        pantsColor: 0x4c0519,
      });
      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.072, 0),
        matStd(0xfacc15, 0.2, 0.72),
      );
      gem.position.set(0, 0.24, 0.475);
      rig.outfitSlot.add(gem);
      addFullSleeves(rig, 0x831843, 0xfacc15, { glossy: true, goldPauldrons: true });
      break;
    }
    case 'smochi_outfit_angel': {
      // 12. Midnight-Galaxy Full Celestial Starlight Gown (#0F172A & #312E81)
      addFullLengthGown(rig, 0x1e1b4b, 0x0f172a, 0xfde047, {
        tiered: true,
        emissive: 0x312e81,
        dotsColor: 0xfde047,
        pantsColor: 0x09090b,
      });
      addWings(rig.outfitSlot, 0xfacc15, false, true);
      const star = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.095, 0),
        matStd(0xfde047, 0.14, 0.72, { emissive: 0xfacc15, emissiveIntensity: 0.7 }),
      );
      star.position.set(0, 0.22, 0.485);
      rig.outfitSlot.add(star);
      addFullSleeves(rig, 0x1e1b4b, 0xfde047, { emissive: 0x312e81, goldPauldrons: true });
      break;
    }
  }
}

// ==================== 10 SHARED HATS ====================

function buildHatSlot(rig: PlushRig, hatId: string | null) {
  clearSlot(rig.hatSlot);
  if (!hatId) return;

  switch (hatId) {
    case 'hat_propellor': {
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
        matStd(0x1e3a8a, 0.55, 0.06),
      );
      cap.position.set(0, -0.06, 0);
      const brim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, 0.03, 16),
        matStd(0x9f1239, 0.5, 0.06),
      );
      brim.scale.set(0.95, 1, 1.32);
      brim.position.set(0, -0.06, 0.07);
      const mast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.02, 0.1, 8),
        matStd(0xfacc15, 0.25, 0.6),
      );
      mast.position.set(0, 0.18, 0);
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.022, 0.06),
        matStd(0xfacc15, 0.3, 0.3),
      );
      blade.position.set(0, 0.23, 0);
      blade.rotation.y = 0.4;
      rig.hatSlot.add(cap, brim, mast, blade);
      break;
    }
    case 'hat_beanie': {
      const knitMat = matStd(0x9f1239, 0.85, 0);
      const trimMat = matStd(0x4c0519, 0.85, 0);
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.25, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.6),
        knitMat,
      );
      dome.position.set(0, -0.08, 0);
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.055, 10, 22), trimMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.set(0, -0.07, 0);
      const pom = new THREE.Mesh(
        new THREE.SphereGeometry(0.085, 12, 10),
        matStd(0xfde047, 0.65, 0.1),
      );
      pom.position.set(0, 0.18, 0);
      rig.hatSlot.add(dome, cuff, pom);
      break;
    }
    case 'hat_frog': {
      const frogMat = matStd(0x065f46, 0.72, 0);
      const eyeWhite = matStd(0xffffff, 0.2, 0.05);
      const pupilMat = matStd(0x0f172a, 0.15, 0.1);
      const hood = new THREE.Mesh(
        new THREE.SphereGeometry(0.555, 22, 18, 0, Math.PI * 2, 0, Math.PI * 0.56),
        frogMat,
      );
      hood.scale.set(1.12, 0.94, 0.99);
      hood.position.set(0, -0.51, -0.02);
      hood.rotation.x = -0.18;
      rig.hatSlot.add(hood);

      [-0.22, 0.22].forEach((fx) => {
        const bump = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), frogMat);
        bump.position.set(fx, 0.01, 0.06);
        const w = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), eyeWhite);
        w.position.set(fx, 0.02, 0.145);
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), pupilMat);
        p.position.set(fx, 0.02, 0.195);
        rig.hatSlot.add(bump, w, p);
      });
      break;
    }
    case 'hat_bunny': {
      const bandMat = matStd(0x831843, 0.55, 0.04);
      const outerMat = matStd(0x4c1d95, 0.75, 0);
      const innerMat = matStd(0xdb2777, 0.7, 0);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.032, 8, 22, Math.PI), bandMat);
      band.position.set(0, -0.18, 0.02);
      rig.hatSlot.add(band);

      [-0.14, 0.14].forEach((bx, idx) => {
        const ear = new THREE.Group();
        const outer = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.24, 8, 10), outerMat);
        outer.scale.set(1, 1, 0.65);
        const inner = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.17, 6, 8), innerMat);
        inner.scale.set(1, 1, 0.5);
        inner.position.set(0, 0, 0.032);
        ear.add(outer, inner);
        ear.position.set(bx, 0.16, 0.02);
        ear.rotation.z = idx === 0 ? 0.18 : -0.26;
        ear.rotation.x = idx === 1 ? 0.18 : 0;
        rig.hatSlot.add(ear);
      });
      break;
    }
    case 'hat_beret': {
      const berryMat = matStd(0x9f1239, 0.68, 0.02);
      const leafMat = matStd(0x065f46, 0.65, 0.02);
      const beret = new THREE.Mesh(new THREE.SphereGeometry(0.25, 18, 12), berryMat);
      beret.scale.set(1.18, 0.52, 1.18);
      beret.position.set(0.05, 0.01, 0);
      beret.rotation.z = -0.18;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.025, 0.09, 8), leafMat);
      stem.position.set(0.06, 0.14, 0);
      rig.hatSlot.add(beret, stem);
      break;
    }
    case 'hat_chef': {
      const bandMat = matStd(0x18181b, 0.45, 0.08);
      const puffMat = matStd(0x334155, 0.62, 0.04);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.17, 0.12, 18), bandMat);
      band.position.set(0, -0.01, 0);
      const top = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 14), puffMat);
      top.scale.set(1.08, 0.85, 1.08);
      top.position.set(0, 0.16, 0);
      rig.hatSlot.add(band, top);
      break;
    }
    case 'hat_pirate': {
      const darkMat = matStd(0x0f172a, 0.68, 0.08);
      const goldMat = matStd(0xfacc15, 0.24, 0.78);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.16, 14), darkMat);
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.04, 3), darkMat);
      brim.position.set(0, -0.05, 0.02);
      brim.rotation.y = Math.PI;
      const trim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.022, 8, 16), goldMat);
      trim.rotation.x = Math.PI / 2;
      trim.position.set(0, -0.01, 0);
      const emblem = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 10, 8),
        matStd(0xfacc15, 0.25, 0.6),
      );
      emblem.position.set(0, 0.02, 0.2);
      rig.hatSlot.add(crown, brim, trim, emblem);
      break;
    }
    case 'hat_wizard': {
      const wizMat = matStd(0x312e81, 0.65, 0.06);
      const goldMat = matStd(0xfacc15, 0.24, 0.72, {
        emissive: 0xf59e0b,
        emissiveIntensity: 0.28,
      });
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.035, 22), wizMat);
      brim.position.set(0, -0.06, 0);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.52, 20), wizMat);
      cone.position.set(0, 0.19, -0.02);
      cone.rotation.x = -0.14;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.225, 0.065, 20), goldMat);
      band.position.set(0, -0.01, 0);
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), goldMat);
      star.position.set(0, 0.15, 0.16);
      rig.hatSlot.add(brim, cone, band, star);
      break;
    }
    case 'hat_astronaut': {
      const helmetGlassMat = new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        roughness: 0.1,
        metalness: 0.05,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      });
      const ringMat = matStd(0x1e1b4b, 0.32, 0.2);
      const trimMat = matStd(0xd97706, 0.35, 0.4);
      const bubble = new THREE.Mesh(new THREE.SphereGeometry(0.62, 24, 18), helmetGlassMat);
      bubble.position.set(0, -0.52, 0.02);
      const neckRing = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.06, 10, 24), ringMat);
      neckRing.rotation.x = Math.PI / 2;
      neckRing.position.set(0, -0.94, 0.02);
      const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.22, 8), trimMat);
      antenna.position.set(0.32, 0.04, 0);
      const tip = new THREE.Mesh(
        new THREE.SphereGeometry(0.04, 8, 8),
        matStd(0xfacc15, 0.2, 0.5),
      );
      tip.position.set(0.32, 0.16, 0);
      rig.hatSlot.add(bubble, neckRing, antenna, tip);
      break;
    }
    case 'hat_crown': {
      const goldMat = matStd(0xfacc15, 0.2, 0.85);
      const diamondMat = matStd(0x38bdf8, 0.1, 0.25, {
        emissive: 0x38bdf8,
        emissiveIntensity: 0.55,
      });
      const rubyMat = matStd(0xef4444, 0.15, 0.2, {
        emissive: 0xef4444,
        emissiveIntensity: 0.4,
      });

      const g = new THREE.Group();
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.12, 16), goldMat);
      base.position.set(0, -0.02, 0);
      g.add(base);

      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5;
        const prong = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.17, 6), goldMat);
        prong.position.set(Math.cos(a) * 0.165, 0.095, Math.sin(a) * 0.165);
        const tip = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.036, 0),
          i % 2 === 0 ? diamondMat : rubyMat,
        );
        tip.position.set(Math.cos(a) * 0.165, 0.185, Math.sin(a) * 0.165);
        g.add(prong, tip);
      }
      const frontDiamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.058, 0), diamondMat);
      frontDiamond.position.set(0, -0.01, 0.195);
      g.add(frontDiamond);
      g.scale.setScalar(1.06);
      rig.hatSlot.add(g);
      break;
    }
  }
}

// ==================== 10 SHARED SHOES ====================

function buildSingleShoe(shoeId: string, side: -1 | 1): THREE.Group {
  const g = new THREE.Group();

  const addBaseSneaker = (
    upperColor: number,
    soleColor: number,
    laceColor: number,
    tallCuff = false,
  ) => {
    const upperMat = matStd(upperColor, 0.55, 0.05);
    const soleMat = matStd(soleColor, 0.45, 0.04);
    const laceMat = matStd(laceColor, 0.5, 0.05);

    const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.055, 16), soleMat);
    sole.scale.set(1.0, 1, 1.38);
    sole.position.set(0, -0.085, 0.02);

    const upper = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 12), upperMat);
    upper.scale.set(1.04, 0.85, 1.35);
    upper.position.set(0, -0.01, 0.02);

    const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), soleMat);
    toeCap.scale.set(1.05, 0.72, 0.9);
    toeCap.position.set(0, -0.03, 0.14);

    const lace = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.03, 0.11), laceMat);
    lace.position.set(0, 0.075, 0.08);
    g.add(sole, upper, toeCap, lace);

    if (tallCuff) {
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.132, 0.15, 14), upperMat);
      cuff.position.set(0, 0.09, -0.04);
      g.add(cuff);
    }
  };

  switch (shoeId) {
    case 'shoe_sneakers': {
      addBaseSneaker(0x7f1d1d, 0xf8fafc, 0xfacc15, false);
      break;
    }
    case 'shoe_bunny_slippers': {
      const plushMat = matStd(0x831843, 0.82, 0);
      const accentMat = matStd(0xf472b6, 0.72, 0);
      const slipper = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), plushMat);
      slipper.scale.set(1.05, 0.82, 1.38);
      slipper.position.set(0, -0.02, 0.02);
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), accentMat);
      nose.position.set(0, 0.01, 0.22);
      [-0.06, 0.06].forEach((ex) => {
        const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.09, 6, 8), plushMat);
        ear.position.set(ex, 0.11, 0.12);
        ear.rotation.x = -0.35;
        g.add(ear);
      });
      g.add(slipper, nose);
      break;
    }
    case 'shoe_rain_boots': {
      const bootMat = matStd(0xd97706, 0.22, 0.1);
      const soleMat = matStd(0x0f172a, 0.55, 0.05);
      const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.165, 0.06, 16), soleMat);
      sole.scale.set(1.0, 1, 1.36);
      sole.position.set(0, -0.085, 0.02);
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.148, 16, 12), bootMat);
      foot.scale.set(1.04, 0.86, 1.36);
      foot.position.set(0, -0.01, 0.02);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.13, 0.2, 14), bootMat);
      shaft.position.set(0, 0.11, -0.04);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.022, 8, 16), soleMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(0, 0.21, -0.04);
      g.add(sole, foot, shaft, rim);
      break;
    }
    case 'shoe_roller_skates': {
      addBaseSneaker(0x831843, 0x115e59, 0xfacc15, true);
      const wheelMat = matStd(0x22d3ee, 0.25, 0.2, {
        emissive: 0x06b6d4,
        emissiveIntensity: 0.35,
      });
      [-0.085, 0.085].forEach((wx) => {
        [-0.08, 0.12].forEach((wz) => {
          const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.036, 12), wheelMat);
          wheel.rotation.z = Math.PI / 2;
          wheel.position.set(wx, -0.125, wz);
          g.add(wheel);
        });
      });
      break;
    }
    case 'shoe_winter_boots': {
      const suedeMat = matStd(0x78350f, 0.85, 0);
      const furTrimMat = matStd(0x292524, 0.92, 0);
      const soleMat = matStd(0x451a03, 0.65, 0);
      const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.165, 0.06, 16), soleMat);
      sole.scale.set(1.02, 1, 1.36);
      sole.position.set(0, -0.085, 0.02);
      const boot = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), suedeMat);
      boot.scale.set(1.04, 0.88, 1.35);
      boot.position.set(0, -0.01, 0.02);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.13, 0.18, 14), suedeMat);
      shaft.position.set(0, 0.1, -0.04);
      const furCollar = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.048, 10, 16), furTrimMat);
      furCollar.rotation.x = Math.PI / 2;
      furCollar.position.set(0, 0.18, -0.04);
      g.add(sole, boot, shaft, furCollar);
      break;
    }
    case 'shoe_mary_janes': {
      const roseMat = matStd(0x9f1239, 0.22, 0.25);
      const strapMat = matStd(0xfacc15, 0.28, 0.6);
      const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 12), roseMat);
      shoe.scale.set(1.04, 0.78, 1.34);
      shoe.position.set(0, -0.02, 0.02);
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.022, 8, 16), strapMat);
      strap.rotation.x = Math.PI / 2 - 0.25;
      strap.position.set(0, 0.06, 0.02);
      const bow = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), strapMat);
      bow.position.set(0, 0.065, 0.14);
      g.add(shoe, strap, bow);
      break;
    }
    case 'shoe_ninja_tabi': {
      const darkMat = matStd(0x0f172a, 0.75, 0.05);
      const wrapMat = matStd(0x991b1b, 0.65, 0.04);
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.142, 16, 12), darkMat);
      foot.scale.set(1.0, 0.82, 1.34);
      foot.position.set(0, -0.01, 0.02);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.126, 0.2, 14), darkMat);
      shaft.position.set(0, 0.1, -0.04);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.022, 8, 16), wrapMat);
      band.rotation.x = Math.PI / 2;
      band.position.set(0, 0.13, -0.04);
      g.add(foot, shaft, band);
      break;
    }
    case 'shoe_winged_sandals': {
      const goldMat = matStd(0xd97706, 0.2, 0.82);
      const wingMat = matStd(0xfef08a, 0.35, 0.2, {
        emissive: 0xfacc15,
        emissiveIntensity: 0.25,
      });
      const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.148, 0.154, 0.036, 16), goldMat);
      sole.scale.set(1.06, 1, 1.34);
      sole.position.set(0, -0.095, 0.01);
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.02, 8, 16), goldMat);
      strap.rotation.x = Math.PI / 2;
      strap.position.set(0, 0.02, 0.03);
      const wing = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), wingMat);
      wing.scale.set(0.35, 0.72, 1.35);
      wing.position.set(side * 0.16, 0.06, -0.04);
      wing.rotation.x = 0.45;
      wing.rotation.z = side * -0.25;
      g.add(sole, strap, wing);
      break;
    }
    case 'shoe_rocket_boots': {
      addBaseSneaker(0x1e3a8a, 0x0f172a, 0xfacc15, true);
      const flameMat = matStd(0xf97316, 0.2, 0.1, {
        emissive: 0xfacc15,
        emissiveIntensity: 0.85,
      });
      const thruster = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.075, 0.1, 10),
        matStd(0x94a3b8, 0.2, 0.85),
      );
      thruster.position.set(0, 0.04, -0.17);
      thruster.rotation.x = 0.45;
      const glow = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 10), flameMat);
      glow.position.set(0, -0.03, -0.21);
      glow.rotation.x = Math.PI - 0.45;
      g.add(thruster, glow);
      break;
    }
    case 'shoe_galaxy_kicks': {
      addBaseSneaker(0x4c1d95, 0x0f172a, 0xfde047, true);
      const diamondMat = matStd(0x38bdf8, 0.1, 0.35, {
        emissive: 0x38bdf8,
        emissiveIntensity: 0.65,
      });
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.056, 0), diamondMat);
      gem.position.set(side * 0.135, 0.02, 0.02);
      const frontStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.044, 0), diamondMat);
      frontStar.position.set(0, 0.09, 0.1);
      g.add(gem, frontStar);
      break;
    }
  }

  return g;
}

function buildShoesSlots(rig: PlushRig, shoesId: string | null) {
  clearSlot(rig.shoeSlotL);
  clearSlot(rig.shoeSlotR);

  if (!shoesId) {
    rig.bareFootL.visible = true;
    rig.bareFootR.visible = true;
    return;
  }

  const showBareFoot = shoesId === 'shoe_winged_sandals';
  rig.bareFootL.visible = showBareFoot;
  rig.bareFootR.visible = showBareFoot;

  rig.shoeSlotL.add(buildSingleShoe(shoesId, -1));
  rig.shoeSlotR.add(buildSingleShoe(shoesId, 1));
}

export interface PlushLoadout {
  outfitId?: string | null;
  hatId?: string | null;
  shoesId?: string | null;
}

/**
 * Applies Outfit + Hat + Shoes onto any PlushRig independently
 * (works identically on live 3D game characters, intro/bonk cutscenes, and 3D portraits).
 */
export function applyLoadoutToPlushRig(rig: PlushRig, loadout: PlushLoadout): void {
  const nextOutfit = loadout.outfitId ?? null;
  const nextHat = loadout.hatId ?? null;
  const nextShoes = loadout.shoesId ?? null;

  if (rig.equippedOutfitId !== nextOutfit) {
    rig.equippedOutfitId = nextOutfit;
    buildOutfitSlot(rig, nextOutfit);
  }
  if (rig.equippedHatId !== nextHat) {
    rig.equippedHatId = nextHat;
    buildHatSlot(rig, nextHat);
  }
  if (rig.equippedShoesId !== nextShoes) {
    rig.equippedShoesId = nextShoes;
    buildShoesSlots(rig, nextShoes);
  }
}

export function applyOutfitToPlushRig(rig: PlushRig, outfitId: string | null): void {
  applyLoadoutToPlushRig(rig, { outfitId });
}
