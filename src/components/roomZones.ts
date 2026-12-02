import * as THREE from 'three';

export interface ZoneMeta {
  id: 'passage' | 'kitchen' | 'bedroom' | 'garden' | 'living' | 'toyroom' | 'bathroom' | 'storeroom';
  label: string;
  emoji: string;
  bgHex: number;
  fogHex: number;
}

export const NORMAL_ROOM_COUNT = 7;
export const STOREROOM_ZONE_INDEX = 7;
export const UPSTAIRS_Y = 4.5;
export const BASEMENT_Y = -5.0;

export const ZONE_META: ZoneMeta[] = [
  { id: 'passage', label: 'Grand Passage', emoji: '🏛️', bgHex: 0x0b4f8a, fogHex: 0x1368ad },
  { id: 'kitchen', label: 'Cozy Kitchen', emoji: '🍳', bgHex: 0x7c2d12, fogHex: 0x9e3b18 },
  { id: 'bedroom', label: 'Dreamy Bedroom', emoji: '🛏️', bgHex: 0x24154e, fogHex: 0x351f6e },
  { id: 'garden', label: 'Lush Secret Garden', emoji: '🌿', bgHex: 0x38bdf8, fogHex: 0x7dd3fc },
  { id: 'living', label: 'Luxury Living Room', emoji: '🛋️', bgHex: 0x0b3b49, fogHex: 0x104c5c },
  { id: 'toyroom', label: 'Kids Toy Room', emoji: '🧸', bgHex: 0x0ea5e9, fogHex: 0x67e8f9 },
  { id: 'bathroom', label: 'Cozy Bathroom', emoji: '🛁', bgHex: 0x0e7490, fogHex: 0x22d3ee },
  { id: 'storeroom', label: 'Old Store Room', emoji: '🕷️', bgHex: 0x0d0a12, fogHex: 0x120d1a },
];

function createLaneWoodFloorTexture(
  planks: string[],
  seamColor: string,
  dividerColor: string,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const plankW = 64;
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = planks[i % planks.length];
    ctx.fillRect(i * plankW, 0, plankW, 512);
    ctx.fillStyle = 'rgba(255, 224, 178, 0.06)';
    ctx.fillRect(i * plankW + 10, 0, 6, 512);
    ctx.fillRect(i * plankW + 34, 0, 4, 512);
    ctx.fillStyle = 'rgba(15, 6, 2, 0.18)';
    ctx.fillRect(i * plankW + 22, 0, 5, 512);
  }

  ctx.strokeStyle = seamColor;
  ctx.lineWidth = 4;
  for (let x = 0; x <= 512; x += plankW) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let x = 0; x < 512; x += plankW) {
    const offset = (x / plankW) % 2 === 0 ? 0 : 64;
    for (let y = offset; y < 512; y += 128) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + plankW, y);
      ctx.stroke();
    }
  }

  const dividers = [84, 199, 313, 428];
  dividers.forEach((dx) => {
    ctx.fillStyle = dividerColor;
    ctx.fillRect(dx - 3, 0, 6, 512);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2);
  return tex;
}

function createCheckeredFloorTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const size = 64;
  for (let y = 0; y < 512; y += size) {
    for (let x = 0; x < 512; x += size) {
      const dark = ((x / size + y / size) % 2) === 0;
      // Crisp Dark Slate & Warm Cream Checkered Kitchen Tile
      ctx.fillStyle = dark ? '#283242' : '#F5EBDC';
      ctx.fillRect(x, y, size, size);
      ctx.strokeStyle = '#1B222D';
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, size, size);
    }
  }
  const dividers = [84, 199, 313, 428];
  dividers.forEach((dx) => {
    ctx.fillStyle = 'rgba(217, 93, 57, 0.55)';
    ctx.fillRect(dx - 3, 0, 6, 512);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2);
  return tex;
}

function createBedroomCarpetTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Outer Deep Plush Indigo Carpet
  ctx.fillStyle = '#1E1B4B';
  ctx.fillRect(0, 0, 512, 512);

  // Center Deep Burgundy Plush Carpet Runner across the running track
  ctx.fillStyle = '#5B1936';
  ctx.fillRect(82, 0, 348, 512);

  // Plush woven carpet texture stippling
  for (let y = 0; y < 512; y += 8) {
    for (let x = 0; x < 512; x += 8) {
      const insideRunner = x >= 82 && x < 430;
      const alt = ((x + y) / 8) % 2 === 0;
      ctx.fillStyle = insideRunner
        ? alt
          ? 'rgba(139, 38, 79, 0.28)'
          : 'rgba(46, 10, 26, 0.24)'
        : alt
          ? 'rgba(67, 56, 202, 0.22)'
          : 'rgba(15, 13, 46, 0.25)';
      ctx.fillRect(x, y, 6, 6);
    }
  }

  // Soft gold & lavender ornamental runner borders & lane stitches
  ctx.fillStyle = '#C084FC';
  ctx.fillRect(80, 0, 6, 512);
  ctx.fillRect(426, 0, 6, 512);
  ctx.fillStyle = 'rgba(255, 214, 130, 0.55)';
  ctx.fillRect(92, 0, 4, 512);
  ctx.fillRect(416, 0, 4, 512);

  [199, 313].forEach((dx) => {
    ctx.fillStyle = 'rgba(243, 213, 181, 0.45)';
    for (let y = 0; y < 512; y += 24) {
      ctx.fillRect(dx - 3, y, 6, 14);
    }
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2);
  return tex;
}

function createGardenPathTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Dark mortar base for center cobblestone path
  ctx.fillStyle = '#20252E';
  ctx.fillRect(0, 0, 512, 512);

  // Lush Green Grass borders on both left & right sides
  ctx.fillStyle = '#1E6F3A';
  ctx.fillRect(0, 0, 88, 512);
  ctx.fillRect(424, 0, 88, 512);

  for (let y = 0; y < 512; y += 16) {
    [14, 42, 68, 442, 468, 494].forEach((gx, idx) => {
      ctx.fillStyle = (idx + y / 16) % 2 === 0 ? '#2CA052' : '#185A2E';
      ctx.fillRect(gx - 5, y, 10, 12);
    });
    if ((y / 16) % 4 === 0) {
      ctx.fillStyle = '#FF758F';
      ctx.beginPath();
      ctx.arc(32, y + 8, 4, 0, Math.PI * 2);
      ctx.arc(478, y + 8, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Dark Cobblestone Path stones across the center lanes
  const stoneColors = ['#343B46', '#2B313B', '#404854', '#2F3640'];
  const rowH = 32;
  const colW = 48;
  for (let row = 0; row < 512 / rowH; row++) {
    const offset = row % 2 === 0 ? 0 : colW / 2;
    for (let x = 88 - offset; x < 424; x += colW) {
      const sx = Math.max(92, x + 3);
      const ex = Math.min(420, x + colW - 3);
      if (ex - sx < 10) continue;
      ctx.fillStyle = stoneColors[(row + Math.abs(Math.floor(x / colW))) % stoneColors.length];
      ctx.beginPath();
      ctx.roundRect(sx, row * rowH + 3, ex - sx, rowH - 6, 8);
      ctx.fill();
    }
  }

  // Soft grass-curb & lane divider strips
  ctx.fillStyle = '#38B05B';
  ctx.fillRect(84, 0, 8, 512);
  ctx.fillRect(420, 0, 8, 512);
  [199, 313].forEach((dx) => {
    ctx.fillStyle = 'rgba(255, 224, 130, 0.45)';
    ctx.fillRect(dx - 3, 0, 6, 512);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2);
  return tex;
}

function createStarryCeilingTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, '#090F2E');
  grad.addColorStop(0.5, '#121B4D');
  grad.addColorStop(1, '#090F2E');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Deterministic twinkling stars across midnight-blue ceiling
  for (let i = 0; i < 110; i++) {
    const sx = ((i * 137 + 41) % 496) + 8;
    const sy = ((i * 223 + 73) % 496) + 8;
    const big = i % 9 === 0;
    ctx.fillStyle = i % 4 === 0 ? '#FFE66D' : '#FFFFFF';
    ctx.beginPath();
    ctx.arc(sx, sy, big ? 3.5 : 1.7, 0, Math.PI * 2);
    ctx.fill();
    if (big) {
      ctx.fillRect(sx - 6, sy - 0.8, 12, 1.6);
      ctx.fillRect(sx - 0.8, sy - 6, 1.6, 12);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2);
  return tex;
}

function createKitchenTileWallTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#D95D39';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    for (let x = 0; x < 256; x += 32) {
      ctx.fillStyle = (x / 32 + y / 32) % 2 === 0 ? '#D95D39' : '#E07A5F';
      ctx.fillRect(x + 1, y + 1, 30, 30);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 2);
  return tex;
}

function createStoreRoomFloorTexture(): THREE.CanvasTexture {
  const tex = createLaneWoodFloorTexture(
    ['#1E1510', '#17100C', '#241913', '#19110D'],
    '#0B0705',
    'rgba(255, 158, 0, 0.25)',
  );
  return tex;
}

function createDarkCobwebCeilingTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0A080F';
  ctx.fillRect(0, 0, 512, 512);

  // Aged dark ceiling boards
  ctx.strokeStyle = '#181320';
  ctx.lineWidth = 4;
  for (let x = 0; x <= 512; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }

  // Dusty cobweb streaks draped near edges
  ctx.strokeStyle = 'rgba(225, 225, 238, 0.22)';
  ctx.lineWidth = 2;
  [0, 512].forEach((edgeX) => {
    for (let y = 32; y < 512; y += 128) {
      for (let r = 24; r <= 96; r += 22) {
        ctx.beginPath();
        ctx.arc(edgeX, y, r, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2);
  return tex;
}

function createCobwebTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(244, 244, 252, 0.88)';
  ctx.lineWidth = 2.4;
  const cx = 24;
  const cy = 24;
  const maxR = 222;
  const spokes = 8;

  for (let i = 0; i <= spokes; i++) {
    const a = (i / spokes) * (Math.PI * 0.5);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * maxR, cy + Math.sin(a) * maxR);
    ctx.stroke();
  }

  ctx.lineWidth = 1.8;
  [36, 68, 102, 138, 176, 212].forEach((r) => {
    ctx.beginPath();
    for (let i = 0; i <= spokes; i++) {
      const a = (i / spokes) * (Math.PI * 0.5);
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) {
        ctx.moveTo(px, py);
      } else {
        const prevA = ((i - 0.5) / spokes) * (Math.PI * 0.5);
        const sagR = r * 0.91;
        ctx.quadraticCurveTo(
          cx + Math.cos(prevA) * sagR,
          cy + Math.sin(prevA) * sagR,
          px,
          py,
        );
      }
    }
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWarmLampPoolTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255, 175, 45, 0.72)');
  grad.addColorStop(0.45, 'rgba(255, 138, 0, 0.28)');
  grad.addColorStop(1, 'rgba(255, 138, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPuzzleMatFloorTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const colors = ['#FDE047', '#67E8F9', '#6EE7B7', '#FDA4AF'];
  const size = 64;
  for (let y = 0; y < 512; y += size) {
    for (let x = 0; x < 512; x += size) {
      const col = colors[(x / size + y / size) % colors.length];
      ctx.fillStyle = col;
      ctx.fillRect(x, y, size, size);
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.16)';
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 1, y + 1, size - 2, size - 2);
      // Cute interlocking puzzle nub circle
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(x + size, y + size * 0.5, 10, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const dividers = [84, 199, 313, 428];
  dividers.forEach((dx) => {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.fillRect(dx - 3, 0, 6, 512);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2);
  return tex;
}

function createBathTileFloorTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const size = 64;
  for (let y = 0; y < 512; y += size) {
    for (let x = 0; x < 512; x += size) {
      const alt = (x / size + y / size) % 2 === 0;
      ctx.fillStyle = alt ? '#F0FDFA' : '#67E8F9';
      ctx.fillRect(x, y, size, size);
      ctx.strokeStyle = '#BAE6FD';
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, size, size);
    }
  }
  const dividers = [84, 199, 313, 428];
  dividers.forEach((dx) => {
    ctx.fillStyle = 'rgba(14, 116, 144, 0.45)';
    ctx.fillRect(dx - 3, 0, 6, 512);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2);
  return tex;
}

function createAquaWallTileTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#A5F3FC';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    for (let x = 0; x < 256; x += 32) {
      ctx.fillStyle = (x / 32 + y / 32) % 2 === 0 ? '#CCFBF1' : '#67E8F9';
      ctx.fillRect(x + 1, y + 1, 30, 30);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 2);
  return tex;
}

function createUpstairsFloorTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Polished Cream-Marble outer slabs
  ctx.fillStyle = '#F7F3EA';
  ctx.fillRect(0, 0, 512, 512);
  const marbleTiles = ['#FAF7F0', '#F2ECE0', '#FFFDF9', '#EFE7D6'];
  for (let y = 0; y < 512; y += 128) {
    for (let x = 0; x < 512; x += 128) {
      ctx.fillStyle = marbleTiles[((x / 128) + (y / 128)) % marbleTiles.length];
      ctx.fillRect(x + 2, y + 2, 124, 124);
      ctx.strokeStyle = 'rgba(180, 162, 130, 0.25)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, 126, 126);
    }
  }
  // Delicate golden-cream marble veining
  ctx.strokeStyle = 'rgba(202, 178, 134, 0.28)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 95, 0);
    ctx.bezierCurveTo(i * 95 + 25, 170, i * 95 - 25, 340, i * 95 + 10, 512);
    ctx.stroke();
  }

  // Wide Royal-Red Runner Carpet down the 3 running lanes
  ctx.fillStyle = '#991B1B';
  ctx.fillRect(64, 0, 384, 512);
  ctx.fillStyle = '#B91C1C';
  ctx.fillRect(88, 0, 336, 512);

  // Ornate Gold Trim Borders along runner carpet edges
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(66, 0, 10, 512);
  ctx.fillRect(436, 0, 10, 512);
  ctx.fillStyle = '#FEF08A';
  ctx.fillRect(82, 0, 4, 512);
  ctx.fillRect(426, 0, 4, 512);

  // Clean subtle golden dashed lane guides on the royal-red runner
  [199, 313].forEach((dx) => {
    ctx.fillStyle = 'rgba(254, 240, 138, 0.65)';
    for (let y = 0; y < 512; y += 28) {
      ctx.fillRect(dx - 3, y, 6, 16);
    }
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2);
  return tex;
}

function createBasementConcreteFloorTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#161922';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle concrete slab variations
  const size = 128;
  for (let y = 0; y < 512; y += size) {
    for (let x = 0; x < 512; x += size) {
      ctx.fillStyle = ((x / size + y / size) % 2 === 0) ? '#181C26' : '#141720';
      ctx.fillRect(x + 2, y + 2, size - 4, size - 4);
      ctx.strokeStyle = '#0B0D13';
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, size, size);
    }
  }

  // Subtle damp stone speckles & hairline cracks
  let seed = 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.22)';
    ctx.fillRect(rand() * 512, rand() * 512, 3 + rand() * 6, 3 + rand() * 6);
  }

  // Crisp subtle slate-cyan lane guides for dark visibility
  [84, 199, 313, 428].forEach((dx, idx) => {
    ctx.fillStyle = idx === 0 || idx === 3 ? 'rgba(56, 189, 248, 0.28)' : 'rgba(148, 163, 184, 0.28)';
    for (let y = 0; y < 512; y += 32) {
      ctx.fillRect(dx - 3, y, 6, 18);
    }
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2);
  return tex;
}

function createBasementStoneWallTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#090B10';
  ctx.fillRect(0, 0, 512, 512);

  const rowH = 64;
  const colW = 128;
  const tones = ['#0C0F16', '#10141E', '#0A0C12', '#131824'];
  for (let row = 0; row < 8; row++) {
    const offset = row % 2 === 0 ? 0 : 64;
    for (let col = -1; col < 5; col++) {
      ctx.fillStyle = tones[(row * 3 + col + 4) % tones.length];
      ctx.fillRect(col * colW + offset + 3, row * rowH + 3, colW - 6, rowH - 6);
      ctx.strokeStyle = '#040508';
      ctx.lineWidth = 4;
      ctx.strokeRect(col * colW + offset, row * rowH, colW, rowH);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  return tex;
}

export function createZoneFloorMaterials(maxAnisotropy: number): THREE.MeshStandardMaterial[] {
  const textures = [
    createLaneWoodFloorTexture(['#3B1F0E', '#4A2813', '#331A0B', '#422310'], '#221006', 'rgba(255, 218, 145, 0.48)'),
    createCheckeredFloorTexture(),
    createBedroomCarpetTexture(),
    createGardenPathTexture(),
    createLaneWoodFloorTexture(['#3D2210', '#4E2D16', '#331C0D', '#462713'], '#1F0F06', 'rgba(255, 215, 130, 0.45)'),
    createPuzzleMatFloorTexture(),
    createBathTileFloorTexture(),
    createStoreRoomFloorTexture(),
  ];

  return textures.map((tex, idx) => {
    tex.anisotropy = maxAnisotropy;
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: idx === 2 ? 0.92 : idx === 6 ? 0.16 : idx === 3 || idx === 7 ? 0.85 : idx === 5 ? 0.72 : idx === 4 ? 0.22 : 0.3,
      metalness: idx === 1 || idx === 6 ? 0.14 : idx === 4 ? 0.12 : 0.04,
    });
  });
}

function buildFanoosLamp(): THREE.Group {
  const g = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe9b44c,
    metalness: 0.72,
    roughness: 0.24,
  });
  const glowGlassMat = new THREE.MeshStandardMaterial({
    color: 0xfff3b0,
    emissive: 0xffc83d,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });

  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.1, 12), goldMat);
  plate.position.set(0, -0.05, 0);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.72, 8), goldMat);
  rod.position.set(0, -0.44, 0);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.024, 8, 14), goldMat);
  ring.position.set(0, -0.82, 0);
  const crown = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.36, 6), goldMat);
  crown.position.set(0, -1.04, 0);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.21, 0.56, 6), glowGlassMat);
  glass.position.set(0, -1.48, 0);

  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.6, 6), goldMat);
    rib.position.set(Math.cos(a) * 0.27, -1.48, Math.sin(a) * 0.27);
    g.add(rib);
  }

  const baseCup = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.26, 6), goldMat);
  baseCup.rotation.x = Math.PI;
  baseCup.position.set(0, -1.87, 0);
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), goldMat);
  finial.position.set(0, -2.04, 0);

  g.add(plate, rod, ring, crown, glass, baseCup, finial);
  return g;
}

export function createZoneSharedAssets() {
  const kitchenTileTex = createKitchenTileWallTexture();
  const starryCeilTex = createStarryCeilingTexture();
  const darkCobwebCeilTex = createDarkCobwebCeilingTexture();
  const cobwebTex = createCobwebTexture();
  const lampPoolTex = createWarmLampPoolTexture();
  const aquaWallTileTex = createAquaWallTileTexture();
  const upstairsFloorTex = createUpstairsFloorTexture();
  const basementFloorTex = createBasementConcreteFloorTexture();
  const basementStoneTex = createBasementStoneWallTexture();

  const whiteTrimMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.38 });
  const creamTrimMat = new THREE.MeshStandardMaterial({ color: 0xfff3e0, roughness: 0.42 });
  const ivoryCeilMat = new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.4 });
  const walnutMat = new THREE.MeshStandardMaterial({ color: 0x3b1f0e, roughness: 0.45 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xe9b44c, metalness: 0.72, roughness: 0.24 });
  const copperMat = new THREE.MeshStandardMaterial({ color: 0xc86d44, metalness: 0.68, roughness: 0.28 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.18 });
  const warmGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff3b0,
    emissive: 0xffb703,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });

  // Zone 0: Passage
  const passageWallMat = new THREE.MeshStandardMaterial({ color: 0x1d8fe1, roughness: 0.55 });
  const passageAccentMat = new THREE.MeshStandardMaterial({ color: 0x0077b6, roughness: 0.55 });
  const passageWinSkyMat = new THREE.MeshBasicMaterial({ color: 0x72ddf7 });

  // Zone 1: Kitchen
  const kitchenWallMat = new THREE.MeshStandardMaterial({ map: kitchenTileTex, roughness: 0.5 });
  const mustardMat = new THREE.MeshStandardMaterial({ color: 0xc98a1a, roughness: 0.5 });

  // Zone 2: Bedroom
  const indigoWallMat = new THREE.MeshStandardMaterial({ color: 0x4a1d6b, roughness: 0.65 });
  const plumMat = new THREE.MeshStandardMaterial({ color: 0x6b2d8a, roughness: 0.6 });
  const bedroomCeilMat = new THREE.MeshStandardMaterial({
    map: starryCeilTex,
    emissiveMap: starryCeilTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.55,
    roughness: 0.7,
  });
  const curtainMat = new THREE.MeshStandardMaterial({ color: 0x9d4edd, roughness: 0.75 });

  // Zone 3: Secret Garden
  const hedgeDarkMat = new THREE.MeshStandardMaterial({ color: 0x1b4332, roughness: 0.85 });
  const hedgeMidMat = new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.8 });
  const roseRedMat = new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.5 });
  const rosePinkMat = new THREE.MeshStandardMaterial({ color: 0xff758f, roughness: 0.5 });
  const twilightSkyMat = new THREE.MeshBasicMaterial({ color: 0x1d4ed8 });
  const cloudWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  // Zone 4: Living Room
  const emeraldTealMat = new THREE.MeshStandardMaterial({ color: 0x0f4c5c, roughness: 0.55 });
  const burgundyMat = new THREE.MeshStandardMaterial({ color: 0x6a040f, roughness: 0.55 });
  const oakMat = new THREE.MeshStandardMaterial({ color: 0x4a2813, roughness: 0.45 });

  // Zone 5: Kids Toy Room
  const toyWallYellowMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.55 });
  const toyWallMintMat = new THREE.MeshStandardMaterial({ color: 0x6ee7b7, roughness: 0.55 });

  // Zone 6: Cozy Bathroom
  const bathWallMat = new THREE.MeshStandardMaterial({ map: aquaWallTileTex, roughness: 0.25, metalness: 0.08 });
  const bathPorcelainMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.16, metalness: 0.05 });
  const mirrorMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, metalness: 0.92, roughness: 0.08 });
  const duckMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 });
  const soapBubbleMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    roughness: 0.08,
    metalness: 0.05,
    transparent: true,
    opacity: 0.62,
  });

  // Upstairs Gallery & Stairs materials
  const upstairsFloorMat = new THREE.MeshStandardMaterial({
    map: upstairsFloorTex,
    roughness: 0.28,
    metalness: 0.08,
  });
  const stairOakMat = new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.38 });
  const upstairsMarbleWallMat = new THREE.MeshStandardMaterial({
    color: 0xfaf6ee,
    roughness: 0.28,
    metalness: 0.05,
  });
  const upstairsGoldWoodMat = new THREE.MeshStandardMaterial({
    color: 0xc28135,
    roughness: 0.36,
    metalness: 0.1,
  });
  const upstairsGlassMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.22,
    roughness: 0.08,
    metalness: 0.14,
    depthWrite: false,
  });
  const upstairsSkyBackdropMat = new THREE.MeshBasicMaterial({ color: 0x60c5f8 });
  const upstairsSkylightMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0xbae6fd,
    emissiveIntensity: 1.05,
    roughness: 0.18,
  });
  const upstairsPendantGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xfde047,
    emissiveIntensity: 1.35,
    roughness: 0.15,
  });

  // Zone 7: Haunted Old Store Room
  const storeWallMat = new THREE.MeshStandardMaterial({ color: 0x0d0a12, roughness: 0.92 });
  const storeTrimMat = new THREE.MeshStandardMaterial({ color: 0x1e1510, roughness: 0.88 });
  const storeCeilMat = new THREE.MeshStandardMaterial({
    map: darkCobwebCeilTex,
    roughness: 0.95,
  });
  const agedCrateMat = new THREE.MeshStandardMaterial({ color: 0x4a311e, roughness: 0.82 });
  const agedCrateDarkMat = new THREE.MeshStandardMaterial({ color: 0x2b1b10, roughness: 0.86 });
  const rustIronMat = new THREE.MeshStandardMaterial({ color: 0x2c2420, metalness: 0.65, roughness: 0.55 });
  const cobwebMat = new THREE.MeshBasicMaterial({
    map: cobwebTex,
    transparent: true,
    opacity: 0.8,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const spiderBodyMat = new THREE.MeshStandardMaterial({ color: 0x08070b, roughness: 0.35 });
  const spiderEyeMat = new THREE.MeshBasicMaterial({ color: 0xff2a3c });
  const oilLampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffc966,
    emissive: 0xff9e00,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  const lampPoolMat = new THREE.MeshBasicMaterial({
    map: lampPoolTex,
    transparent: true,
    opacity: 0.75,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  // Rooftop Sky-Flight materials
  const terracottaTileMat = new THREE.MeshStandardMaterial({ color: 0xe07a5f, roughness: 0.62 });
  const pastelPeachTileMat = new THREE.MeshStandardMaterial({ color: 0xf4a282, roughness: 0.6 });
  const roofTrimMat = new THREE.MeshStandardMaterial({ color: 0xfff3e0, roughness: 0.45 });
  const chimneyBrickMat = new THREE.MeshStandardMaterial({ color: 0xb5483a, roughness: 0.75 });
  const skylineWinMat = new THREE.MeshBasicMaterial({ color: 0xffe066 });
  const treeCanopyMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.78 });
  const treeCanopyDarkMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.8 });
  const blossomCanopyMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.72 });

  // Underground Dark Basement & 7s Glowing Aquarium materials
  const basementFloorMat = new THREE.MeshStandardMaterial({
    map: basementFloorTex,
    roughness: 0.72,
    metalness: 0.08,
  });
  const basementWallMat = new THREE.MeshStandardMaterial({
    map: basementStoneTex,
    roughness: 0.92,
  });
  const basementCeilMat = new THREE.MeshStandardMaterial({ color: 0x090b10, roughness: 0.95 });
  const basementPipeMat = new THREE.MeshStandardMaterial({
    color: 0x3b4252,
    metalness: 0.65,
    roughness: 0.42,
  });
  const basementBulbGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xffb703,
    emissiveIntensity: 1.9,
    roughness: 0.2,
  });
  const basementTrunkMat = new THREE.MeshStandardMaterial({ color: 0x3f2718, roughness: 0.8 });
  const basementClockDialMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.35,
    roughness: 0.4,
  });
  const aquariumGlassMat = new THREE.MeshStandardMaterial({
    color: 0xa5f3fc,
    transparent: true,
    opacity: 0.2,
    roughness: 0.08,
    metalness: 0.14,
    depthWrite: false,
  });
  const aquariumWaterBackMat = new THREE.MeshStandardMaterial({
    color: 0x0369a1,
    emissive: 0x0284c7,
    emissiveIntensity: 0.92,
    roughness: 0.22,
  });
  const aquariumLedTrimMat = new THREE.MeshStandardMaterial({
    color: 0x67e8f9,
    emissive: 0x22d3ee,
    emissiveIntensity: 1.8,
    roughness: 0.15,
  });
  const aquariumSandMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.3,
    roughness: 0.75,
  });
  const aquariumKelpMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x059669,
    emissiveIntensity: 0.5,
    roughness: 0.55,
  });
  const aquariumCoralPinkMat = new THREE.MeshStandardMaterial({
    color: 0xf472b6,
    emissive: 0xdb2777,
    emissiveIntensity: 0.55,
    roughness: 0.45,
  });
  const aquariumCoralOrangeMat = new THREE.MeshStandardMaterial({
    color: 0xfb923c,
    emissive: 0xea580c,
    emissiveIntensity: 0.55,
    roughness: 0.45,
  });
  const aquariumBubbleMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0x67e8f9,
    emissiveIntensity: 0.95,
    transparent: true,
    opacity: 0.78,
    roughness: 0.1,
  });
  const aquariumJellyCyanMat = new THREE.MeshStandardMaterial({
    color: 0x67e8f9,
    emissive: 0x22d3ee,
    emissiveIntensity: 1.45,
    transparent: true,
    opacity: 0.85,
    roughness: 0.18,
  });
  const aquariumJellyMagentaMat = new THREE.MeshStandardMaterial({
    color: 0xf0abfc,
    emissive: 0xe879f9,
    emissiveIntensity: 1.45,
    transparent: true,
    opacity: 0.85,
    roughness: 0.18,
  });
  const aquariumFishOrangeMat = new THREE.MeshStandardMaterial({
    color: 0xff7b00,
    emissive: 0xff6b00,
    emissiveIntensity: 0.65,
    roughness: 0.28,
  });
  const aquariumFishBlueMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.65,
    roughness: 0.28,
  });
  const aquariumFishGoldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xeab308,
    emissiveIntensity: 0.65,
    roughness: 0.28,
  });

  return {
    whiteTrimMat,
    creamTrimMat,
    ivoryCeilMat,
    walnutMat,
    brassMat,
    copperMat,
    chromeMat,
    warmGlowMat,
    passageWallMat,
    passageAccentMat,
    passageWinSkyMat,
    kitchenWallMat,
    mustardMat,
    indigoWallMat,
    plumMat,
    bedroomCeilMat,
    curtainMat,
    hedgeDarkMat,
    hedgeMidMat,
    roseRedMat,
    rosePinkMat,
    twilightSkyMat,
    cloudWhiteMat,
    emeraldTealMat,
    burgundyMat,
    oakMat,
    toyWallYellowMat,
    toyWallMintMat,
    bathWallMat,
    bathPorcelainMat,
    mirrorMat,
    duckMat,
    soapBubbleMat,
    upstairsFloorMat,
    stairOakMat,
    upstairsMarbleWallMat,
    upstairsGoldWoodMat,
    upstairsGlassMat,
    upstairsSkyBackdropMat,
    upstairsSkylightMat,
    upstairsPendantGlowMat,
    storeWallMat,
    storeTrimMat,
    storeCeilMat,
    agedCrateMat,
    agedCrateDarkMat,
    rustIronMat,
    cobwebMat,
    spiderBodyMat,
    spiderEyeMat,
    oilLampGlowMat,
    lampPoolMat,
    terracottaTileMat,
    pastelPeachTileMat,
    roofTrimMat,
    chimneyBrickMat,
    skylineWinMat,
    treeCanopyMat,
    treeCanopyDarkMat,
    blossomCanopyMat,
    basementFloorMat,
    basementWallMat,
    basementCeilMat,
    basementPipeMat,
    basementBulbGlowMat,
    basementTrunkMat,
    basementClockDialMat,
    aquariumGlassMat,
    aquariumWaterBackMat,
    aquariumLedTrimMat,
    aquariumSandMat,
    aquariumKelpMat,
    aquariumCoralPinkMat,
    aquariumCoralOrangeMat,
    aquariumBubbleMat,
    aquariumJellyCyanMat,
    aquariumJellyMagentaMat,
    aquariumFishOrangeMat,
    aquariumFishBlueMat,
    aquariumFishGoldMat,
  };
}

