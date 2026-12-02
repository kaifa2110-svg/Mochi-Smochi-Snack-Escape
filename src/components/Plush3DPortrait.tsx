import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CharacterId } from '../types';
import { applyLoadoutToPlushRig, createPlushRig, PlushRig } from '../utils/plushModels';

interface Plush3DPortraitProps {
  character: CharacterId;
  size?: number;
  mood?: 'happy' | 'angry' | 'dizzy';
  waving?: boolean;
  withBat?: boolean;
  outfitId?: string | null;
  hatId?: string | null;
  shoesId?: string | null;
  spin360?: boolean;
  className?: string;
}

interface PortraitEntry {
  canvas: HTMLCanvasElement;
  size: number;
  character: CharacterId;
  mood: 'happy' | 'angry' | 'dizzy';
  waving: boolean;
  withBat: boolean;
  outfitId?: string | null;
  hatId?: string | null;
  shoesId?: string | null;
  spin360: boolean;
  dragYaw: number;
  rig: PlushRig;
  scene: THREE.Scene;
  phaseOffset: number;
}

let sharedRenderer: THREE.WebGLRenderer | null = null;
let sharedEnvTex: THREE.Texture | null = null;
let sharedCamera: THREE.PerspectiveCamera | null = null;
let sharedIsSoftwareGl = false;
let sharedFrameId = 0;
let sharedContextLost = false;
const activeEntries = new Set<PortraitEntry>();
const startClockTime = performance.now();

function detectSoftwareGl(): boolean {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

function ensureSharedRenderer() {
  if (sharedRenderer) return;
  sharedIsSoftwareGl = detectSoftwareGl();

  const renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: !sharedIsSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.setClearColor(0x000000, 0);

  const pmrem = new THREE.PMREMGenerator(renderer);
  sharedEnvTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  sharedCamera = new THREE.PerspectiveCamera(34, 1, 0.1, 30);
  sharedCamera.position.set(0, 1.22, 4.45);
  sharedCamera.lookAt(0, 1.02, 0);

  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    sharedContextLost = true;
  });
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    sharedContextLost = false;
  });

  sharedRenderer = renderer;
}

function buildPortraitScene(entry: Omit<PortraitEntry, 'scene' | 'rig' | 'phaseOffset' | 'dragYaw'>): {
  scene: THREE.Scene;
  rig: PlushRig;
} {
  ensureSharedRenderer();
  const scene = new THREE.Scene();
  scene.environment = sharedEnvTex;

  // Soft 3-point warm plush toybox lighting
  const hemi = new THREE.HemisphereLight(0xfff9f2, 0x4b5563, 1.35);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff5e4, 1.85);
  keyLight.position.set(2.8, 4.2, 4.5);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xbae6fd, 0.95);
  rimLight.position.set(-3.2, 2.5, -2.5);
  scene.add(rimLight);

  const rig = createPlushRig(entry.character, entry.mood === 'angry');
  rig.contactShadow.visible = true;
  rig.contactShadow.position.set(0, 0.015, 0);
  (rig.contactShadow.material as THREE.MeshBasicMaterial).opacity = 0.28;
  rig.batGroup.visible = entry.withBat;
  rig.angerMark.visible = entry.mood === 'angry';
  rig.dizzyStars.visible = entry.mood === 'dizzy';
  rig.setExpression(entry.mood);
  applyLoadoutToPlushRig(rig, {
    outfitId: entry.outfitId ?? null,
    hatId: entry.hatId ?? null,
    shoesId: entry.shoesId ?? null,
  });

  scene.add(rig.root);
  return { scene, rig };
}

function afterDrawPortrait(cb: () => void) {
  if (!sharedRenderer) return;
  const gl = sharedRenderer.getContext() as WebGL2RenderingContext;
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  const poll = () => {
    if (activeEntries.size === 0) return;
    const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
    if (state === gl.UNSIGNALED) {
      sharedFrameId = window.setTimeout(poll, 5);
    } else {
      if (sync) gl.deleteSync(sync);
      sharedFrameId = window.setTimeout(cb, 80);
    }
  };
  sharedFrameId = window.setTimeout(poll, 5);
}

