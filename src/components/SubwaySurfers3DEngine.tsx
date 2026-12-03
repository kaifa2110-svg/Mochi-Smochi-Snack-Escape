import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CharacterId, GamePhase, RideKind, RunStats, TreatKind } from '../types';
import { soundEngine } from '../audio/soundEngine';
import { applyLoadoutToPlushRig, createPlushRig, PlushRig } from '../utils/plushModels';

import {
  animateBasementGroup,
  animateBathroomGroup,
  animateRooftopGroup,
  animateStoreRoomGroup,
  animateUpstairsGalleryGroup,
  BASEMENT_Y,
  buildBasementGroup,
  buildBasementStaircaseRampMesh,
  buildRooftopGroup,
  buildSegmentZoneGroups,
  buildStaircaseRampMesh,
  buildUpstairsDeckGroup,
  createZoneFloorMaterials,
  createZoneSharedAssets,
  disposeZoneResources,
  NORMAL_ROOM_COUNT,
  STOREROOM_ZONE_INDEX,
  UPSTAIRS_Y,
  ZONE_META,
} from './roomZones';

export interface RunnerEngineActions {
  summonRide: (kind?: RideKind) => void;
  smashWithHammer: () => void;
  forfeitHammer: () => void;
  moveLane: (delta: -1 | 1) => void;
  jump: () => void;
  slide: () => void;
}

export type CutsceneBeat = 'sneak' | 'munch' | 'caught' | 'bolt';

interface SubwaySurfers3DEngineProps {
  playerChar: CharacterId;
  mochiOutfit?: string | null;
  mochiHat?: string | null;
  mochiShoes?: string | null;
  smochiOutfit?: string | null;
  smochiHat?: string | null;
  smochiShoes?: string | null;
  phase: GamePhase;
  ownedCarts: number;
  ownedHammers: number;
  actionsRef?: React.MutableRefObject<RunnerEngineActions | null>;
  onStatsUpdate: (stats: RunStats) => void;
  onFoodPointsEarned: (amount: number) => void;
  onTreatCollected?: (count?: number) => void;
  onJetpackActivated?: () => void;
  onUpstairsClimbed?: () => void;
  onInventoryPowerupCollected: (kind: 'hammer' | 'cart') => void;
  onConsumeCart: () => void;
  onConsumeHammer: () => void;
  onBonkCrash: (finalStats: RunStats) => void;
  onHammerSaveStart: (stats: RunStats) => void;
  onHammerSaveResolved: () => void;
  onTreatPopup: (text: string) => void;
  onCutsceneUpdate?: (info: { beat: CutsceneBeat; secondsLeft: number; progress: number }) => void;
  onCutsceneComplete?: () => void;
}

function getTreatFoodPoints(kind: TreatKind): number {
  if (kind === 'silver_cake' || kind === 'sky_star') return 20;
  if (kind === 'pizza') return 15;
  if (kind === 'burger' || kind === 'pie' || kind === 'fish') return 10;
  return 5; // cabbage, mushroom, juice
}

const LANE_X = [-2.15, 0, 2.15];
const SEGMENT_LEN = 20;
const NUM_SEGMENTS = 5;
const BASE_SPEED = 14.5;
const SPEED_MILESTONES: { score: number; mult: number; label: string }[] = [
  { score: 0, mult: 1.0, label: '' },
  { score: 10000, mult: 1.12, label: '⚡ SPEED UP! 10K MILESTONE' },
  { score: 25000, mult: 1.24, label: '⚡ SPEED UP! 25K MILESTONE' },
  { score: 40000, mult: 1.36, label: '⚡ SPEED UP! 40K MILESTONE' },
  { score: 60000, mult: 1.48, label: '⚡ SPEED UP! 60K MILESTONE' },
  { score: 100000, mult: 1.62, label: '⚡ SPEED UP! 100K MILESTONE' },
  { score: 200000, mult: 1.78, label: '⚡ SPEED UP! 200K MILESTONE' },
];

const STOREROOM_MILESTONES = [10000, 50000, 80000, 100000, 150000];
function getNextStoreRoomMilestone(visitIndex: number): number {
  if (visitIndex < STOREROOM_MILESTONES.length) {
    return STOREROOM_MILESTONES[visitIndex];
  }
  return 150000 + (visitIndex - STOREROOM_MILESTONES.length + 1) * 50000;
}

const UPSTAIRS_MILESTONES = [18000, 45000, 75000, 110000];
function getNextUpstairsMilestone(visitIndex: number): number {
  if (visitIndex < UPSTAIRS_MILESTONES.length) {
    return UPSTAIRS_MILESTONES[visitIndex];
  }
  return 110000 + (visitIndex - UPSTAIRS_MILESTONES.length + 1) * 40000;
}

const _v = new THREE.Vector3();
const _bgTarget = new THREE.Color();
const _fogTarget = new THREE.Color();
const _hemiSkyTarget = new THREE.Color();
const _hemiGroundTarget = new THREE.Color();
const _keyColorTarget = new THREE.Color();
const _fanoosColorTarget = new THREE.Color();

type RunnerRig = PlushRig;

interface IntroFridgeStage {
  group: THREE.Group;
  doorPivot: THREE.Group;
  fridgeGlowLight: THREE.PointLight;
  chocoBox: THREE.Group;
  chocoPieces: THREE.Object3D[];
  bobaCup: THREE.Group;
}

function buildIntroFridgeStage(): IntroFridgeStage {
  const group = new THREE.Group();

  const shellMat = new THREE.MeshStandardMaterial({
    color: 0x8ecae6,
    roughness: 0.28,
    metalness: 0.08,
  });
  const creamTrimMat = new THREE.MeshStandardMaterial({
    color: 0xfff8e7,
    roughness: 0.35,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.2,
    metalness: 0.85,
  });
  const cavityMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 0.65,
    roughness: 0.4,
  });
  const shelfMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    roughness: 0.15,
    metalness: 0.1,
  });
  const footMat = new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.7 });

  // Grounded stubby feet (flush y = 0)
  (
    [
      [-0.5, 0.06, -0.4],
      [0.5, 0.06, -0.4],
      [-0.5, 0.06, 0.4],
      [0.5, 0.06, 0.4],
    ] as [number, number, number][]
  ).forEach(([fx, fy, fz]) => {
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.12, 10), footMat);
    foot.position.set(fx, fy, fz);
    group.add(foot);
  });

  // Back + Sides + Top + Bottom Cabinet forming hollow lit interior
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(1.36, 2.52, 0.14), shellMat);
  backWall.position.set(0, 1.38, -0.45);
  backWall.castShadow = true;
  const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.52, 0.96), shellMat);
  sideL.position.set(-0.61, 1.38, 0);
  sideL.castShadow = true;
  const sideR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.52, 0.96), shellMat);
  sideR.position.set(0.61, 1.38, 0);
  sideR.castShadow = true;
  const topCap = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.16, 1.0), shellMat);
  topCap.position.set(0, 2.66, 0);
  topCap.castShadow = true;
  const bottomBase = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.16, 0.96), shellMat);
  bottomBase.position.set(0, 0.2, 0);
  group.add(backWall, sideL, sideR, topCap, bottomBase);

  // Glowing inner backplate + shelves
  const innerGlowPanel = new THREE.Mesh(new THREE.BoxGeometry(1.08, 2.28, 0.06), cavityMat);
  innerGlowPanel.position.set(0, 1.4, -0.36);
  group.add(innerGlowPanel);

  [0.82, 1.38, 1.98].forEach((sy) => {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.06, 0.74), shelfMat);
    shelf.position.set(0, sy, 0.02);
    group.add(shelf);
  });

  // Assorted cute fridge snacks (milk carton & strawberry jar on top/bottom shelves)
  const milk = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.36, 0.2), creamTrimMat);
  milk.position.set(-0.3, 1.03, 0.05);
  const cheese = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.15, 0.14, 3),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 }),
  );
  cheese.position.set(0.24, 0.92, 0.06);
  const iceCream = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.12, 0.22, 12),
    new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.35 }),
  );
  iceCream.position.set(-0.22, 2.12, 0.06);
  group.add(milk, cheese, iceCream);

  // Interior Warm Fridge Glow Light
  const fridgeGlowLight = new THREE.PointLight(0xfef08a, 0, 6.5, 1.35);
  fridgeGlowLight.position.set(0, 1.55, 0.28);
  group.add(fridgeGlowLight);

  // Hinged 3D Fridge Door with Freezer Seam, Chrome Handles & Sticky Note
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-0.65, 1.38, 0.49);

  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.32, 2.46, 0.12), shellMat);
  doorPanel.position.set(0.65, 0, 0.04);
  doorPanel.castShadow = true;
  const seam = new THREE.Mesh(
    new THREE.BoxGeometry(1.34, 0.05, 0.14),
    new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.6 }),
  );
  seam.position.set(0.65, 0.42, 0.05);

  const handleTop = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.32, 6, 10), chromeMat);
  handleTop.position.set(1.16, 0.72, 0.15);
  const handleBot = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.56, 6, 10), chromeMat);
  handleBot.position.set(1.16, -0.15, 0.15);

  const note = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.22, 0.02),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.6 }),
  );
  note.position.set(0.45, 0.16, 0.12);
  note.rotation.z = -0.14;
  doorPivot.add(doorPanel, seam, handleTop, handleBot, note);
  group.add(doorPivot);

  // Hero 3D Open Box of Chocolates (open crimson & gold tray with 4 individual 3D chocolates in paper liners)
  const chocoBox = new THREE.Group();
  const boxMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.32,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.2,
  });
  const trayMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    roughness: 0.55,
  });
  const linerMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    roughness: 0.65,
  });
  const ribbonMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.25,
    metalness: 0.45,
  });
  const chocDarkMat = new THREE.MeshStandardMaterial({ color: 0x3b1d0e, roughness: 0.28 });
  const chocMilkMat = new THREE.MeshStandardMaterial({ color: 0x7c3f1d, roughness: 0.32 });
  const drizzleMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35 });
  const whiteChocMat = new THREE.MeshStandardMaterial({ color: 0xfff8e7, roughness: 0.3 });

  // Open bottom + 4 raised walls + inner cream/gold tray insert
  const boxBottom = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.36), boxMat);
  boxBottom.position.set(0, -0.02, 0);
  const wallF = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.09, 0.03), boxMat);
  wallF.position.set(0, 0.025, 0.165);
  const wallB = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.09, 0.03), boxMat);
  wallB.position.set(0, 0.025, -0.165);
  const wallL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.09, 0.36), boxMat);
  wallL.position.set(-0.215, 0.025, 0);
  const wallR = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.09, 0.36), boxMat);
  wallR.position.set(0.215, 0.025, 0);
  const innerTray = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.025, 0.3), trayMat);
  innerTray.position.set(0, 0.01, 0);
  const sideBand = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.032, 0.065), ribbonMat);
  sideBand.position.set(0, 0.01, 0);

  // Open lidless crimson & gold tray so no tall lid ever clips into the character's head or face
  chocoBox.add(boxBottom, wallF, wallB, wallL, wallR, innerTray, sideBand);

  // 4 Individual 3D Chocolate Pieces sitting inside individual paper cups
  const chocoPieces: THREE.Object3D[] = [];
  const chocoSlots: [number, number][] = [
    [-0.1, 0.07],
    [0.1, 0.07],
    [-0.1, -0.07],
    [0.1, -0.07],
  ];
  chocoSlots.forEach(([sx, sz], idx) => {
    const liner = new THREE.Mesh(
      new THREE.CylinderGeometry(0.064, 0.052, 0.026, 12),
      linerMat,
    );
    liner.position.set(sx, 0.032, sz);
    chocoBox.add(liner);

    const piece = new THREE.Group();
    piece.position.set(sx, 0.068, sz);
    if (idx % 2 === 0) {
      const truffle = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), chocDarkMat);
      truffle.scale.set(1, 0.88, 1);
      const swirl = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.009, 6, 12), drizzleMat);
      swirl.rotation.x = Math.PI / 2;
      swirl.position.y = 0.042;
      piece.add(truffle, swirl);
    } else {
      const praline = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.072, 0.095), chocMilkMat);
      const topping = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), whiteChocMat);
      topping.position.y = 0.042;
      piece.add(praline, topping);
    }
    chocoBox.add(piece);
    chocoPieces.push(piece);
  });

  chocoBox.position.set(-0.08, 1.49, 0.08);
  group.add(chocoBox);

  // Cute 3D Boba Cup beside chocolates (also snatched by Smochi!)
  const bobaCup = new THREE.Group();
  const cup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.085, 0.28, 12),
    new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.3 }),
  );
  const lid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.12, 0.04, 12),
    new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.3 }),
  );
  lid.position.y = 0.15;
  const straw = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.018, 0.22, 8),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.3 }),
  );
  straw.position.set(0.03, 0.24, 0);
  straw.rotation.z = -0.22;
  bobaCup.add(cup, lid, straw);
  bobaCup.position.set(0.3, 1.55, 0.08);
  group.add(bobaCup);

  return { group, doorPivot, fridgeGlowLight, chocoBox, chocoPieces, bobaCup };
}

type ObsType =
  | 'vacuum'
  | 'milk'
  | 'books'
  | 'clothesline'
  | 'pots'
  | 'sofa'
  | 'fridge'
  | 'boxes_ramp'
  | 'bathtub'
  | 'soap_puddle'
  | 'towel_stack'
  | 'toy_guard'
  | 'toy_blocks'
  | 'toy_train';

interface ActiveObstacle {
  mesh: THREE.Group;
  lane: number;
  baseY: number;
  z: number;
  kind: ObsType;
  category: 'low' | 'medium' | 'high' | 'tall' | 'ramp_box';
  hitChecked: boolean;
}

interface ActiveTreat {
  mesh: THREE.Group;
  lane: number;
  x: number;
  y: number;
  z: number;
  kind: TreatKind;
  collected: boolean;
}