export type ZoneSharedAssets = ReturnType<typeof createZoneSharedAssets>;

export function disposeZoneResources(
  floorMaterials: THREE.MeshStandardMaterial[],
  assets: ZoneSharedAssets,
): void {
  floorMaterials.forEach((mat) => {
    mat.map?.dispose();
    mat.dispose();
  });
  Object.values(assets).forEach((val) => {
    if (val instanceof THREE.Material) {
      const m = val as THREE.MeshStandardMaterial;
      m.map?.dispose();
      m.emissiveMap?.dispose();
      m.dispose();
    }
  });
}

export function buildSegmentZoneGroups(
  segIdx: number,
  segLen: number,
  assets: ZoneSharedAssets,
): THREE.Group[] {
  const artColors = [0xff4d6d, 0xffb703, 0x00b4d8, 0x8ac926, 0xff8fab];
  const spiceColors = [0xe63946, 0xffb703, 0x2a9d8f, 0xf4a261, 0xffffff];
  const bookColors = [0xe63946, 0xffb703, 0x2a9d8f, 0x9b5de5, 0xf15bb5];

  // ==================== ZONE 0: GRAND PASSAGE ====================
  const z0 = new THREE.Group();
  const z0Upper = new THREE.Group();
  z0.add(z0Upper);
  z0.userData.upperGroup = z0Upper;

  [-4.9, 4.9].forEach((wx, sideIdx) => {
    const inward = sideIdx === 0 ? 1 : -1;
    const wallLow = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.42, segLen), assets.passageWallMat);
    wallLow.position.set(wx, 2.21, 0);
    const wallHigh = new THREE.Mesh(new THREE.BoxGeometry(0.4, 2.58, segLen), assets.passageWallMat);
    wallHigh.position.set(wx, 5.71, 0);
    const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.4, segLen), assets.passageAccentMat);
    pilaster.position.set(wx, 1.5, 0);
    const baseboard = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.85, segLen), assets.whiteTrimMat);
    baseboard.position.set(wx, 0.425, 0);
    z0.add(wallLow, pilaster, baseboard);
    z0Upper.add(wallHigh);

    const winFrame = new THREE.Mesh(new THREE.BoxGeometry(0.52, 2.0, 3.2), assets.whiteTrimMat);
    winFrame.position.set(wx, 3.35, 0);
    const winSky = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.65, 2.8), assets.passageWinSkyMat);
    winSky.position.set(wx, 3.35, 0);
    z0.add(winFrame, winSky);

    [-5.6, 5.6].forEach((pz, pIdx) => {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.45, 1.25), assets.walnutMat);
      frame.position.set(wx + inward * 0.22, 3.45, pz);
      const matBoard = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.2, 1.0), assets.whiteTrimMat);
      matBoard.position.set(wx + inward * 0.23, 3.45, pz);
      const art = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.92, 0.74),
        new THREE.MeshStandardMaterial({
          color: artColors[(segIdx + sideIdx + pIdx) % artColors.length],
          roughness: 0.5,
        }),
      );
      art.position.set(wx + inward * 0.24, 3.45, pz);
      z0.add(frame, matBoard, art);
    });

    // Upper wall decor tucked cleanly in z0Upper so nothing pokes into 2nd floor
    for (let f = -3; f <= 3; f++) {
      const flagMat = new THREE.MeshStandardMaterial({
        color: artColors[(Math.abs(f) + segIdx + sideIdx) % artColors.length],
        roughness: 0.4,
        side: THREE.DoubleSide,
      });
      const flag = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.38, 3), flagMat);
      flag.position.set(wx + inward * 0.26, 5.85 - Math.abs(f * 0.04), f * 1.3);
      flag.rotation.x = Math.PI;
      flag.rotation.y = inward * Math.PI * 0.5;
      z0Upper.add(flag);
    }

    [-3.8, 0, 3.8].forEach((sz, sIdx) => {
      if (sIdx % 2 === 0) {
        const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), assets.warmGlowMat);
        star.position.set(wx + inward * 0.3, 5.2, sz);
        z0Upper.add(star);
      } else {
        const moon = new THREE.Mesh(
          new THREE.TorusGeometry(0.25, 0.08, 8, 14, Math.PI * 1.4),
          assets.warmGlowMat,
        );
        moon.position.set(wx + inward * 0.3, 5.2, sz);
        moon.rotation.y = inward * Math.PI * 0.5;
        z0Upper.add(moon);
      }
    });

    [-4.5, 4.5].forEach((bz) => {
      const balloonColors = [0xff4d6d, 0xffb703, 0x38bdf8, 0xc084fc];
      for (let b = 0; b < 3; b++) {
        const bm = new THREE.Mesh(
          new THREE.SphereGeometry(0.22, 10, 8),
          new THREE.MeshStandardMaterial({
            color: balloonColors[(b + segIdx) % balloonColors.length],
            roughness: 0.25,
          }),
        );
        bm.position.set(wx + inward * (0.35 + (b % 2) * 0.15), 5.7 + b * 0.22, bz + (b - 1) * 0.18);
        z0Upper.add(bm);
      }
    });

    [-2.2, 2.2].forEach((shelfZ) => {
      const woodShelf = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.12, 1.6), assets.walnutMat);
      woodShelf.position.set(wx + inward * 0.32, 2.2, shelfZ);
      z0.add(woodShelf);

      const bearHead = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0xc98a5b, roughness: 0.7 }),
      );
      bearHead.position.set(wx + inward * 0.32, 2.48, shelfZ - 0.4);
      const bearBody = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0xb57345, roughness: 0.7 }),
      );
      bearBody.position.set(wx + inward * 0.32, 2.32, shelfZ - 0.4);
      z0.add(bearHead, bearBody);

      const trainCab = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.22, 0.32),
        new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.4 }),
      );
      trainCab.position.set(wx + inward * 0.32, 2.38, shelfZ + 0.35);
      z0.add(trainCab);

      const blockMat = new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.5 });
      const block = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), blockMat);
      block.position.set(wx + inward * 0.32, 2.34, shelfZ);
      z0.add(block);
    });
  });

  const ceil0 = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.25, segLen), assets.whiteTrimMat);
  ceil0.position.set(0, 7.05, 0);
  z0Upper.add(ceil0);
  [-5, 5].forEach((bz) => {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.26, 0.45), assets.creamTrimMat);
    beam.position.set(0, 6.84, bz);
    const fanoos = buildFanoosLamp();
    fanoos.position.set(0, 6.84, bz);
    z0Upper.add(beam, fanoos);
  });

  // ==================== ZONE 1: COZY KITCHEN ====================
  const z1 = new THREE.Group();
  const z1Upper = new THREE.Group();
  z1.add(z1Upper);
  z1.userData.upperGroup = z1Upper;

  [-4.9, 4.9].forEach((wx, sideIdx) => {
    const inward = sideIdx === 0 ? 1 : -1;
    const wallLow = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.42, segLen), assets.kitchenWallMat);
    wallLow.position.set(wx, 2.21, 0);
    const wallHigh = new THREE.Mesh(new THREE.BoxGeometry(0.4, 2.58, segLen), assets.kitchenWallMat);
    wallHigh.position.set(wx, 5.71, 0);
    const mustardBase = new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.5, segLen), assets.mustardMat);
    mustardBase.position.set(wx, 0.75, 0);
    z1.add(wallLow, mustardBase);
    z1Upper.add(wallHigh);

    [-5.2, 5.2].forEach((sz) => {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 3.2), assets.walnutMat);
      shelf.position.set(wx + inward * 0.36, 3.2, sz);
      z1.add(shelf);
      for (let j = 0; j < 4; j++) {
        const jar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.14, 0.42, 10),
          new THREE.MeshStandardMaterial({
            color: spiceColors[(j + segIdx) % spiceColors.length],
            roughness: 0.35,
          }),
        );
        jar.position.set(wx + inward * 0.38, 3.48, sz - 1.05 + j * 0.7);
        const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.08, 10), assets.copperMat);
        lid.position.set(wx + inward * 0.38, 3.72, sz - 1.05 + j * 0.7);
        z1.add(jar, lid);
      }
    });

    const rack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 3.4), assets.walnutMat);
    rack.position.set(wx + inward * 0.28, 4.28, 0);
    z1.add(rack);
    [-1.0, 0, 1.0].forEach((pz) => {
      const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.35, 6), assets.brassMat);
      hook.position.set(wx + inward * 0.32, 4.08, pz);
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.22, 0.32, 12), assets.copperMat);
      pot.position.set(wx + inward * 0.32, 3.76, pz);
      z1.add(hook, pot);
    });
  });

  const ceil1 = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.25, segLen), assets.creamTrimMat);
  ceil1.position.set(0, 7.05, 0);
  z1Upper.add(ceil1);
  const ceilRack = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.12, 0.45), assets.walnutMat);
  ceilRack.position.set(0, 6.42, 0);
  z1Upper.add(ceilRack);
  [-1.4, 0, 1.4].forEach((px) => {
    const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.45, 6), assets.brassMat);
    hook.position.set(px, 6.18, 0);
    const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.24, 14), assets.copperMat);
    pan.position.set(px, 5.88, 0);
    z1Upper.add(hook, pan);
  });
  [-5, 5].forEach((bz) => {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 6), assets.walnutMat);
    cord.position.set(0, 6.45, bz);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.6, 0.42, 16), assets.copperMat);
    shade.position.set(0, 5.85, bz);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), assets.warmGlowMat);
    bulb.position.set(0, 5.64, bz);
    z1Upper.add(cord, shade, bulb);
  });

  // ==================== ZONE 2: DREAMY BEDROOM ====================
  const z2 = new THREE.Group();
  const z2Upper = new THREE.Group();
  z2.add(z2Upper);
  z2.userData.upperGroup = z2Upper;

  [-4.9, 4.9].forEach((wx, sideIdx) => {
    const inward = sideIdx === 0 ? 1 : -1;
    const wallLow = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.42, segLen), assets.indigoWallMat);
    wallLow.position.set(wx, 2.21, 0);
    const wallHigh = new THREE.Mesh(new THREE.BoxGeometry(0.4, 2.58, segLen), assets.indigoWallMat);
    wallHigh.position.set(wx, 5.71, 0);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.5, segLen), assets.plumMat);
    panel.position.set(wx, 0.75, 0);
    z2.add(wallLow, panel);
    z2Upper.add(wallHigh);

    const winSky = new THREE.Mesh(new THREE.BoxGeometry(0.48, 2.0, 2.6), assets.twilightSkyMat);
    winSky.position.set(wx, 3.35, 0);
    const curtainL = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 2.15, 10), assets.curtainMat);
    curtainL.position.set(wx + inward * 0.22, 3.3, -1.45);
    const curtainR = curtainL.clone();
    curtainR.position.z = 1.45;
    z2.add(winSky, curtainL, curtainR);

    [-5.6, 5.6].forEach((pz, pIdx) => {
      if (pIdx === 0) {
        const poster = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.4, 1.2), assets.creamTrimMat);
        poster.position.set(wx + inward * 0.22, 3.45, pz);
        const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), assets.warmGlowMat);
        star.position.set(wx + inward * 0.3, 3.45, pz);
        z2.add(poster, star);
      } else {
        const moon = new THREE.Mesh(
          new THREE.TorusGeometry(0.36, 0.11, 10, 16, Math.PI * 1.35),
          assets.warmGlowMat,
        );
        moon.position.set(wx + inward * 0.28, 3.65, pz);
        moon.rotation.y = inward * Math.PI * 0.5;
        moon.rotation.z = 0.6;
        z2.add(moon);
      }
    });
  });

  const ceil2 = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.25, segLen), assets.bedroomCeilMat);
  ceil2.position.set(0, 7.05, 0);
  z2Upper.add(ceil2);
  [-6, 0, 6].forEach((fz) => {
    for (let b = -3; b <= 3; b++) {
      const bx = b * 1.25;
      const sag = (1 - (b * b) / 10) * 0.55;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), assets.warmGlowMat);
      bulb.position.set(bx, 6.65 - sag, fz);
      z2Upper.add(bulb);
    }
  });

  // ==================== ZONE 3: LUSH SECRET GARDEN ====================
  const z3 = new THREE.Group();
  const z3Upper = new THREE.Group();
  z3.add(z3Upper);
  z3.userData.upperGroup = z3Upper;

  [-4.9, 4.9].forEach((wx, sideIdx) => {
    const inward = sideIdx === 0 ? 1 : -1;
    const hedgeBase = new THREE.Mesh(new THREE.BoxGeometry(0.85, 3.2, segLen), assets.hedgeDarkMat);
    hedgeBase.position.set(wx, 1.6, 0);
    const hedgeTop = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.2, segLen), assets.hedgeMidMat);
    hedgeTop.position.set(wx, 3.6, 0);
    z3.add(hedgeBase, hedgeTop);

    [-7, -3.5, 0, 3.5, 7].forEach((rz, rIdx) => {
      const rose = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.24, 0),
        (rIdx + sideIdx) % 2 === 0 ? assets.roseRedMat : assets.rosePinkMat,
      );
      rose.position.set(wx + inward * 0.48, 1.6 + (rIdx % 2) * 0.85, rz);
      z3.add(rose);
    });

    [-5, 5].forEach((lz) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 4.35, 0.22), assets.walnutMat);
      post.position.set(wx + inward * 0.55, 2.175, lz);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.12, 0.14), assets.walnutMat);
      arm.position.set(wx + inward * 0.82, 4.25, lz);
      const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.32), assets.warmGlowMat);
      lantern.position.set(wx + inward * 1.05, 3.92, lz);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.22, 4), assets.walnutMat);
      cap.position.set(wx + inward * 1.05, 4.22, lz);
      z3.add(post, arm, lantern, cap);
    });
  });

  [
    [-3.2, 9.2, -5.5, 1.0],
    [2.6, 9.8, 0.5, 1.15],
    [-1.8, 9.4, 5.8, 0.95],
    [3.4, 8.9, -7.2, 0.9],
  ].forEach(([cx, cy, cz, cs]) => {
    const cloud = new THREE.Group();
    [
      [0, 0, 0, 1.0],
      [-0.85, -0.14, 0.15, 0.72],
      [0.85, -0.1, -0.1, 0.78],
      [0.2, 0.35, 0.1, 0.68],
    ].forEach(([px, py, pz, pr]) => {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(pr, 12, 10), assets.cloudWhiteMat);
      puff.position.set(px, py, pz);
      cloud.add(puff);
    });
    cloud.position.set(cx, cy, cz);
    cloud.scale.setScalar(cs);
    z3Upper.add(cloud);
  });

  // ==================== ZONE 4: LUXURY LIVING ROOM ====================
  const z4 = new THREE.Group();
  const z4Upper = new THREE.Group();
  z4.add(z4Upper);
  z4.userData.upperGroup = z4Upper;

  [-4.9, 4.9].forEach((wx, sideIdx) => {
    const inward = sideIdx === 0 ? 1 : -1;
    const wallLow = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.42, segLen), assets.emeraldTealMat);
    wallLow.position.set(wx, 2.21, 0);
    const wallHigh = new THREE.Mesh(new THREE.BoxGeometry(0.4, 2.58, segLen), assets.emeraldTealMat);
    wallHigh.position.set(wx, 5.71, 0);
    const accent = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.55, segLen), assets.burgundyMat);
    accent.position.set(wx, 0.775, 0);
    z4.add(wallLow, accent);
    z4Upper.add(wallHigh);

    [-5.5, 5.5].forEach((bz) => {
      const shelfBox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.8, 2.2), assets.oakMat);
      shelfBox.position.set(wx + inward * 0.24, 2.85, bz);
      z4.add(shelfBox);
      [2.0, 2.75, 3.5].forEach((sy, rowIdx) => {
        for (let b = 0; b < 4; b++) {
          const book = new THREE.Mesh(
            new THREE.BoxGeometry(0.28, 0.52, 0.36),
            new THREE.MeshStandardMaterial({
              color: bookColors[(b + rowIdx + segIdx) % bookColors.length],
              roughness: 0.55,
            }),
          );
          book.position.set(wx + inward * 0.38, sy, bz - 0.68 + b * 0.45);
          z4.add(book);
        }
      });
    });

    const winFrame = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.0, 2.8), assets.whiteTrimMat);
    winFrame.position.set(wx, 3.35, 0);
    const winGlass = new THREE.Mesh(new THREE.BoxGeometry(0.54, 1.65, 2.4), assets.passageWinSkyMat);
    winGlass.position.set(wx, 3.35, 0);
    z4.add(winFrame, winGlass);

    [-2.4, 2.4].forEach((sz) => {
      const sconceBack = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.45, 0.25), assets.brassMat);
      sconceBack.position.set(wx + inward * 0.24, 3.7, sz);
      const sconceGlow = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), assets.warmGlowMat);
      sconceGlow.position.set(wx + inward * 0.36, 3.85, sz);
      z4.add(sconceBack, sconceGlow);
    });

    for (let f = -3; f <= 3; f++) {
      const flagMat = new THREE.MeshStandardMaterial({
        color: artColors[(Math.abs(f) + segIdx + sideIdx + 2) % artColors.length],
        roughness: 0.4,
        side: THREE.DoubleSide,
      });
      const flag = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.38, 3), flagMat);
      flag.position.set(wx + inward * 0.26, 5.85 - Math.abs(f * 0.04), f * 1.3);
      flag.rotation.x = Math.PI;
      flag.rotation.y = inward * Math.PI * 0.5;
      z4Upper.add(flag);
    }

    [-3.8, 0, 3.8].forEach((sz, sIdx) => {
      if (sIdx % 2 === 1) {
        const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), assets.warmGlowMat);
        star.position.set(wx + inward * 0.3, 5.2, sz);
        z4Upper.add(star);
      } else {
        const moon = new THREE.Mesh(
          new THREE.TorusGeometry(0.25, 0.08, 8, 14, Math.PI * 1.4),
          assets.warmGlowMat,
        );
        moon.position.set(wx + inward * 0.3, 5.2, sz);
        moon.rotation.y = inward * Math.PI * 0.5;
        z4Upper.add(moon);
      }
    });

    [-4.5, 4.5].forEach((bz) => {
      const balloonColors = [0xff4d6d, 0xffb703, 0x38bdf8, 0xc084fc];
      for (let b = 0; b < 3; b++) {
        const bm = new THREE.Mesh(
          new THREE.SphereGeometry(0.22, 10, 8),
          new THREE.MeshStandardMaterial({
            color: balloonColors[(b + segIdx + 1) % balloonColors.length],
            roughness: 0.25,
          }),
        );
        bm.position.set(wx + inward * (0.35 + (b % 2) * 0.15), 5.7 + b * 0.22, bz + (b - 1) * 0.18);
        z4Upper.add(bm);
      }
    });

    [-2.2, 2.2].forEach((shelfZ) => {
      const woodShelf = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.12, 1.6), assets.walnutMat);
      woodShelf.position.set(wx + inward * 0.32, 2.2, shelfZ);
      z4.add(woodShelf);

      const bearHead = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0xc98a5b, roughness: 0.7 }),
      );
      bearHead.position.set(wx + inward * 0.32, 2.48, shelfZ - 0.4);
      const bearBody = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0xb57345, roughness: 0.7 }),
      );
      bearBody.position.set(wx + inward * 0.32, 2.32, shelfZ - 0.4);
      z4.add(bearHead, bearBody);

      const trainCab = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.22, 0.32),
        new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.4 }),
      );
      trainCab.position.set(wx + inward * 0.32, 2.38, shelfZ + 0.35);
      z4.add(trainCab);

      const blockMat = new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.5 });
      const block = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), blockMat);
      block.position.set(wx + inward * 0.32, 2.34, shelfZ);
      z4.add(block);
    });
  });

  const ceil4 = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.25, segLen), assets.ivoryCeilMat);
  ceil4.position.set(0, 7.05, 0);
  z4Upper.add(ceil4);
  [-5, 5].forEach((bz) => {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.3, 0.5), assets.oakMat);
    beam.position.set(0, 6.82, bz);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.55, 8), assets.brassMat);
    stem.position.set(0, 6.52, bz);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.04, 8, 20), assets.brassMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 6.24, bz);
    z4Upper.add(beam, stem, ring);
    for (let g = 0; g < 4; g++) {
      const angle = (g * Math.PI * 2) / 4;
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), assets.warmGlowMat);
      globe.position.set(Math.cos(angle) * 0.68, 6.08, bz + Math.sin(angle) * 0.68);
      z4Upper.add(globe);
    }
  });

  // ==================== ZONE 5: HAUNTED OLD STORE ROOM ====================
  const z5 = new THREE.Group();
  const z5Upper = new THREE.Group();
  z5.add(z5Upper);
  z5.userData.upperGroup = z5Upper;

  interface AnimatedSpider {
    group: THREE.Group;
    mode: 'wall' | 'drop';
    baseX: number;
    baseY: number;
    baseZ: number;
    phase: number;
    thread?: THREE.Mesh;
  }
  const animatedSpiders: AnimatedSpider[] = [];
  const flickeringPools: THREE.Mesh[] = [];

  const buildSpookySpider = (): THREE.Group => {
    const sg = new THREE.Group();
    const abdomen = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), assets.spiderBodyMat);
    abdomen.scale.set(1.0, 0.9, 1.2);
    abdomen.position.set(0, 0, -0.1);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), assets.spiderBodyMat);
    head.position.set(0, -0.02, 0.12);
    sg.add(abdomen, head);

    [-0.045, 0.045].forEach((ex) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), assets.spiderEyeMat);
      eye.position.set(ex, 0.02, 0.21);
      sg.add(eye);
    });

    [-1, 1].forEach((side) => {
      [-0.14, -0.04, 0.06, 0.16].forEach((lz, lIdx) => {
        const leg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.016, 0.012, 0.36, 6),
          assets.spiderBodyMat,
        );
        leg.position.set(side * 0.2, -0.04, lz);
        leg.rotation.z = side * (0.95 + (lIdx % 2) * 0.22);
        leg.rotation.y = (lIdx - 1.5) * 0.28 * side;
        sg.add(leg);
      });
    });
    return sg;
  };

  [-4.9, 4.9].forEach((wx, sideIdx) => {
    const inward = sideIdx === 0 ? 1 : -1;
    const wallLow = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.42, segLen), assets.storeWallMat);
    wallLow.position.set(wx, 2.21, 0);
    const wallHigh = new THREE.Mesh(new THREE.BoxGeometry(0.4, 2.58, segLen), assets.storeWallMat);
    wallHigh.position.set(wx, 5.71, 0);
    const wainscoting = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.15, segLen), assets.storeTrimMat);
    wainscoting.position.set(wx, 0.575, 0);
    z5.add(wallLow, wainscoting);
    z5Upper.add(wallHigh);

    [-8, 0, 8].forEach((pz) => {
      const pillarLow = new THREE.Mesh(new THREE.BoxGeometry(0.32, 4.42, 0.36), assets.storeTrimMat);
      pillarLow.position.set(wx + inward * 0.22, 2.21, pz);
      const pillarHigh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.58, 0.36), assets.storeTrimMat);
      pillarHigh.position.set(wx + inward * 0.22, 5.71, pz);
      z5.add(pillarLow);
      z5Upper.add(pillarHigh);
    });

    [-6.2, 0, 6.2].forEach((wz, wIdx) => {
      const web = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 2.15), assets.cobwebMat);
      web.position.set(wx + inward * 0.28, 5.75, wz);
      web.rotation.y = inward * Math.PI * 0.5;
      if ((sideIdx + wIdx) % 2 === 1) web.rotation.z = -Math.PI * 0.5;
      z5Upper.add(web);

      const wallSpider = buildSpookySpider();
      wallSpider.position.set(wx + inward * 0.34, 4.95, wz);
      wallSpider.rotation.y = inward * Math.PI * 0.5;
      wallSpider.rotation.x = Math.PI * 0.5;
      z5Upper.add(wallSpider);
      animatedSpiders.push({
        group: wallSpider,
        mode: 'wall',
        baseX: wx + inward * 0.34,
        baseY: 4.95 + (wIdx % 2) * 0.55,
        baseZ: wz,
        phase: segIdx * 1.3 + sideIdx * 2.1 + wIdx * 1.7,
      });
    });

    [-4.8, 4.8].forEach((lz, lIdx) => {
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.14), assets.rustIronMat);
      bracket.position.set(wx + inward * 0.36, 3.65, lz);
      const hood = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.2, 8), assets.rustIronMat);
      hood.position.set(wx + inward * 0.54, 3.56, lz);
      const lampGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.32, 8), assets.oilLampGlowMat);
      lampGlass.position.set(wx + inward * 0.54, 3.34, lz);
      const lampCup = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.1, 8), assets.rustIronMat);
      lampCup.position.set(wx + inward * 0.54, 3.15, lz);

      const pool = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), assets.lampPoolMat);
      pool.position.set(wx + inward * 0.26, 3.22, lz);
      pool.rotation.y = inward * Math.PI * 0.5;
      pool.userData.phase = segIdx * 1.9 + lIdx * 2.4 + sideIdx * 1.1;
      flickeringPools.push(pool);

      z5.add(bracket, hood, lampGlass, lampCup, pool);
    });

    [-6.6, 2.2].forEach((cz, cIdx) => {
      const crateStack = new THREE.Group();
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.95), assets.agedCrateMat);
      b1.position.set(0, 0.475, 0);
      const trim1 = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.12, 1.0), assets.agedCrateDarkMat);
      trim1.position.set(0, 0.88, 0);
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.76, 0.76), assets.agedCrateDarkMat);
      b2.position.set(0.06 * inward, 1.32, -0.05);
      b2.rotation.y = 0.24 * (cIdx === 0 ? 1 : -1);
      crateStack.add(b1, trim1, b2);
      crateStack.position.set(wx + inward * 0.72, 0, cz);
      z5.add(crateStack);
    });

    const trunk = new THREE.Group();
    const trunkBase = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.62, 1.32), assets.agedCrateDarkMat);
    trunkBase.position.set(0, 0.31, 0);
    const trunkLid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.43, 0.43, 1.32, 10, 1, false, 0, Math.PI),
      assets.agedCrateMat,
    );
    trunkLid.rotation.x = Math.PI * 0.5;
    trunkLid.rotation.z = Math.PI * 0.5;
    trunkLid.position.set(0, 0.62, 0);
    const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 0.18), assets.brassMat);
    clasp.position.set(inward * 0.44, 0.56, 0);
    trunk.add(trunkBase, trunkLid, clasp);
    trunk.position.set(wx + inward * 0.72, 0, -2.1);
    z5.add(trunk);

    const barrel = new THREE.Group();
    const bBody = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.34, 0.92, 10), assets.agedCrateMat);
    bBody.position.set(0, 0.46, 0);
    const hoop1 = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.08, 10), assets.rustIronMat);
    hoop1.position.set(0, 0.22, 0);
    const hoop2 = hoop1.clone();
    hoop2.position.y = 0.72;
    barrel.add(bBody, hoop1, hoop2);
    barrel.rotation.z = inward * 0.14;
    barrel.position.set(wx + inward * 0.75, 0, 6.8);
    z5.add(barrel);
  });

  const ceil5 = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.25, segLen), assets.storeCeilMat);
  ceil5.position.set(0, 7.05, 0);
  z5Upper.add(ceil5);

  [-5, 5].forEach((bz, bIdx) => {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.34, 0.52), assets.storeTrimMat);
    beam.position.set(0, 6.82, bz);
    z5Upper.add(beam);

    const sx = bIdx === 0 ? -2.9 : 2.9;
    const thread = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 1.6, 5),
      assets.cobwebMat,
    );
    thread.position.set(sx, 6.0, bz);
    const dropSpider = buildSpookySpider();
    dropSpider.position.set(sx, 5.2, bz);
    dropSpider.rotation.x = Math.PI * 0.35;
    z5Upper.add(thread, dropSpider);
    animatedSpiders.push({
      group: dropSpider,
      mode: 'drop',
      baseX: sx,
      baseY: 5.15,
      baseZ: bz,
      phase: segIdx * 2.3 + bIdx * 1.8,
      thread,
    });
  });

  z5.userData.spookySpiders = animatedSpiders;
  z5.userData.flickeringPools = flickeringPools;

  // ==================== ZONE 5 (index 5): KIDS TOY ROOM ====================
  const zToy = new THREE.Group();
  const zToyUpper = new THREE.Group();
  zToy.add(zToyUpper);
  zToy.userData.upperGroup = zToyUpper;

  const blockColors = [0xff4d6d, 0x38bdf8, 0xfacc15, 0x34d399, 0xa855f7];
  [-4.9, 4.9].forEach((wx, sideIdx) => {
    const inward = sideIdx === 0 ? 1 : -1;
    const wallLow = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.42, segLen), assets.toyWallYellowMat);
    wallLow.position.set(wx, 2.21, 0);
    const wallHigh = new THREE.Mesh(new THREE.BoxGeometry(0.4, 2.58, segLen), assets.toyWallYellowMat);
    wallHigh.position.set(wx, 5.71, 0);
    const mintBase = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.55, segLen), assets.toyWallMintMat);
    mintBase.position.set(wx, 0.775, 0);
    zToy.add(wallLow, mintBase);
    zToyUpper.add(wallHigh);

    [-5.0, 5.0].forEach((sz, sIdx) => {
      const shelfA = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 3.0), assets.walnutMat);
      shelfA.position.set(wx + inward * 0.36, 2.4, sz);
      const shelfB = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 3.0), assets.walnutMat);
      shelfB.position.set(wx + inward * 0.36, 3.6, sz);
      zToy.add(shelfA, shelfB);

      const bearMat = new THREE.MeshStandardMaterial({ color: 0xc98a5b, roughness: 0.75 });
      const bearBody = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), bearMat);
      bearBody.position.set(wx + inward * 0.38, 2.65, sz - 0.85);
      const bearHead = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), bearMat);
      bearHead.position.set(wx + inward * 0.38, 2.9, sz - 0.85);
      [-0.12, 0.12].forEach((ez) => {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), bearMat);
        ear.position.set(wx + inward * 0.38, 3.03, sz - 0.85 + ez);
        zToy.add(ear);
      });
      zToy.add(bearBody, bearHead);

      const engine = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.24, 0.44),
        new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.35 }),
      );
      engine.position.set(wx + inward * 0.38, 2.63, sz + 0.15);
      const stack = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.06, 0.14, 8),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 }),
      );
      stack.position.set(wx + inward * 0.38, 2.8, sz + 0.28);
      const car = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 0.2, 0.36),
        new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.35 }),
      );
      car.position.set(wx + inward * 0.38, 2.61, sz + 0.65);
      zToy.add(engine, stack, car);

      for (let b = 0; b < 3; b++) {
        const blk = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.32, 0.32),
          new THREE.MeshStandardMaterial({
            color: blockColors[(b + sIdx + segIdx) % blockColors.length],
            roughness: 0.45,
          }),
        );
        blk.position.set(wx + inward * 0.38, 3.83 + (b === 2 ? 0.32 : 0), sz - 0.4 + (b === 2 ? 0.2 : b * 0.44));
        zToy.add(blk);
      }
    });

    const bigBlockA = new THREE.Mesh(
      new THREE.BoxGeometry(0.74, 0.74, 0.74),
      new THREE.MeshStandardMaterial({ color: 0xff4d6d, roughness: 0.45 }),
    );
    bigBlockA.position.set(wx + inward * 0.72, 0.37, 0);
    const bigBlockB = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.62, 0.62),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.45 }),
    );
    bigBlockB.position.set(wx + inward * 0.72, 1.05, 0);
    bigBlockB.rotation.y = 0.25;
    zToy.add(bigBlockA, bigBlockB);

    [-2.4, 2.4].forEach((bz, bIdx) => {
      for (let k = 0; k < 3; k++) {
        const bal = new THREE.Mesh(
          new THREE.SphereGeometry(0.26, 12, 10),
          new THREE.MeshStandardMaterial({
            color: blockColors[(k + bIdx + sideIdx + segIdx) % blockColors.length],
            roughness: 0.22,
          }),
        );
        bal.scale.set(1, 1.15, 1);
        bal.position.set(wx + inward * (0.48 + (k % 2) * 0.16), 5.3 + k * 0.34, bz + (k - 1) * 0.22);
        zToyUpper.add(bal);
      }
    });
  });

  const ceilToy = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.25, segLen), assets.whiteTrimMat);
  ceilToy.position.set(0, 7.05, 0);
  zToyUpper.add(ceilToy);
  [-5, 5].forEach((bz, lIdx) => {
    const lantern = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 14, 12),
      new THREE.MeshStandardMaterial({
        color: blockColors[(lIdx + segIdx) % blockColors.length],
        emissive: blockColors[(lIdx + segIdx) % blockColors.length],
        emissiveIntensity: 0.35,
        roughness: 0.35,
      }),
    );
    lantern.position.set(0, 6.25, bz);
    zToyUpper.add(lantern);
  });

  // ==================== ZONE 6 (index 6): COZY BATHROOM ====================
  const zBath = new THREE.Group();
  const zBathUpper = new THREE.Group();
  zBath.add(zBathUpper);
  zBath.userData.upperGroup = zBathUpper;

  const animatedBubbles: THREE.Mesh[] = [];
  const towelColors = [0xfb7185, 0x34d399, 0xfef08a, 0xc084fc];

  [-4.9, 4.9].forEach((wx, sideIdx) => {
    const inward = sideIdx === 0 ? 1 : -1;
    const wallLow = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.42, segLen), assets.bathWallMat);
    wallLow.position.set(wx, 2.21, 0);
    const wallHigh = new THREE.Mesh(new THREE.BoxGeometry(0.4, 2.58, segLen), assets.bathWallMat);
    wallHigh.position.set(wx, 5.71, 0);
    const whiteTrim = new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.25, segLen), assets.bathPorcelainMat);
    whiteTrim.position.set(wx, 0.625, 0);
    zBath.add(wallLow, whiteTrim);
    zBathUpper.add(wallHigh);

    [-4.8, 4.8].forEach((mz) => {
      const mFrame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.8, 1.65), assets.whiteTrimMat);
      mFrame.position.set(wx + inward * 0.22, 3.45, mz);
      const mGlass = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.56, 1.42), assets.mirrorMat);
      mGlass.position.set(wx + inward * 0.24, 3.45, mz);
      const vanityLight = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), assets.warmGlowMat);
      vanityLight.position.set(wx + inward * 0.36, 4.65, mz);
      zBath.add(mFrame, mGlass);
      zBathUpper.add(vanityLight);
    });

    const tubGroup = new THREE.Group();
    const tubBody = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.68, 2.3), assets.bathPorcelainMat);
    tubBody.position.set(0, 0.34, 0);
    const tubRim = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.12, 2.4), assets.bathPorcelainMat);
    tubRim.position.set(0, 0.68, 0);
    const waterTop = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.08, 2.1),
      new THREE.MeshStandardMaterial({ color: 0x67e8f9, roughness: 0.12 }),
    );
    waterTop.position.set(0, 0.71, 0);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.28, 8), assets.chromeMat);
    spout.position.set(0, 0.84, -0.95);
    tubGroup.add(tubBody, tubRim, waterTop, spout);

    [-0.5, 0, 0.5].forEach((fz) => {
      const foam = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), assets.bathPorcelainMat);
      foam.scale.set(1.2, 0.55, 1.2);
      foam.position.set(0, 0.78, fz);
      tubGroup.add(foam);
    });
    const duckBody = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), assets.duckMat);
    duckBody.scale.set(1, 0.85, 1.25);
    duckBody.position.set(0.12, 0.86, 0.35);
    const duckHead = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), assets.duckMat);
    duckHead.position.set(0.12, 0.99, 0.44);
    const duckBill = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.04, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 }),
    );
    duckBill.position.set(0.12, 0.98, 0.54);
    tubGroup.add(duckBody, duckHead, duckBill);

    tubGroup.position.set(wx + inward * 0.72, 0, 0);
    zBath.add(tubGroup);

    [-6.6, 6.6].forEach((tz, tIdx) => {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.2, 8), assets.chromeMat);
      bar.rotation.x = Math.PI / 2;
      bar.position.set(wx + inward * 0.32, 2.35, tz);
      const towel = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.9, 0.48),
        new THREE.MeshStandardMaterial({
          color: towelColors[(tIdx + sideIdx + segIdx) % towelColors.length],
          roughness: 0.9,
        }),
      );
      towel.position.set(wx + inward * 0.34, 1.95, tz - 0.15);
      zBath.add(bar, towel);
    });

    [-3.2, 0.8, 4.2].forEach((bz, bIdx) => {
      const bub = new THREE.Mesh(
        new THREE.SphereGeometry(0.22 + (bIdx % 2) * 0.09, 14, 12),
        assets.soapBubbleMat,
      );
      const baseY = 4.95 + (bIdx % 2) * 0.65;
      bub.position.set(wx + inward * (0.7 + (bIdx % 2) * 0.25), baseY, bz);
      bub.userData.baseY = baseY;
      bub.userData.phase = segIdx * 1.5 + sideIdx * 2.1 + bIdx * 1.3;
      zBathUpper.add(bub);
      animatedBubbles.push(bub);
    });
  });

  const ceilBath = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.25, segLen), assets.bathPorcelainMat);
  ceilBath.position.set(0, 7.05, 0);
  zBathUpper.add(ceilBath);
  [-5, 5].forEach((bz) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.05, 8, 16), assets.chromeMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 6.88, bz);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), assets.warmGlowMat);
    dome.scale.set(1, 0.5, 1);
    dome.position.set(0, 6.85, bz);
    zBathUpper.add(ring, dome);
  });
  zBath.userData.soapBubbles = animatedBubbles;

  // Return in exact ZONE_META order: 0..6 normal rooms, 7 = Haunted Store Room
  return [z0, z1, z2, z3, z4, zToy, zBath, z5];
}