function renderAllPortraits() {
  if (activeEntries.size === 0 || !sharedRenderer || !sharedCamera) return;
  if (sharedContextLost) {
    sharedFrameId = requestAnimationFrame(renderAllPortraits);
    return;
  }

  const t = (performance.now() - startClockTime) / 1000;
  const dpr = sharedIsSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);

  activeEntries.forEach((entry) => {
    const px = Math.max(64, Math.round(entry.size * dpr));
    if (entry.canvas.width !== px || entry.canvas.height !== px) {
      entry.canvas.width = px;
      entry.canvas.height = px;
    }

    const rSize = sharedRenderer!.getSize(new THREE.Vector2());
    if (rSize.x !== px || rSize.y !== px) {
      sharedRenderer!.setPixelRatio(1);
      sharedRenderer!.setSize(px, px, false);
    }

    const rig = entry.rig;
    const pt = t + entry.phaseOffset;

    // Slight 3/4 turnaround normally, or smooth 360 turntable spin in Wardrobe Shop preview
    if (entry.spin360) {
      rig.root.rotation.y = pt * 0.95 + entry.dragYaw;
    } else {
      const baseYaw = entry.character === 'mochi' ? 0.32 : -0.34;
      rig.root.rotation.y = baseYaw + Math.sin(pt * 1.4) * 0.08;
    }

    if (entry.mood === 'dizzy') {
      const wobble = Math.sin(pt * 6.5);
      rig.bodyGroup.scale.set(1.03, 0.96, 1.03);
      rig.headGroup.rotation.z = wobble * 0.14;
      rig.headGroup.rotation.y = Math.cos(pt * 4.2) * 0.1;
      rig.armL.rotation.set(0.3, 0, 0.32);
      rig.armR.rotation.set(0.3, 0, -0.32);
      rig.dizzyStars.visible = true;
      rig.dizzyStars.position.set(0, 0.05, 0);
      rig.dizzyStars.rotation.y = t * 5.2;
      rig.dizzyStars.children.forEach((starMesh, sIdx) => {
        const starAngle = t * 4.6 + (sIdx * Math.PI * 2) / 4;
        starMesh.position.set(
          Math.cos(starAngle) * 0.46,
          0.62 + Math.sin(t * 8 + sIdx) * 0.06,
          Math.sin(starAngle) * 0.46,
        );
      });
    } else if (entry.mood === 'angry') {
      const bounce = Math.sin(pt * 8.5) * 0.04;
      rig.bodyGroup.scale.set(1 - bounce * 0.4, 1 + bounce, 1 - bounce * 0.4);
      rig.bodyGroup.position.y = Math.max(0, bounce * 0.35);
      rig.headGroup.rotation.z = Math.sin(pt * 10) * 0.06;
      rig.armL.rotation.set(-0.35, 0, 0.18);
      rig.armR.rotation.set(-0.85 + Math.sin(pt * 11) * 0.38, 0, -0.15);
      rig.angerMark.rotation.z = Math.sin(pt * 9) * 0.22;
      rig.angerMark.scale.setScalar(1.1 + Math.sin(pt * 10) * 0.12);
    } else {
      // Cheerful happy plush bounce & optional friendly wave
      const bounce = Math.sin(pt * 4.5) * 0.035;
      rig.bodyGroup.scale.set(1 - bounce * 0.4, 1 + bounce, 1 - bounce * 0.4);
      rig.bodyGroup.position.y = Math.max(0, bounce * 0.4);
      rig.headGroup.rotation.z = Math.sin(pt * 2.2) * 0.04;
      rig.earL.rotation.z = Math.sin(pt * 4.5) * 0.05;
      rig.earR.rotation.z = -Math.sin(pt * 4.5) * 0.05;
      rig.tailGroup.rotation.z = Math.sin(pt * 5.5) * 0.16;

      if (entry.waving) {
        if (entry.character === 'mochi') {
          rig.armR.rotation.set(-0.35, 0, -1.95 + Math.sin(pt * 6.5) * 0.32);
          rig.armL.rotation.set(Math.sin(pt * 3.5) * 0.12, 0, 0.12);
        } else {
          rig.armL.rotation.set(-0.65, 0.3, 0.35);
          rig.armR.rotation.set(-0.65, -0.3, -0.35);
        }
      } else {
        rig.armL.rotation.set(Math.sin(pt * 3.5) * 0.12, 0, 0.1);
        rig.armR.rotation.set(-Math.sin(pt * 3.5) * 0.12, 0, -0.1);
      }
    }

    sharedRenderer!.render(entry.scene, sharedCamera!);

    const ctx2d = entry.canvas.getContext('2d');
    if (ctx2d) {
      ctx2d.clearRect(0, 0, px, px);
      ctx2d.drawImage(sharedRenderer!.domElement, 0, 0, px, px);
    }
  });

  if (sharedIsSoftwareGl) {
    afterDrawPortrait(renderAllPortraits);
  } else {
    sharedFrameId = requestAnimationFrame(renderAllPortraits);
  }
}

