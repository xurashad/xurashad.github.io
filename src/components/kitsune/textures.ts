import * as THREE from "three";

export function createFurBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, 256, 256);

  // Seamless directional fur-strand micro-relief
  for (let i = 0; i < 420; i++) {
    const x = (i * 47) % 256;
    const y = (i * 83) % 256;
    const bright = i % 2 === 0 ? "rgba(218,218,218,0.32)" : "rgba(64,64,64,0.28)";
    ctx.strokeStyle = bright;
    ctx.lineWidth = i % 3 === 0 ? 1.8 : 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + ((i % 3) - 1) * 1.5, y + 22);
    ctx.stroke();
    if (y + 22 > 256) {
      ctx.beginPath();
      ctx.moveTo(x, y - 256);
      ctx.lineTo(x + ((i % 3) - 1) * 1.5, y - 256 + 22);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.needsUpdate = true;
  return tex;
}

export function createHeadFurTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  // With phiStart = -PI/2: u=0.5 (x=256) is front face (+Z), u=0/1 (x=0/512) is back (-Z)
  const vGrad = ctx.createLinearGradient(0, 0, 0, 512);
  vGrad.addColorStop(0.0, "#9ecfff");
  vGrad.addColorStop(0.24, "#cfeaff");
  vGrad.addColorStop(0.48, "#f7faff");
  vGrad.addColorStop(1.0, "#ffffff");
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, 512, 512);

  // Soft pastel lavender tint along the back/temple sides
  const hSide = ctx.createLinearGradient(0, 0, 512, 0);
  hSide.addColorStop(0.0, "rgba(180, 152, 248, 0.44)");
  hSide.addColorStop(0.22, "rgba(180, 152, 248, 0.09)");
  hSide.addColorStop(0.5, "rgba(255, 255, 255, 0)");
  hSide.addColorStop(0.78, "rgba(180, 152, 248, 0.09)");
  hSide.addColorStop(1.0, "rgba(180, 152, 248, 0.44)");
  ctx.fillStyle = hSide;
  ctx.fillRect(0, 0, 512, 512);

  // Luminous snowy face highlight centered around u=0.5 (x=256)
  const faceGlow = ctx.createRadialGradient(256, 290, 24, 256, 280, 154);
  faceGlow.addColorStop(0.0, "rgba(255, 255, 255, 0.98)");
  faceGlow.addColorStop(0.7, "rgba(244, 249, 255, 0.65)");
  faceGlow.addColorStop(1.0, "rgba(240, 248, 255, 0)");
  ctx.fillStyle = faceGlow;
  ctx.fillRect(0, 0, 512, 512);

  // Soft ambient occlusion in left & right orbital eye sockets
  for (const ex of [215, 297]) {
    const ao = ctx.createRadialGradient(ex, 248, 4, ex, 248, 34);
    ao.addColorStop(0.0, "rgba(167, 139, 250, 0.25)");
    ao.addColorStop(0.65, "rgba(196, 181, 253, 0.12)");
    ao.addColorStop(1.0, "rgba(196, 181, 253, 0)");
    ctx.fillStyle = ao;
    ctx.beginPath();
    ctx.arc(ex, 248, 34, 0, Math.PI * 2);
    ctx.fill();
  }

  // Delicate painted fur micro-strokes on forehead & crown
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 220; i++) {
    const x = (i * 73) % 512;
    const y = (i * 97) % 210;
    ctx.strokeStyle = i % 2 === 0 ? "rgba(255,255,255,0.28)" : "rgba(147,197,253,0.2)";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + ((i % 3) - 1) * 4, y + 18);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function createCheekFurTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;

  const grad = ctx.createLinearGradient(0, 256, 0, 0);
  grad.addColorStop(0.0, "#f7faff");
  grad.addColorStop(0.55, "#b5e6ff");
  grad.addColorStop(0.85, "#b394f6");
  grad.addColorStop(1.0, "#9572ec");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);

  for (let i = 0; i < 60; i++) {
    const x = (i * 31) % 128;
    const y = (i * 53) % 256;
    ctx.strokeStyle = "rgba(255,255,255,0.24)";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 24);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createBodyFurTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, "#eef7ff");
  grad.addColorStop(0.34, "#b3e3ff");
  grad.addColorStop(0.72, "#c4abfa");
  grad.addColorStop(1.0, "#9778e8");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 512);

  // Soft snowy luminous underbelly highlight for cuddle rolls
  const bellyGlow = ctx.createRadialGradient(128, 390, 14, 128, 390, 96);
  bellyGlow.addColorStop(0.0, "rgba(248, 251, 255, 0.72)");
  bellyGlow.addColorStop(1.0, "rgba(248, 251, 255, 0)");
  ctx.fillStyle = bellyGlow;
  ctx.fillRect(0, 260, 256, 252);

  for (let i = 0; i < 160; i++) {
    const x = (i * 53) % 256;
    const y = (i * 89) % 512;
    ctx.strokeStyle = "rgba(255,255,255,0.18)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + 28);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createTailFurTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d")!;

  const grad = ctx.createLinearGradient(0, 1024, 0, 0);
  grad.addColorStop(0.0, "#bce5ff");
  grad.addColorStop(0.08, "#d2eeff");
  grad.addColorStop(0.24, "#9be0ff");
  grad.addColorStop(0.48, "#b79cf7");
  grad.addColorStop(0.68, "#8e6ee4");
  grad.addColorStop(0.76, "#2c1e4a");
  grad.addColorStop(1.0, "#100f16");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 1024);

  const rootAO = ctx.createLinearGradient(0, 1024, 0, 920);
  rootAO.addColorStop(0.0, "rgba(88, 70, 185, 0.24)");
  rootAO.addColorStop(1.0, "rgba(88, 70, 185, 0)");
  ctx.fillStyle = rootAO;
  ctx.fillRect(0, 920, 512, 104);

  for (let i = 0; i < 420; i++) {
    const x = (i * 67) % 512;
    const y = 240 + ((i * 113) % 720);
    ctx.strokeStyle = i % 3 === 0 ? "rgba(255,255,255,0.26)" : "rgba(139,92,246,0.18)";
    ctx.lineWidth = i % 4 === 0 ? 3.2 : 1.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + ((i % 5) - 2) * 5, y - 52);
    ctx.stroke();
  }

  // Ink-brush flame tips
  ctx.fillStyle = "#100f16";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(512, 0);
  ctx.lineTo(512, 236);
  const teeth = 22;
  for (let i = teeth; i >= 0; i--) {
    const x = (i / teeth) * 512;
    const y = i % 2 === 0 ? 316 + ((i * 11) % 24) : 192 + ((i * 9) % 18);
    ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function createLegFurTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, "#eef7ff");
  grad.addColorStop(0.28, "#b7e4ff");
  grad.addColorStop(0.55, "#ab8ef2");
  grad.addColorStop(0.7, "#6f53bf");
  grad.addColorStop(1.0, "#100f16");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 160; i++) {
    const x = (i * 59) % 512;
    const y = 30 + ((i * 71) % 280);
    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + 36);
    ctx.stroke();
  }

  ctx.fillStyle = "#100f16";
  ctx.beginPath();
  ctx.moveTo(0, 512);
  ctx.lineTo(512, 512);
  ctx.lineTo(512, 345);
  const teeth = 16;
  for (let i = teeth; i >= 0; i--) {
    const x = (i / teeth) * 512;
    const y = i % 2 === 0 ? 298 + ((i * 7) % 14) : 368 + ((i * 9) % 12);
    ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function createEarFurTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  const grad = ctx.createLinearGradient(0, 512, 0, 0);
  grad.addColorStop(0.0, "#e6f4ff");
  grad.addColorStop(0.32, "#a5dcff");
  grad.addColorStop(0.56, "#a489ed");
  grad.addColorStop(0.68, "#14121b");
  grad.addColorStop(1.0, "#0f0e15");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 150; i++) {
    const x = (i * 61) % 512;
    const y = 180 + ((i * 83) % 300);
    ctx.strokeStyle = "rgba(255,255,255,0.2)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 34);
    ctx.stroke();
  }

  ctx.fillStyle = "#0f0e15";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(512, 0);
  ctx.lineTo(512, 196);
  const teeth = 14;
  for (let i = teeth; i >= 0; i--) {
    const x = (i / teeth) * 512;
    const y = i % 2 === 0 ? 236 : 148;
    ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function createChestLockTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  const grad = ctx.createLinearGradient(0, 512, 0, 0);
  grad.addColorStop(0.0, "#f2f8ff");
  grad.addColorStop(0.4, "#9ee0ff");
  grad.addColorStop(0.78, "#937ce8");
  grad.addColorStop(1.0, "#7c5fe0");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 512);

  const rootAO = ctx.createLinearGradient(0, 512, 0, 420);
  rootAO.addColorStop(0.0, "rgba(99, 102, 241, 0.16)");
  rootAO.addColorStop(1.0, "rgba(99, 102, 241, 0)");
  ctx.fillStyle = rootAO;
  ctx.fillRect(0, 420, 256, 92);

  for (let i = 0; i < 110; i++) {
    const x = (i * 41) % 256;
    const y = (i * 79) % 512;
    ctx.strokeStyle = i % 2 === 0 ? "rgba(255,255,255,0.24)" : "rgba(125,211,252,0.18)";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 42);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createStarryCrystalTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  const grad = ctx.createLinearGradient(0, 512, 0, 0);
  grad.addColorStop(0.0, "#3b2ea6");
  grad.addColorStop(0.28, "#4b69e6");
  grad.addColorStop(0.58, "#59b5ff");
  grad.addColorStop(0.84, "#9ee8ff");
  grad.addColorStop(1.0, "#e6faff");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = "rgba(235, 250, 255, 0.58)";
  ctx.lineWidth = 3;
  for (let x = 0; x < 512; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 512);
    ctx.lineTo(x + 32, 330);
    ctx.lineTo(x + 8, 170);
    ctx.lineTo(x + 30, 0);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x + 32, 330);
    ctx.lineTo(x + 64, 240);
    ctx.stroke();
  }

  for (let i = 0; i < 72; i++) {
    const x = (i * 89 + 23) % 512;
    const y = 90 + ((i * 71) % 390);
    const r = i % 5 === 0 ? 4.2 : 1.8;
    ctx.fillStyle = `rgba(255, 255, 255, ${0.55 + (i % 3) * 0.2})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function createIrisTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#160b2b";
  ctx.fillRect(0, 0, 512, 512);

  // Smooth high-contrast vertical anime gradient (deep indigo top -> rich amethyst mid -> glowing orchid bottom)
  const vGrad = ctx.createLinearGradient(0, 20, 0, 492);
  vGrad.addColorStop(0.0, "#240a52");
  vGrad.addColorStop(0.28, "#6b21a8");
  vGrad.addColorStop(0.56, "#9333ea");
  vGrad.addColorStop(0.84, "#d8b4fe");
  vGrad.addColorStop(1.0, "#f5d0fe");
  ctx.fillStyle = vGrad;
  ctx.beginPath();
  ctx.arc(256, 256, 236, 0, Math.PI * 2);
  ctx.fill();

  // Luminous glowing orchid-lilac lower iris crescent
  const lowerGlow = ctx.createRadialGradient(256, 368, 18, 256, 352, 165);
  lowerGlow.addColorStop(0.0, "rgba(245, 208, 254, 0.96)");
  lowerGlow.addColorStop(0.55, "rgba(216, 180, 254, 0.5)");
  lowerGlow.addColorStop(1.0, "rgba(147, 51, 234, 0)");
  ctx.fillStyle = lowerGlow;
  ctx.beginPath();
  ctx.arc(256, 256, 232, 0, Math.PI * 2);
  ctx.fill();

  // Delicate radial iris fibers
  for (let i = 0; i < 56; i++) {
    const a = (i / 56) * Math.PI * 2;
    ctx.strokeStyle = i % 2 === 0 ? "rgba(245, 208, 254, 0.28)" : "rgba(192, 132, 252, 0.18)";
    ctx.lineWidth = i % 2 === 0 ? 2.5 : 1.4;
    ctx.beginPath();
    ctx.moveTo(256 + Math.cos(a) * 86, 256 + Math.sin(a) * 86);
    ctx.lineTo(256 + Math.cos(a) * 214, 256 + Math.sin(a) * 214);
    ctx.stroke();
  }

  // Tiny starry nebula specks inside iris
  for (let i = 0; i < 20; i++) {
    const a = i * 0.94;
    const r = 120 + ((i * 29) % 75);
    ctx.fillStyle = i % 3 === 0 ? "rgba(224, 242, 254, 0.72)" : "rgba(253, 244, 255, 0.55)";
    ctx.beginPath();
    ctx.arc(256 + Math.cos(a) * r, 256 + Math.sin(a) * r, i % 4 === 0 ? 3.2 : 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dark twilight limbal ring
  ctx.strokeStyle = "rgba(22, 8, 46, 0.72)";
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(256, 256, 229, 0, Math.PI * 2);
  ctx.stroke();

  // Soft upper eyelid shadow
  const shadow = ctx.createLinearGradient(0, 16, 0, 240);
  shadow.addColorStop(0.0, "rgba(16, 6, 34, 0.88)");
  shadow.addColorStop(1.0, "rgba(16, 6, 34, 0)");
  ctx.fillStyle = shadow;
  ctx.fillRect(0, 0, 512, 240);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createWingWebTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  const grad = ctx.createLinearGradient(0, 512, 512, 0);
  grad.addColorStop(0.0, "#b9b4f7");
  grad.addColorStop(0.5, "#cbe7ff");
  grad.addColorStop(1.0, "#ebf7ff");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = "rgba(125, 211, 252, 0.48)";
  ctx.lineWidth = 3;
  for (let i = 0; i < 10; i++) {
    ctx.beginPath();
    ctx.moveTo(0, i * 56);
    ctx.quadraticCurveTo(256, i * 50 + 30, 512, i * 54);
    ctx.stroke();
  }

  // Delicate frost-star sparkles along wing membrane
  for (let i = 0; i < 28; i++) {
    const x = (i * 67 + 31) % 512;
    const y = (i * 97 + 19) % 512;
    ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
    ctx.beginPath();
    ctx.arc(x, y, i % 3 === 0 ? 2.6 : 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createAuraRuneTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  const radGrad = ctx.createRadialGradient(256, 256, 18, 256, 256, 250);
  radGrad.addColorStop(0.0, "rgba(186, 230, 253, 0.44)");
  radGrad.addColorStop(0.55, "rgba(167, 139, 250, 0.24)");
  radGrad.addColorStop(1.0, "rgba(56, 189, 248, 0.0)");
  ctx.fillStyle = radGrad;
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = "rgba(224, 242, 254, 0.76)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(256, 256, 218, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = "rgba(196, 181, 253, 0.65)";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(256, 256, 182, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const r0 = i % 2 === 0 ? 174 : 196;
    const r1 = 224;
    ctx.strokeStyle = i % 2 === 0 ? "rgba(224, 242, 254, 0.85)" : "rgba(167, 139, 250, 0.6)";
    ctx.lineWidth = i % 2 === 0 ? 3.5 : 2;
    ctx.beginPath();
    ctx.moveTo(256 + Math.cos(a) * r0, 256 + Math.sin(a) * r0);
    ctx.lineTo(256 + Math.cos(a) * r1, 256 + Math.sin(a) * r1);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;

  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 122);
  grad.addColorStop(0.0, "rgba(15, 16, 46, 0.44)");
  grad.addColorStop(0.55, "rgba(26, 24, 68, 0.2)");
  grad.addColorStop(1.0, "rgba(26, 24, 68, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