function buildObstacleMesh(kind: ObsType): THREE.Group {
  const g = new THREE.Group();
  const cocoa = new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.5 });

  if (kind === 'vacuum') {
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.48, 0.42, 16),
      new THREE.MeshStandardMaterial({ color: 0xff595e, roughness: 0.35 }),
    );
    body.position.set(0, 0.25, 0);
    body.castShadow = true;
    const wheelL = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 12), cocoa);
    wheelL.rotation.z = Math.PI / 2;
    wheelL.position.set(-0.48, 0.18, 0);
    const wheelR = wheelL.clone();
    wheelR.position.x = 0.48;
    const hose = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.7, 8),
      new THREE.MeshStandardMaterial({ color: 0xadb5bd }),
    );
    hose.position.set(0.2, 0.65, -0.1);
    hose.rotation.x = -0.3;
    g.add(body, wheelL, wheelR, hose);
  } else if (kind === 'milk') {
    const puddle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.72, 0.78, 0.05, 18),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.15 }),
    );
    puddle.position.set(0, 0.03, 0);
    const carton = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.45, 0.32),
      new THREE.MeshStandardMaterial({ color: 0x90e0ef, roughness: 0.4 }),
    );
    carton.position.set(0.35, 0.18, 0.1);
    carton.rotation.z = 1.2;
    g.add(puddle, carton);
  } else if (kind === 'books') {
    const colors = [0xff8fab, 0xffd166, 0x72efdd];
    colors.forEach((col, i) => {
      const b = new THREE.Mesh(
        new THREE.BoxGeometry(0.95 - i * 0.08, 0.22, 0.68),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.55 }),
      );
      b.position.set(0, 0.12 + i * 0.22, 0);
      b.rotation.y = (i - 1) * 0.15;
      b.castShadow = true;
      g.add(b);
    });
  } else if (kind === 'clothesline') {
    // High obstacle -> Slide under!
    const postMat = new THREE.MeshStandardMaterial({ color: 0xc98a5b, roughness: 0.6 });
    [-0.85, 0.85].forEach((px) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.2, 8), postMat);
      post.position.set(px, 1.1, 0);
      g.add(post);
    });
    const line = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.75, 6), cocoa);
    line.rotation.z = Math.PI / 2;
    line.position.set(0, 2.05, 0);
    g.add(line);
    [0xff8fab, 0x8ecae6, 0xffd166].forEach((c, i) => {
      const shirt = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.65, 0.08),
        new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 }),
      );
      shirt.position.set(-0.48 + i * 0.48, 1.65, 0);
      shirt.castShadow = true;
      g.add(shirt);
    });
  } else if (kind === 'pots') {
    // Hanging kitchen pots & pans rack -> Slide under!
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.12, 0.18), cocoa);
    bar.position.set(0, 2.2, 0);
    g.add(bar);
    [-0.5, 0, 0.5].forEach((px, idx) => {
      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.2, 0.35, 14),
        new THREE.MeshStandardMaterial({
          color: idx === 1 ? 0xff9f1c : 0xadb5bd,
          metalness: 0.45,
          roughness: 0.25,
        }),
      );
      pot.position.set(px, 1.68, 0);
      pot.castShadow = true;
      g.add(pot);
    });
  } else if (kind === 'sofa') {
    const sofaMat = new THREE.MeshStandardMaterial({ color: 0xff8fab, roughness: 0.7 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.75, 1.5), sofaMat);
    base.position.set(0, 0.38, 0);
    base.castShadow = true;
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.95, 0.4), sofaMat);
    back.position.set(0, 1.15, -0.55);
    back.castShadow = true;
    g.add(base, back);
  } else if (kind === 'fridge') {
    const fridge = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 2.45, 1.3),
      new THREE.MeshStandardMaterial({ color: 0xa8e6cf, roughness: 0.35 }),
    );
    fridge.position.set(0, 1.22, 0);
    fridge.castShadow = true;
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.75, 0.12), cocoa);
    handle.position.set(0.45, 1.35, 0.68);
    g.add(fridge, handle);
  } else if (kind === 'boxes_ramp') {
    // Tall stacked moving boxes with a wooden front ramp!
    const boxMat = new THREE.MeshStandardMaterial({ color: 0xdda15e, roughness: 0.75 });
    const tallBox = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.55, 3.2), boxMat);
    tallBox.position.set(0, 0.78, -1.1);
    tallBox.castShadow = true;
    tallBox.receiveShadow = true;
    // Sloped ramp on front (+Z side)
    const ramp = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 0.18, 2.3),
      new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.6 }),
    );
    ramp.position.set(0, 0.72, 1.55);
    ramp.rotation.x = 0.62;
    ramp.receiveShadow = true;
    g.add(tallBox, ramp);
  } else if (kind === 'bathtub') {
    // 3D Porcelain Bathtub filled with white soapy bubbles + yellow rubber ducky on rim!
    const porcelainMat = new THREE.MeshStandardMaterial({ color: 0xfdfdfd, roughness: 0.16 });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.85,
      roughness: 0.18,
    });
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      roughness: 0.12,
      metalness: 0.1,
    });
    const bubbleMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.25,
    });
    const duckMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 });
    const beakMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35 });

    // 4 claw feet grounded at y = 0
    (
      [
        [-0.64, 0.08, -0.68],
        [0.64, 0.08, -0.68],
        [-0.64, 0.08, 0.68],
        [0.64, 0.08, 0.68],
      ] as [number, number, number][]
    ).forEach(([fx, fy, fz]) => {
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), chromeMat);
      foot.position.set(fx, fy, fz);
      g.add(foot);
    });

    // Tub outer walls forming hollow basin
    const tubFloor = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.14, 1.66), porcelainMat);
    tubFloor.position.set(0, 0.19, 0);
    tubFloor.castShadow = true;
    const wallL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.56, 1.72), porcelainMat);
    wallL.position.set(-0.68, 0.48, 0);
    wallL.castShadow = true;
    const wallR = wallL.clone();
    wallR.position.x = 0.68;
    const wallF = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.56, 0.16), porcelainMat);
    wallF.position.set(0, 0.48, 0.78);
    wallF.castShadow = true;
    const wallB = wallF.clone();
    wallB.position.z = -0.78;
    g.add(tubFloor, wallL, wallR, wallF, wallB);

    // Rolled porcelain rim lip around top edge
    const rimL = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 1.56, 6, 10), porcelainMat);
    rimL.rotation.x = Math.PI / 2;
    rimL.position.set(-0.68, 0.75, 0);
    const rimR = rimL.clone();
    rimR.position.x = 0.68;
    const rimF = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 1.32, 6, 10), porcelainMat);
    rimF.rotation.z = Math.PI / 2;
    rimF.position.set(0, 0.75, 0.78);
    const rimB = rimF.clone();
    rimB.position.z = -0.78;
    g.add(rimL, rimR, rimF, rimB);

    // Bathwater + Mounded frothy white soap bubbles
    const water = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.08, 1.4), waterMat);
    water.position.set(0, 0.52, 0);
    g.add(water);

    const bubbleSpots: [number, number, number, number][] = [
      [-0.32, 0.64, -0.35, 0.24],
      [0.18, 0.66, -0.25, 0.27],
      [-0.1, 0.7, 0.08, 0.29],
      [0.32, 0.63, 0.26, 0.22],
      [-0.3, 0.62, 0.36, 0.21],
      [0.02, 0.65, -0.45, 0.2],
      [-0.28, 0.73, -0.05, 0.17],
      [0.24, 0.72, 0.02, 0.18],
      [0.04, 0.74, 0.35, 0.19],
    ];
    bubbleSpots.forEach(([bx, by, bz, br]) => {
      const bub = new THREE.Mesh(new THREE.SphereGeometry(br, 10, 8), bubbleMat);
      bub.position.set(bx, by, bz);
      g.add(bub);
    });

    // Chrome faucet & knobs at back rim
    const faucetStem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.3, 10), chromeMat);
    faucetStem.position.set(0, 0.88, -0.78);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.22, 10), chromeMat);
    spout.rotation.x = Math.PI / 2;
    spout.position.set(0, 0.98, -0.68);
    const knobL = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.06, 8), chromeMat);
    knobL.position.set(-0.2, 0.86, -0.78);
    const knobR = knobL.clone();
    knobR.position.x = 0.2;
    g.add(faucetStem, spout, knobL, knobR);

    // Cute Yellow Rubber Ducky perched on the front-right rim facing forward!
    const duck = new THREE.Group();
    duck.position.set(0.46, 0.88, 0.78);
    duck.rotation.y = -0.3;
    const dBody = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), duckMat);
    dBody.scale.set(1.0, 0.86, 1.2);
    const dHead = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), duckMat);
    dHead.position.set(0, 0.13, 0.08);
    const dBill = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.036, 0.085), beakMat);
    dBill.position.set(0, 0.11, 0.19);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
    [-0.045, 0.045].forEach((ex) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), eyeMat);
      eye.position.set(ex, 0.16, 0.165);
      duck.add(eye);
    });
    duck.add(dBody, dHead, dBill);
    g.add(duck);
  } else if (kind === 'soap_puddle') {
    // Slippery Soap-Bubble Puddle (Bathroom low obstacle)
    const puddleMat = new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      roughness: 0.08,
      metalness: 0.12,
      transparent: true,
      opacity: 0.86,
    });
    const puddleMain = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.82, 0.04, 18), puddleMat);
    puddleMain.position.set(0, 0.025, 0);
    const puddleSide = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.038, 14), puddleMat);
    puddleSide.position.set(0.48, 0.023, 0.25);
    g.add(puddleMain, puddleSide);

    const bubbleMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.25,
      roughness: 0.12,
      transparent: true,
      opacity: 0.78,
    });
    [
      [-0.36, 0.14, 0.16, 0.16],
      [0.12, 0.22, -0.1, 0.22],
      [0.36, 0.13, 0.26, 0.14],
      [-0.14, 0.11, -0.34, 0.12],
      [0.02, 0.17, 0.34, 0.15],
      [-0.42, 0.1, -0.22, 0.11],
    ].forEach(([bx, by, bz, br]) => {
      const b = new THREE.Mesh(new THREE.SphereGeometry(br, 10, 8), bubbleMat);
      b.position.set(bx, by, bz);
      g.add(b);
    });
  } else if (kind === 'towel_stack') {
    // Stack of Folded Pastel Bath Towels (Bathroom low obstacle)
    const towelColors = [0xff8fab, 0xa8e6cf, 0xfff8e7, 0x72efdd];
    towelColors.forEach((col, i) => {
      const towel = new THREE.Mesh(
        new THREE.BoxGeometry(1.18 - i * 0.06, 0.15, 0.84 - i * 0.04),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.78 }),
      );
      towel.position.set(0, 0.08 + i * 0.155, 0);
      towel.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.06;
      towel.castShadow = true;
      g.add(towel);
    });
  } else if (kind === 'toy_guard') {
    // Giant Wind-Up Toy Robot / Soldier holding a crisp red "STOP ✋" sign paddle!
    const redMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3 });
    const blueMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.32 });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      metalness: 0.7,
      roughness: 0.22,
    });
    const creamMat = new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.35 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 });

    // Boots + sturdy legs
    [-0.24, 0.24].forEach((lx) => {
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.46), darkMat);
      boot.position.set(lx, 0.1, 0.06);
      boot.castShadow = true;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.46, 12), blueMat);
      leg.position.set(lx, 0.42, 0);
      leg.castShadow = true;
      g.add(boot, leg);
    });

    // Chunky painted torso + golden star chest emblem
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.76, 0.58), redMat);
    torso.position.set(0, 1.0, 0);
    torso.castShadow = true;
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.14, 0.62), goldMat);
    belt.position.set(0, 0.72, 0);
    const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 6), goldMat);
    badge.rotation.x = Math.PI / 2;
    badge.position.set(0, 1.08, 0.3);
    g.add(torso, belt, badge);

    // Golden Wind-Up Key on Back
    const keyStem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.34, 8), goldMat);
    keyStem.rotation.x = Math.PI / 2;
    keyStem.position.set(0, 1.04, -0.42);
    const keyLoopA = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.035, 8, 14), goldMat);
    keyLoopA.position.set(-0.14, 1.04, -0.58);
    const keyLoopB = keyLoopA.clone();
    keyLoopB.position.x = 0.14;
    g.add(keyStem, keyLoopA, keyLoopB);

    // Friendly Toy Head + Plumed Helmet
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.52, 0.54), creamMat);
    head.position.set(0, 1.64, 0);
    head.castShadow = true;
    [-0.14, 0.14].forEach((ex) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), darkMat);
      eye.position.set(ex, 1.68, 0.27);
      g.add(eye);
    });
    const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.24, 14), blueMat);
    visor.position.set(0, 1.96, 0);
    const plume = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), goldMat);
    plume.position.set(0, 2.16, 0);
    g.add(head, visor, plume);

    // Left arm at side
    const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.42, 6, 10), blueMat);
    armL.position.set(-0.56, 1.02, 0);
    armL.rotation.z = 0.22;
    g.add(armL);

    // Raised Right Arm holding bold Red Octagonal "STOP ✋" Sign Paddle facing camera (+Z)!
    const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.44, 6, 10), blueMat);
    armR.position.set(0.56, 1.24, 0.12);
    armR.rotation.x = -0.65;
    armR.rotation.z = -0.22;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.92, 8), goldMat);
    pole.position.set(0.66, 1.56, 0.32);

    const stopCanvas = document.createElement('canvas');
    stopCanvas.width = 256;
    stopCanvas.height = 256;
    const sctx = stopCanvas.getContext('2d')!;
    sctx.clearRect(0, 0, 256, 256);
    sctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 4 + Math.PI / 8;
      const px = 128 + Math.cos(ang) * 116;
      const py = 128 + Math.sin(ang) * 116;
      if (i === 0) sctx.moveTo(px, py);
      else sctx.lineTo(px, py);
    }
    sctx.closePath();
    sctx.fillStyle = '#DC2626';
    sctx.fill();
    sctx.lineWidth = 14;
    sctx.strokeStyle = '#FFFFFF';
    sctx.stroke();
    sctx.fillStyle = '#FFFFFF';
    sctx.font = 'bold 62px sans-serif';
    sctx.textAlign = 'center';
    sctx.textBaseline = 'middle';
    sctx.fillText('STOP', 128, 102);
    sctx.font = '56px sans-serif';
    sctx.fillText('✋', 128, 174);

    const stopTex = new THREE.CanvasTexture(stopCanvas);
    stopTex.colorSpace = THREE.SRGBColorSpace;
    const signFace = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.46, 0.08, 8),
      [
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }),
        new THREE.MeshStandardMaterial({ map: stopTex, roughness: 0.25 }),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.3 }),
      ],
    );
    signFace.rotation.x = Math.PI / 2;
    signFace.rotation.y = Math.PI / 8;
    signFace.position.set(0.66, 1.98, 0.35);
    g.add(armR, pole, signFace);
  } else if (kind === 'toy_blocks') {
    // Colorful Stacked Alphabet & Star Toy Blocks (Kids Toy Room low obstacle)
    const makeBlock = (bg: string, letter: string) => {
      const bc = document.createElement('canvas');
      bc.width = 128;
      bc.height = 128;
      const bctx = bc.getContext('2d')!;
      bctx.fillStyle = bg;
      bctx.fillRect(0, 0, 128, 128);
      bctx.strokeStyle = '#FFF8E7';
      bctx.lineWidth = 14;
      bctx.strokeRect(8, 8, 112, 112);
      bctx.fillStyle = '#FFFFFF';
      bctx.font = 'bold 72px sans-serif';
      bctx.textAlign = 'center';
      bctx.textBaseline = 'middle';
      bctx.fillText(letter, 64, 68);
      const btex = new THREE.CanvasTexture(bc);
      btex.colorSpace = THREE.SRGBColorSpace;
      return new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 0.56, 0.56),
        new THREE.MeshStandardMaterial({ map: btex, roughness: 0.45 }),
      );
    };
    const b1 = makeBlock('#EF4444', 'A');
    b1.position.set(-0.32, 0.28, 0.05);
    b1.rotation.y = 0.14;
    b1.castShadow = true;
    const b2 = makeBlock('#3B82F6', 'B');
    b2.position.set(0.32, 0.28, -0.04);
    b2.rotation.y = -0.18;
    b2.castShadow = true;
    const b3 = makeBlock('#F59E0B', '★');
    b3.position.set(0, 0.84, 0.02);
    b3.rotation.y = 0.22;
    b3.castShadow = true;
    g.add(b1, b2, b3);
  } else if (kind === 'toy_train') {
    // Cute Rolling Toy Train Engine (Kids Toy Room low obstacle)
    const redMat = new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.35 });
    const blueMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.35 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.6 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 1.48), goldMat);
    chassis.position.set(0, 0.18, 0);
    chassis.castShadow = true;
    const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.78, 14), redMat);
    boiler.rotation.x = Math.PI / 2;
    boiler.position.set(0, 0.46, 0.28);
    boiler.castShadow = true;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.62, 0.54), blueMat);
    cab.position.set(0, 0.52, -0.38);
    cab.castShadow = true;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.09, 0.64), goldMat);
    roof.position.set(0, 0.86, -0.38);
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.08, 0.3, 10), goldMat);
    stack.position.set(0, 0.82, 0.46);
    g.add(chassis, boiler, cab, roof, stack);

    [
      [-0.4, 0.14, 0.45],
      [0.4, 0.14, 0.45],
      [-0.4, 0.14, -0.4],
      [0.4, 0.14, -0.4],
    ].forEach(([wx, wy, wz]) => {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 12), wheelMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, wy, wz);
      g.add(w);
    });
  }

  return g;
}

function buildTreatMesh(kind: TreatKind): THREE.Group {
  const g = new THREE.Group();

  if (kind === 'burger') {
    const bunMat = new THREE.MeshStandardMaterial({ color: 0xf4a261, roughness: 0.45 });
    const bunTop = new THREE.Mesh(
      new THREE.SphereGeometry(0.27, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      bunMat,
    );
    bunTop.position.set(0, 0.08, 0);
    // Sesame seeds
    const seedMat = new THREE.MeshBasicMaterial({ color: 0xfff8dc });
    [
      [0.09, 0.24, 0.1],
      [-0.1, 0.23, 0.08],
      [0.0, 0.26, -0.1],
      [-0.08, 0.2, -0.12],
    ].forEach(([sx, sy, sz]) => {
      const seed = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), seedMat);
      seed.scale.set(1.3, 0.6, 0.9);
      seed.position.set(sx, sy, sz);
      g.add(seed);
    });
    const cheese = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.035, 0.42),
      new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.35 }),
    );
    cheese.position.set(0, 0.055, 0);
    cheese.rotation.y = 0.4;
    const lettuce = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.3, 0.04, 10),
      new THREE.MeshStandardMaterial({ color: 0x52b788, roughness: 0.5 }),
    );
    lettuce.position.set(0, 0.025, 0);
    const patty = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 0.09, 14),
      new THREE.MeshStandardMaterial({ color: 0x6f4e37, roughness: 0.6 }),
    );
    patty.position.set(0, -0.025, 0);
    const bunBot = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.25, 0.09, 14), bunMat);
    bunBot.position.set(0, -0.1, 0);
    g.add(bunTop, cheese, lettuce, patty, bunBot);
  } else if (kind === 'pizza') {
    const slice = new THREE.Group();
    const cheeseMat = new THREE.MeshStandardMaterial({ color: 0xffc300, roughness: 0.35 });
    const crustMat = new THREE.MeshStandardMaterial({ color: 0xe09f3e, roughness: 0.55 });
    const pepMat = new THREE.MeshStandardMaterial({ color: 0xd62828, roughness: 0.4 });
    const wedge = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.06, 3), cheeseMat);
    wedge.rotation.x = 0.35;
    // Crust edge along back side of triangle
    const crust = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.62, 10), crustMat);
    crust.rotation.z = Math.PI / 2;
    crust.position.set(0, 0.06, -0.19);
    slice.add(wedge, crust);
    [
      [0, 0.04, 0.14],
      [-0.1, 0.04, -0.04],
      [0.1, 0.04, -0.03],
    ].forEach(([px, py, pz]) => {
      const pep = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.02, 10), pepMat);
      pep.position.set(px, py, pz);
      pep.rotation.x = 0.35;
      slice.add(pep);
    });
    g.add(slice);
  } else if (kind === 'silver_cake') {
    const silverMat = new THREE.MeshStandardMaterial({
      color: 0xe5e7eb,
      metalness: 0.85,
      roughness: 0.16,
    });
    const frostMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      metalness: 0.45,
      roughness: 0.2,
    });
    const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 18), silverMat);
    tier1.position.set(0, -0.05, 0);
    const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.18, 18), silverMat);
    tier2.position.set(0, 0.14, 0);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 8, 16), frostMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, 0.05, 0);
    const sparkleTop = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.09, 0),
      new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        emissive: 0xcbd5e1,
        emissiveIntensity: 0.9,
        metalness: 0.9,
        roughness: 0.1,
      }),
    );
    sparkleTop.position.set(0, 0.3, 0);
    g.add(tier1, tier2, rim, sparkleTop);
  } else if (kind === 'mushroom') {
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.15, 0.28, 12),
      new THREE.MeshStandardMaterial({ color: 0xfff8e7, roughness: 0.45 }),
    );
    stem.position.set(0, -0.08, 0);
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.3, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.35 }),
    );
    cap.position.set(0, 0.04, 0);
    const spotMat = new THREE.MeshBasicMaterial({ color: 0xfff8e7 });
    [
      [0.16, 0.2, 0.12],
      [-0.17, 0.18, 0.1],
      [0.0, 0.28, -0.14],
      [-0.08, 0.22, -0.18],
    ].forEach(([dx, dy, dz]) => {
      const spot = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), spotMat);
      spot.position.set(dx, dy, dz);
      g.add(spot);
    });
    g.add(stem, cap);
  } else if (kind === 'cabbage') {
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.25, 16, 14),
      new THREE.MeshStandardMaterial({ color: 0x2d9348, roughness: 0.55 }),
    );
    const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x52b788, roughness: 0.5, side: THREE.DoubleSide });
    const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x74c69d, roughness: 0.5, side: THREE.DoubleSide });
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const leaf = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 12, 10, 0, Math.PI * 0.9, 0.2, Math.PI * 0.65),
        i % 2 === 0 ? leafMat1 : leafMat2,
      );
      leaf.rotation.y = a;
      g.add(leaf);
    }
    g.add(core);
  } else if (kind === 'juice') {
    const carton = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.42, 0.24),
      new THREE.MeshStandardMaterial({ color: 0xff7b00, roughness: 0.28 }),
    );
    const label = new THREE.Mesh(
      new THREE.BoxGeometry(0.295, 0.14, 0.255),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }),
    );
    const fruitDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xff4d6d }),
    );
    fruitDot.position.set(0, 0, 0.13);
    const straw = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.24, 8),
      new THREE.MeshStandardMaterial({ color: 0x06d6a0 }),
    );
    straw.position.set(0.06, 0.29, 0);
    straw.rotation.z = -0.25;
    g.add(carton, label, fruitDot, straw);
  } else if (kind === 'pie') {
    const crustMat = new THREE.MeshStandardMaterial({ color: 0xe09f3e, roughness: 0.5 });
    const fillingMat = new THREE.MeshStandardMaterial({ color: 0xc1121f, roughness: 0.35 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.25, 0.14, 18), crustMat);
    const filling = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.03, 18), fillingMat);
    filling.position.set(0, 0.07, 0);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.04, 8, 18), crustMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, 0.075, 0);
    g.add(base, filling, rim);
    [-0.11, 0.11].forEach((offset) => {
      const stripA = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.025, 0.065), crustMat);
      stripA.position.set(0, 0.095, offset);
      const stripB = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.025, 0.54), crustMat);
      stripB.position.set(offset, 0.1, 0);
      g.add(stripA, stripB);
    });
  } else if (kind === 'sky_star') {
    // Glowing 3D Golden Rooftop Bonus Star!
    const starMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xffb703,
      emissiveIntensity: 0.75,
      metalness: 0.55,
      roughness: 0.2,
    });
    const gemCoreMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.9,
      roughness: 0.15,
    });
    const octA = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), starMat);
    octA.scale.set(1.0, 1.35, 0.48);
    const octB = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), starMat);
    octB.scale.set(1.35, 1.0, 0.48);
    octB.rotation.z = Math.PI / 4;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), gemCoreMat);
    gem.position.set(0, 0, 0.08);
    g.add(octA, octB, gem);
  } else {
    // Yummy Fish (cute grilled/sky-blue cartoon fish!)
    const fishBlueMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35 });
    const bellyMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.4 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), fishBlueMat);
    body.scale.set(1.35, 0.85, 0.65);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), bellyMat);
    belly.scale.set(1.2, 0.5, 0.66);
    belly.position.set(0, -0.07, 0);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.22, 4), fishBlueMat);
    tail.rotation.z = -Math.PI / 2;
    tail.position.set(-0.34, 0, 0);
    const dorsal = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.16, 4), fishBlueMat);
    dorsal.position.set(-0.02, 0.22, 0);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
    [-1, 1].forEach((side) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), eyeMat);
      eye.position.set(0.18, 0.05, side * 0.14);
      g.add(eye);
    });
    g.add(body, belly, tail, dorsal);
  }

  // Soft golden glow ring underneath each floating treat (Subway Surfers coin style)
  const glowRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.32, 0.026, 8, 22),
    new THREE.MeshStandardMaterial({
      color: 0xffe066,
      emissive: 0xffb703,
      emissiveIntensity: 1.1,
      roughness: 0.2,
    }),
  );
  glowRing.rotation.x = Math.PI / 2;
  glowRing.position.set(0, -0.34, 0);

  const glowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.3, 20),
    new THREE.MeshBasicMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: 0.3,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  glowDisc.rotation.x = -Math.PI / 2;
  glowDisc.position.set(0, -0.345, 0);

  g.add(glowRing, glowDisc);
  g.scale.setScalar(1.12);
  return g;
}

type PowerupKind = 'hammer' | 'cart' | 'train' | 'jetpack';

interface ActivePowerup {
  mesh: THREE.Group;
  lane: number;
  x: number;
  y: number;
  z: number;
  kind: PowerupKind;
  collected: boolean;
}

function addPickupHalo(g: THREE.Group, colorHex: number, radius = 0.42): void {
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(radius, 0.032, 8, 24),
    new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 1.25,
      roughness: 0.18,
    }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.set(0, -0.38, 0);
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(radius * 0.95, 22),
    new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  disc.rotation.x = -Math.PI / 2;
  disc.position.set(0, -0.385, 0);
  g.add(ring, disc);
}

function buildGoldenHammerMesh(): THREE.Group {
  const g = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffd700,
    emissive: 0xffaa00,
    emissiveIntensity: 0.42,
    metalness: 0.88,
    roughness: 0.16,
  });
  const handleMat = new THREE.MeshStandardMaterial({ color: 0x8b4513, roughness: 0.55 });

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.28, 0.28), goldMat);
  head.position.set(0, 0.22, 0);
  const capL = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 12), goldMat);
  capL.rotation.z = Math.PI / 2;
  capL.position.set(-0.31, 0.22, 0);
  const capR = capL.clone();
  capR.position.x = 0.31;

  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.62, 10), handleMat);
  handle.position.set(0, -0.08, 0);
  const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), goldMat);
  pommel.position.set(0, -0.39, 0);

  g.add(head, capL, capR, handle, pommel);
  g.rotation.z = -0.32;
  addPickupHalo(g, 0xffd166, 0.44);
  g.scale.setScalar(1.18);
  return g;
}

function buildRideVehicleModel(kind: RideKind): { group: THREE.Group; wheels: THREE.Mesh[] } {
  const g = new THREE.Group();
  const wheels: THREE.Mesh[] = [];
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xffd166, metalness: 0.6, roughness: 0.25 });

  const addWheel = (wx: number, wy: number, wz: number, r: number) => {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.12, 14), wheelMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, wy, wz);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.52, r * 0.52, 0.135, 10), rimMat);
    w.add(hub);
    g.add(w);
    wheels.push(w);
  };

  if (kind === 'cart') {
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.82,
      roughness: 0.2,
    });
    const blueTrimMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.35 });
    const coralMat = new THREE.MeshStandardMaterial({ color: 0xff4d6d, roughness: 0.35 });

    // Base chassis tray
    const tray = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.1, 1.48), blueTrimMat);
    tray.position.set(0, 0.24, 0.04);
    g.add(tray);

    // Translucent bright side basket panels + crisp chrome rails so character stays clearly visible
    const basketPanelMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.38,
      roughness: 0.2,
    });
    [-0.56, 0.56].forEach((sx) => {
      const sidePanel = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.58, 1.38), basketPanelMat);
      sidePanel.position.set(sx, 0.62, 0.04);
      const topRail = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.44, 8), chromeMat);
      topRail.rotation.x = Math.PI / 2;
      topRail.position.set(sx, 0.92, 0.04);
      g.add(sidePanel, topRail);
    });

    // Front basket grill (+Z forward) + bright coral bumper
    const frontPanel = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.58, 0.05), basketPanelMat);
    frontPanel.position.set(0, 0.62, 0.74);
    const frontTopRail = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.18, 8), chromeMat);
    frontTopRail.rotation.z = Math.PI / 2;
    frontTopRail.position.set(0, 0.92, 0.74);
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.12, 0.12), coralMat);
    bumper.position.set(0, 0.3, 0.77);
    g.add(frontPanel, frontTopRail, bumper);

    // Rear push handle (-Z behind runner)
    [-0.52, 0.52].forEach((px) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.85, 8), chromeMat);
      post.position.set(px, 0.68, -0.68);
      post.rotation.x = -0.2;
      g.add(post);
    });
    const handleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.12, 10), coralMat);
    handleBar.rotation.z = Math.PI / 2;
    handleBar.position.set(0, 1.06, -0.76);
    g.add(handleBar);

    [
      [-0.5, 0.14, 0.56],
      [0.5, 0.14, 0.56],
      [-0.5, 0.14, -0.5],
      [0.5, 0.14, -0.5],
    ].forEach(([wx, wy, wz]) => addWheel(wx, wy, wz, 0.14));
  } else {
    // Cute Mini Train Bogie!
    const redMat = new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.35 });
    const navyMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xffd166, metalness: 0.75, roughness: 0.22 });

    // Lower chassis platform
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.16, 1.72), navyMat);
    chassis.position.set(0, 0.26, 0.08);
    g.add(chassis);

    // Open-top cab walls around the character (-Z / center)
    [-0.58, 0.58].forEach((sx) => {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.55, 1.12), redMat);
      wall.position.set(sx, 0.6, -0.2);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 1.16), goldMat);
      trim.position.set(sx, 0.89, -0.2);
      g.add(wall, trim);
    });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.55, 0.1), redMat);
    backWall.position.set(0, 0.6, -0.73);
    g.add(backWall);

    // Front locomotive boiler hood (+Z forward) + brass chimney + headlight
    const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.72, 16), navyMat);
    boiler.rotation.x = Math.PI / 2;
    boiler.position.set(0, 0.64, 0.64);
    const nosePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.08, 16), goldMat);
    nosePlate.rotation.x = Math.PI / 2;
    nosePlate.position.set(0, 0.64, 1.0);
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.1, 0.42, 12), goldMat);
    stack.position.set(0, 1.12, 0.78);
    const cowcatcher = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.42, 4), redMat);
    cowcatcher.rotation.x = Math.PI / 2;
    cowcatcher.rotation.z = Math.PI / 4;
    cowcatcher.position.set(0, 0.26, 1.05);
    g.add(boiler, nosePlate, stack, cowcatcher);

    [
      [-0.64, 0.18, 0.58],
      [0.64, 0.18, 0.58],
      [-0.64, 0.18, -0.46],
      [0.64, 0.18, -0.46],
    ].forEach(([wx, wy, wz]) => addWheel(wx, wy, wz, 0.18));
  }

  return { group: g, wheels };
}