export function animateBathroomGroup(zBath: THREE.Group, time: number): void {
  const bubbles = zBath.userData.soapBubbles as THREE.Mesh[] | undefined;
  if (!bubbles) return;
  for (let i = 0; i < bubbles.length; i++) {
    const b = bubbles[i];
    const baseY = (b.userData.baseY as number) ?? b.position.y;
    const ph = (b.userData.phase as number) ?? 0;
    b.position.y = baseY + Math.sin(time * 2.1 + ph) * 0.35;
  }
}

export function buildUpstairsDeckGroup(
  segIdx: number,
  segLen: number,
  assets: ZoneSharedAssets,
): THREE.Group {
  const g = new THREE.Group();
  const clouds: THREE.Group[] = [];

  // 1. Solid Bright 2nd-Floor Cream-Marble & Royal-Red Carpet Deck (y = 4.5, wide enough to occlude 1st floor!)
  const deck = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.28, segLen), assets.upstairsFloorMat);
  deck.position.set(0, UPSTAIRS_Y - 0.14, 0);
  deck.receiveShadow = true;
  g.add(deck);

  // 2. Ornate Golden-Wood Balcony Railings along left & right deck edges (x = ±4.22)
  [-4.22, 4.22].forEach((rx) => {
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, segLen), assets.upstairsGoldWoodMat);
    topRail.position.set(rx, UPSTAIRS_Y + 0.96, 0);
    const shoeRail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, segLen), assets.upstairsGoldWoodMat);
    shoeRail.position.set(rx, UPSTAIRS_Y + 0.08, 0);
    g.add(topRail, shoeRail);

    for (let pz = -segLen * 0.45; pz <= segLen * 0.45; pz += 1.8) {
      const baluster = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.07, 0.86, 8),
        assets.upstairsGoldWoodMat,
      );
      baluster.position.set(rx, UPSTAIRS_Y + 0.52, pz);
      g.add(baluster);
      if (Math.abs(pz) % 3.6 < 1.2) {
        const finial = new THREE.Mesh(new THREE.SphereGeometry(0.088, 8, 8), assets.brassMat);
        finial.position.set(rx, UPSTAIRS_Y + 1.08, pz);
        g.add(finial);
      }
    }
  });

  // 3. Panoramic Arched Glass Balcony Windows & Sunny Sky / Clouds / Treetops Vista
  [-1, 1].forEach((side, sideIdx) => {
    const wx = side * 4.95;
    const inward = -side;

    // Lower Cream-Marble Wainscot + Golden-Wood Chair Rail (y = 4.5..5.65)
    const wainscot = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 1.15, segLen),
      assets.upstairsMarbleWallMat,
    );
    wainscot.position.set(wx, UPSTAIRS_Y + 0.575, 0);
    const chairRail = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.12, segLen),
      assets.upstairsGoldWoodMat,
    );
    chairRail.position.set(wx, UPSTAIRS_Y + 1.18, 0);

    // Upper Crown Frieze Header (y = 9.05..10.5)
    const upperHeader = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 1.45, segLen),
      assets.upstairsMarbleWallMat,
    );
    upperHeader.position.set(wx, UPSTAIRS_Y + 5.275, 0);
    const cornice = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.16, segLen),
      assets.upstairsGoldWoodMat,
    );
    cornice.position.set(wx + inward * 0.04, UPSTAIRS_Y + 5.92, 0);
    g.add(wainscot, chairRail, upperHeader, cornice);

    // Cream-Marble Pilasters separating 3 tall arched glass balcony bays per segment
    [-10, -3.33, 3.33, 10].forEach((pz) => {
      const col = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 3.45, 1.35),
        assets.upstairsMarbleWallMat,
      );
      col.position.set(wx, UPSTAIRS_Y + 2.9, pz);
      const colTrim = new THREE.Mesh(
        new THREE.BoxGeometry(0.48, 0.18, 1.45),
        assets.brassMat,
      );
      colTrim.position.set(wx, UPSTAIRS_Y + 4.55, pz);
      g.add(col, colTrim);
    });

    // 3 Tall Arched Glass Balcony Windows per side looking outside!
    [-6.67, 0, 6.67].forEach((wz) => {
      const glassPane = new THREE.Mesh(
        new THREE.PlaneGeometry(5.2, 3.35),
        assets.upstairsGlassMat,
      );
      glassPane.position.set(wx, UPSTAIRS_Y + 2.88, wz);
      glassPane.rotation.y = inward * Math.PI * 0.5;

      // Golden-wood arched molding & slender vertical mullion
      const archFrame = new THREE.Mesh(
        new THREE.TorusGeometry(2.52, 0.11, 8, 18, Math.PI),
        assets.upstairsGoldWoodMat,
      );
      archFrame.position.set(wx + inward * 0.1, UPSTAIRS_Y + 3.45, wz);
      archFrame.rotation.y = inward * Math.PI * 0.5;
      archFrame.scale.set(1.02, 0.45, 1);

      const mullion = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 3.35, 0.1),
        assets.upstairsGoldWoodMat,
      );
      mullion.position.set(wx, UPSTAIRS_Y + 2.88, wz);
      g.add(glassPane, archFrame, mullion);
    });

    // Sunny Sky Backdrop outside the balcony glass windows
    const skyWall = new THREE.Mesh(
      new THREE.PlaneGeometry(segLen, 14.0),
      assets.upstairsSkyBackdropMat,
    );
    skyWall.position.set(side * 14.2, UPSTAIRS_Y + 3.5, 0);
    skyWall.rotation.y = inward * Math.PI * 0.5;
    g.add(skyWall);

    // Distant Lush Green & Blossom 3D Treetops outside the balcony windows
    [-6.5, 0.5, 7.0].forEach((tz, tIdx) => {
      const isBlossom = (segIdx + sideIdx + tIdx) % 4 === 2;
      const leafMat = isBlossom
        ? assets.blossomCanopyMat
        : (tIdx + sideIdx) % 2 === 0
          ? assets.treeCanopyMat
          : assets.treeCanopyDarkMat;
      const treeX = side * (7.6 + ((tIdx + sideIdx) % 2) * 1.5);
      const treeTopY = UPSTAIRS_Y + 1.65 + (tIdx % 2) * 0.55;

      const treeGroup = new THREE.Group();
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.3, 2.2, 8),
        assets.walnutMat,
      );
      trunk.position.set(0, -1.0, 0);
      treeGroup.add(trunk);

      [
        [0, 0.3, 0, 1.35],
        [-0.75, -0.05, 0.55, 0.98],
        [0.7, 0.0, -0.5, 1.02],
        [0.05, 0.95, 0.1, 0.92],
      ].forEach(([lx, ly, lz, lr]) => {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(lr, 10, 8), leafMat);
        puff.position.set(lx, ly, lz);
        treeGroup.add(puff);
      });
      treeGroup.position.set(treeX, treeTopY, tz);
      g.add(treeGroup);
    });

    // Soft Drifting White Clouds visible outside the tall arched windows
    [-5.2, 4.8].forEach((cz, cIdx) => {
      const cloud = new THREE.Group();
      [
        [0, 0, 0, 0.9],
        [-0.75, -0.1, 0.12, 0.65],
        [0.75, -0.08, -0.1, 0.7],
        [0.18, 0.32, 0.08, 0.6],
      ].forEach(([px, py, pz, pr]) => {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(pr, 10, 8), assets.cloudWhiteMat);
        puff.position.set(px, py, pz);
        cloud.add(puff);
      });
      const baseZ = cz;
      cloud.position.set(side * (9.2 + cIdx * 1.4), UPSTAIRS_Y + 3.45 + (cIdx % 2) * 0.65, baseZ);
      cloud.userData.baseZ = baseZ;
      cloud.userData.phase = segIdx * 1.3 + sideIdx * 2.1 + cIdx * 1.8;
      g.add(cloud);
      clouds.push(cloud);
    });
  });

  // 4. Raised 2nd-Floor Ceiling (y = 10.5 = UPSTAIRS_Y + 6.0) with Bright Glass Skylights & Modern Pendant Lights
  const ceilY = UPSTAIRS_Y + 6.0; // 10.5 -> high above elevated camera (y ≈ 8.05)
  [-3.45, 3.45].forEach((cx) => {
    const sideCeil = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.24, segLen),
      assets.upstairsMarbleWallMat,
    );
    sideCeil.position.set(cx, ceilY, 0);
    g.add(sideCeil);
  });
  // Bright Glowing Central Skylight Atrium
  const skylight = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.16, segLen),
    assets.upstairsSkylightMat,
  );
  skylight.position.set(0, ceilY + 0.04, 0);
  g.add(skylight);

  // Coffered Golden-Wood Ceiling Cross-Beams & Warm Modern Pendant Lights
  [-5, 5].forEach((bz) => {
    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(10.0, 0.24, 0.42),
      assets.upstairsGoldWoodMat,
    );
    beam.position.set(0, ceilY - 0.14, bz);
    g.add(beam);

    // Pair of warm modern pendant globes cleanly flanking overhead (y = 9.75, zero camera clip!)
    [-2.45, 2.45].forEach((px) => {
      const rod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.032, 0.52, 8),
        assets.brassMat,
      );
      rod.position.set(px, ceilY - 0.44, bz);
      const collar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.24, 0.12, 12),
        assets.brassMat,
      );
      collar.position.set(px, ceilY - 0.72, bz);
      const globe = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 12, 10),
        assets.upstairsPendantGlowMat,
      );
      globe.position.set(px, ceilY - 0.92, bz);
      g.add(rod, collar, globe);
    });
  });

  g.userData.galleryClouds = clouds;
  return g;
}