function startPortraitLoop() {
  if (sharedFrameId) return;
  if (sharedIsSoftwareGl) {
    sharedFrameId = window.setTimeout(renderAllPortraits, 16);
  } else {
    sharedFrameId = requestAnimationFrame(renderAllPortraits);
  }
}

function stopPortraitLoopIfEmpty() {
  if (activeEntries.size > 0) return;
  if (sharedFrameId) {
    cancelAnimationFrame(sharedFrameId);
    clearTimeout(sharedFrameId);
    sharedFrameId = 0;
  }
}

export const Plush3DPortrait: React.FC<Plush3DPortraitProps> = ({
  character,
  size = 120,
  mood = 'happy',
  waving = false,
  withBat = false,
  outfitId = null,
  hatId = null,
  shoesId = null,
  spin360 = false,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const entryRef = useRef<PortraitEntry | null>(null);
  const draggingRef = useRef<{ active: boolean; lastX: number }>({ active: false, lastX: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const { scene, rig } = buildPortraitScene({
      canvas,
      size,
      character,
      mood,
      waving,
      withBat,
      outfitId,
      hatId,
      shoesId,
      spin360,
    });

    const entry: PortraitEntry = {
      canvas,
      size,
      character,
      mood,
      waving,
      withBat,
      outfitId,
      hatId,
      shoesId,
      spin360,
      dragYaw: 0,
      rig,
      scene,
      phaseOffset: character === 'smochi' ? 1.1 : 0,
    };

    entryRef.current = entry;
    activeEntries.add(entry);
    startPortraitLoop();

    return () => {
      entryRef.current = null;
      activeEntries.delete(entry);
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material.dispose();
          }
        }
      });
      stopPortraitLoopIfEmpty();
    };
    // outfitId/hatId/shoesId/spin360 update in place below without tearing down WebGL
  }, [character, size, mood, waving, withBat]);

  useEffect(() => {
    const entry = entryRef.current;
    if (!entry) return;
    entry.outfitId = outfitId;
    entry.hatId = hatId;
    entry.shoesId = shoesId;
    entry.spin360 = spin360;
    applyLoadoutToPlushRig(entry.rig, {
      outfitId: outfitId ?? null,
      hatId: hatId ?? null,
      shoesId: shoesId ?? null,
    });
  }, [outfitId, hatId, shoesId, spin360]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size }}
      onPointerDown={
        spin360
          ? (e) => {
              draggingRef.current = { active: true, lastX: e.clientX };
              e.currentTarget.setPointerCapture(e.pointerId);
            }
          : undefined
      }
      onPointerMove={
        spin360
          ? (e) => {
              if (!draggingRef.current.active || !entryRef.current) return;
              const dx = e.clientX - draggingRef.current.lastX;
              draggingRef.current.lastX = e.clientX;
              entryRef.current.dragYaw += dx * 0.015;
            }
          : undefined
      }
      onPointerUp={
        spin360
          ? () => {
              draggingRef.current.active = false;
            }
          : undefined
      }
      onPointerCancel={
        spin360
          ? () => {
              draggingRef.current.active = false;
            }
          : undefined
      }
      className={`select-none shrink-0 ${spin360 ? 'cursor-grab active:cursor-grabbing touch-none' : 'pointer-events-none'} ${className}`}
      role="img"
      aria-label={character === 'smochi' ? 'Smochi 3D Plush' : 'Mochi 3D Plush'}
    />
  );
};