function buildRidePickupMesh(kind: RideKind): THREE.Group {
  const g = new THREE.Group();
  const { group: mini } = buildRideVehicleModel(kind);
  mini.scale.setScalar(0.52);
  mini.position.set(0, -0.22, 0);
  g.add(mini);
  addPickupHalo(g, 0x38bdf8, 0.48);
  return g;
}

function buildJetpackModel(): { group: THREE.Group; flames: THREE.Mesh[] } {
  const g = new THREE.Group();
  const flames: THREE.Mesh[] = [];
  const tankMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.78,
    roughness: 0.22,
  });
  const royalMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.3 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.45,
    metalness: 0.65,
    roughness: 0.22,
  });
  const finMat = new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.35 });
  const flameOuterMat = new THREE.MeshBasicMaterial({ color: 0xff7b00 });
  const flameInnerMat = new THREE.MeshBasicMaterial({ color: 0xfff3b0 });

  [-0.17, 0.17].forEach((tx, idx) => {
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.56, 14), tankMat);
    cyl.position.set(tx, 0, 0);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.115, 0.22, 14), royalMat);
    nose.position.set(tx, 0.39, 0);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.118, 0.08, 14), goldMat);
    band.position.set(tx, 0.1, 0);
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.11, 0.12, 12), royalMat);
    nozzle.position.set(tx, -0.33, 0);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.04), finMat);
    fin.position.set(tx + (idx === 0 ? -0.1 : 0.1), -0.14, 0);
    fin.rotation.z = idx === 0 ? 0.28 : -0.28;

    const flameOuter = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.46, 10), flameOuterMat);
    flameOuter.rotation.x = Math.PI;
    flameOuter.position.set(tx, -0.58, 0);
    const flameInner = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.3, 8), flameInnerMat);
    flameInner.rotation.x = Math.PI;
    flameInner.position.set(tx, -0.52, 0);

    g.add(cyl, nose, band, nozzle, fin, flameOuter, flameInner);
    flames.push(flameOuter, flameInner);
  });

  // Central bridge pack connecting twin rockets
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.14), royalMat);
  bridge.position.set(0, 0.04, 0.02);
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), goldMat);
  core.position.set(0, 0.04, -0.06);
  g.add(bridge, core);

  return { group: g, flames };
}

function buildJetpackPickupMesh(): THREE.Group {
  const g = new THREE.Group();
  const { group: jp } = buildJetpackModel();
  jp.position.set(0, 0.08, 0);
  g.add(jp);
  addPickupHalo(g, 0xfacc15, 0.5);
  g.scale.setScalar(1.12);
  return g;
}

function disposeObject3D(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      geometries.add(mesh.geometry);
    }
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => materials.add(m));
      } else {
        materials.add(mesh.material);
      }
    }
  });
  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => {
    const sm = m as THREE.MeshStandardMaterial;
    sm.map?.dispose();
    sm.emissiveMap?.dispose();
    m.dispose();
  });
}

function disposeRampObject(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      geometries.add(mesh.geometry);
    }
    if (mesh.material && (mesh.material as THREE.MeshBasicMaterial).map instanceof THREE.CanvasTexture) {
      const mat = mesh.material as THREE.MeshBasicMaterial;
      mat.map?.dispose();
      mat.dispose();
    }
  });
  geometries.forEach((g) => g.dispose());
}