export function animateUpstairsGalleryGroup(upstairsGroup: THREE.Group, time: number): void {
  const clouds = upstairsGroup.userData.galleryClouds as THREE.Group[] | undefined;
  if (!clouds) return;
  for (let i = 0; i < clouds.length; i++) {
    const c = clouds[i];
    const baseZ = (c.userData.baseZ as number) ?? c.position.z;
    const ph = (c.userData.phase as number) ?? 0;
    c.position.z = baseZ + Math.sin(time * 0.42 + ph) * 1.1;
  }
}

export function buildStaircaseRampMesh(
  direction: 'up' | 'down',
  assets: ZoneSharedAssets,
): THREE.Group {
  const g = new THREE.Group();
  const steps = 14;
  const totalLen = 11.2; // z spans [-5.6 .. +5.6]
  const stepDepth = totalLen / steps;
  const stepH = UPSTAIRS_Y / steps;

  // 14 Wide 3-Lane Polished Oak & Royal-Red Runner Steps spanning across all 3 lanes (width = 8.4)
  for (let i = 0; i < steps; i++) {
    const frac = direction === 'up' ? (i + 1) / steps : (steps - i) / steps;
    const h = frac * UPSTAIRS_Y;
    const zCenter = totalLen * 0.5 - (i + 0.5) * stepDepth; // +5.6 (front towards player) -> -5.6 (far)
    const tread = new THREE.Mesh(
      new THREE.BoxGeometry(8.4, h, stepDepth + 0.04),
      assets.stairOakMat,
    );
    tread.position.set(0, h * 0.5, zCenter);
    const goldEdge = new THREE.Mesh(
      new THREE.BoxGeometry(8.44, 0.055, 0.09),
      assets.brassMat,
    );
    goldEdge.position.set(0, h, zCenter + stepDepth * 0.45);
    const runner = new THREE.Mesh(
      new THREE.BoxGeometry(5.8, 0.032, stepDepth + 0.02),
      assets.burgundyMat,
    );
    runner.position.set(0, h + 0.014, zCenter);
    g.add(tread, goldEdge, runner);
  }

  // Seamless 22-unit 2nd-floor marble landing / approach deck attached to the high end of the staircase!
  // ('up' exits onto y=4.5 at -Z; 'down' approaches from y=4.5 at +Z)
  const deckExtension = new THREE.Mesh(
    new THREE.BoxGeometry(10.6, 0.28, 22.0),
    assets.upstairsFloorMat,
  );
  deckExtension.position.set(
    0,
    UPSTAIRS_Y - 0.148,
    direction === 'up' ? -totalLen * 0.5 - 11.0 : totalLen * 0.5 + 11.0,
  );
  deckExtension.receiveShadow = true;
  g.add(deckExtension);

  // Angled Golden-Wood Side Handrails + Brass Posts
  const angle = Math.atan2(UPSTAIRS_Y, totalLen);
  const railLen = Math.hypot(UPSTAIRS_Y, totalLen);
  [-4.22, 4.22].forEach((rx) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, railLen), assets.upstairsGoldWoodMat);
    rail.position.set(rx, UPSTAIRS_Y * 0.5 + 0.96, 0);
    rail.rotation.x = direction === 'up' ? angle : -angle;
    g.add(rail);

    const postFront = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.05, 8), assets.brassMat);
    postFront.position.set(rx, (direction === 'up' ? 0 : UPSTAIRS_Y) + 0.52, totalLen * 0.5);
    const postBack = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.05, 8), assets.brassMat);
    postBack.position.set(rx, (direction === 'up' ? UPSTAIRS_Y : 0) + 0.52, -totalLen * 0.5);
    g.add(postFront, postBack);
  });

  // Overhead Glowing Sign Archway ("🏛️ 2ND FLOOR GALLERY ⬆" or "⬇ BACK TO 1ST FLOOR ⬇")
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 512;
  signCanvas.height = 128;
  const ctx = signCanvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = direction === 'up' ? '#0F1E36' : '#1E1B4B';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = direction === 'up' ? '#FACC15' : '#38BDF8';
    ctx.lineWidth = 10;
    ctx.strokeRect(6, 6, 500, 116);
    ctx.fillStyle = direction === 'up' ? '#FACC15' : '#67E8F9';
    ctx.font = 'bold 40px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(direction === 'up' ? '🏛️ 2ND FLOOR GALLERY ⬆' : '⬇ BACK TO 1ST FLOOR ⬇', 256, 66);
  }
  const signTex = new THREE.CanvasTexture(signCanvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  const signMat = new THREE.MeshBasicMaterial({ map: signTex });
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.05, 0.16), signMat);
  const archY = direction === 'up' ? stepH * 4 + 3.2 : UPSTAIRS_Y + 3.55;
  signBoard.position.set(0, archY, totalLen * 0.32);
  g.add(signBoard);

  return g;
}

export function animateStoreRoomGroup(z5: THREE.Group, time: number): void {
  const spiders = z5.userData.spookySpiders as
    | {
        group: THREE.Group;
        mode: 'wall' | 'drop';
        baseX: number;
        baseY: number;
        baseZ: number;
        phase: number;
        thread?: THREE.Mesh;
      }[]
    | undefined;
  if (spiders) {
    for (let i = 0; i < spiders.length; i++) {
      const sp = spiders[i];
      if (sp.mode === 'wall') {
        sp.group.position.y = sp.baseY + Math.sin(time * 2.6 + sp.phase) * 0.55;
        sp.group.position.z = sp.baseZ + Math.cos(time * 1.9 + sp.phase) * 0.45;
      } else {
        const dy = Math.sin(time * 2.2 + sp.phase) * 0.45;
        sp.group.position.y = sp.baseY + dy;
        sp.group.rotation.y = Math.sin(time * 1.5 + sp.phase) * 0.5;
        if (sp.thread) {
          sp.thread.position.y = 6.82 - (6.82 - sp.group.position.y) * 0.5;
          sp.thread.scale.y = Math.max(0.3, (6.82 - sp.group.position.y) / 1.6);
        }
      }
    }
  }

  const pools = z5.userData.flickeringPools as THREE.Mesh[] | undefined;
  if (pools) {
    for (let i = 0; i < pools.length; i++) {
      const p = pools[i];
      const ph = (p.userData.phase as number) ?? 0;
      const flicker = 0.88 + Math.sin(time * 17 + ph) * 0.08 + Math.sin(time * 31 + ph) * 0.05;
      p.scale.setScalar(flicker);
    }
  }
}