export const SubwaySurfers3DEngine: React.FC<SubwaySurfers3DEngineProps> = ({
  playerChar,
  mochiOutfit = null,
  mochiHat = null,
  mochiShoes = null,
  smochiOutfit = null,
  smochiHat = null,
  smochiShoes = null,
  phase,
  ownedCarts,
  ownedHammers,
  actionsRef,
  onStatsUpdate,
  onFoodPointsEarned,
  onTreatCollected,
  onJetpackActivated,
  onUpstairsClimbed,
  onInventoryPowerupCollected,
  onConsumeCart,
  onConsumeHammer,
  onBonkCrash,
  onHammerSaveStart,
  onHammerSaveResolved,
  onTreatPopup,
  onCutsceneUpdate,
  onCutsceneComplete,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const propsRef = useRef({
    playerChar,
    mochiOutfit,
    mochiHat,
    mochiShoes,
    smochiOutfit,
    smochiHat,
    smochiShoes,
    phase,
    ownedCarts,
    ownedHammers,
    onStatsUpdate,
    onFoodPointsEarned,
    onTreatCollected,
    onJetpackActivated,
    onUpstairsClimbed,
    onInventoryPowerupCollected,
    onConsumeCart,
    onConsumeHammer,
    onBonkCrash,
    onHammerSaveStart,
    onHammerSaveResolved,
    onTreatPopup,
    onCutsceneUpdate,
    onCutsceneComplete,
  });
  propsRef.current = {
    playerChar,
    mochiOutfit,
    mochiHat,
    mochiShoes,
    smochiOutfit,
    smochiHat,
    smochiShoes,
    phase,
    ownedCarts,
    ownedHammers,
    onStatsUpdate,
    onFoodPointsEarned,
    onTreatCollected,
    onJetpackActivated,
    onUpstairsClimbed,
    onInventoryPowerupCollected,
    onConsumeCart,
    onConsumeHammer,
    onBonkCrash,
    onHammerSaveStart,
    onHammerSaveResolved,
    onTreatPopup,
    onCutsceneUpdate,
    onCutsceneComplete,
  };

  // Input action ref so React swipe/key handlers trigger directly inside the 60fps loop
  const inputRef = useRef<{
    moveLane: (delta: -1 | 1) => void;
    jump: () => void;
    slide: () => void;
  }>({
    moveLane: () => {},
    jump: () => {},
    slide: () => {},
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (propsRef.current.phase !== 'PLAYING') return;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        inputRef.current.moveLane(-1);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        inputRef.current.moveLane(1);
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
        e.preventDefault();
        inputRef.current.jump();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        inputRef.current.slide();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const w = container.clientWidth || 480;
    const h = container.clientHeight || 640;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.style.touchAction = 'none';
    container.style.overscrollBehavior = 'none';
    container.style.userSelect = 'none';
    container.style.webkitUserSelect = 'none';
    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.style.overscrollBehavior = 'none';
    renderer.domElement.style.userSelect = 'none';
    renderer.domElement.style.webkitUserSelect = 'none';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const preventTouchScroll = (ev: TouchEvent) => {
      if (ev.cancelable) ev.preventDefault();
    };
    container.addEventListener('touchmove', preventTouchScroll, { passive: false });

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(ZONE_META[0].bgHex);
    scene.fog = new THREE.Fog(ZONE_META[0].fogHex, 30, 68);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(58, w / h, 0.1, 80);
    camera.position.set(0, 3.65, 6.2);
    camera.lookAt(0, 1.35, -7);

    // Warm Golden Chandelier + Bright Sky Daylight Lighting
    const hemi = new THREE.HemisphereLight(0xffffff, 0x725038, 1.25);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4dd, 1.75);
    keyLight.position.set(4, 9.5, 6);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -8;
    keyLight.shadow.camera.right = 8;
    keyLight.shadow.camera.top = 8;
    keyLight.shadow.camera.bottom = -12;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    // Warm Golden Overhead Pool Lights (no shadow cast for fast perf)
    const fanoosLightNear = new THREE.PointLight(0xffcf56, 18, 22, 1.5);
    fanoosLightNear.position.set(0, 4.9, -2.5);
    const fanoosLightFar = new THREE.PointLight(0xffcf56, 18, 24, 1.5);
    fanoosLightFar.position.set(0, 4.9, -15);
    // Dedicated soft white fill light around runner so Mochi always stays crisp Snow-White in dark rooms
    const charFillLight = new THREE.PointLight(0xffffff, 0, 4.2, 1.5);
    charFillLight.position.set(0, 2.3, 1.4);
    scene.add(fanoosLightNear, fanoosLightFar, charFillLight);

    // 5 Repeating Seamless Multi-Zone Segments (Passage -> Kitchen -> Bedroom -> Garden -> Living Room!)
    const floorMaterials = createZoneFloorMaterials(renderer.capabilities.getMaxAnisotropy());
    const zoneAssets = createZoneSharedAssets();
    const floorPlaneGeo = new THREE.PlaneGeometry(9.6, SEGMENT_LEN);

    interface SegmentSlot {
      group: THREE.Group;
      floorMesh: THREE.Mesh;
      zoneGroups: THREE.Group[];
      roofGroup: THREE.Group;
      upstairsGroup: THREE.Group;
      basementGroup: THREE.Group;
      zoneIdx: number;
    }
    const segments: SegmentSlot[] = [];

    const setSegmentZone = (slot: SegmentSlot, zoneIdx: number) => {
      if (slot.zoneIdx === zoneIdx) return;
      slot.zoneIdx = zoneIdx;
      slot.floorMesh.material = floorMaterials[zoneIdx];
      slot.zoneGroups.forEach((zg, idx) => {
        zg.visible = idx === zoneIdx;
      });
    };

    for (let i = 0; i < NUM_SEGMENTS; i++) {
      const segGroup = new THREE.Group();
      const floorMesh = new THREE.Mesh(floorPlaneGeo, floorMaterials[0]);
      floorMesh.rotation.x = -Math.PI / 2;
      floorMesh.position.set(0, 0, 0);
      floorMesh.receiveShadow = true;
      segGroup.add(floorMesh);

      const zoneGroups = buildSegmentZoneGroups(i, SEGMENT_LEN, zoneAssets);
      zoneGroups.forEach((zg, idx) => {
        zg.visible = idx === 0;
        segGroup.add(zg);
      });

      const roofGroup = buildRooftopGroup(i, SEGMENT_LEN, zoneAssets);
      roofGroup.visible = false;
      segGroup.add(roofGroup);

      const upstairsGroup = buildUpstairsDeckGroup(i, SEGMENT_LEN, zoneAssets);
      upstairsGroup.visible = false;
      segGroup.add(upstairsGroup);

      const basementGroup = buildBasementGroup(i, SEGMENT_LEN, zoneAssets);
      basementGroup.visible = false;
      segGroup.add(basementGroup);

      segGroup.position.z = -i * SEGMENT_LEN;
      scene.add(segGroup);
      segments.push({
        group: segGroup,
        floorMesh,
        zoneGroups,
        roofGroup,
        upstairsGroup,
        basementGroup,
        zoneIdx: 0,
      });
    }

    // Build True 3D Pixar-Style Soft Plush Player & Chaser Rigs
    let activePlayerChar = propsRef.current.playerChar;
    let playerRig: RunnerRig = createPlushRig(activePlayerChar, false);
    let chaserRig: RunnerRig = createPlushRig(
      activePlayerChar === 'mochi' ? 'smochi' : 'mochi',
      true,
    );
    const syncCharacterOutfits = () => {
      const mLoadout = {
        outfitId: propsRef.current.mochiOutfit ?? null,
        hatId: propsRef.current.mochiHat ?? null,
        shoesId: propsRef.current.mochiShoes ?? null,
      };
      const sLoadout = {
        outfitId: propsRef.current.smochiOutfit ?? null,
        hatId: propsRef.current.smochiHat ?? null,
        shoesId: propsRef.current.smochiShoes ?? null,
      };
      const pLoadout = activePlayerChar === 'mochi' ? mLoadout : sLoadout;
      const cLoadout = activePlayerChar === 'mochi' ? sLoadout : mLoadout;
      applyLoadoutToPlushRig(playerRig, pLoadout);
      applyLoadoutToPlushRig(chaserRig, cLoadout);
    };
    syncCharacterOutfits();
    playerRig.root.rotation.y = Math.PI; // face down -Z hallway
    chaserRig.root.rotation.y = Math.PI;
    scene.add(playerRig.root, chaserRig.root);

    let mountedCart = buildRideVehicleModel('cart');
    let mountedTrain = buildRideVehicleModel('train');
    let mountedJetpack = buildJetpackModel();
    mountedCart.group.visible = false;
    mountedTrain.group.visible = false;
    mountedJetpack.group.visible = false;
    mountedJetpack.group.position.set(0, 0.78, -0.45);
    playerRig.root.add(mountedCart.group, mountedTrain.group);
    playerRig.bodyGroup.add(mountedJetpack.group);

    // 3D Kitchen Fridge Stage for Full-Screen Subway Surfers Intro Cutscene
    const introStage = buildIntroFridgeStage();
    introStage.group.position.set(-1.95, 0, -1.65);
    introStage.group.rotation.y = 0.42;
    introStage.group.visible = false;
    scene.add(introStage.group);

    const rebuildCharacters = (char: CharacterId) => {
      const oldPlayer = playerRig.root;
      const oldChaser = chaserRig.root;
      scene.remove(oldPlayer, oldChaser);
      disposeObject3D(oldPlayer);
      disposeObject3D(oldChaser);
      activePlayerChar = char;
      playerRig = createPlushRig(char, false);
      chaserRig = createPlushRig(char === 'mochi' ? 'smochi' : 'mochi', true);
      syncCharacterOutfits();
      playerRig.root.rotation.y = Math.PI;
      chaserRig.root.rotation.y = Math.PI;
      mountedCart = buildRideVehicleModel('cart');
      mountedTrain = buildRideVehicleModel('train');
      mountedJetpack = buildJetpackModel();
      mountedCart.group.visible = false;
      mountedTrain.group.visible = false;
      mountedJetpack.group.visible = false;
      mountedJetpack.group.position.set(0, 0.78, -0.45);
      playerRig.root.add(mountedCart.group, mountedTrain.group);
      playerRig.bodyGroup.add(mountedJetpack.group);
      scene.add(playerRig.root, chaserRig.root);
    };

    // Object Pools & Shared Particle Assets for zero-leak locked 60fps gameplay
    const obstaclePool = new Map<ObsType, THREE.Group[]>();
    const treatPool = new Map<TreatKind, THREE.Group[]>();
    const powerupPool = new Map<PowerupKind, THREE.Group[]>();

    const acquireObstacle = (kind: ObsType): THREE.Group => {
      const bucket = obstaclePool.get(kind);
      const pooled = bucket?.pop();
      if (pooled) return pooled;
      return buildObstacleMesh(kind);
    };
    const releaseObstacle = (obs: ActiveObstacle) => {
      scene.remove(obs.mesh);
      const bucket = obstaclePool.get(obs.kind) ?? [];
      if (bucket.length < 16) {
        bucket.push(obs.mesh);
        obstaclePool.set(obs.kind, bucket);
      } else {
        disposeObject3D(obs.mesh);
      }
    };

    const acquireTreat = (kind: TreatKind): THREE.Group => {
      const bucket = treatPool.get(kind);
      const pooled = bucket?.pop();
      if (pooled) {
        pooled.rotation.set(0, 0, 0);
        return pooled;
      }
      return buildTreatMesh(kind);
    };
    const releaseTreat = (tr: ActiveTreat) => {
      scene.remove(tr.mesh);
      const bucket = treatPool.get(tr.kind) ?? [];
      if (bucket.length < 24) {
        bucket.push(tr.mesh);
        treatPool.set(tr.kind, bucket);
      } else {
        disposeObject3D(tr.mesh);
      }
    };

    const acquirePowerup = (kind: PowerupKind): THREE.Group => {
      const bucket = powerupPool.get(kind);
      const pooled = bucket?.pop();
      if (pooled) {
        pooled.rotation.y = 0;
        return pooled;
      }
      if (kind === 'jetpack') return buildJetpackPickupMesh();
      if (kind === 'hammer') return buildGoldenHammerMesh();
      return buildRidePickupMesh(kind);
    };
    const releasePowerup = (pu: ActivePowerup) => {
      scene.remove(pu.mesh);
      const bucket = powerupPool.get(pu.kind) ?? [];
      if (bucket.length < 6) {
        bucket.push(pu.mesh);
        powerupPool.set(pu.kind, bucket);
      } else {
        disposeObject3D(pu.mesh);
      }
    };

    const sharedSparkleGeo = new THREE.SphereGeometry(0.08, 6, 6);
    const sharedCrumbGeo = new THREE.SphereGeometry(0.036, 6, 6);
    const sharedTearGeo = new THREE.SphereGeometry(0.045, 8, 8);
    const sharedDebrisGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
    const sharedRoofTileGeo = new THREE.BoxGeometry(0.42, 0.1, 0.32);
    const basicMatCache = new Map<number, THREE.MeshBasicMaterial>();
    const stdMatCache = new Map<number, THREE.MeshStandardMaterial>();
    const getCachedBasicMat = (color: number) => {
      let mat = basicMatCache.get(color);
      if (!mat) {
        mat = new THREE.MeshBasicMaterial({ color });
        basicMatCache.set(color, mat);
      }
      return mat;
    };
    const getCachedStdMat = (color: number, roughness = 0.4) => {
      const key = color * 100 + Math.round(roughness * 100);
      let mat = stdMatCache.get(key);
      if (!mat) {
        mat = new THREE.MeshStandardMaterial({ color, roughness });
        stdMatCache.set(key, mat);
      }
      return mat;
    };
    const sparkleMeshPool: THREE.Mesh[] = [];
    const debrisMeshPool: THREE.Mesh[] = [];

    // Active Gameplay State
    let obstacles: ActiveObstacle[] = [];
    let treats: ActiveTreat[] = [];
    let powerups: ActivePowerup[] = [];
    const sparkles: { mesh: THREE.Mesh; vx: number; vy: number; vz: number; life: number }[] = [];
    const debris: {
      mesh: THREE.Mesh;
      vx: number;
      vy: number;
      vz: number;
      rx: number;
      ry: number;
      life: number;
    }[] = [];

    const state = {
      lane: 1,
      playerX: 0,
      playerY: 0,
      playerVy: 0,
      groundFloorY: 0,
      slideTimer: 0,
      runCycle: 0,
      speed: BASE_SPEED,
      milestoneIdx: 0,
      distance: 0,
      treatsEaten: 0,
      bonusScore: 0,
      combo: 1,
      comboTimer: 0,
      chaserDist: 2.65, // medium spacing cleanly visible behind runner!
      chaserAlertTimer: 4.0,
      spawnAcc: 0,
      bonkAnimTime: 0,
      bonkPlayerZ: 0,
      uiTickAcc: 0,
      runStartTime: performance.now(),
      runElapsedSeconds: 0,
      normalRoomElapsed: 0,
      spookyVisitIdx: 0,
      nextSpookyScore: getNextStoreRoomMilestone(0),
      pendingStoreRoom: false,
      spookyTimer: 0,
      activeZone: 0,
      lastPhase: 'START' as GamePhase,
      runFoodPoints: 0,
      activeRide: null as RideKind | null,
      rideTimer: 0,
      invulnTimer: 0,
      nextTrackPickupScore: 8000,
      nextTrackPickupKind: 'hammer' as 'hammer' | 'cart',
      pendingTrackPickup: null as 'hammer' | 'cart' | null,
      nextJetpackScore: 12000,
      pendingJetpack: false,
      jetpackTimer: 0,
      roofDropActive: false,
      burstUpDone: false,
      burstDownDone: false,
      jetpackTrailAcc: 0,
      hammerTargetObs: null as ActiveObstacle | null,
      cutsceneTime: 0,
      cutsceneAudioStage: 0,
      cutsceneChocStage: 0,
      cutsceneLastBeat: 'sneak' as CutsceneBeat,
      cutsceneUiAcc: 0,
      cutsceneCrumbAcc: 0,
      treatMunchTimer: 0,
      landSquashTimer: 0,
      upstairsVisitIdx: 0,
      nextUpstairsScore: getNextUpstairsMilestone(0),
      upstairsPhase: 'none' as 'none' | 'climbing' | 'upstairs' | 'descending',
      upstairsTimer: 0,
      activeStairRamp: null as { mesh: THREE.Group; z: number; direction: 'up' | 'down' } | null,
      nextBasementScore: 50000,
      pendingBasement: false,
      basementPhase: 'none' as 'none' | 'descending' | 'basement' | 'ascending',
      basementTimer: 0,
      basementAquariumStarted: false,
      activeBasementRamp: null as {
        mesh: THREE.Group;
        z: number;
        direction: 'down_to_basement' | 'up_from_basement';
      } | null,
    };

    const getSnapshotStats = (): RunStats => {
      const basementElapsed =
        state.basementPhase === 'basement' ? Math.max(0, 30.0 - state.basementTimer) : 0;
      const aquaLeft =
        state.basementPhase === 'basement' && basementElapsed >= 11.0 && basementElapsed < 18.0
          ? Math.ceil(18.0 - basementElapsed)
          : 0;
      return {
        score: Math.floor(state.distance * 2.5) + state.bonusScore,
        treatsEaten: state.treatsEaten,
        combo: state.combo,
        chaserClose: state.chaserAlertTimer > 0,
        speedLevel: state.milestoneIdx + 1,
        zoneIndex: state.activeZone,
        runFoodPoints: state.runFoodPoints,
        activeRide: state.activeRide,
        rideSecondsLeft: state.activeRide ? Math.ceil(state.rideTimer) : 0,
        spookySecondsLeft: state.spookyTimer > 0 ? Math.ceil(state.spookyTimer) : 0,
        jetpackSecondsLeft: state.jetpackTimer > 0 ? Math.ceil(state.jetpackTimer) : 0,
        jetpackProgress:
          state.jetpackTimer > 0 ? Math.max(0, Math.min(1, state.jetpackTimer / 20)) : 0,
        upstairsSecondsLeft: state.upstairsPhase === 'upstairs' ? Math.ceil(state.upstairsTimer) : 0,
        basementSecondsLeft:
          state.basementPhase === 'basement' ? Math.ceil(state.basementTimer) : 0,
        basementAquariumSecondsLeft: aquaLeft,
      };
    };

    const clearEntities = () => {
      obstacles.forEach((o) => releaseObstacle(o));
      treats.forEach((t) => releaseTreat(t));
      powerups.forEach((p) => releasePowerup(p));
      if (state.activeStairRamp) {
        scene.remove(state.activeStairRamp.mesh);
        disposeRampObject(state.activeStairRamp.mesh);
        state.activeStairRamp = null;
      }
      if (state.activeBasementRamp) {
        scene.remove(state.activeBasementRamp.mesh);
        disposeRampObject(state.activeBasementRamp.mesh);
        state.activeBasementRamp = null;
      }
      obstacles = [];
      treats = [];
      powerups = [];
    };

    const resetRun = () => {
      clearEntities();
      state.lane = 1;
      state.playerX = 0;
      state.playerY = 0;
      state.playerVy = 0;
      state.groundFloorY = 0;
      state.slideTimer = 0;
      state.speed = BASE_SPEED;
      state.milestoneIdx = 0;
      state.distance = 0;
      state.treatsEaten = 0;
      state.bonusScore = 0;
      state.combo = 1;
      state.comboTimer = 0;
      state.chaserDist = 2.65;
      state.chaserAlertTimer = 4.2;
      state.spawnAcc = 0.8;
      state.bonkAnimTime = 0;
      state.bonkPlayerZ = 0;
      state.runStartTime = performance.now();
      state.runElapsedSeconds = 0;
      state.normalRoomElapsed = 0;
      state.spookyVisitIdx = 0;
      state.nextSpookyScore = getNextStoreRoomMilestone(0);
      state.pendingStoreRoom = false;
      state.spookyTimer = 0;
      state.activeZone = 0;
      state.runFoodPoints = 0;
      state.activeRide = null;
      state.rideTimer = 0;
      state.invulnTimer = 0;
      state.nextTrackPickupScore = 8000;
      state.nextTrackPickupKind = 'hammer';
      state.pendingTrackPickup = null;
      state.nextJetpackScore = 12000;
      state.pendingJetpack = false;
      state.jetpackTimer = 0;
      state.roofDropActive = false;
      state.burstUpDone = false;
      state.burstDownDone = false;
      state.jetpackTrailAcc = 0;
      state.hammerTargetObs = null;
      state.treatMunchTimer = 0;
      state.landSquashTimer = 0;
      state.upstairsVisitIdx = 0;
      state.nextUpstairsScore = getNextUpstairsMilestone(0);
      state.upstairsPhase = 'none';
      state.upstairsTimer = 0;
      state.nextBasementScore = 50000;
      state.pendingBasement = false;
      state.basementPhase = 'none';
      state.basementTimer = 0;
      state.basementAquariumStarted = false;
      playerRig.setExpression('normal');
      chaserRig.setExpression('normal');
      playerRig.setDarkGlow(0);
      chaserRig.setDarkGlow(0);
      soundEngine.setMusicMode('normal');
      mountedCart.group.visible = false;
      mountedTrain.group.visible = false;
      mountedJetpack.group.visible = false;
      mountedJetpack.group.rotation.x = 0;
      introStage.group.visible = false;
      introStage.doorPivot.rotation.y = 0;
      introStage.fridgeGlowLight.intensity = 0;
      introStage.chocoBox.visible = true;
      introStage.bobaCup.visible = true;
      introStage.chocoBox.position.set(-0.08, 1.49, 0.08);
      introStage.chocoBox.rotation.set(0, 0, 0);
      introStage.chocoPieces.forEach((piece) => {
        piece.visible = true;
      });
      introStage.bobaCup.position.set(0.3, 1.55, 0.08);
      chaserRig.root.visible = true;
      chaserRig.puffedCheeks.visible = false;
      chaserRig.angerMark.visible = false;
      chaserRig.crumbDots.visible = false;
      playerRig.puffedCheeks.visible = false;
      playerRig.angerMark.visible = false;
      playerRig.crumbDots.visible = false;
      playerRig.bodyGroup.position.y = 0;
      playerRig.bodyGroup.rotation.x = 0;
      playerRig.headGroup.rotation.set(0, 0, 0);
      chaserRig.headGroup.rotation.set(0, 0, 0);
      playerRig.earL.rotation.set(0, 0, 0);
      playerRig.earR.rotation.set(0, 0, 0);
      playerRig.tailGroup.rotation.set(0, 0, 0);
      chaserRig.earL.rotation.set(0, 0, 0);
      chaserRig.earR.rotation.set(0, 0, 0);
      chaserRig.tailGroup.rotation.set(0, 0, 0);
      playerRig.dizzyStars.visible = false;
      playerRig.dizzyStars.position.set(0, 0, 0);
      playerRig.legL.visible = true;
      playerRig.legR.visible = true;
      playerRig.legL.position.set(-0.21, 0.22, 0);
      playerRig.legR.position.set(0.21, 0.22, 0);
      playerRig.legL.rotation.set(0, 0, 0);
      playerRig.legR.rotation.set(0, 0, 0);
      playerRig.armL.rotation.set(0, 0, 0);
      playerRig.armR.rotation.set(0, 0, 0);
      playerRig.contactShadow.position.set(0, 0.015, 0);
      playerRig.contactShadow.scale.set(1.0, 1.0, 0.85);
      (playerRig.contactShadow.material as THREE.MeshBasicMaterial).opacity = 0.35;

      chaserRig.legL.position.set(-0.21, 0.22, 0);
      chaserRig.legR.position.set(0.21, 0.22, 0);
      chaserRig.legL.rotation.set(0, 0, 0);
      chaserRig.legR.rotation.set(0, 0, 0);
      chaserRig.armL.rotation.set(0, 0, 0);
      chaserRig.armR.rotation.set(0, 0, 0);
      chaserRig.contactShadow.position.set(0, 0.015, 0);
      chaserRig.contactShadow.scale.set(1.0, 1.0, 0.85);
      (chaserRig.contactShadow.material as THREE.MeshBasicMaterial).opacity = 0.35;
      segments.forEach((slot, idx) => {
        slot.group.position.z = -idx * SEGMENT_LEN;
        slot.floorMesh.visible = true;
        slot.roofGroup.visible = false;
        slot.upstairsGroup.visible = false;
        setSegmentZone(slot, 0);
        const ug = slot.zoneGroups[0].userData.upperGroup as THREE.Group | undefined;
        if (ug) ug.visible = true;
      });
      (scene.background as THREE.Color).setHex(ZONE_META[0].bgHex);
      if (scene.fog) {
        const fog = scene.fog as THREE.Fog;
        fog.color.setHex(ZONE_META[0].fogHex);
        fog.near = 30;
        fog.far = 68;
      }
      hemi.intensity = 1.25;
      hemi.color.setHex(0xffffff);
      hemi.groundColor.setHex(0x725038);
      keyLight.intensity = 1.75;
      keyLight.color.setHex(0xfff4dd);
      fanoosLightNear.position.set(0, 4.9, -2.5);
      fanoosLightFar.position.set(0, 4.9, -15);
      fanoosLightNear.intensity = 18;
      fanoosLightFar.intensity = 18;
      fanoosLightNear.color.setHex(0xffcf56);
      fanoosLightFar.color.setHex(0xffcf56);
      charFillLight.intensity = 0;
      renderer.toneMappingExposure = 1.12;
      playerRig.root.position.set(0, 0, 0);
      playerRig.bodyGroup.scale.set(1, 1, 1);
      playerRig.dizzyStars.visible = false;
    };

    inputRef.current.moveLane = (delta) => {
      const next = Math.max(0, Math.min(2, state.lane + delta));
      if (next !== state.lane) {
        state.lane = next;
      }
    };

    inputRef.current.jump = () => {
      if (state.jetpackTimer > 0 || state.roofDropActive) return;
      if (state.playerY <= state.groundFloorY + 0.08) {
        state.playerVy = 12.8;
        state.slideTimer = 0;
        soundEngine.playJump();
      }
    };

    inputRef.current.slide = () => {
      if (state.jetpackTimer > 0 || state.roofDropActive) return;
      state.slideTimer = 0.62;
      if (state.playerY > state.groundFloorY) {
        state.playerVy = Math.min(state.playerVy, -18);
      }
      soundEngine.playSlide();
    };

    const spawnWave = () => {
      // Rooftop Sky-Flight Waves: zero ground obstacles, spaced floating snacks & bonus stars!
      if (state.jetpackTimer > 0) {
        if (state.jetpackTimer <= 1.25) return; // keep landing corridor clear near end of flight
        const skyLanes = [0, 1, 2].sort(() => Math.random() - 0.5);
        const skyTreats: TreatKind[] = ['sky_star', 'silver_cake', 'pizza', 'burger'];
        const chosenA = skyTreats[Math.floor(Math.random() * skyTreats.length)];
        const chosenB = Math.random() > 0.45 ? 'sky_star' : 'silver_cake';
        for (let k = 0; k < 3; k++) {
          const tz = -52.5 - k * 2.95;
          const tk = k % 2 === 0 ? 'sky_star' : chosenA;
          const tm = acquireTreat(tk);
          const ty = 10.85 + Math.sin(k * 0.8) * 0.2;
          tm.position.set(LANE_X[skyLanes[0]], ty, tz);
          scene.add(tm);
          treats.push({
            mesh: tm,
            lane: skyLanes[0],
            x: LANE_X[skyLanes[0]],
            y: ty,
            z: tz,
            kind: tk,
            collected: false,
          });
        }
        // Second bonus row in an adjacent lane for extra rooftop rewards
        for (let k = 0; k < 2; k++) {
          const tz = -54.0 - k * 3.15;
          const tm = acquireTreat(chosenB);
          const ty = 11.0;
          tm.position.set(LANE_X[skyLanes[1]], ty, tz);
          scene.add(tm);
          treats.push({
            mesh: tm,
            lane: skyLanes[1],
            x: LANE_X[skyLanes[1]],
            y: ty,
            z: tz,
            kind: chosenB,
            collected: false,
          });
        }
        return;
      }

      const floorBaseY =
        state.upstairsPhase === 'upstairs'
          ? UPSTAIRS_Y
          : state.basementPhase === 'basement'
            ? BASEMENT_Y
            : 0;
      const staircaseTransitionLock =
        state.upstairsPhase === 'climbing' ||
        state.upstairsPhase === 'descending' ||
        (state.upstairsPhase === 'upstairs' && state.upstairsTimer <= 2.4) ||
        state.basementPhase === 'descending' ||
        state.basementPhase === 'ascending' ||
        (state.basementPhase === 'basement' && state.basementTimer <= 2.4);

      // Detect which room corridor sits at obstacle spawn z = -56
      let spawnZoneIdx = state.activeZone;
      if (floorBaseY === 0 && !state.roofDropActive && state.spookyTimer <= 0) {
        let bestSegDist = Infinity;
        for (const slot of segments) {
          const d = Math.abs(slot.group.position.z - -56);
          if (d < bestSegDist) {
            bestSegDist = d;
            spawnZoneIdx = slot.zoneIdx;
          }
        }
      }

      // Pick 1 or 2 lanes for obstacles, keep at least 1 lane clear (or rampable)!
      const lanes = [0, 1, 2].sort(() => Math.random() - 0.5);
      const count = Math.random() > 0.55 ? 2 : 1;
      if (!state.roofDropActive && !staircaseTransitionLock) {
        const defaultPool: ObsType[] = [
          'vacuum',
          'milk',
          'books',
          'clothesline',
          'pots',
          'sofa',
          'fridge',
          'boxes_ramp',
        ];
        const isBathroomSpawn = floorBaseY === 0 && state.spookyTimer <= 0 && spawnZoneIdx === 6;
        const isToyRoomSpawn = floorBaseY === 0 && state.spookyTimer <= 0 && spawnZoneIdx === 5;

        for (let i = 0; i < count; i++) {
          const lane = lanes[i];
          let kind: ObsType;
          if (isBathroomSpawn) {
            if (i === 0 && Math.random() < 0.72) {
              kind = 'bathtub';
            } else {
              kind = Math.random() < 0.5 ? 'soap_puddle' : 'towel_stack';
            }
          } else if (isToyRoomSpawn) {
            if (i === 0 && Math.random() < 0.72) {
              kind = 'toy_guard';
            } else {
              kind = Math.random() < 0.5 ? 'toy_blocks' : 'toy_train';
            }
          } else {
            kind = defaultPool[Math.floor(Math.random() * defaultPool.length)];
          }
          const category: ActiveObstacle['category'] =
            kind === 'clothesline' || kind === 'pots'
              ? 'high'
              : kind === 'sofa' || kind === 'fridge' || kind === 'toy_guard'
                ? 'tall'
                : kind === 'bathtub'
                  ? 'medium'
                  : kind === 'boxes_ramp'
                    ? 'ramp_box'
                    : 'low';

          const mesh = acquireObstacle(kind);
          mesh.position.set(LANE_X[lane], floorBaseY, -56);
          scene.add(mesh);
          obstacles.push({
            mesh,
            lane,
            baseY: floorBaseY,
            z: -56,
            kind,
            category,
            hitChecked: false,
          });

          // Spawn comfortably spaced treats on top of ramp_box!
          if (kind === 'boxes_ramp') {
            for (let tIdx = 0; tIdx < 3; tIdx++) {
              const tk: TreatKind = tIdx === 1 ? 'silver_cake' : 'pizza';
              const tm = acquireTreat(tk);
              const rtz = -56 - tIdx * 1.9;
              tm.position.set(LANE_X[lane], floorBaseY + 2.4, rtz);
              scene.add(tm);
              treats.push({
                mesh: tm,
                lane,
                x: LANE_X[lane],
                y: floorBaseY + 2.4,
                z: rtz,
                kind: tk,
                collected: false,
              });
            }
          }
        }
      }

      // Guard against crowding consecutive treat rows & keep ~35% wider Z-spacing between treats!
      const minExistingTreatZ = treats.reduce((acc, tr) => Math.min(acc, tr.z), 0);
      const safeLane = lanes[count] ?? lanes[2];
      const treatPool: TreatKind[] = [
        'burger',
        'pizza',
        'silver_cake',
        'mushroom',
        'cabbage',
        'juice',
        'pie',
        'fish',
      ];
      if (!staircaseTransitionLock && minExistingTreatZ > -47) {
        const chosenTreat = treatPool[Math.floor(Math.random() * treatPool.length)];
        for (let k = 0; k < 3; k++) {
          const tm = acquireTreat(chosenTreat);
          const tz = -52.5 - k * 3.0;
          tm.position.set(LANE_X[safeLane], floorBaseY + 0.9, tz);
          scene.add(tm);
          treats.push({
            mesh: tm,
            lane: safeLane,
            x: LANE_X[safeLane],
            y: floorBaseY + 0.9,
            z: tz,
            kind: chosenTreat,
            collected: false,
          });
        }

        // Extra 2nd-Floor bonus treats while running upstairs!
        if (state.upstairsPhase === 'upstairs') {
          const bonusLane = lanes[(count + 1) % 3] ?? (safeLane + 1) % 3;
          const bonusKind: TreatKind = Math.random() > 0.5 ? 'silver_cake' : 'pizza';
          for (let b = 0; b < 2; b++) {
            const btz = -53.8 - b * 3.1;
            const bm = acquireTreat(bonusKind);
            bm.position.set(LANE_X[bonusLane], floorBaseY + 0.95, btz);
            scene.add(bm);
            treats.push({
              mesh: bm,
              lane: bonusLane,
              x: LANE_X[bonusLane],
              y: floorBaseY + 0.95,
              z: btz,
              kind: bonusKind,
              collected: false,
            });
          }
        }
      }

      // Priority Score-Milestone 20s Rooftop Jetpack Pickup (12k, 28k, 44k, 60k...)
      if (
        state.pendingJetpack &&
        !state.roofDropActive &&
        !staircaseTransitionLock &&
        state.basementPhase === 'none' &&
        !state.activeBasementRamp
      ) {
        state.pendingJetpack = false;
        const jpMesh = acquirePowerup('jetpack');
        const jpLane = safeLane;
        const jz = -51.4;
        const jy = floorBaseY + 1.08;
        jpMesh.position.set(LANE_X[jpLane], jy, jz);
        scene.add(jpMesh);
        powerups.push({
          mesh: jpMesh,
          lane: jpLane,
          x: LANE_X[jpLane],
          y: jy,
          z: jz,
          kind: 'jetpack',
          collected: false,
        });
      } else if (state.pendingTrackPickup !== null && !staircaseTransitionLock) {
        // Score-milestone Golden Hammer / Shopping Cart Track Pickup (every 8k-10k score)
        const pk = state.pendingTrackPickup;
        state.pendingTrackPickup = null;
        const pm = acquirePowerup(pk);
        const pz = -51.2;
        const py = floorBaseY + (pk === 'hammer' ? 1.0 : 0.95);
        pm.position.set(LANE_X[safeLane], py, pz);
        scene.add(pm);
        powerups.push({
          mesh: pm,
          lane: safeLane,
          x: LANE_X[safeLane],
          y: py,
          z: pz,
          kind: pk,
          collected: false,
        });
      }
    };

    const spawnPooledSparkle = (
      geo: THREE.BufferGeometry,
      color: number,
      x: number,
      y: number,
      z: number,
      vx: number,
      vy: number,
      vz: number,
      life: number,
    ) => {
      const m = sparkleMeshPool.pop() ?? new THREE.Mesh(geo, getCachedBasicMat(color));
      m.geometry = geo;
      m.material = getCachedBasicMat(color);
      m.position.set(x, y, z);
      scene.add(m);
      sparkles.push({ mesh: m, vx, vy, vz, life });
    };

    const spawnPooledDebris = (
      geo: THREE.BufferGeometry,
      color: number,
      roughness: number,
      x: number,
      y: number,
      z: number,
      vx: number,
      vy: number,
      vz: number,
      rx: number,
      ry: number,
      life: number,
    ) => {
      const m = debrisMeshPool.pop() ?? new THREE.Mesh(geo, getCachedStdMat(color, roughness));
      m.geometry = geo;
      m.material = getCachedStdMat(color, roughness);
      m.position.set(x, y, z);
      m.rotation.set(0, 0, 0);
      scene.add(m);
      debris.push({ mesh: m, vx, vy, vz, rx, ry, life });
    };

    const spawnBurst = (x: number, y: number, z: number, color: number) => {
      for (let i = 0; i < 6; i++) {
        spawnPooledSparkle(
          sharedSparkleGeo,
          color,
          x,
          y,
          z,
          (Math.random() - 0.5) * 4,
          1.5 + Math.random() * 3,
          (Math.random() - 0.5) * 4,
          0.45,
        );
      }
    };

    const spawnTinyCrumbSparkle = (x: number, y: number, z: number) => {
      for (let i = 0; i < 5; i++) {
        spawnPooledSparkle(
          sharedCrumbGeo,
          i % 2 === 0 ? 0xfde68a : 0xfacc15,
          x,
          y,
          z,
          (Math.random() - 0.5) * 1.9,
          1.1 + Math.random() * 1.8,
          (Math.random() - 0.5) * 1.9,
          0.36,
        );
      }
    };

    const spawnDebrisBurst = (x: number, y: number, z: number) => {
      const colors = [0xffd166, 0xff595e, 0x38bdf8, 0xf4a261, 0xffffff];
      for (let i = 0; i < 14; i++) {
        spawnPooledDebris(
          sharedDebrisGeo,
          colors[i % colors.length],
          0.35,
          x + (Math.random() - 0.5) * 0.6,
          y + Math.random() * 0.7,
          z,
          (Math.random() - 0.5) * 9,
          3.5 + Math.random() * 6,
          -2 - Math.random() * 6,
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14,
          0.8,
        );
      }
    };

    const spawnRoofTileBurst = (x: number, y: number, z: number) => {
      const tileColors = [0xe07a5f, 0xf4a282, 0xfff3e0, 0xfacc15, 0x38bdf8];
      for (let i = 0; i < 18; i++) {
        spawnPooledDebris(
          sharedRoofTileGeo,
          tileColors[i % tileColors.length],
          0.45,
          x + (Math.random() - 0.5) * 1.4,
          y + (Math.random() - 0.5) * 0.4,
          z,
          (Math.random() - 0.5) * 11,
          4.5 + Math.random() * 6.5,
          (Math.random() - 0.5) * 7,
          (Math.random() - 0.5) * 15,
          (Math.random() - 0.5) * 15,
          0.95,
        );
      }
    };

    const shatterBlockingObstacles = (targetObs: ActiveObstacle | null) => {
      const toRemove = new Set<ActiveObstacle>();
      if (targetObs) toRemove.add(targetObs);
      obstacles.forEach((o) => {
        if (Math.abs(LANE_X[o.lane] - state.playerX) < 1.15 && o.z > -3.8 && o.z < 3.5) {
          toRemove.add(o);
        }
      });
      toRemove.forEach((obs) => {
        spawnDebrisBurst(LANE_X[obs.lane], obs.baseY + 0.6, obs.z);
        releaseObstacle(obs);
      });
      obstacles = obstacles.filter((o) => !toRemove.has(o));
    };

    if (actionsRef) {
      actionsRef.current = {
        summonRide: (kind?: RideKind) => {
          if (
            propsRef.current.phase !== 'PLAYING' ||
            state.activeRide !== null ||
            propsRef.current.ownedCarts <= 0
          ) {
            return;
          }
          const chosen: RideKind = kind ?? (Math.random() < 0.5 ? 'cart' : 'train');
          propsRef.current.onConsumeCart();
          state.activeRide = chosen;
          state.rideTimer = 20.0;
          soundEngine.playRideSummon(chosen);
          spawnBurst(state.playerX, state.playerY + 0.85, 0, 0x38bdf8);
          propsRef.current.onTreatPopup(
            chosen === 'cart' ? '🛒 Shopping Cart Ride! (20s)' : '🚂 Mini Train Ride! (20s)',
          );
          propsRef.current.onStatsUpdate(getSnapshotStats());
        },
        smashWithHammer: () => {
          if (propsRef.current.phase !== 'HAMMER_SAVE') return;
          propsRef.current.onConsumeHammer();
          shatterBlockingObstacles(state.hammerTargetObs);
          state.hammerTargetObs = null;
          const floorAnchorY =
            state.upstairsPhase === 'upstairs'
              ? UPSTAIRS_Y
              : state.basementPhase === 'basement'
                ? BASEMENT_Y
                : state.groundFloorY;
          state.playerY = floorAnchorY + 0.12;
          state.playerVy = 7.5;
          state.invulnTimer = 1.45;
          playerRig.root.position.set(state.playerX, state.playerY, 0);
          playerRig.bodyGroup.scale.set(1, 1, 1);
          playerRig.setExpression('happy');
          chaserRig.setExpression('normal');
          soundEngine.playHammerSmash();
          propsRef.current.onTreatPopup('🔨 SMASHED! Keep Running!');
          propsRef.current.onStatsUpdate(getSnapshotStats());
          propsRef.current.onHammerSaveResolved();
        },
        forfeitHammer: () => {
          if (propsRef.current.phase !== 'HAMMER_SAVE') return;
          const obs = state.hammerTargetObs;
          state.hammerTargetObs = null;
          const obsFrontOffset = obs?.kind === 'boxes_ramp' ? 3.2 : 1.5;
          const pushZ = Math.max(1.45, (obs?.z ?? 0) + obsFrontOffset);
          state.bonkPlayerZ = pushZ;
          state.playerY = 0;
          state.playerVy = 0;
          state.groundFloorY = 0;
          state.slideTimer = 0;
          state.upstairsPhase = 'none';
          state.basementPhase = 'none';
          state.basementTimer = 0;
          if (state.activeStairRamp) {
            scene.remove(state.activeStairRamp.mesh);
            disposeRampObject(state.activeStairRamp.mesh);
            state.activeStairRamp = null;
          }
          if (state.activeBasementRamp) {
            scene.remove(state.activeBasementRamp.mesh);
            disposeRampObject(state.activeBasementRamp.mesh);
            state.activeBasementRamp = null;
          }
          playerRig.setDarkGlow(0);
          chaserRig.setDarkGlow(0);
          soundEngine.setMusicMode('normal');
          playerRig.root.position.set(state.playerX, 0, pushZ);
          playerRig.bodyGroup.scale.set(1, 1, 1);
          playerRig.setExpression('dizzy');
          chaserRig.setExpression('angry');
          soundEngine.playBatBonk();
          state.bonkAnimTime = 0;
          playerRig.dizzyStars.visible = true;
          propsRef.current.onBonkCrash({ ...getSnapshotStats(), chaserClose: true });
        },
        moveLane: (delta: -1 | 1) => {
          if (propsRef.current.phase !== 'PLAYING') return;
          inputRef.current.moveLane(delta);
        },
        jump: () => {
          if (propsRef.current.phase !== 'PLAYING') return;
          inputRef.current.jump();
        },
        slide: () => {
          if (propsRef.current.phase !== 'PLAYING') return;
          inputRef.current.slide();
        },
      };
    }

    const handleResize = () => {
      if (!container) return;
      const nw = container.clientWidth || window.innerWidth;
      const nh = container.clientHeight || window.innerHeight;
      if (nw > 0 && nh > 0) {
        camera.aspect = nw / nh;
        camera.updateProjectionMatrix();
        renderer.setSize(nw, nh);
      }
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);
    window.addEventListener('resize', handleResize);

    if (!isSoftwareGl) renderer.compile(scene, camera);

    const clock = new THREE.Clock();
    let frameId = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.getElapsedTime();
      const cur = propsRef.current;

      if (cur.playerChar !== activePlayerChar) {
        rebuildCharacters(cur.playerChar);
      } else {
        syncCharacterOutfits();
      }

      if (cur.phase === 'CUTSCENE' && state.lastPhase !== 'CUTSCENE') {
        resetRun();
        state.cutsceneTime = 0;
        state.cutsceneAudioStage = 0;
        state.cutsceneChocStage = 0;
        state.cutsceneLastBeat = 'sneak';
        state.cutsceneUiAcc = 0;
        state.cutsceneCrumbAcc = 0;
        introStage.group.position.set(-1.95, 0, -1.65);
        introStage.group.visible = true;
        chaserRig.root.visible = false;
        playerRig.root.position.set(0.45, 0, -0.65);
        playerRig.root.rotation.y = -1.05;
        camera.position.set(1.25, 2.05, 3.1);
        camera.lookAt(-0.85, 1.05, -1.55);
        cur.onCutsceneUpdate?.({ beat: 'sneak', secondsLeft: 10, progress: 0 });
      }

      if (cur.phase === 'PLAYING' && state.lastPhase !== 'PLAYING' && state.lastPhase !== 'PAUSED' && state.lastPhase !== 'HAMMER_SAVE') {
        const wasSeamlessCutsceneEnd =
          state.lastPhase === 'CUTSCENE' && state.cutsceneTime >= 9.65;
        resetRun();
        if (!wasSeamlessCutsceneEnd) {
          camera.position.set(0, 3.65, 6.2);
          camera.lookAt(0, 1.35, -7);
        }
      }
      state.lastPhase = cur.phase;

      if (cur.phase === 'START') {
        introStage.group.visible = false;
        mountedCart.group.visible = false;
        mountedTrain.group.visible = false;
        playerRig.bodyGroup.position.y = 0;
        playerRig.legL.visible = true;
        playerRig.legR.visible = true;
        playerRig.puffedCheeks.visible = false;
        playerRig.angerMark.visible = false;
        playerRig.crumbDots.visible = false;
        playerRig.setExpression('happy');
        chaserRig.puffedCheeks.visible = false;
        chaserRig.angerMark.visible = false;
        chaserRig.setExpression('happy');
        chaserRig.root.visible = true;
        // Restore cozy bright lighting on Start screen
        hemi.intensity = THREE.MathUtils.damp(hemi.intensity, 1.25, 6, dt);
        keyLight.intensity = THREE.MathUtils.damp(keyLight.intensity, 1.75, 6, dt);
        charFillLight.intensity = THREE.MathUtils.damp(charFillLight.intensity, 0, 6, dt);
        renderer.toneMappingExposure = THREE.MathUtils.damp(renderer.toneMappingExposure, 1.12, 6, dt);
        // Grounded cute idle knees-bounce on start screen (feet stay grounded, body squashes/stretches gently 0.96 -> 1.04)
        playerRig.root.position.set(-0.95, 0, 1.5);
        playerRig.root.rotation.y = 0.2;
        const pBounce = Math.sin(t * 6) * 0.04;
        playerRig.bodyGroup.scale.set(1.0 - pBounce * 0.5, 1.0 + pBounce, 1.0 - pBounce * 0.5);
        playerRig.bodyGroup.position.y = Math.max(0, pBounce * 0.35);
        playerRig.legL.position.set(-0.21, 0.22 - Math.max(0, pBounce * 0.15), 0);
        playerRig.legR.position.set(0.21, 0.22 - Math.max(0, pBounce * 0.15), 0);
        playerRig.legL.rotation.set(0, 0, 0);
        playerRig.legR.rotation.set(0, 0, 0);
        playerRig.armL.rotation.x = Math.sin(t * 4) * 0.15;
        playerRig.armR.rotation.x = -Math.sin(t * 4) * 0.15;
        playerRig.earL.rotation.z = Math.sin(t * 5) * 0.05;
        playerRig.earR.rotation.z = -Math.sin(t * 5) * 0.05;
        playerRig.tailGroup.rotation.z = Math.sin(t * 5.5) * 0.14;
        playerRig.contactShadow.position.set(0, 0.015, 0);
        playerRig.contactShadow.scale.set(1.0, 1.0, 0.85);
        (playerRig.contactShadow.material as THREE.MeshBasicMaterial).opacity = 0.35;

        chaserRig.root.position.set(0.95, 0, 1.5);
        chaserRig.root.rotation.y = -0.2;
        const cBounce = Math.sin(t * 6 + 1.2) * 0.04;
        chaserRig.bodyGroup.scale.set(1.0 - cBounce * 0.5, 1.0 + cBounce, 1.0 - cBounce * 0.5);
        chaserRig.bodyGroup.position.y = Math.max(0, cBounce * 0.35);
        chaserRig.legL.position.set(-0.21, 0.22 - Math.max(0, cBounce * 0.15), 0);
        chaserRig.legR.position.set(0.21, 0.22 - Math.max(0, cBounce * 0.15), 0);
        chaserRig.legL.rotation.set(0, 0, 0);
        chaserRig.legR.rotation.set(0, 0, 0);
        chaserRig.armL.rotation.x = -Math.sin(t * 4) * 0.15;
        chaserRig.armR.rotation.x = -0.5 + Math.sin(t * 4) * 0.15;
        chaserRig.earL.rotation.z = Math.sin(t * 5 + 1.2) * 0.05;
        chaserRig.earR.rotation.z = -Math.sin(t * 5 + 1.2) * 0.05;
        chaserRig.tailGroup.rotation.z = Math.sin(t * 5.5 + 1.2) * 0.14;
        chaserRig.contactShadow.position.set(0, 0.015, 0);
        chaserRig.contactShadow.scale.set(1.0, 1.0, 0.85);
        (chaserRig.contactShadow.material as THREE.MeshBasicMaterial).opacity = 0.35;
        camera.position.set(0, 2.3, 5.8);
        camera.lookAt(0, 1.15, 0);
      } else if (cur.phase === 'CUTSCENE') {
        // ==================== FULL-SCREEN 3D SUBWAY-SURFERS FRIDGE INTRO CUTSCENE (9.8s) ====================
        const CUTSCENE_TOTAL = 9.8;
        state.cutsceneTime += dt;
        const ct = state.cutsceneTime;
        const chaserCharId: CharacterId = activePlayerChar === 'mochi' ? 'smochi' : 'mochi';

        // Trigger synchronized cartoon sound cues & voices
        if (state.cutsceneAudioStage === 0 && ct >= 0.2) {
          state.cutsceneAudioStage = 1;
          soundEngine.playTipToeStep(0);
        } else if (state.cutsceneAudioStage === 1 && ct >= 0.58) {
          state.cutsceneAudioStage = 2;
          soundEngine.playTipToeStep(1);
        } else if (state.cutsceneAudioStage === 2 && ct >= 0.95) {
          state.cutsceneAudioStage = 3;
          soundEngine.playFridgeDoorOpen();
        } else if (state.cutsceneAudioStage === 3 && ct >= 1.85) {
          state.cutsceneAudioStage = 4;
          soundEngine.playHappyMunch();
        } else if (state.cutsceneAudioStage === 4 && ct >= 2.95) {
          state.cutsceneAudioStage = 5;
          soundEngine.playHappyMunch();
        } else if (state.cutsceneAudioStage === 5 && ct >= 4.05) {
          state.cutsceneAudioStage = 6;
          soundEngine.playCartoonAngryShout(chaserCharId);
        } else if (state.cutsceneAudioStage === 6 && ct >= 8.5) {
          state.cutsceneAudioStage = 7;
          soundEngine.playShockGaspAndDash();
        }

        const beat: CutsceneBeat =
          ct < 1.45 ? 'sneak' : ct < 4.0 ? 'munch' : ct < 8.5 ? 'caught' : 'bolt';
        state.cutsceneUiAcc += dt;
        if (beat !== state.cutsceneLastBeat || state.cutsceneUiAcc >= 0.12) {
          state.cutsceneLastBeat = beat;
          state.cutsceneUiAcc = 0;
          cur.onCutsceneUpdate?.({
            beat,
            secondsLeft: Math.max(0, Math.ceil(CUTSCENE_TOTAL - ct)),
            progress: Math.min(1, ct / CUTSCENE_TOTAL),
          });
        }

        // Open 3D Refrigerator door & light up interior glow
        const doorProgress = Math.max(0, Math.min(1, (ct - 0.75) / 0.7));
        introStage.doorPivot.rotation.y = -1.72 * doorProgress;
        introStage.fridgeGlowLight.intensity = 9.5 * doorProgress;
        introStage.bobaCup.visible = ct < 8.5;

        // Visually eat the 4 individual chocolate pieces one by one (1.0s, 2.0s, 3.0s, 3.45s -> empty by 3.5s!)
        const biteTimes = [1.0, 2.0, 3.0, 3.45];
        while (
          state.cutsceneChocStage < introStage.chocoPieces.length &&
          ct >= biteTimes[state.cutsceneChocStage]
        ) {
          const piece = introStage.chocoPieces[state.cutsceneChocStage];
          piece.visible = false;
          piece.getWorldPosition(_v);
          spawnTinyCrumbSparkle(_v.x, _v.y, _v.z);
          state.cutsceneChocStage += 1;
        }

        if (ct < 1.45) {
          // 0s - 1.45s: Sneak & tiptoe up to open 3D Fridge (alternating cute foot lifts)
          playerRig.setExpression('normal');
          chaserRig.setExpression('normal');
          const sp = Math.min(1, ct / 1.35);
          const tx = THREE.MathUtils.lerp(0.5, -0.72, sp);
          const tz = THREE.MathUtils.lerp(-0.55, -1.25, sp);
          playerRig.root.position.set(tx, 0, tz);
          playerRig.root.rotation.y = THREE.MathUtils.lerp(-1.15, -0.78, sp);
          const pStep = ct * 12;
          const pSin = Math.sin(pStep);
          playerRig.legL.position.set(-0.21, 0.22 + Math.max(0, pSin) * 0.12, pSin * 0.2);
          playerRig.legL.rotation.set(-pSin * 0.4, 0, 0);
          playerRig.legR.position.set(0.21, 0.22 + Math.max(0, -pSin) * 0.12, -pSin * 0.2);
          playerRig.legR.rotation.set(pSin * 0.4, 0, 0);
          playerRig.bodyGroup.position.y = Math.abs(pSin) * 0.04;
          playerRig.armL.rotation.x = -pSin * 0.35;
          playerRig.armR.rotation.x = pSin * 0.35;
          playerRig.contactShadow.position.set(0, 0.015, 0);
          playerRig.contactShadow.scale.set(1.0, 1.0, 0.85);

          camera.position.x = THREE.MathUtils.damp(camera.position.x, 0.35, 3.2, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, 1.62, 3.2, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, 1.95, 3.2, dt);
          _v.set(-0.95, 1.08, -1.55);
          camera.lookAt(_v);
        } else if (ct < 4.0) {
          // 1.45s - 4.0s: Thief steals 3D chocolates & munches happily (grounded knees-bounce 0.96 -> 1.04)
          playerRig.setExpression('munching');
          chaserRig.setExpression('normal');
          playerRig.root.position.set(-0.68, 0, -1.18);
          playerRig.root.rotation.y = THREE.MathUtils.damp(playerRig.root.rotation.y, 0.25, 6, dt);
          const munchBounce = Math.sin(ct * 14) * 0.04;
          playerRig.bodyGroup.scale.set(1.0 - munchBounce * 0.5, 1.0 + munchBounce, 1.0 - munchBounce * 0.5);
          playerRig.bodyGroup.position.y = Math.max(0, munchBounce * 0.3);
          playerRig.legL.position.set(-0.21, 0.22, 0);
          playerRig.legR.position.set(0.21, 0.22, 0);
          playerRig.legL.rotation.set(0, 0, 0);
          playerRig.legR.rotation.set(0, 0, 0);
          playerRig.headGroup.rotation.x = Math.sin(ct * 14) * 0.09;
          playerRig.armL.rotation.x = -0.85;
          playerRig.armR.rotation.x = -0.85 + Math.sin(ct * 14) * 0.14;
          playerRig.crumbDots.visible = false;
          playerRig.contactShadow.position.set(0, 0.015, 0);
          playerRig.contactShadow.scale.set(1.0, 1.0, 0.85);

          // Move open 3D Chocolate Box forward & lower at belly height, tilted cleanly toward camera
          _v.set(-0.68, 0.53 + Math.abs(munchBounce) * 0.5, -0.41);
          introStage.group.worldToLocal(_v);
          introStage.chocoBox.position.copy(_v);
          introStage.chocoBox.rotation.set(0.55, 0.25, 0.05);
          if (activePlayerChar === 'smochi') {
            _v.set(-0.24, 0.55 + Math.abs(munchBounce) * 0.5, -0.43);
            introStage.group.worldToLocal(_v);
            introStage.bobaCup.position.copy(_v);
          }

          // Spawn cute floating golden sparkles over the chocolate box (clean spotless face!)
          state.cutsceneCrumbAcc += dt;
          if (state.cutsceneCrumbAcc >= 0.22) {
            state.cutsceneCrumbAcc = 0;
            spawnBurst(-0.66, 0.68, -0.42, 0xfacc15);
          }

          camera.position.x = THREE.MathUtils.damp(camera.position.x, -0.05, 4, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, 1.52, 4, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, 1.55, 4, dt);
          _v.set(-0.72, 1.05, -1.25);
          camera.lookAt(_v);
        } else if (ct < 8.5) {
          // 4.0s - 8.5s: Angry Partner storms in, then stands scolding with grounded knees-bounce & bat waving!
          playerRig.setExpression('normal');
          chaserRig.setExpression('angry');
          chaserRig.root.visible = true;
          chaserRig.batGroup.visible = true;
          chaserRig.puffedCheeks.visible = true;
          chaserRig.angerMark.visible = true;
          chaserRig.angryBrows.visible = true;

          const enterP = Math.min(1, (ct - 4.0) / 0.85);
          const cx = THREE.MathUtils.lerp(2.7, 0.92, enterP);
          const cz = THREE.MathUtils.lerp(0.85, -0.82, enterP);
          chaserRig.root.position.set(cx, 0, cz);
          chaserRig.root.rotation.y = THREE.MathUtils.lerp(-1.1, -0.58, enterP);
          chaserRig.contactShadow.position.set(0, 0.015, 0);
          chaserRig.contactShadow.scale.set(1.0, 1.0, 0.85);

          if (enterP < 1) {
            // Storming in: alternating foot lift
            const cStep = ct * 16;
            const cSin = Math.sin(cStep);
            chaserRig.legL.position.set(-0.21, 0.22 + Math.max(0, cSin) * 0.14, cSin * 0.26);
            chaserRig.legL.rotation.set(-cSin * 0.45, 0, 0);
            chaserRig.legR.position.set(0.21, 0.22 + Math.max(0, -cSin) * 0.14, -cSin * 0.26);
            chaserRig.legR.rotation.set(cSin * 0.45, 0, 0);
            chaserRig.bodyGroup.position.y = Math.abs(cSin) * 0.06;
          } else {
            // Standing furiously scolding: feet stay grounded, body squashes/stretches gently 0.96 -> 1.04
            const scoldBounce = Math.sin(ct * 14) * 0.04;
            chaserRig.bodyGroup.scale.set(1.0 - scoldBounce * 0.5, 1.0 + scoldBounce, 1.0 - scoldBounce * 0.5);
            chaserRig.bodyGroup.position.y = Math.max(0, scoldBounce * 0.3);
            chaserRig.legL.position.set(-0.21, 0.22, 0);
            chaserRig.legR.position.set(0.21, 0.22, 0);
            chaserRig.legL.rotation.set(0, 0, 0);
            chaserRig.legR.rotation.set(0, 0, 0);
          }

          // Shake & wave the 3D baseball bat furiously while scolding!
          chaserRig.armR.rotation.x = -1.05 + Math.sin(ct * 18) * 0.52;
          chaserRig.armR.rotation.z = Math.sin(ct * 14) * 0.28;
          chaserRig.armL.rotation.x = -0.35 + Math.cos(ct * 15) * 0.24;
          chaserRig.headGroup.rotation.z = Math.sin(ct * 16) * 0.08;
          chaserRig.angerMark.rotation.z = Math.sin(ct * 14) * 0.25;
          chaserRig.angerMark.scale.setScalar(1.15 + Math.sin(ct * 12) * 0.16);

          // Guilty thief freezes trembling with feet grounded
          playerRig.root.position.set(-0.68, 0, -1.18);
          playerRig.root.rotation.y = THREE.MathUtils.damp(playerRig.root.rotation.y, 0.65, 8, dt);
          const tremble = Math.sin(ct * 24) * 0.02;
          playerRig.bodyGroup.scale.set(1.0 + tremble, 1.0 - tremble, 1.0 + tremble);
          playerRig.bodyGroup.position.y = 0;
          playerRig.legL.position.set(-0.21, 0.22, 0);
          playerRig.legR.position.set(0.21, 0.22, 0);
          playerRig.legL.rotation.set(0, 0, 0);
          playerRig.legR.rotation.set(0, 0, 0);
          playerRig.headGroup.rotation.set(0, Math.sin(ct * 18) * 0.05, Math.sin(ct * 24) * 0.04);
          playerRig.contactShadow.position.set(0, 0.015, 0);
          _v.set(-0.56, 0.49, -0.41);
          introStage.group.worldToLocal(_v);
          introStage.chocoBox.position.copy(_v);
          introStage.chocoBox.rotation.set(0.55, 0.22, 0.04);

          camera.position.x = THREE.MathUtils.damp(camera.position.x, 0.48, 4.5, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, 1.85, 4.5, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, 2.95, 4.5, dt);
          _v.set(-0.18, 1.08, -1.18);
          camera.lookAt(_v);
        } else {
          // 8.5s - 9.8s: Smooth Subway-Surfers Follow-Cam Swing into Live 3D Chase!
          playerRig.setExpression('normal');
          chaserRig.setExpression('angry');
          const p = Math.min(1, (ct - 8.5) / 1.3);
          const s = p * p * (3 - 2 * p);

          introStage.chocoBox.visible = false;
          introStage.bobaCup.visible = false;
          playerRig.crumbDots.visible = false;
          playerRig.headGroup.rotation.set(0, 0, 0);

          // Runner snaps to center lane & turns down -Z hallway with alternating foot lifts
          playerRig.root.position.set(
            THREE.MathUtils.lerp(-0.68, 0, s),
            0,
            THREE.MathUtils.lerp(-1.18, 0, s),
          );
          playerRig.root.rotation.y = THREE.MathUtils.lerp(0.65, Math.PI, s);
          const runP = ct * 20;
          const rSin = Math.sin(runP);
          playerRig.legL.position.set(-0.21, 0.22 + Math.max(0, rSin) * 0.14, rSin * 0.26);
          playerRig.legL.rotation.set(-rSin * 0.38, 0, 0);
          playerRig.legR.position.set(0.21, 0.22 + Math.max(0, -rSin) * 0.14, -rSin * 0.26);
          playerRig.legR.rotation.set(rSin * 0.38, 0, 0);
          playerRig.bodyGroup.position.y = Math.abs(rSin) * 0.06;
          playerRig.bodyGroup.rotation.z = Math.sin(runP) * 0.055;
          playerRig.armL.rotation.x = -rSin * 0.72;
          playerRig.armR.rotation.x = rSin * 0.72;
          playerRig.contactShadow.position.set(0, 0.015, 0);

          // Angry Chaser sprints right behind runner down the hallway!
          chaserRig.root.position.set(
            THREE.MathUtils.lerp(0.92, 0, s),
            0,
            THREE.MathUtils.lerp(-0.82, 2.2, s),
          );
          chaserRig.root.rotation.y = THREE.MathUtils.lerp(-0.58, Math.PI, s);
          const cRun = ct * 20 + 0.5;
          const crSin = Math.sin(cRun);
          chaserRig.legL.position.set(-0.21, 0.22 + Math.max(0, crSin) * 0.14, crSin * 0.26);
          chaserRig.legL.rotation.set(-crSin * 0.38, 0, 0);
          chaserRig.legR.position.set(0.21, 0.22 + Math.max(0, -crSin) * 0.14, -crSin * 0.26);
          chaserRig.legR.rotation.set(crSin * 0.38, 0, 0);
          chaserRig.bodyGroup.position.y = Math.abs(crSin) * 0.06;
          chaserRig.bodyGroup.rotation.z = Math.sin(cRun) * 0.055;
          chaserRig.armR.rotation.x = -0.65 + Math.sin(ct * 16) * 0.45;
          chaserRig.armR.rotation.z = 0;
          chaserRig.angerMark.visible = p < 0.7;
          chaserRig.contactShadow.position.set(0, 0.015, 0);

          // Slide intro fridge cleanly behind camera as chase begins
          introStage.group.position.z = -1.65 + p * 7.5;

          // Classic Subway Surfers cinematic follow-cam whip-around swing
          const swingArcX = Math.sin(s * Math.PI) * 1.35;
          camera.position.set(
            THREE.MathUtils.lerp(0.48, 0, s) + swingArcX,
            THREE.MathUtils.lerp(1.85, 3.65, s),
            THREE.MathUtils.lerp(2.95, 6.2, s),
          );
          _v.set(
            THREE.MathUtils.lerp(-0.18, 0, s),
            THREE.MathUtils.lerp(1.08, 1.35, s),
            THREE.MathUtils.lerp(-1.18, -7, s),
          );
          camera.lookAt(_v);

          if (ct >= CUTSCENE_TOTAL) {
            introStage.group.visible = false;
            chaserRig.puffedCheeks.visible = false;
            chaserRig.angerMark.visible = false;
            cur.onCutsceneComplete?.();
          }
        }
      } else if (cur.phase === 'PAUSED') {
        // Keep exact 3D frame, obstacles, characters, and timers frozen cleanly while paused
        state.runStartTime += dt * 1000;
      } else if (cur.phase === 'HAMMER_SAVE') {
        // Pause world & 15s room timer cleanly during the 3-second Hammer Smash prompt!
        state.runStartTime += dt * 1000;
        playerRig.setExpression('dizzy');
        chaserRig.setExpression('angry');
        playerRig.root.position.set(state.playerX, 0, state.bonkPlayerZ);
        playerRig.legL.position.set(-0.21, 0.22, 0);
        playerRig.legR.position.set(0.21, 0.22, 0);
        playerRig.legL.rotation.set(0, 0, 0);
        playerRig.legR.rotation.set(0, 0, 0);
        playerRig.contactShadow.position.set(0, 0.015, 0);
        playerRig.contactShadow.scale.set(1.0, 1.0, 0.85);
        (playerRig.contactShadow.material as THREE.MeshBasicMaterial).opacity = 0.35;
        if (state.hammerTargetObs) {
          state.hammerTargetObs.mesh.position.x =
            LANE_X[state.hammerTargetObs.lane] + Math.sin(t * 38) * 0.04;
        }
        camera.position.x = THREE.MathUtils.damp(camera.position.x, state.playerX, 8, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, 2.65, 8, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, state.bonkPlayerZ + 4.8, 8, dt);
        _v.set(state.playerX, 1.0, state.bonkPlayerZ - 1.2);
        camera.lookAt(_v);
      } else if (cur.phase === 'PLAYING') {
        playerRig.root.rotation.y = Math.PI;
        chaserRig.root.rotation.y = Math.PI;

        const currentScore = Math.floor(state.distance * 2.5) + state.bonusScore;
        let nextMilestoneIdx = state.milestoneIdx;
        for (let i = state.milestoneIdx + 1; i < SPEED_MILESTONES.length; i++) {
          if (currentScore >= SPEED_MILESTONES[i].score) {
            nextMilestoneIdx = i;
          }
        }
        if (nextMilestoneIdx > state.milestoneIdx) {
          state.milestoneIdx = nextMilestoneIdx;
          soundEngine.setMusicSpeed(nextMilestoneIdx + 1);
          soundEngine.playChime();
          cur.onTreatPopup(SPEED_MILESTONES[nextMilestoneIdx].label);
        }

        // Check Score-Based Track Pickup Spawn (every 8,000 - 10,000 score, alternating Hammer <-> Cart)
        if (currentScore >= state.nextTrackPickupScore) {
          state.pendingTrackPickup = state.nextTrackPickupKind;
          state.nextTrackPickupKind = state.nextTrackPickupKind === 'hammer' ? 'cart' : 'hammer';
          state.nextTrackPickupScore += 8000 + Math.floor(Math.random() * 2001);
        }

        // Queue Haunted Old Store Room at spaced-out milestones (10k, 50k, 80k, 100k, 150k, +50k...)
        if (currentScore >= state.nextSpookyScore) {
          while (currentScore >= state.nextSpookyScore) {
            state.spookyVisitIdx += 1;
            state.nextSpookyScore = getNextStoreRoomMilestone(state.spookyVisitIdx);
          }
          state.pendingStoreRoom = true;
        }

        // Queue 50k Downstairs Dark Basement (50,000, 100,000, 150,000...)
        if (currentScore >= state.nextBasementScore) {
          while (currentScore >= state.nextBasementScore) {
            state.nextBasementScore += 50000;
          }
          state.pendingBasement = true;
        }

        // Queue 30-Second Rooftop Jetpack at 12,000 score, then every +16,000 score (28k, 44k, 60k, 76k...)
        if (currentScore >= state.nextJetpackScore) {
          while (currentScore >= state.nextJetpackScore) {
            state.nextJetpackScore += 16000;
          }
          if (state.jetpackTimer <= 0 && !state.roofDropActive) {
            state.pendingJetpack = true;
          }
        }

        const isJetpackFlying = state.jetpackTimer > 0;
        const speed =
          BASE_SPEED *
          SPEED_MILESTONES[state.milestoneIdx].mult *
          (isJetpackFlying ? 1.18 : 1.0);
        state.speed = speed;
        state.distance += speed * dt;
        state.runCycle += dt * speed * 0.9;

        let roomIndex: number;
        if (isJetpackFlying || state.basementPhase !== 'none') {
          // Freeze indoor room & Store Room countdowns cleanly while soaring over roof or exploring Dark Basement!
          roomIndex =
            state.spookyTimer > 0
              ? STOREROOM_ZONE_INDEX
              : Math.floor(state.normalRoomElapsed / 15) % NORMAL_ROOM_COUNT;
        } else if (state.spookyTimer > 0) {
          state.spookyTimer -= dt;
          if (state.spookyTimer <= 0) {
            state.spookyTimer = 0;
            soundEngine.setMusicMode('normal');
            soundEngine.playChime();
            cur.onTreatPopup('🏠 Back to Cozy House!');
            roomIndex = Math.floor(state.normalRoomElapsed / 15) % NORMAL_ROOM_COUNT;
            segments.forEach((slot) => {
              if (slot.group.position.z < -45) {
                setSegmentZone(slot, roomIndex);
              }
            });
          } else {
            roomIndex = STOREROOM_ZONE_INDEX;
          }
        } else {
          const prevNormalCycle = Math.floor(state.normalRoomElapsed / 15);
          state.normalRoomElapsed += dt;
          state.runElapsedSeconds = state.normalRoomElapsed;
          const nextNormalCycle = Math.floor(state.normalRoomElapsed / 15);

          // Wait until the current 15-second normal room finishes (and stairs return to 1st floor) before Haunted Store Room!
          if (
            state.pendingStoreRoom &&
            state.upstairsPhase === 'none' &&
            state.basementPhase === 'none' &&
            !state.pendingBasement &&
            !state.activeBasementRamp &&
            nextNormalCycle > prevNormalCycle
          ) {
            state.pendingStoreRoom = false;
            state.spookyTimer = 15.0;
            roomIndex = STOREROOM_ZONE_INDEX;
            soundEngine.setMusicMode('spooky');
            soundEngine.playSpookyStinger();
            cur.onTreatPopup('🕷️ OLD STORE ROOM! (15s)');
            segments.forEach((slot) => {
              if (slot.group.position.z < -45) {
                setSegmentZone(slot, STOREROOM_ZONE_INDEX);
              }
            });
          } else {
            roomIndex = nextNormalCycle % NORMAL_ROOM_COUNT;
          }
        }

        // 50k Downstairs Dark Basement Stairs Trigger (30s Underground + 7s Glowing Aquarium)
        if (
          !isJetpackFlying &&
          !state.roofDropActive &&
          state.spookyTimer <= 0 &&
          !state.pendingStoreRoom &&
          state.upstairsPhase === 'none' &&
          !state.activeStairRamp
        ) {
          if (state.basementPhase === 'none' && state.pendingBasement && !state.activeBasementRamp) {
            state.pendingBasement = false;
            obstacles.forEach((o) => {
              if (o.z < -34) releaseObstacle(o);
            });
            obstacles = obstacles.filter((o) => o.z >= -34);
            const rampMesh = buildBasementStaircaseRampMesh('down_to_basement', zoneAssets);
            rampMesh.position.set(0, 0, -58);
            scene.add(rampMesh);
            state.activeBasementRamp = { mesh: rampMesh, z: -58, direction: 'down_to_basement' };
            state.basementPhase = 'descending';
            cur.onTreatPopup('⬇️ Basement Stairs Ahead! Going Down!');
          } else if (state.basementPhase === 'basement') {
            state.basementTimer -= dt;
            const basementElapsed = 30.0 - state.basementTimer;
            if (basementElapsed >= 10.0 && basementElapsed < 20.0 && !state.basementAquariumStarted) {
              state.basementAquariumStarted = true;
              soundEngine.playAquariumShimmer();
              cur.onTreatPopup('🐠 UNDERWATER GLASS TUNNEL! (10s)');
            }
            if (state.basementTimer <= 0 && !state.activeBasementRamp) {
              state.basementTimer = 0;
              obstacles.forEach((o) => {
                if (o.z < -34) releaseObstacle(o);
              });
              obstacles = obstacles.filter((o) => o.z >= -34);
              const rampMesh = buildBasementStaircaseRampMesh('up_from_basement', zoneAssets);
              rampMesh.position.set(0, 0, -58);
              scene.add(rampMesh);
              state.activeBasementRamp = { mesh: rampMesh, z: -58, direction: 'up_from_basement' };
              state.basementPhase = 'ascending';
              cur.onTreatPopup('⬆️ Heading Back Upstairs!');
            }
          }
        }

        // 2nd-Floor Stairs Climb Event (Earned Score Milestones: 18k, 45k, 75k, 110k, then every +40k)
        if (
          !isJetpackFlying &&
          !state.roofDropActive &&
          state.spookyTimer <= 0 &&
          !state.pendingStoreRoom &&
          state.basementPhase === 'none' &&
          !state.pendingBasement &&
          !state.activeBasementRamp
        ) {
          if (state.upstairsPhase === 'none') {
            if (currentScore >= state.nextUpstairsScore && !state.activeStairRamp) {
              state.upstairsVisitIdx += 1;
              state.nextUpstairsScore = getNextUpstairsMilestone(state.upstairsVisitIdx);
              obstacles.forEach((o) => {
                if (o.z < -34) releaseObstacle(o);
              });
              obstacles = obstacles.filter((o) => o.z >= -34);
              const rampMesh = buildStaircaseRampMesh('up', zoneAssets);
              rampMesh.position.set(0, 0, -58);
              scene.add(rampMesh);
              state.activeStairRamp = { mesh: rampMesh, z: -58, direction: 'up' };
              state.upstairsPhase = 'climbing';
              cur.onTreatPopup('🪜 Stairs Ahead! Going Upstairs!');
            }
          } else if (state.upstairsPhase === 'upstairs') {
            state.upstairsTimer -= dt;
            if (state.upstairsTimer <= 0 && !state.activeStairRamp) {
              state.upstairsTimer = 0;
              obstacles.forEach((o) => {
                if (o.z < -34) releaseObstacle(o);
              });
              obstacles = obstacles.filter((o) => o.z >= -34);
              const rampMesh = buildStaircaseRampMesh('down', zoneAssets);
              rampMesh.position.set(0, 0, -58);
              scene.add(rampMesh);
              state.activeStairRamp = { mesh: rampMesh, z: -58, direction: 'down' };
              state.upstairsPhase = 'descending';
              cur.onTreatPopup('🪜 Heading Back Downstairs!');
            }
          }
        }

        // Scroll 14-step Staircase Ramps (2nd-Floor +4.5 AND Underground Basement -4.5)
        let stairFloorY =
          state.upstairsPhase === 'upstairs'
            ? UPSTAIRS_Y
            : state.basementPhase === 'basement'
              ? BASEMENT_Y
              : 0;
        if (state.activeStairRamp) {
          const ramp = state.activeStairRamp;
          ramp.z += speed * dt;
          ramp.mesh.position.z = ramp.z;

          if (ramp.z >= -5.6 && ramp.z <= 5.6) {
            const prog = (ramp.z + 5.6) / 11.2;
            stairFloorY = ramp.direction === 'up' ? prog * UPSTAIRS_Y : (1 - prog) * UPSTAIRS_Y;
          } else if (ramp.z > 5.6) {
            stairFloorY = ramp.direction === 'up' ? UPSTAIRS_Y : 0;
            if (ramp.direction === 'up' && state.upstairsPhase === 'climbing') {
              state.upstairsPhase = 'upstairs';
              state.upstairsTimer = 20.0;
              cur.onUpstairsClimbed?.();
              soundEngine.playChime();
              cur.onTreatPopup('🏛️ 2ND FLOOR GALLERY! (20s)');
              cur.onStatsUpdate(getSnapshotStats());
            } else if (ramp.direction === 'down' && state.upstairsPhase === 'descending') {
              state.upstairsPhase = 'none';
              soundEngine.playChime();
              cur.onTreatPopup('⬇️ Back on 1st Floor!');
              cur.onStatsUpdate(getSnapshotStats());
            }
          } else {
            stairFloorY = ramp.direction === 'up' ? 0 : UPSTAIRS_Y;
          }

          if (ramp.z > 14) {
            scene.remove(ramp.mesh);
            disposeRampObject(ramp.mesh);
            state.activeStairRamp = null;
          }
        }
        if (state.activeBasementRamp) {
          const ramp = state.activeBasementRamp;
          ramp.z += speed * dt;
          ramp.mesh.position.z = ramp.z;

          if (ramp.z >= -5.6 && ramp.z <= 5.6) {
            const prog = (ramp.z + 5.6) / 11.2;
            stairFloorY =
              ramp.direction === 'down_to_basement'
                ? prog * BASEMENT_Y
                : BASEMENT_Y + prog * -BASEMENT_Y;
          } else if (ramp.z > 5.6) {
            stairFloorY = ramp.direction === 'down_to_basement' ? BASEMENT_Y : 0;
            if (ramp.direction === 'down_to_basement' && state.basementPhase === 'descending') {
              state.basementPhase = 'basement';
              state.basementTimer = 30.0;
              state.basementAquariumStarted = false;
              soundEngine.setMusicMode('basement');
              soundEngine.playChime();
              cur.onTreatPopup('🕯️ DARK BASEMENT (30s)');
              cur.onStatsUpdate(getSnapshotStats());
            } else if (ramp.direction === 'up_from_basement' && state.basementPhase === 'ascending') {
              state.basementPhase = 'none';
              state.basementAquariumStarted = false;
              soundEngine.setMusicMode('normal');
              soundEngine.playChime();
              cur.onTreatPopup('🏠 Back Upstairs!');
              cur.onStatsUpdate(getSnapshotStats());
            }
          } else {
            stairFloorY = ramp.direction === 'down_to_basement' ? 0 : BASEMENT_Y;
          }

          if (ramp.z > 18) {
            scene.remove(ramp.mesh);
            disposeRampObject(ramp.mesh);
            state.activeBasementRamp = null;
          }
        }

        // Scroll multi-zone corridor segments & toggle Rooftop Sky / 2nd-Floor Gallery / Dark Basement & 7s Aquarium
        const showRooftop = isJetpackFlying || state.roofDropActive;
        const isFullyUpstairs = !showRooftop && !state.activeStairRamp && state.upstairsPhase === 'upstairs';
        const isFullyBasement =
          !showRooftop && !state.activeBasementRamp && state.basementPhase === 'basement';
        const basementElapsedNow = state.basementPhase === 'basement' ? 30.0 - state.basementTimer : 0;
        const spawnAquariumAhead =
          state.basementPhase === 'basement' &&
          basementElapsedNow >= 9.2 &&
          basementElapsedNow < 20.8;
        let isAquariumAtPlayer = false;
        let footZone = state.activeZone;
        let closestDist = Infinity;
        segments.forEach((slot) => {
          slot.group.position.z += speed * dt;
          if (slot.group.position.z > SEGMENT_LEN) {
            slot.group.position.z -= NUM_SEGMENTS * SEGMENT_LEN;
            setSegmentZone(slot, roomIndex);
          }
          const activeZoneGroup = slot.zoneGroups[slot.zoneIdx];
          if (slot.zoneIdx === 6) {
            animateBathroomGroup(slot.zoneGroups[6], t);
          } else if (slot.zoneIdx === STOREROOM_ZONE_INDEX) {
            animateStoreRoomGroup(slot.zoneGroups[STOREROOM_ZONE_INDEX], t);
          }

          // Toggle 7-Second Glowing Aquarium vs Dark Basement clutter on segments down the tunnel
          const clutterWalls = slot.basementGroup.userData.clutterWallsGroup as THREE.Group | undefined;
          const aquaWalls = slot.basementGroup.userData.aquariumWallsGroup as THREE.Group | undefined;
          if (clutterWalls && aquaWalls) {
            if (state.basementPhase !== 'basement') {
              clutterWalls.visible = true;
              aquaWalls.visible = false;
            } else if (slot.group.position.z < -20) {
              aquaWalls.visible = spawnAquariumAhead;
              clutterWalls.visible = !spawnAquariumAhead;
            }
          }

          slot.roofGroup.visible = showRooftop;
          if (showRooftop) {
            animateRooftopGroup(slot.roofGroup, t);
            slot.upstairsGroup.visible = false;
            slot.basementGroup.visible = false;
            slot.floorMesh.visible = true;
            activeZoneGroup.visible = true;
            const ug = activeZoneGroup.userData.upperGroup as THREE.Group | undefined;
            if (ug) ug.visible = true;
          } else if (state.activeStairRamp) {
            const rampZ = state.activeStairRamp.z;
            const isUp = state.activeStairRamp.direction === 'up';
            const showUp = isUp
              ? slot.group.position.z <= rampZ - 15.2
              : slot.group.position.z >= rampZ + 15.2;
            slot.upstairsGroup.visible = showUp;
            slot.basementGroup.visible = false;
            if (showUp) animateUpstairsGalleryGroup(slot.upstairsGroup, t);
            slot.floorMesh.visible = true;
            activeZoneGroup.visible = true;
            const ug = activeZoneGroup.userData.upperGroup as THREE.Group | undefined;
            if (ug) {
              ug.visible = isUp
                ? slot.group.position.z > rampZ + 6.5
                : slot.group.position.z <= rampZ - 4.8;
            }
          } else if (state.activeBasementRamp) {
            const rampZ = state.activeBasementRamp.z;
            const isDown = state.activeBasementRamp.direction === 'down_to_basement';
            const showBase = isDown
              ? slot.group.position.z <= rampZ - 15.2
              : slot.group.position.z >= rampZ + 15.2;
            const hideFirstFloor = isDown
              ? slot.group.position.z <= rampZ + 15.2
              : slot.group.position.z >= rampZ - 15.2;
            slot.basementGroup.visible = showBase;
            slot.upstairsGroup.visible = false;
            if (showBase) animateBasementGroup(slot.basementGroup, t, false);
            slot.floorMesh.visible = !hideFirstFloor;
            activeZoneGroup.visible = !hideFirstFloor;
            const ug = activeZoneGroup.userData.upperGroup as THREE.Group | undefined;
            if (ug) ug.visible = !hideFirstFloor;
          } else if (isFullyBasement) {
            slot.basementGroup.visible = true;
            animateBasementGroup(slot.basementGroup, t, Boolean(aquaWalls?.visible));
            slot.upstairsGroup.visible = false;
            slot.floorMesh.visible = false;
            activeZoneGroup.visible = false;
            const ug = activeZoneGroup.userData.upperGroup as THREE.Group | undefined;
            if (ug) ug.visible = false;
          } else {
            slot.basementGroup.visible = false;
            slot.upstairsGroup.visible = isFullyUpstairs;
            if (isFullyUpstairs) animateUpstairsGalleryGroup(slot.upstairsGroup, t);
            slot.floorMesh.visible = !isFullyUpstairs;
            activeZoneGroup.visible = !isFullyUpstairs;
            const ug = activeZoneGroup.userData.upperGroup as THREE.Group | undefined;
            if (ug) ug.visible = !isFullyUpstairs;
          }
          const d = Math.abs(slot.group.position.z);
          if (d < 16 && slot.basementGroup.visible && aquaWalls?.visible) {
            isAquariumAtPlayer = true;
          }
          if (d < closestDist) {
            closestDist = d;
            footZone = slot.zoneIdx;
          }
        });

        state.activeZone = footZone;
        const inSkyAtmosphere = isJetpackFlying || (state.roofDropActive && state.playerY > 5.0);
        const inUpstairsGallery =
          !inSkyAtmosphere &&
          (state.upstairsPhase === 'upstairs' ||
            (state.activeStairRamp !== null && state.groundFloorY >= UPSTAIRS_Y * 0.45));
        const inDarkBasement =
          !inSkyAtmosphere &&
          !inUpstairsGallery &&
          (state.basementPhase === 'basement' ||
            (state.activeBasementRamp !== null && state.groundFloorY <= BASEMENT_Y * 0.35));
        const inAquariumLit =
          inDarkBasement &&
          (isAquariumAtPlayer || (basementElapsedNow >= 10.0 && basementElapsedNow < 20.0));
        const isSpookyDark =
          !inSkyAtmosphere &&
          !inUpstairsGallery &&
          !inDarkBasement &&
          (state.spookyTimer > 0 || footZone === STOREROOM_ZONE_INDEX);

        // Keep Mochi & Smochi softly self-illuminated (emissiveIntensity: 0.42) inside the Dark Basement!
        const darkFurGlow = inDarkBasement ? 0.42 : 0;
        playerRig.setDarkGlow(darkFurGlow);
        chaserRig.setDarkGlow(darkFurGlow);

        _bgTarget.setHex(
          inSkyAtmosphere
            ? 0x2589e6
            : inUpstairsGallery
              ? 0x60c5f8
              : inAquariumLit
                ? 0x052c44
                : inDarkBasement
                  ? 0x07090e
                  : ZONE_META[footZone].bgHex,
        );
        _fogTarget.setHex(
          inSkyAtmosphere
            ? 0x8be0ff
            : inUpstairsGallery
              ? 0xbae6fd
              : inAquariumLit
                ? 0x083b5c
                : inDarkBasement
                  ? 0x090b10
                  : ZONE_META[footZone].fogHex,
        );
        const envLerp = 1 - Math.exp(-4.2 * dt);
        (scene.background as THREE.Color).lerp(_bgTarget, envLerp);
        if (scene.fog) {
          const fog = scene.fog as THREE.Fog;
          fog.color.lerp(_fogTarget, envLerp);
          fog.near = THREE.MathUtils.damp(
            fog.near,
            inSkyAtmosphere
              ? 36
              : inUpstairsGallery
                ? 42
                : inAquariumLit
                  ? 22
                  : inDarkBasement
                    ? 13
                    : isSpookyDark
                      ? 14
                      : 30,
            3.8,
            dt,
          );
          fog.far = THREE.MathUtils.damp(
            fog.far,
            inSkyAtmosphere
              ? 92
              : inUpstairsGallery
                ? 96
                : inAquariumLit
                  ? 62
                  : inDarkBasement
                    ? 44
                    : isSpookyDark
                      ? 48
                      : 68,
            3.8,
            dt,
          );
        }

        // Smoothly switch lighting between Rooftop Sky, 2nd-Floor Gallery, Dark Basement / Aquarium, Store Room & House!
        _hemiSkyTarget.setHex(
          inSkyAtmosphere
            ? 0xe0f2fe
            : inUpstairsGallery
              ? 0xf0f9ff
              : inAquariumLit
                ? 0x38bdf8
                : inDarkBasement
                  ? 0x1e293b
                  : isSpookyDark
                    ? 0x2a2040
                    : 0xffffff,
        );
        _hemiGroundTarget.setHex(
          inSkyAtmosphere
            ? 0xf4a282
            : inUpstairsGallery
              ? 0x9b6b43
              : inAquariumLit
                ? 0x0369a1
                : inDarkBasement
                  ? 0x090b10
                  : isSpookyDark
                    ? 0x160f0c
                    : 0x725038,
        );
        _keyColorTarget.setHex(
          inSkyAtmosphere
            ? 0xfff8e1
            : inUpstairsGallery
              ? 0xfffaf0
              : inAquariumLit
                ? 0x7dd3fc
                : inDarkBasement
                  ? 0x94a3b8
                  : isSpookyDark
                    ? 0x9c8ec7
                    : 0xfff4dd,
        );
        _fanoosColorTarget.setHex(
          inAquariumLit ? 0x22d3ee : isSpookyDark || inDarkBasement ? 0xff9e00 : 0xffcf56,
        );
        hemi.color.lerp(_hemiSkyTarget, envLerp);
        hemi.groundColor.lerp(_hemiGroundTarget, envLerp);
        hemi.intensity = THREE.MathUtils.damp(
          hemi.intensity,
          inSkyAtmosphere
            ? 1.45
            : inUpstairsGallery
              ? 1.42
              : inAquariumLit
                ? 1.05
                : inDarkBasement
                  ? 0.24
                  : isSpookyDark
                    ? 0.28
                    : 1.25,
          4.2,
          dt,
        );
        keyLight.color.lerp(_keyColorTarget, envLerp);
        keyLight.intensity = THREE.MathUtils.damp(
          keyLight.intensity,
          inSkyAtmosphere
            ? 2.0
            : inUpstairsGallery
              ? 1.92
              : inAquariumLit
                ? 1.15
                : inDarkBasement
                  ? 0.42
                  : isSpookyDark
                    ? 0.54
                    : 1.75,
          4.2,
          dt,
        );
        fanoosLightNear.position.y = 4.9 + state.groundFloorY;
        fanoosLightFar.position.y = 4.9 + state.groundFloorY;
        fanoosLightNear.color.lerp(_fanoosColorTarget, envLerp);
        fanoosLightFar.color.lerp(_fanoosColorTarget, envLerp);
        const flickerA = inAquariumLit
          ? 24
          : isSpookyDark || inDarkBasement
            ? 13 + Math.sin(t * 17) * 2.1 + Math.sin(t * 31) * 1.2
            : 18;
        const flickerB = inAquariumLit
          ? 24
          : isSpookyDark || inDarkBasement
            ? 12.5 + Math.cos(t * 19) * 2.0 + Math.sin(t * 27) * 1.1
            : 18;
        fanoosLightNear.intensity = THREE.MathUtils.damp(fanoosLightNear.intensity, flickerA, 10, dt);
        fanoosLightFar.intensity = THREE.MathUtils.damp(fanoosLightFar.intensity, flickerB, 10, dt);
        charFillLight.position.set(state.playerX, 2.3 + state.playerY, 1.4);
        charFillLight.intensity = THREE.MathUtils.damp(
          charFillLight.intensity,
          isSpookyDark ? 3.8 : inDarkBasement ? 1.55 : 0.7,
          6,
          dt,
        );
        renderer.toneMappingExposure = THREE.MathUtils.damp(
          renderer.toneMappingExposure,
          inSkyAtmosphere
            ? 1.16
            : inUpstairsGallery
              ? 1.14
              : inAquariumLit
                ? 1.1
                : inDarkBasement
                  ? 0.9
                  : isSpookyDark
                    ? 0.88
                    : 1.12,
          4.2,
          dt,
        );

        // Lane snap damping + body lean
        const targetX = LANE_X[state.lane];
        const dx = targetX - state.playerX;
        state.playerX = THREE.MathUtils.damp(state.playerX, targetX, 16, dt);
        playerRig.bodyGroup.rotation.z = THREE.MathUtils.damp(
          playerRig.bodyGroup.rotation.z,
          -dx * 0.22,
          12,
          dt,
        );

        // Slide timer
        if (state.slideTimer > 0) state.slideTimer -= dt;

        // Invulnerability timer
        if (state.invulnTimer > 0) state.invulnTimer = Math.max(0, state.invulnTimer - dt);

        // Vertical Physics: 20s Superman Rooftop Jetpack Flight -> Roof Drop -> Indoor / 2nd-Floor Running
        if (state.jetpackTimer > 0) {
          state.jetpackTimer -= dt;
          const targetFlyY = 10.8 + Math.sin(t * 4.4) * 0.14;
          state.playerY = THREE.MathUtils.damp(state.playerY, targetFlyY, 6.2, dt);

          if (!state.burstUpDone && state.playerY >= 6.8) {
            state.burstUpDone = true;
            spawnRoofTileBurst(state.playerX, 7.1, -0.3);
          }

          // Continuous glowing horizontal rocket exhaust sparkles streaming backward
          state.jetpackTrailAcc += dt;
          if (state.jetpackTrailAcc >= 0.045) {
            state.jetpackTrailAcc = 0;
            spawnBurst(
              state.playerX + (Math.random() - 0.5) * 0.28,
              state.playerY + 0.72,
              0.95,
              Math.random() > 0.4 ? 0xfacc15 : 0xff7b00,
            );
          }

          if (state.jetpackTimer <= 0) {
            state.jetpackTimer = 0;
            state.roofDropActive = true;
            state.burstDownDone = false;
            state.playerVy = -13.5;
            state.invulnTimer = 2.6; // 100% invincible during landing!
            // Keep floor clear for a completely safe drop indoors
            obstacles.forEach((o) => {
              if (o.z > -26) releaseObstacle(o);
            });
            obstacles = obstacles.filter((o) => o.z <= -26);
            soundEngine.playRoofBreakLand();
            soundEngine.setMusicMode(state.spookyTimer > 0 ? 'spooky' : 'normal');
            cur.onTreatPopup('💥 Back Through the Roof!');
            cur.onStatsUpdate(getSnapshotStats());
          }
        } else if (state.roofDropActive) {
          state.playerVy -= 26 * dt;
          state.playerY += state.playerVy * dt;
          if (!state.burstDownDone && state.playerY <= 7.2) {
            state.burstDownDone = true;
            spawnRoofTileBurst(state.playerX, 7.05, 0);
          }
          if (state.playerY <= 0) {
            state.playerY = 0;
            state.playerVy = 0;
            state.roofDropActive = false;
            chaserRig.root.visible = true;
            spawnBurst(state.playerX, 0.5, 0, 0x38bdf8);
          }
        } else {
          // Staircase / 2nd-Floor Balcony + Ramp / Box Top Surface Support
          let floorSupport = stairFloorY;
          for (const obs of obstacles) {
            if (obs.category === 'ramp_box' && Math.abs(LANE_X[obs.lane] - state.playerX) < 0.85) {
              if (obs.z > -2.9 && obs.z < 2.6) {
                if (obs.z > 0.4) {
                  const rampFrac = Math.max(0, Math.min(1, (2.6 - obs.z) / 2.2));
                  floorSupport = Math.max(floorSupport, obs.baseY + rampFrac * 1.56);
                } else if (state.playerY >= obs.baseY + 1.2) {
                  floorSupport = Math.max(floorSupport, obs.baseY + 1.56);
                }
              }
            }
          }
          state.groundFloorY = floorSupport;

          // Grounded Gravity & Jump Physics (only airborne when player jumps or climbs ramp!)
          const prevPlayerY = state.playerY;
          state.playerVy -= 34 * dt;
          state.playerY += state.playerVy * dt;
          if (state.playerY <= state.groundFloorY) {
            if (prevPlayerY > state.groundFloorY + 0.12) {
              state.landSquashTimer = 0.16;
            }
            state.playerY = state.groundFloorY;
            state.playerVy = 0;
          }
        }

        // Treat munching & landing squash timers
        if (state.treatMunchTimer > 0) {
          state.treatMunchTimer -= dt;
          if (state.treatMunchTimer <= 0) {
            state.treatMunchTimer = 0;
            playerRig.setExpression('normal');
          }
        }
        if (state.landSquashTimer > 0) {
          state.landSquashTimer = Math.max(0, state.landSquashTimer - dt);
        }

        // Active Ride Vehicle Timer & Visual Rig (paused cleanly during rooftop jetpack flight!)
        if (!isJetpackFlying && !state.roofDropActive && state.activeRide !== null) {
          state.rideTimer -= dt;
          if (state.rideTimer <= 0) {
            state.activeRide = null;
            state.rideTimer = 0;
            spawnBurst(state.playerX, state.playerY + 0.8, 0, 0x38bdf8);
          }
        }

        const ridingCart = !isJetpackFlying && !state.roofDropActive && state.activeRide === 'cart';
        const ridingTrain = !isJetpackFlying && !state.roofDropActive && state.activeRide === 'train';
        const isRiding = ridingCart || ridingTrain;
        mountedCart.group.visible = ridingCart;
        mountedTrain.group.visible = ridingTrain;
        mountedJetpack.group.visible = isJetpackFlying;
        mountedJetpack.group.rotation.x = isJetpackFlying ? 0.08 : 0;
        if (isJetpackFlying) {
          mountedJetpack.flames.forEach((fl, fIdx) => {
            const pulse = 0.88 + Math.sin(t * 44 + fIdx) * 0.32;
            fl.scale.set(1, pulse, 1);
          });
        } else if (ridingCart) {
          mountedCart.wheels.forEach((w) => (w.rotation.x += dt * speed * 2.2));
        } else if (ridingTrain) {
          mountedTrain.wheels.forEach((w) => (w.rotation.x += dt * speed * 2.0));
        }

        // Player run / jump / slide / ride / Superman jetpack plush pose animation
        const sliding =
          !isRiding &&
          !isJetpackFlying &&
          !state.roofDropActive &&
          state.slideTimer > 0 &&
          state.playerY <= state.groundFloorY + 0.1;
        const jumping =
          !isRiding &&
          !isJetpackFlying &&
          !sliding &&
          state.playerY > state.groundFloorY + 0.12;
        const targetScaleY = sliding
          ? 0.56
          : isJetpackFlying
            ? 1.04
            : state.landSquashTimer > 0
              ? 0.82
              : jumping && state.playerVy > 3.5
                ? 1.14
                : 1.0 - Math.sin(state.runCycle * 2) * 0.03;
        const targetScaleXZ = sliding
          ? 1.18
          : isJetpackFlying
            ? 0.98
            : state.landSquashTimer > 0
              ? 1.15
              : jumping && state.playerVy > 3.5
                ? 0.9
                : 1.0;

        playerRig.bodyGroup.scale.y = THREE.MathUtils.damp(
          playerRig.bodyGroup.scale.y,
          targetScaleY,
          16,
          dt,
        );
        playerRig.bodyGroup.scale.x = THREE.MathUtils.damp(
          playerRig.bodyGroup.scale.x,
          targetScaleXZ,
          16,
          dt,
        );
        playerRig.bodyGroup.scale.z = THREE.MathUtils.damp(
          playerRig.bodyGroup.scale.z,
          targetScaleXZ,
          16,
          dt,
        );
        playerRig.bodyGroup.rotation.x = THREE.MathUtils.damp(
          playerRig.bodyGroup.rotation.x,
          isJetpackFlying ? Math.PI * 0.46 : 0,
          10,
          dt,
        );

        playerRig.bodyGroup.position.y = isJetpackFlying
          ? THREE.MathUtils.damp(playerRig.bodyGroup.position.y, 0.58, 10, dt)
          : isRiding
            ? (ridingTrain ? 0.34 : 0.28) + Math.sin(t * 14) * 0.025
            : sliding
              ? -0.1
              : jumping
                ? 0.05
                : Math.abs(Math.sin(state.runCycle)) * 0.075; // plushie bouncy stride!

        playerRig.bodyGroup.rotation.z =
          isRiding || sliding || jumping
            ? 0
            : isJetpackFlying
              ? -dx * 0.18
              : Math.sin(state.runCycle) * 0.075;
        playerRig.headGroup.rotation.z = isRiding || sliding || jumping || isJetpackFlying ? 0 : -Math.sin(state.runCycle) * 0.04;
        playerRig.headGroup.rotation.x = THREE.MathUtils.damp(
          playerRig.headGroup.rotation.x,
          isJetpackFlying ? -0.35 : 0,
          10,
          dt,
        );
        playerRig.earL.rotation.z = Math.sin(state.runCycle * 2) * 0.07;
        playerRig.earR.rotation.z = -Math.sin(state.runCycle * 2) * 0.07;
        playerRig.tailGroup.rotation.z = Math.sin(state.runCycle * 1.5) * (isJetpackFlying ? 0.32 : 0.24);
        playerRig.tailGroup.rotation.x = isJetpackFlying ? -0.25 + Math.cos(t * 14) * 0.08 : Math.cos(state.runCycle * 2) * 0.08;

        playerRig.legL.visible = !isRiding;
        playerRig.legR.visible = !isRiding;

        if (isJetpackFlying) {
          // Superman Horizontal Flight Pose: arms stretched forward ahead, legs extended straight back!
          playerRig.legL.position.set(-0.21, 0.2, -0.04);
          playerRig.legR.position.set(0.21, 0.2, -0.04);
          playerRig.legL.rotation.set(0.14 + Math.sin(t * 10) * 0.06, 0, 0);
          playerRig.legR.rotation.set(0.14 - Math.sin(t * 10) * 0.06, 0, 0);
          playerRig.armL.rotation.set(-Math.PI * 0.94 + Math.sin(t * 7) * 0.05, 0, 0.16);
          playerRig.armR.rotation.set(-Math.PI * 0.94 - Math.sin(t * 7) * 0.05, 0, -0.16);
        } else if (sliding) {
          playerRig.legL.position.set(-0.19, 0.1, 0.24);
          playerRig.legR.position.set(0.19, 0.1, 0.24);
          playerRig.legL.rotation.set(-1.05, 0, 0);
          playerRig.legR.rotation.set(-1.05, 0, 0);
          playerRig.armL.rotation.set(0.7, 0, 0.2);
          playerRig.armR.rotation.set(0.7, 0, -0.2);
        } else if (jumping) {
          playerRig.legL.position.set(-0.21, 0.26, -0.05);
          playerRig.legR.position.set(0.21, 0.26, -0.05);
          playerRig.legL.rotation.set(-0.22, 0, 0);
          playerRig.legR.rotation.set(-0.22, 0, 0);
          playerRig.armL.rotation.set(-0.8, 0, 0.35);
          playerRig.armR.rotation.set(-0.8, 0, -0.35);
        } else if (isRiding) {
          playerRig.legL.position.set(-0.21, 0.22, 0);
          playerRig.legR.position.set(0.21, 0.22, 0);
          playerRig.legL.rotation.set(0, 0, 0);
          playerRig.legR.rotation.set(0, 0, 0);
          playerRig.armL.rotation.set(-0.45, 0, 0);
          playerRig.armR.rotation.set(-0.45, 0, 0);
        } else {
          // Running / Chasing: Left and right feet animate in a crisp, alternating 180°-opposite cute pitter-patter running cycle
          const phi = state.runCycle;
          const sinPhi = Math.sin(phi);

          // Left foot swings forward & lifts up when sinPhi > 0
          playerRig.legL.position.x = -0.21;
          playerRig.legL.position.y = 0.22 + Math.max(0, sinPhi) * 0.14;
          playerRig.legL.position.z = sinPhi * 0.28;
          playerRig.legL.rotation.x = -sinPhi * 0.38;

          // Right foot swings forward & lifts up when sinPhi < 0 (180° opposite)
          playerRig.legR.position.x = 0.21;
          playerRig.legR.position.y = 0.22 + Math.max(0, -sinPhi) * 0.14;
          playerRig.legR.position.z = -sinPhi * 0.28;
          playerRig.legR.rotation.x = sinPhi * 0.38;

          playerRig.armL.rotation.x = -sinPhi * 0.72;
          playerRig.armR.rotation.x = sinPhi * 0.72;
          playerRig.armL.rotation.z = 0.12 + Math.abs(sinPhi) * 0.06;
          playerRig.armR.rotation.z = -0.12 - Math.abs(sinPhi) * 0.06;
        }

        playerRig.root.position.set(state.playerX, state.playerY, 0);

        // Ground contact shadow anchoring directly to the floor surface beneath player
        const playerFloorY = state.groundFloorY || 0;
        playerRig.contactShadow.position.y = -state.playerY + playerFloorY + 0.015;
        const jumpDist = Math.max(0, state.playerY - playerFloorY);
        const shadowScale = Math.max(0.35, 1.0 - jumpDist * 0.14);
        playerRig.contactShadow.scale.set(shadowScale, 1.0, shadowScale * 0.85);
        (playerRig.contactShadow.material as THREE.MeshBasicMaterial).opacity =
          Math.max(0.12, 0.35 - jumpDist * 0.05);

        // Chaser Chase Logic — medium spacing always visible cleanly behind runner (including 2nd-floor stairs!)
        chaserRig.root.visible = !isJetpackFlying && !state.roofDropActive;
        if (state.chaserAlertTimer > 0) {
          state.chaserAlertTimer -= dt;
          state.chaserDist = THREE.MathUtils.damp(state.chaserDist, 2.35, 5, dt);
        } else {
          state.chaserDist = THREE.MathUtils.damp(state.chaserDist, 3.45, 2.8, dt);
        }
        let chaserFloorY =
          state.upstairsPhase === 'upstairs'
            ? UPSTAIRS_Y
            : state.basementPhase === 'basement'
              ? BASEMENT_Y
              : 0;
        if (state.activeStairRamp) {
          const ramp = state.activeStairRamp;
          const chaserProg = Math.max(0, Math.min(1, (ramp.z - state.chaserDist + 5.6) / 11.2));
          chaserFloorY =
            ramp.direction === 'up' ? chaserProg * UPSTAIRS_Y : (1 - chaserProg) * UPSTAIRS_Y;
        } else if (state.activeBasementRamp) {
          const ramp = state.activeBasementRamp;
          const chaserProg = Math.max(0, Math.min(1, (ramp.z - state.chaserDist + 5.6) / 11.2));
          chaserFloorY =
            ramp.direction === 'down_to_basement'
              ? chaserProg * BASEMENT_Y
              : BASEMENT_Y + chaserProg * -BASEMENT_Y;
        }
        chaserRig.root.position.set(
          THREE.MathUtils.damp(chaserRig.root.position.x, state.playerX, 7, dt),
          THREE.MathUtils.damp(chaserRig.root.position.y, chaserFloorY, 18, dt),
          state.chaserDist,
        );

        // Chaser 180°-opposite plushie pitter-patter run cycle with ear & tail bounce!
        const cPhi = state.runCycle + 0.55;
        const cSin = Math.sin(cPhi);
        chaserRig.legL.position.x = -0.21;
        chaserRig.legL.position.y = 0.22 + Math.max(0, cSin) * 0.15;
        chaserRig.legL.position.z = cSin * 0.3;
        chaserRig.legL.rotation.x = -cSin * 0.4;

        chaserRig.legR.position.x = 0.21;
        chaserRig.legR.position.y = 0.22 + Math.max(0, -cSin) * 0.15;
        chaserRig.legR.position.z = -cSin * 0.3;
        chaserRig.legR.rotation.x = cSin * 0.4;

        chaserRig.bodyGroup.position.y = Math.abs(cSin) * 0.075;
        chaserRig.bodyGroup.rotation.z = Math.sin(cPhi) * 0.075;
        chaserRig.headGroup.rotation.z = -Math.sin(cPhi) * 0.04;
        chaserRig.earL.rotation.z = Math.sin(cPhi * 2) * 0.07;
        chaserRig.earR.rotation.z = -Math.sin(cPhi * 2) * 0.07;
        chaserRig.tailGroup.rotation.z = Math.sin(cPhi * 1.5) * 0.24;
        chaserRig.armL.rotation.x = -cSin * 0.75;
        chaserRig.armR.rotation.x = -0.6 + Math.sin(t * 10) * 0.45; // waving baseball bat!

        // Chaser contact shadow anchored directly on the floor
        chaserRig.contactShadow.position.set(0, 0.015, 0);
        chaserRig.contactShadow.scale.set(1.0, 1.0, 0.85);
        (chaserRig.contactShadow.material as THREE.MeshBasicMaterial).opacity = 0.35;

        // Spawn waves
        state.spawnAcc += dt * (speed / BASE_SPEED);
        if (state.spawnAcc >= 1.25) {
          state.spawnAcc = 0;
          spawnWave();
        }

        // Move & check Obstacles
        let crashed = false;
        let crashedObs: ActiveObstacle | null = null;
        for (const obs of obstacles) {
          obs.z += speed * dt;
          obs.mesh.position.z = obs.z;

          if (obs.hitChecked || state.invulnTimer > 0) continue;
          const relY = state.playerY - obs.baseY;
          const activeFloorRef =
            state.upstairsPhase === 'upstairs'
              ? UPSTAIRS_Y
              : state.basementPhase === 'basement'
                ? BASEMENT_Y
                : 0;
          if (Math.abs(state.playerY - obs.baseY) > 2.4 && obs.baseY !== activeFloorRef) {
            continue;
          }
          const xDist = Math.abs(LANE_X[obs.lane] - state.playerX);
          if (xDist < 0.78 && Math.abs(obs.z) < 0.72) {
            if (obs.category === 'low') {
              if (relY < 0.65) {
                obs.hitChecked = true;
                if (state.activeRide !== null || state.chaserAlertTimer > 0.2) {
                  crashed = true;
                  crashedObs = obs;
                } else {
                  // Stumble! Chaser surges close!
                  state.chaserAlertTimer = 5.0;
                  state.combo = 1;
                  soundEngine.playStumble();
                  cur.onTreatPopup('Whoa! Watch out! Chaser is right behind you! ⚾');
                }
              }
            } else if (obs.category === 'medium') {
              // Porcelain Bathtub: clear by switching lanes OR timing a crisp high jump!
              if (relY < 1.05) {
                obs.hitChecked = true;
                crashed = true;
                crashedObs = obs;
              }
            } else if (obs.category === 'high') {
              if (!sliding && relY < 1.9) {
                obs.hitChecked = true;
                crashed = true;
                crashedObs = obs;
              }
            } else if (obs.category === 'tall') {
              if (relY < 1.8) {
                obs.hitChecked = true;
                crashed = true;
                crashedObs = obs;
              }
            } else if (obs.category === 'ramp_box') {
              // Only crash if hitting the side/back squarely without climbing front ramp
              if (obs.z < 0.2 && relY < 1.1) {
                obs.hitChecked = true;
                crashed = true;
                crashedObs = obs;
              }
            }
          }
        }
        obstacles = obstacles.filter((o) => {
          if (o.z > 8) {
            releaseObstacle(o);
            return false;
          }
          return true;
        });

        // Move & Collect Yummy Treats (grounded scoring & crunch sound!)
        if (state.comboTimer > 0) {
          state.comboTimer -= dt;
          if (state.comboTimer <= 0) state.combo = 1;
        }

        for (const tr of treats) {
          tr.z += speed * dt;
          tr.mesh.rotation.y += dt * 3.5;
          if (!tr.collected) {
            tr.mesh.position.set(tr.x, tr.y + Math.sin(t * 4.2 + tr.z) * 0.11, tr.z);

            const dxT = Math.abs(tr.x - state.playerX);
            const dyT = Math.abs(tr.y - (state.playerY + 0.85));
            const dzT = Math.abs(tr.z);
            if (dxT < 0.9 && dyT < 1.2 && dzT < 0.95) {
              tr.collected = true;
              releaseTreat(tr);
              state.treatsEaten += 1;
              const fpEarned = getTreatFoodPoints(tr.kind);
              state.runFoodPoints += fpEarned;
              state.combo = Math.min(5, state.combo + 1);
              state.comboTimer = 2.6;
              const pts = 15 * state.combo;
              state.bonusScore += pts;

              if (tr.kind === 'juice') soundEngine.playSlurp(state.combo);
              else soundEngine.playEatCrunch(state.combo);

              state.treatMunchTimer = 0.75;
              playerRig.setExpression('munching');
              spawnBurst(tr.x, tr.y, 0, 0xffd166);
              cur.onFoodPointsEarned(fpEarned);
              cur.onTreatCollected?.(1);
              cur.onTreatPopup(`+${fpEarned} FP`);
            }
          }
        }
        treats = treats.filter((tr) => {
          if (!tr.collected && tr.z > 7) {
            releaseTreat(tr);
            return false;
          }
          return !tr.collected;
        });

        // Move & Collect Track Pickups (+1 Hammer, +1 Cart, or 20s Superman Jetpack!)
        for (const pu of powerups) {
          pu.z += speed * dt;
          pu.mesh.rotation.y += dt * 3.0;
          if (!pu.collected) {
            pu.mesh.position.set(pu.x, pu.y + Math.sin(t * 4.5 + pu.z) * 0.12, pu.z);
            const dxP = Math.abs(pu.x - state.playerX);
            const dyP = Math.abs(pu.y - (state.playerY + 0.85));
            const dzP = Math.abs(pu.z);
            if (dxP < 0.95 && dyP < 1.35 && dzP < 1.0) {
              pu.collected = true;
              releasePowerup(pu);
              if (pu.kind === 'jetpack') {
                state.jetpackTimer = 20.0;
                state.roofDropActive = false;
                state.burstUpDone = false;
                state.burstDownDone = false;
                state.jetpackTrailAcc = 0;
                state.invulnTimer = 1.5;
                state.slideTimer = 0;
                // Reset any active upstairs or basement floor state cleanly before blasting above the roof
                state.upstairsPhase = 'none';
                state.upstairsTimer = 0;
                state.basementPhase = 'none';
                state.basementTimer = 0;
                state.pendingBasement = false;
                state.basementAquariumStarted = false;
                state.groundFloorY = 0;
                if (state.activeStairRamp) {
                  scene.remove(state.activeStairRamp.mesh);
                  disposeRampObject(state.activeStairRamp.mesh);
                  state.activeStairRamp = null;
                }
                if (state.activeBasementRamp) {
                  scene.remove(state.activeBasementRamp.mesh);
                  disposeRampObject(state.activeBasementRamp.mesh);
                  state.activeBasementRamp = null;
                }
                playerRig.setDarkGlow(0);
                chaserRig.setDarkGlow(0);
                segments.forEach((sl) => {
                  sl.upstairsGroup.visible = false;
                  sl.basementGroup.visible = false;
                  sl.floorMesh.visible = true;
                  sl.zoneGroups[sl.zoneIdx].visible = true;
                  const ug = sl.zoneGroups[sl.zoneIdx].userData.upperGroup as THREE.Group | undefined;
                  if (ug) ug.visible = true;
                });
                // Clear indoor ground obstacles & ground treats cleanly before blasting above the roof
                obstacles.forEach((o) => releaseObstacle(o));
                obstacles = [];
                treats = treats.filter((tr) => {
                  if (tr.y < 6) {
                    releaseTreat(tr);
                    return false;
                  }
                  return true;
                });
                soundEngine.playJetpackLaunch();
                soundEngine.setMusicMode('sky');
                spawnBurst(pu.x, pu.y, 0, 0xfacc15);
                cur.onJetpackActivated?.();
                cur.onTreatPopup('🚀 SUPER JETPACK FLIGHT!');
              } else if (pu.kind === 'hammer') {
                cur.onInventoryPowerupCollected('hammer');
                soundEngine.playHammerPickup();
                spawnBurst(pu.x, pu.y, 0, 0xffd700);
                cur.onTreatPopup('🔨 +1 Golden Hammer Collected!');
              } else {
                cur.onInventoryPowerupCollected('cart');
                soundEngine.playChime();
                spawnBurst(pu.x, pu.y, 0, 0x38bdf8);
                cur.onTreatPopup('🛒 +1 Shopping Cart Collected!');
              }
              cur.onStatsUpdate(getSnapshotStats());
            }
          }
        }
        powerups = powerups.filter((pu) => {
          if (!pu.collected && pu.z > 7) {
            releasePowerup(pu);
            return false;
          }
          return !pu.collected;
        });

        // Behind-the-back Camera Follow (+4.5 smooth elevation on 2nd Floor Gallery & high flight above roof!)
        const highFlightCam = isJetpackFlying || state.roofDropActive;
        const jumpOffset = Math.max(0, state.playerY - state.groundFloorY);
        const camYTarget = highFlightCam
          ? state.playerY + 2.45
          : 3.55 + state.groundFloorY + jumpOffset * 0.72;
        const lookYTarget = highFlightCam
          ? state.playerY + 0.15
          : 1.35 + state.groundFloorY + jumpOffset * 0.72;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, state.playerX * 0.48, 8, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, camYTarget, 8, dt);
        camera.position.z = 6.2;
        _v.set(state.playerX * 0.3, lookYTarget, -7);
        camera.lookAt(_v);

        // Emit HUD stats at ~15Hz
        state.uiTickAcc += dt;
        if (state.uiTickAcc >= 0.065) {
          state.uiTickAcc = 0;
          cur.onStatsUpdate(getSnapshotStats());
        }

        if (crashed) {
          if (state.activeRide !== null && crashedObs) {
            // Ride Shield Protection! Smash the obstacle, jump safely out on foot, keep running!
            shatterBlockingObstacles(crashedObs);
            state.activeRide = null;
            state.rideTimer = 0;
            state.playerVy = 8.5;
            state.invulnTimer = 1.15;
            soundEngine.playShieldBreak();
            cur.onTreatPopup('🛡️ Ride Shield Saved You!');
            cur.onStatsUpdate(getSnapshotStats());
          } else if (cur.ownedHammers > 0 && crashedObs) {
            // Pause & Offer 3-Second Golden Hammer Smash Revive!
            const obsFrontOffset = crashedObs.kind === 'boxes_ramp' ? 3.2 : 1.5;
            const pushZ = Math.max(1.45, crashedObs.z + obsFrontOffset);
            state.bonkPlayerZ = pushZ;
            state.playerY = crashedObs.baseY;
            state.playerVy = 0;
            state.slideTimer = 0;
            state.hammerTargetObs = crashedObs;
            playerRig.root.position.set(state.playerX, crashedObs.baseY, pushZ);
            playerRig.bodyGroup.scale.set(1, 1, 1);
            soundEngine.playStumble();
            cur.onHammerSaveStart(getSnapshotStats());
          } else {
            // Immediately push player cleanly in front of the obstacle on the floor with wide open space (zero mesh clipping!)
            if (crashedObs) {
              crashedObs.z -= 2.6; // push obstacle forward out of the way
              crashedObs.mesh.position.z = crashedObs.z;
            }
            const pushZ = 2.4;
            state.bonkPlayerZ = pushZ;
            state.playerY = 0;
            state.playerVy = 0;
            state.groundFloorY = 0;
            state.slideTimer = 0;
            state.upstairsPhase = 'none';
            state.basementPhase = 'none';
            state.basementTimer = 0;
            if (state.activeStairRamp) {
              scene.remove(state.activeStairRamp.mesh);
              disposeRampObject(state.activeStairRamp.mesh);
              state.activeStairRamp = null;
            }
            if (state.activeBasementRamp) {
              scene.remove(state.activeBasementRamp.mesh);
              disposeRampObject(state.activeBasementRamp.mesh);
              state.activeBasementRamp = null;
            }
            playerRig.setDarkGlow(0);
            chaserRig.setDarkGlow(0);
            soundEngine.setMusicMode('normal');
            segments.forEach((sl) => {
              sl.upstairsGroup.visible = false;
              sl.basementGroup.visible = false;
              sl.floorMesh.visible = true;
              sl.zoneGroups[sl.zoneIdx].visible = true;
              const ug = sl.zoneGroups[sl.zoneIdx].userData.upperGroup as THREE.Group | undefined;
              if (ug) ug.visible = true;
            });
            playerRig.root.position.set(state.playerX, 0, pushZ);
            playerRig.bodyGroup.scale.set(1, 1, 1);

            soundEngine.playBatBonk();
            state.bonkAnimTime = 0;
            playerRig.setExpression('normal');
            chaserRig.setExpression('angry');
            playerRig.dizzyStars.visible = false;
            cur.onBonkCrash({ ...getSnapshotStats(), chaserClose: true });
          }
        }
      } else if (cur.phase === 'BONK_CRASH' || cur.phase === 'GAME_OVER') {
        mountedCart.group.visible = false;
        mountedTrain.group.visible = false;
        mountedJetpack.group.visible = false;
        playerRig.setDarkGlow(0);
        chaserRig.setDarkGlow(0);
        playerRig.bodyGroup.position.y = 0;
        playerRig.bodyGroup.rotation.x = 0;
        playerRig.headGroup.rotation.set(0, 0, 0);
        playerRig.legL.visible = true;
        playerRig.legR.visible = true;
        segments.forEach((sl) => {
          sl.upstairsGroup.visible = false;
          sl.basementGroup.visible = false;
          sl.floorMesh.visible = true;
          sl.zoneGroups[sl.zoneIdx].visible = true;
          const ug = sl.zoneGroups[sl.zoneIdx].userData.upperGroup as THREE.Group | undefined;
          if (ug) ug.visible = true;
        });

        // Clear all obstacles within 6 units so player stands 100% unobstructed in wide-open space
        obstacles.forEach((o) => {
          if (Math.abs(o.z - 1.2) < 6.0) {
            releaseObstacle(o);
          }
        });
        obstacles = obstacles.filter((o) => Math.abs(o.z - 1.2) >= 6.0);

        if (cur.phase === 'BONK_CRASH') {
          state.bonkAnimTime += dt;
        }
        const bt = state.bonkAnimTime;

        // Position runner and chaser facing each other in open floor space with grounded feet
        playerRig.root.position.set(0, 0, 1.2);
        playerRig.root.rotation.y = 0; // face camera
        playerRig.legL.position.set(-0.21, 0.22, 0);
        playerRig.legR.position.set(0.21, 0.22, 0);
        playerRig.legL.rotation.set(0, 0, 0);
        playerRig.legR.rotation.set(0, 0, 0);
        playerRig.contactShadow.position.set(0, 0.015, 0);
        playerRig.contactShadow.scale.set(1.0, 1.0, 0.85);
        (playerRig.contactShadow.material as THREE.MeshBasicMaterial).opacity = 0.35;

        chaserRig.root.visible = true;
        chaserRig.batGroup.visible = true;
        chaserRig.root.position.set(0.72, 0, 0.45);
        chaserRig.root.rotation.y = -0.45;
        chaserRig.legL.position.set(-0.21, 0.22, 0);
        chaserRig.legR.position.set(0.21, 0.22, 0);
        chaserRig.legL.rotation.set(0, 0, 0);
        chaserRig.legR.rotation.set(0, 0, 0);
        chaserRig.contactShadow.position.set(0, 0.015, 0);
        chaserRig.contactShadow.scale.set(1.0, 1.0, 0.85);
        (chaserRig.contactShadow.material as THREE.MeshBasicMaterial).opacity = 0.35;

        // Smooth handle-pivot baseball bat swing (0s - 0.35s wind up, 0.35s - 0.48s swing down onto head)
        if (bt < 0.35) {
          const windP = bt / 0.35;
          chaserRig.armR.rotation.x = THREE.MathUtils.lerp(-0.4, -2.1, windP);
          chaserRig.armR.rotation.z = THREE.MathUtils.lerp(0, 0.55, windP);
        } else if (bt < 0.48) {
          const swingP = (bt - 0.35) / 0.13;
          chaserRig.armR.rotation.x = THREE.MathUtils.lerp(-2.1, 0.45, swingP);
          chaserRig.armR.rotation.z = THREE.MathUtils.lerp(0.55, -0.15, swingP);
        } else {
          chaserRig.armR.rotation.x = 0.45;
        }

        // Squash-and-stretch & dizzy bump/eyes on player right at impact moment (bt >= 0.38)
        const isImpact = bt >= 0.38 && bt <= 0.65;
        playerRig.setExpression(bt >= 0.38 ? 'dizzy' : 'normal');
        chaserRig.setExpression('angry');
        playerRig.bodyGroup.scale.y = isImpact ? 0.78 : 1.0;
        playerRig.bodyGroup.scale.x = isImpact ? 1.22 : 1.0;
        playerRig.bodyGroup.scale.z = isImpact ? 1.22 : 1.0;

        // 4 Orbiting Golden Stars & 3D Blue Crying Tears after impact (bt >= 0.4s)
        playerRig.dizzyStars.visible = bt >= 0.4;
        playerRig.dizzyStars.position.set(0, 0.04, 0);
        playerRig.dizzyStars.rotation.y = t * 8.0;
        playerRig.dizzyStars.children.forEach((starMesh, sIdx) => {
          const starAngle = t * 7.0 + (sIdx * Math.PI * 2) / 4;
          starMesh.position.set(
            Math.cos(starAngle) * 0.48,
            0.62 + Math.sin(t * 12 + sIdx) * 0.08,
            Math.sin(starAngle) * 0.48,
          );
        });

        // Spawn 3D blue teardrop particles splashing out from eyes after impact
        if (bt >= 0.42 && Math.random() < 0.35) {
          spawnPooledSparkle(
            sharedTearGeo,
            0x38bdf8,
            (Math.random() > 0.5 ? 1 : -1) * 0.22,
            1.45,
            1.35,
            (Math.random() > 0.5 ? 1 : -1) * (1.5 + Math.random() * 2),
            2.2 + Math.random() * 2.5,
            -0.5 - Math.random() * 1.5,
            0.55,
          );
        }

        camera.position.set(0, 2.1, 4.6);
        _v.set(0.2, 1.1, 1.2);
        camera.lookAt(_v);
      }

      // Update sparkle & debris particles (pooled for zero-GC 60fps, frozen while paused)
      if (cur.phase !== 'PAUSED') {
        for (let i = sparkles.length - 1; i >= 0; i--) {
          const sp = sparkles[i];
          sp.mesh.position.x += sp.vx * dt;
          sp.mesh.position.y += sp.vy * dt;
          sp.mesh.position.z += sp.vz * dt;
          sp.life -= dt;
          if (sp.life <= 0) {
            scene.remove(sp.mesh);
            if (sparkleMeshPool.length < 48) {
              sparkleMeshPool.push(sp.mesh);
            }
            sparkles.splice(i, 1);
          }
        }
        for (let i = debris.length - 1; i >= 0; i--) {
          const db = debris[i];
          db.vy -= 18 * dt;
          db.mesh.position.x += db.vx * dt;
          db.mesh.position.y += db.vy * dt;
          db.mesh.position.z += db.vz * dt;
          db.mesh.rotation.x += db.rx * dt;
          db.mesh.rotation.y += db.ry * dt;
          db.life -= dt;
          if (db.life <= 0) {
            scene.remove(db.mesh);
            if (debrisMeshPool.length < 48) {
              debrisMeshPool.push(db.mesh);
            }
            debris.splice(i, 1);
          }
        }
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      window.removeEventListener('resize', handleResize);
      clearEntities();
      obstaclePool.forEach((arr) => arr.forEach((g) => disposeObject3D(g)));
      treatPool.forEach((arr) => arr.forEach((g) => disposeObject3D(g)));
      powerupPool.forEach((arr) => arr.forEach((g) => disposeObject3D(g)));
      sharedSparkleGeo.dispose();
      sharedCrumbGeo.dispose();
      sharedTearGeo.dispose();
      sharedDebrisGeo.dispose();
      sharedRoofTileGeo.dispose();
      basicMatCache.forEach((m) => m.dispose());
      stdMatCache.forEach((m) => m.dispose());
      disposeObject3D(scene);
      disposeZoneResources(floorMaterials, zoneAssets);
      container.removeEventListener('touchmove', preventTouchScroll);
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Touch Swipe Detection (Left / Right / Up / Down) with 25px threshold
  const touchOrigin = useRef<{ x: number; y: number } | null>(null);

  return (
    <div
      className="relative w-full h-full touch-none overscroll-none select-none"
      style={{ touchAction: 'none', overscrollBehavior: 'none', userSelect: 'none' }}
      onPointerDown={(e) => {
        touchOrigin.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerMove={(e) => {
        if (!touchOrigin.current || propsRef.current.phase !== 'PLAYING') return;
        const dx = e.clientX - touchOrigin.current.x;
        const dy = e.clientY - touchOrigin.current.y;
        const threshold = 25;
        if (Math.abs(dx) >= threshold || Math.abs(dy) >= threshold) {
          if (Math.abs(dx) > Math.abs(dy)) {
            inputRef.current.moveLane(dx > 0 ? 1 : -1);
          } else {
            if (dy < 0) inputRef.current.jump();
            else inputRef.current.slide();
          }
          touchOrigin.current = null;
        }
      }}
      onPointerUp={() => {
        touchOrigin.current = null;
      }}
      onPointerCancel={() => {
        touchOrigin.current = null;
      }}
    >
      <div
        ref={mountRef}
        className="w-full h-full touch-none overscroll-none select-none"
        style={{ touchAction: 'none', overscrollBehavior: 'none', userSelect: 'none' }}
      />
    </div>
  );
};