export function buildRooftopGroup(
  segIdx: number,
  segLen: number,
  assets: ZoneSharedAssets,
): THREE.Group {
  const rg = new THREE.Group();

  // Sloped Terracotta & Pastel Peach House Roof Deck above indoor ceiling (y = 7.2..8.35)
  [-1, 1].forEach((side) => {
    const slope = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.24, segLen),
      assets.terracottaTileMat,
    );
    slope.position.set(side * 2.68, 7.68, 0);
    slope.rotation.z = -side * 0.24;
    rg.add(slope);

    // Outer cream fascia eave trim
    const eave = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.34, segLen),
      assets.roofTrimMat,
    );
    eave.position.set(side * 5.4, 7.04, 0);
    rg.add(eave);

    // Raised pastel & terracotta horizontal shingle ridges for strong forward speed feel
    for (let rz = -segLen * 0.45; rz <= segLen * 0.45; rz += 2.2) {
      const tileRidge = new THREE.Mesh(
        new THREE.BoxGeometry(5.4, 0.11, 0.38),
        Math.round(rz) % 2 === 0 ? assets.pastelPeachTileMat : assets.roofTrimMat,
      );
      tileRidge.position.set(side * 2.66, 7.82, rz);
      tileRidge.rotation.z = -side * 0.24;
      rg.add(tileRidge);
    }
  });

  // Central Golden/Cream Ridge Beam crowning the house roof
  const ridgeCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.22, segLen, 8),
    assets.roofTrimMat,
  );
  ridgeCap.rotation.x = Math.PI / 2;
  ridgeCap.position.set(0, 8.35, 0);
  rg.add(ridgeCap);

  // Cute Brick Chimneys on alternating sides & Warm Skylight Tiles
  const chimneySide = segIdx % 2 === 0 ? -1 : 1;
  const chimney = new THREE.Mesh(
    new THREE.BoxGeometry(0.82, 1.35, 0.82),
    assets.chimneyBrickMat,
  );
  chimney.position.set(chimneySide * 4.35, 8.15, -3.5);
  const chimneyRim = new THREE.Mesh(
    new THREE.BoxGeometry(0.98, 0.18, 0.98),
    assets.roofTrimMat,
  );
  chimneyRim.position.set(chimneySide * 4.35, 8.88, -3.5);
  rg.add(chimney, chimneyRim);

  // Fluffy White Clouds drifting in the sky beside and above the flight path
  const clouds: THREE.Group[] = [];
  [
    [-6.6, 12.2, -5.5, 1.25],
    [6.8, 13.0, 1.5, 1.35],
    [-4.8, 15.0, 6.0, 1.05],
    [5.2, 14.6, -7.5, 1.1],
  ].forEach(([cx, cy, cz, cs], cIdx) => {
    const cloud = new THREE.Group();
    [
      [0, 0, 0, 1.0],
      [-0.85, -0.14, 0.15, 0.72],
      [0.85, -0.1, -0.1, 0.78],
      [0.2, 0.35, 0.1, 0.68],
    ].forEach(([px, py, pz, pr]) => {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(pr, 10, 8), assets.cloudWhiteMat);
      puff.position.set(px, py, pz);
      cloud.add(puff);
    });
    cloud.position.set(cx, cy, cz);
    cloud.scale.setScalar(cs);
    cloud.userData.baseX = cx;
    cloud.userData.phase = segIdx * 1.4 + cIdx * 1.7;
    rg.add(cloud);
    clouds.push(cloud);
  });

  // ==================== ASYMMETRIC ROOFTOP SCENERY ====================
  // LEFT SIDE ONLY (x < 0): Colourful City Buildings & glowing windows
  const cityPalette = [0xff758f, 0x38bdf8, 0xfbbf24, 0xa78bfa, 0x34d399, 0xfb923c];
  [-7.0, -0.5, 6.2].forEach((bz, bIdx) => {
    const h = 5.4 + ((segIdx + bIdx) % 3) * 2.5;
    const w = 2.8 + (bIdx % 2) * 0.9;
    const distX = -(10.8 + ((bIdx + segIdx) % 3) * 2.1);
    const bColor = cityPalette[(segIdx + bIdx * 2) % cityPalette.length];
    const tower = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, 3.6),
      new THREE.MeshStandardMaterial({ color: bColor, roughness: 0.65 }),
    );
    tower.position.set(distX, 3.6 + h * 0.5, bz);
    const roofRim = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.28, 0.25, 3.85),
      assets.roofTrimMat,
    );
    roofRim.position.set(distX, 3.6 + h + 0.12, bz);
    rg.add(tower, roofRim);

    // Glowing yellow window strips facing the flight path
    for (let wy = 0; wy < 3; wy++) {
      const win = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.44, 1.9),
        assets.skylineWinMat,
      );
      win.position.set(distX + w * 0.5 + 0.05, 5.2 + wy * 1.25, bz);
      rg.add(win);
    }
  });

  // RIGHT SIDE ONLY (x > 0): Lush Green & Blossom 3D Trees & Bushes
  [-7.2, -1.8, 3.6, 7.8].forEach((tz, tIdx) => {
    const isBlossom = (segIdx + tIdx) % 3 === 1;
    const treeX = 8.9 + (tIdx % 2) * 2.1;
    const treeH = 2.8 + (tIdx % 2) * 0.9;

    const treeGroup = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.34, treeH, 8),
      assets.walnutMat,
    );
    trunk.position.set(0, treeH * 0.5, 0);
    treeGroup.add(trunk);

    const leafMat = isBlossom
      ? assets.blossomCanopyMat
      : tIdx % 2 === 0
        ? assets.treeCanopyMat
        : assets.treeCanopyDarkMat;

    [
      [0, treeH + 0.75, 0, 1.35],
      [-0.75, treeH + 0.35, 0.45, 0.95],
      [0.75, treeH + 0.4, -0.4, 1.0],
      [0.1, treeH + 1.45, 0.1, 0.92],
    ].forEach(([lx, ly, lz, lr]) => {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(lr, 12, 10), leafMat);
      puff.position.set(lx, ly, lz);
      treeGroup.add(puff);
    });

    treeGroup.position.set(treeX, 5.1, tz);
    rg.add(treeGroup);

    // Lush low bush beside each tree
    const bush = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.85, 1),
      isBlossom ? assets.blossomCanopyMat : assets.treeCanopyMat,
    );
    bush.scale.set(1.2, 0.8, 1.2);
    bush.position.set(treeX - 1.4, 6.2, tz + 1.8);
    rg.add(bush);
  });

  rg.userData.skyClouds = clouds;
  return rg;
}

export function animateRooftopGroup(rg: THREE.Group, time: number): void {
  const clouds = rg.userData.skyClouds as THREE.Group[] | undefined;
  if (!clouds) return;
  for (let i = 0; i < clouds.length; i++) {
    const c = clouds[i];
    const baseX = (c.userData.baseX as number) ?? c.position.x;
    const ph = (c.userData.phase as number) ?? 0;
    c.position.x = baseX + Math.sin(time * 0.45 + ph) * 0.65;
  }
}

export function buildBasementGroup(
  segIdx: number,
  segLen: number,
  assets: ZoneSharedAssets,
): THREE.Group {
  const g = new THREE.Group();
  const baseY = BASEMENT_Y;

  // 1. Dark Concrete Floor (#161922) at y = -4.5
  const floorDeck = new THREE.Mesh(
    new THREE.BoxGeometry(10.8, 0.28, segLen),
    assets.basementFloorMat,
  );
  floorDeck.position.set(0, baseY - 0.14, 0);
  floorDeck.receiveShadow = true;
  g.add(floorDeck);

  // 2. Dark Stone Basement Ceiling (y = +1.05, well above camera y = -0.95) + Overhead Cellar Pipes & Hanging Bulbs
  const ceilY = baseY + 5.55;
  const ceilSlab = new THREE.Mesh(
    new THREE.BoxGeometry(10.8, 0.24, segLen),
    assets.basementCeilMat,
  );
  ceilSlab.position.set(0, ceilY, 0);
  g.add(ceilSlab);

  // Overhead horizontal iron pipes
  [-3.4, -2.8, 3.0].forEach((px, pIdx) => {
    const pipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, segLen, 10),
      pIdx === 1 ? assets.copperMat : assets.basementPipeMat,
    );
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(px, ceilY - 0.28 - pIdx * 0.08, 0);
    g.add(pipe);
  });

  // Ceiling cross-beams & flickering hanging cellar bulbs (kept high near ceiling so camera never clips)
  const hangingBulbs: { bulb: THREE.Mesh; baseScale: number; phase: number }[] = [];
  [-5.5, 5.5].forEach((bz, bIdx) => {
    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(10.2, 0.28, 0.45),
      assets.agedCrateDarkMat,
    );
    beam.position.set(0, ceilY - 0.22, bz);
    g.add(beam);

    // Suspended cellar cage bulb flanking overhead at x = ±1.8 (clear center line)
    const cordX = (segIdx + bIdx) % 2 === 0 ? -1.8 : 1.8;
    const cord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.65, 6),
      assets.rustIronMat,
    );
    cord.position.set(cordX, ceilY - 0.6, bz);
    const shade = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.18, 10),
      assets.rustIronMat,
    );
    shade.position.set(cordX, ceilY - 0.94, bz);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 10, 8),
      assets.basementBulbGlowMat,
    );
    bulb.position.set(cordX, ceilY - 1.06, bz);
    g.add(cord, shade, bulb);
    hangingBulbs.push({ bulb, baseScale: 1.0, phase: segIdx * 1.7 + bIdx * 2.4 });
  });

  // ==================== A. DARK OLD BASEMENT CLUTTER WALLS ====================
  const clutterWallsGroup = new THREE.Group();
  [-1, 1].forEach((side, sideIdx) => {
    const wx = side * 4.95;
    const inward = -side;

    // Pitch-dark stone/brick basement wall (#090B10)
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 5.75, segLen),
      assets.basementWallMat,
    );
    wall.position.set(wx, baseY + 2.8, 0);
    clutterWallsGroup.add(wall);

    // Vertical dark stone buttresses + cobwebs in upper corners
    [-10, 0, 10].forEach((pz, pIdx) => {
      const pillar = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 5.65, 0.72),
        assets.storeTrimMat,
      );
      pillar.position.set(wx + inward * 0.12, baseY + 2.8, pz);
      clutterWallsGroup.add(pillar);

      if (pIdx === 1) {
        const web = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), assets.cobwebMat);
        web.position.set(wx + inward * 0.45, ceilY - 0.85, pz + 0.55);
        web.rotation.y = inward * Math.PI * 0.42;
        clutterWallsGroup.add(web);
      }
    });

    // Vertical cellar pipe with valve wheel
    const vPipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 5.2, 8),
      assets.basementPipeMat,
    );
    vPipe.position.set(wx + inward * 0.34, baseY + 2.6, -4.2);
    const valve = new THREE.Mesh(
      new THREE.TorusGeometry(0.22, 0.04, 6, 12),
      assets.copperMat,
    );
    valve.rotation.y = Math.PI / 2;
    valve.position.set(wx + inward * 0.48, baseY + 2.1, -4.2);
    clutterWallsGroup.add(vPipe, valve);

    // Dusty Old Wooden Trunk (outside playable lane at |x| = 4.3)
    const trunk = new THREE.Group();
    const trunkBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.88, 0.65, 1.45),
      assets.basementTrunkMat,
    );
    trunkBox.position.y = 0.325;
    const trunkLid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.44, 0.44, 1.45, 10, 1, false, 0, Math.PI),
      assets.agedCrateMat,
    );
    trunkLid.rotation.x = Math.PI / 2;
    trunkLid.rotation.z = Math.PI / 2;
    trunkLid.position.y = 0.65;
    const strapA = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.68, 0.1),
      assets.rustIronMat,
    );
    strapA.position.set(0, 0.34, -0.45);
    const strapB = strapA.clone();
    strapB.position.z = 0.45;
    const clasp = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.18, 0.18),
      assets.brassMat,
    );
    clasp.position.set(inward * 0.46, 0.56, 0);
    trunk.add(trunkBox, trunkLid, strapA, strapB, clasp);
    trunk.position.set(wx + inward * 0.72, baseY, -6.4 + sideIdx * 1.2);
    clutterWallsGroup.add(trunk);

    // Stacked Vintage Crates
    const crateStack = new THREE.Group();
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.86, 0.86), assets.agedCrateMat);
    c1.position.y = 0.43;
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.72, 0.72), assets.agedCrateDarkMat);
    c2.position.set(0, 1.22, 0.08);
    c2.rotation.y = 0.28;
    crateStack.add(c1, c2);
    crateStack.position.set(wx + inward * 0.7, baseY, 5.8 - sideIdx * 1.4);
    clutterWallsGroup.add(crateStack);

    // Antique Grandfather Clock (alternating sides)
    if ((segIdx + sideIdx) % 2 === 0) {
      const clock = new THREE.Group();
      const baseCab = new THREE.Mesh(
        new THREE.BoxGeometry(0.72, 2.35, 0.82),
        assets.walnutMat,
      );
      baseCab.position.y = 1.175;
      const hood = new THREE.Mesh(
        new THREE.BoxGeometry(0.8, 0.78, 0.9),
        assets.agedCrateDarkMat,
      );
      hood.position.y = 2.65;
      const dial = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.28, 0.08, 16),
        assets.basementClockDialMat,
      );
      dial.rotation.z = Math.PI / 2;
      dial.position.set(inward * 0.39, 2.65, 0);
      const pend = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 10, 8),
        assets.brassMat,
      );
      pend.position.set(inward * 0.36, 1.35, 0);
      clock.add(baseCab, hood, dial, pend);
      clock.position.set(wx + inward * 0.68, baseY, 0.4);
      clutterWallsGroup.add(clock);
    }
  });
  g.add(clutterWallsGroup);

  // ==================== B. 7-SECOND GLOWING 3D AQUARIUM SHOWCASE ====================
  const aquariumWallsGroup = new THREE.Group();
  aquariumWallsGroup.visible = false;

  const aquaSwimmers: {
    mesh: THREE.Group;
    baseZ: number;
    baseY: number;
    ampZ: number;
    speed: number;
    phase: number;
    facingSign: number;
  }[] = [];
  const aquaJellies: {
    mesh: THREE.Group;
    baseY: number;
    phase: number;
  }[] = [];
  const aquaBubbles: {
    mesh: THREE.Mesh;
    phase: number;
    speed: number;
  }[] = [];

  [-1, 1].forEach((side, sideIdx) => {
    const inward = -side;
    const glassX = side * 4.22;
    const backX = side * 5.45;
    const tankCenterX = side * 4.82;
    const tankLen = segLen - 1.6;
    const tankBottomY = baseY + 0.68;
    const tankHeight = 3.55;
    const tankCenterY = tankBottomY + tankHeight * 0.5;

    // Luminous blue-cyan water backplate lighting up the dark basement
    const backWall = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, tankHeight, tankLen),
      assets.aquariumWaterBackMat,
    );
    backWall.position.set(backX, tankCenterY, 0);
    aquariumWallsGroup.add(backWall);

    // Dark stone border pillar framing each aquarium bay
    [-segLen * 0.48, segLen * 0.48].forEach((fz) => {
      const frameCol = new THREE.Mesh(
        new THREE.BoxGeometry(1.45, 5.5, 1.4),
        assets.storeTrimMat,
      );
      frameCol.position.set(tankCenterX, baseY + 2.75, fz);
      aquariumWallsGroup.add(frameCol);
    });

    // Sleek Bottom Pedestal & Top Canopy Header + Bright Cyan LED Strips
    const pedestal = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.68, tankLen),
      assets.basementPipeMat,
    );
    pedestal.position.set(tankCenterX, baseY + 0.34, 0);
    const topCanopy = new THREE.Mesh(
      new THREE.BoxGeometry(1.42, 1.35, tankLen),
      assets.basementPipeMat,
    );
    topCanopy.position.set(tankCenterX, tankBottomY + tankHeight + 0.68, 0);
    const ledTop = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.1, tankLen),
      assets.aquariumLedTrimMat,
    );
    ledTop.position.set(glassX + inward * 0.04, tankBottomY + tankHeight - 0.05, 0);
    const ledBot = ledTop.clone();
    ledBot.position.y = tankBottomY + 0.05;
    aquariumWallsGroup.add(pedestal, topCanopy, ledTop, ledBot);

    // Glowing Seabed Sand inside Tank
    const seabed = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.16, tankLen - 0.2),
      assets.aquariumSandMat,
    );
    seabed.position.set(tankCenterX, tankBottomY + 0.08, 0);
    aquariumWallsGroup.add(seabed);

    // Crystal-Clear Glass Front Pane (transparent + depthWrite false so interior fish stay crisp!)
    const frontGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(tankLen - 0.2, tankHeight - 0.16),
      assets.aquariumGlassMat,
    );
    frontGlass.position.set(glassX, tankCenterY, 0);
    frontGlass.rotation.y = inward * Math.PI * 0.5;
    frontGlass.renderOrder = 4;
    aquariumWallsGroup.add(frontGlass);

    // Underwater Glowing Coral Reefs & Swaying Kelp Plants
    [-6.8, -2.2, 2.6, 6.8].forEach((cz, cIdx) => {
      const coralMat = cIdx % 2 === 0 ? assets.aquariumCoralPinkMat : assets.aquariumCoralOrangeMat;
      const coral = new THREE.Group();
      for (let b = 0; b < 3; b++) {
        const branch = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.11, 0.42 + b * 0.12, 6, 10),
          coralMat,
        );
        branch.position.set((b - 1) * 0.12, 0.28 + b * 0.06, (b - 1) * 0.16);
        branch.rotation.z = (b - 1) * 0.28;
        coral.add(branch);
      }
      coral.position.set(tankCenterX + (cIdx % 2 === 0 ? 0.12 : -0.1), tankBottomY + 0.16, cz);
      aquariumWallsGroup.add(coral);

      // Tall swaying glowing kelp blades
      for (let k = 0; k < 3; k++) {
        const kelpH = 1.15 + ((cIdx + k) % 3) * 0.42;
        const kelp = new THREE.Mesh(
          new THREE.ConeGeometry(0.12, kelpH, 6),
          assets.aquariumKelpMat,
        );
        kelp.position.set(
          tankCenterX + (k - 1) * 0.16,
          tankBottomY + 0.15 + kelpH * 0.5,
          cz + 1.4 + k * 0.35,
        );
        aquariumWallsGroup.add(kelp);
      }
    });

    // Bubbling Air Streams rising from seabed to tank top
    [-5.0, 0.2, 5.4].forEach((bz, bIdx) => {
      for (let bi = 0; bi < 4; bi++) {
        const bubble = new THREE.Mesh(
          new THREE.SphereGeometry(0.06 + (bi % 2) * 0.03, 8, 6),
          assets.aquariumBubbleMat,
        );
        bubble.position.set(
          tankCenterX + (bi % 2 === 0 ? -0.12 : 0.12),
          tankBottomY + 0.4,
          bz + (bi - 1.5) * 0.15,
        );
        aquariumWallsGroup.add(bubble);
        aquaBubbles.push({
          mesh: bubble,
          phase: segIdx * 1.1 + sideIdx * 1.9 + bIdx * 0.9 + bi * 0.25,
          speed: 0.72 + (bi % 3) * 0.16,
        });
      }
    });

    // Swimming 3D Tropical Fish (body + tail fin + dorsal fin)
    const fishMats = [
      assets.aquariumFishOrangeMat,
      assets.aquariumFishBlueMat,
      assets.aquariumFishGoldMat,
    ];
    [-6.2, -1.8, 2.4, 6.2].forEach((fz, fIdx) => {
      const fish = new THREE.Group();
      const fMat = fishMats[(fIdx + segIdx + sideIdx) % fishMats.length];
      const fBody = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), fMat);
      fBody.scale.set(0.62, 0.88, 1.45);
      const tailFin = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.28, 4), fMat);
      tailFin.rotation.x = Math.PI / 2;
      tailFin.scale.set(0.35, 1, 1);
      tailFin.position.set(0, 0, -0.34);
      const dorsal = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.2, 4), assets.aquariumLedTrimMat);
      dorsal.position.set(0, 0.22, -0.02);
      const fEye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), assets.spiderBodyMat);
      fEye.position.set(inward * 0.11, 0.06, 0.18);
      fish.add(fBody, tailFin, dorsal, fEye);

      const fishY = tankBottomY + 1.05 + (fIdx % 3) * 0.75;
      fish.position.set(tankCenterX + (fIdx % 2 === 0 ? -0.1 : 0.1), fishY, fz);
      aquariumWallsGroup.add(fish);
      aquaSwimmers.push({
        mesh: fish,
        baseZ: fz,
        baseY: fishY,
        ampZ: 1.5,
        speed: 1.25 + (fIdx % 3) * 0.35,
        phase: segIdx * 1.4 + sideIdx * 2.2 + fIdx * 1.1,
        facingSign: fIdx % 2 === 0 ? 1 : -1,
      });
    });

    // Glowing 3D Jellyfish with trailing neon tentacles
    [-3.8, 3.8].forEach((jz, jIdx) => {
      const jelly = new THREE.Group();
      const jMat = (jIdx + sideIdx) % 2 === 0 ? assets.aquariumJellyCyanMat : assets.aquariumJellyMagentaMat;
      const bell = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
        jMat,
      );
      bell.position.y = 0.08;
      jelly.add(bell);
      for (let t = 0; t < 4; t++) {
        const ang = (t * Math.PI) / 2;
        const tentacle = new THREE.Mesh(
          new THREE.CylinderGeometry(0.022, 0.01, 0.52, 6),
          jMat,
        );
        tentacle.position.set(Math.cos(ang) * 0.11, -0.18, Math.sin(ang) * 0.11);
        jelly.add(tentacle);
      }
      const jellyY = tankBottomY + 2.05 + (jIdx % 2) * 0.45;
      jelly.position.set(tankCenterX, jellyY, jz);
      aquariumWallsGroup.add(jelly);
      aquaJellies.push({
        mesh: jelly,
        baseY: jellyY,
        phase: segIdx * 1.9 + sideIdx * 1.3 + jIdx * 2.0,
      });
    });
  });

  // ==================== C. OVERHEAD GLASS CEILING AQUARIUM TUNNEL ====================
  const ceilingTankTopY = baseY + 5.2;
  const ceilingTankBottomY = baseY + 3.8;
  const ceilingWaterBack = new THREE.Mesh(
    new THREE.BoxGeometry(7.6, 0.2, segLen),
    assets.aquariumWaterBackMat,
  );
  ceilingWaterBack.position.set(0, ceilingTankTopY, 0);
  aquariumWallsGroup.add(ceilingWaterBack);

  const overheadGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(7.6, segLen - 0.2),
    assets.aquariumGlassMat,
  );
  overheadGlass.position.set(0, ceilingTankBottomY, 0);
  overheadGlass.rotation.x = Math.PI / 2;
  overheadGlass.renderOrder = 4;
  aquariumWallsGroup.add(overheadGlass);

  [-4.0, 0, 4.0].forEach((cz, oIdx) => {
    const oFish = new THREE.Group();
    const fMat = [assets.aquariumFishOrangeMat, assets.aquariumFishBlueMat, assets.aquariumFishGoldMat][oIdx % 3];
    const fBody = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), fMat);
    fBody.scale.set(0.6, 0.85, 1.4);
    oFish.add(fBody);
    oFish.position.set((oIdx - 1) * 1.8, baseY + 4.25, cz);
    aquariumWallsGroup.add(oFish);
    aquaSwimmers.push({
      mesh: oFish,
      baseZ: cz,
      baseY: baseY + 4.25,
      ampZ: 1.2,
      speed: 1.1 + oIdx * 0.2,
      phase: segIdx * 1.2 + oIdx * 1.5,
      facingSign: 1,
    });
  });

  g.add(aquariumWallsGroup);
  g.userData.clutterWallsGroup = clutterWallsGroup;
  g.userData.aquariumWallsGroup = aquariumWallsGroup;
  g.userData.hangingBulbs = hangingBulbs;
  g.userData.aquaSwimmers = aquaSwimmers;
  g.userData.aquaJellies = aquaJellies;
  g.userData.aquaBubbles = aquaBubbles;
  g.userData.tankBottomY = baseY + 0.68;

  return g;
}

export function animateBasementGroup(
  basementGroup: THREE.Group,
  time: number,
  aquariumActive: boolean,
): void {
  const hangingBulbs = basementGroup.userData.hangingBulbs as
    | { bulb: THREE.Mesh; baseScale: number; phase: number }[]
    | undefined;
  if (hangingBulbs) {
    for (let i = 0; i < hangingBulbs.length; i++) {
      const hb = hangingBulbs[i];
      const flicker = 0.84 + Math.sin(time * 9.5 + hb.phase) * 0.12 + Math.sin(time * 23 + hb.phase) * 0.06;
      hb.bulb.scale.setScalar(aquariumActive ? 1.05 : flicker);
    }
  }

  if (!aquariumActive) return;

  const swimmers = basementGroup.userData.aquaSwimmers as
    | {
        mesh: THREE.Group;
        baseZ: number;
        baseY: number;
        ampZ: number;
        speed: number;
        phase: number;
        facingSign: number;
      }[]
    | undefined;
  if (swimmers) {
    for (let i = 0; i < swimmers.length; i++) {
      const f = swimmers[i];
      const wave = Math.sin(time * f.speed + f.phase);
      const vel = Math.cos(time * f.speed + f.phase);
      f.mesh.position.z = f.baseZ + wave * f.ampZ;
      f.mesh.position.y = f.baseY + Math.sin(time * 2.2 + f.phase) * 0.22;
      f.mesh.rotation.y = vel >= 0 ? 0 : Math.PI;
      f.mesh.rotation.z = Math.sin(time * 6.5 + f.phase) * 0.08;
    }
  }

  const jellies = basementGroup.userData.aquaJellies as
    | { mesh: THREE.Group; baseY: number; phase: number }[]
    | undefined;
  if (jellies) {
    for (let i = 0; i < jellies.length; i++) {
      const j = jellies[i];
      const pulse = Math.sin(time * 2.8 + j.phase);
      j.mesh.position.y = j.baseY + pulse * 0.34;
      j.mesh.scale.set(1 + pulse * 0.1, 1 - pulse * 0.12, 1 + pulse * 0.1);
    }
  }

  const bubbles = basementGroup.userData.aquaBubbles as
    | { mesh: THREE.Mesh; phase: number; speed: number }[]
    | undefined;
  const tankBottomY = (basementGroup.userData.tankBottomY as number) ?? BASEMENT_Y + 0.68;
  if (bubbles) {
    for (let i = 0; i < bubbles.length; i++) {
      const b = bubbles[i];
      const progress = ((time * b.speed + b.phase) % 1 + 1) % 1;
      b.mesh.position.y = tankBottomY + 0.25 + progress * 3.05;
    }
  }
}

export function buildBasementStaircaseRampMesh(
  direction: 'down_to_basement' | 'up_from_basement',
  assets: ZoneSharedAssets,
): THREE.Group {
  const g = new THREE.Group();
  const steps = 14;
  const totalLen = 11.2; // z spans [-5.6 .. +5.6]
  const stepDepth = totalLen / steps;
  const depthDrop = Math.abs(BASEMENT_Y);

  // 14 Wide 3-Lane Concrete & Iron Basement Steps (y = 0 <-> y = -4.5)
  for (let i = 0; i < steps; i++) {
    const frac = (i + 1) / steps;
    const topY =
      direction === 'down_to_basement' ? -frac * depthDrop : BASEMENT_Y + frac * depthDrop;
    const zCenter = totalLen * 0.5 - (i + 0.5) * stepDepth; // +5.6 -> -5.6
    const blockBottom = BASEMENT_Y - 0.3;
    const blockH = Math.max(0.25, topY - blockBottom);
    const tread = new THREE.Mesh(
      new THREE.BoxGeometry(8.4, blockH, stepDepth + 0.04),
      assets.basementWallMat,
    );
    tread.position.set(0, blockBottom + blockH * 0.5, zCenter);
    const glowStrip = new THREE.Mesh(
      new THREE.BoxGeometry(7.8, 0.055, 0.085),
      assets.aquariumLedTrimMat,
    );
    glowStrip.position.set(0, topY + 0.015, zCenter + stepDepth * 0.44);
    g.add(tread, glowStrip);
  }

  // Approach & Exit floor bridges so 1st floor (y=0) and basement (y=-4.5) meet with ZERO floor slicing!
  const firstFloorBridge = new THREE.Mesh(
    new THREE.BoxGeometry(10.6, 0.28, 20.0),
    assets.stairOakMat,
  );
  firstFloorBridge.position.set(
    0,
    -0.145,
    direction === 'down_to_basement' ? totalLen * 0.5 + 10.0 : -totalLen * 0.5 - 10.0,
  );
  g.add(firstFloorBridge);

  const basementBridge = new THREE.Mesh(
    new THREE.BoxGeometry(10.8, 0.28, 22.0),
    assets.basementFloorMat,
  );
  basementBridge.position.set(
    0,
    BASEMENT_Y - 0.146,
    direction === 'down_to_basement' ? -totalLen * 0.5 - 11.0 : totalLen * 0.5 + 11.0,
  );
  g.add(basementBridge);

  // Dark Stone Stairwell Side Walls & Wrought-Iron Handrails
  const angle = Math.atan2(depthDrop, totalLen);
  const railLen = Math.hypot(depthDrop, totalLen);
  [-4.35, 4.35].forEach((rx) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, railLen), assets.basementPipeMat);
    rail.position.set(rx, BASEMENT_Y * 0.5 + 0.96, 0);
    rail.rotation.x = direction === 'down_to_basement' ? -angle : angle;
    g.add(rail);

    const postFront = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.05, 8), assets.copperMat);
    postFront.position.set(rx, (direction === 'down_to_basement' ? 0 : BASEMENT_Y) + 0.52, totalLen * 0.5);
    const postBack = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.05, 8), assets.copperMat);
    postBack.position.set(rx, (direction === 'down_to_basement' ? BASEMENT_Y : 0) + 0.52, -totalLen * 0.5);
    g.add(postFront, postBack);

    const sideWall = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 7.6, totalLen + 22.0),
      assets.basementWallMat,
    );
    sideWall.position.set(rx + (rx < 0 ? -0.45 : 0.45), BASEMENT_Y + 3.6, 0);
    g.add(sideWall);
  });

  // Glowing Neon Basement Sign Archway
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 512;
  signCanvas.height = 128;
  const ctx = signCanvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = direction === 'down_to_basement' ? '#090B10' : '#0F1E36';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = direction === 'down_to_basement' ? '#22D3EE' : '#FACC15';
    ctx.lineWidth = 10;
    ctx.strokeRect(6, 6, 500, 116);
    ctx.fillStyle = direction === 'down_to_basement' ? '#67E8F9' : '#FACC15';
    ctx.font = 'bold 36px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      direction === 'down_to_basement' ? '⬇️ DOWNSTAIRS TO BASEMENT' : '⬆️ BACK UPSTAIRS ⬆️',
      256,
      66,
    );
  }
  const signTex = new THREE.CanvasTexture(signCanvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  const signMat = new THREE.MeshBasicMaterial({ map: signTex });
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(5.8, 1.05, 0.16), signMat);
  const archY = direction === 'down_to_basement' ? 3.2 : BASEMENT_Y + 3.55;
  signBoard.position.set(0, archY, totalLen * 0.35);
  g.add(signBoard);

  return g;
}
