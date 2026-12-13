import { DOOF_REQUIRED_MASS, START_MASS } from './constants';
import {
  DoofenshmirtzBoss,
  FoodItem,
  GameWorld,
  PlayerState,
  TownPerson,
} from './types';

export function renderWorld(
  ctx: CanvasRenderingContext2D,
  world: GameWorld,
  viewW: number,
  viewH: number,
  timeSec: number
): void {
  ctx.save();

  // 1. Sky gradient (crisp sunny cartoon afternoon)
  const skyGrad = ctx.createLinearGradient(0, 0, 0, viewH);
  skyGrad.addColorStop(0, '#38BDF8');
  skyGrad.addColorStop(0.65, '#BAE6FD');
  skyGrad.addColorStop(1, '#FEF3C7');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, viewW, viewH);

  // Camera transform
  const zoom = world.cameraZoom;
  const shakeX =
    world.shakeTimer > 0 ? (Math.random() - 0.5) * 2 * world.shakeIntensity : 0;
  const shakeY =
    world.shakeTimer > 0 ? (Math.random() - 0.5) * 2 * world.shakeIntensity : 0;

  // Clamp cameraX to world bounds smoothly
  const halfSpan = (viewW * 0.5) / zoom;
  const clampedCamX = Math.max(halfSpan, Math.min(world.worldWidth - halfSpan, world.cameraX));
  const screenGroundY = viewH * 0.78;

  // Parallax clouds (slow)
  drawClouds(ctx, clampedCamX, viewW, viewH, timeSec);

  // Parallax suburban skyline & Doofenshmirtz Evil Incorporated Tower
  drawBackgroundSkyline(ctx, clampedCamX, screenGroundY, zoom, viewW);

  // Apply world-space camera
  ctx.save();
  ctx.translate(viewW / 2 + shakeX, screenGroundY + shakeY);
  ctx.scale(zoom, zoom);
  ctx.translate(-clampedCamX, 0);

  // Ground / Street
  drawStreet(ctx, world.worldWidth, viewH / zoom);

  // Shockwaves
  for (const sw of world.shockwaves) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, sw.alpha);
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(sw.x, world.groundY - 4, sw.radius, sw.radius * 0.24, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Foods
  for (const food of world.foods) {
    drawFood(ctx, food);
  }

  // Townspeople
  for (const person of world.people) {
    drawPerson(ctx, person, world.player.mass);
  }

  // Dr. Heinz Doofenshmirtz
  drawDoofenshmirtz(ctx, world.doof, world.player.mass, timeSec);

  // Diet-Salad-Inator Projectiles
  for (const proj of world.projectiles) {
    ctx.save();
    ctx.translate(proj.x, proj.y);
    ctx.rotate(proj.rotation);
    if (proj.kind === 'broccoli') {
      // Cartoon flying broccoli
      ctx.fillStyle = '#84CC16';
      ctx.fillRect(-4, 2, 8, 12);
      ctx.fillStyle = '#15803D';
      ctx.beginPath();
      ctx.arc(-6, -2, 8, 0, Math.PI * 2);
      ctx.arc(6, -2, 8, 0, Math.PI * 2);
      ctx.arc(0, -8, 9, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Glowing green diet beam
      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.roundRect(-16, -6, 32, 12, 6);
      ctx.fill();
      ctx.fillStyle = '#DCFCE7';
      ctx.beginPath();
      ctx.roundRect(-10, -2, 20, 4, 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Player (The Belly Bouncer)
  drawPlayer(ctx, world.player, timeSec);

  // Particles
  for (const pt of world.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.rotation);
    ctx.fillStyle = pt.color;
    if (pt.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(0, 0, pt.size, 0, Math.PI * 2);
      ctx.fill();
    } else if (pt.shape === 'rect') {
      ctx.fillRect(-pt.size, -pt.size * 0.6, pt.size * 2, pt.size * 1.2);
    } else {
      drawStar(ctx, 0, 0, 5, pt.size * 1.3, pt.size * 0.55);
    }
    ctx.restore();
  }

  // Floating Comic Callouts
  for (const c of world.callouts) {
    const alpha = Math.min(1, c.life / (c.maxLife * 0.35));
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.font = `800 ${Math.round(18 * c.scale)}px "Bricolage Grotesque", sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#0F172A';
    ctx.strokeText(c.text, c.x, c.y);
    ctx.fillStyle = c.color;
    ctx.fillText(c.text, c.x, c.y);
    ctx.restore();
  }

  ctx.restore();

  // Off-screen Doofenshmirtz direction indicator on right edge
  const doofScreenX = (world.doof.x - clampedCamX) * zoom + viewW / 2;
  if (doofScreenX > viewW - 30 && !world.doof.squashed) {
    drawDoofArrowIndicator(ctx, viewW - 24, viewH * 0.45, world.doof.vulnerable);
  } else if (doofScreenX < 30 && !world.doof.squashed) {
    drawDoofArrowIndicator(ctx, 24, viewH * 0.45, world.doof.vulnerable, true);
  }

  ctx.restore();
}

function drawClouds(
  ctx: CanvasRenderingContext2D,
  camX: number,
  viewW: number,
  viewH: number,
  timeSec: number
) {
  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  const clouds = [
    { baseX: 200, y: viewH * 0.14, scale: 1.1 },
    { baseX: 720, y: viewH * 0.22, scale: 0.85 },
    { baseX: 1280, y: viewH * 0.12, scale: 1.25 },
    { baseX: 1900, y: viewH * 0.2, scale: 0.95 },
    { baseX: 2450, y: viewH * 0.15, scale: 1.15 },
  ];
  for (const c of clouds) {
    const px = ((c.baseX - camX * 0.18 + timeSec * 8) % (viewW + 400)) - 150;
    ctx.save();
    ctx.translate(px, c.y);
    ctx.scale(c.scale, c.scale);
    ctx.beginPath();
    ctx.arc(0, 0, 28, 0, Math.PI * 2);
    ctx.arc(28, -8, 34, 0, Math.PI * 2);
    ctx.arc(62, -2, 26, 0, Math.PI * 2);
    ctx.arc(32, 10, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawBackgroundSkyline(
  ctx: CanvasRenderingContext2D,
  camX: number,
  screenGroundY: number,
  zoom: number,
  viewW: number
) {
  ctx.save();
  // Distant rolling hills
  ctx.fillStyle = '#86EFAC';
  ctx.beginPath();
  ctx.moveTo(0, screenGroundY);
  for (let x = 0; x <= viewW + 40; x += 40) {
    const wx = x + camX * 0.25;
    const h = 42 + Math.sin(wx * 0.004) * 26 + Math.cos(wx * 0.009) * 14;
    ctx.lineTo(x, screenGroundY - h * zoom);
  }
  ctx.lineTo(viewW, screenGroundY);
  ctx.closePath();
  ctx.fill();

  // Midground buildings & Evil Tower (parallax 0.55)
  ctx.save();
  ctx.translate(viewW / 2, screenGroundY);
  ctx.scale(zoom, zoom);
  ctx.translate(-camX * 0.65, 0);

  const buildings = [
    { x: 120, w: 120, h: 165, color: '#CBD5E1', roof: '#94A3B8' },
    { x: 320, w: 145, h: 120, color: '#FDE68A', roof: '#F59E0B' },
    { x: 560, w: 110, h: 190, color: '#E2E8F0', roof: '#64748B' },
    { x: 780, w: 160, h: 135, color: '#FECDD3', roof: '#FB7185' },
    { x: 1060, w: 130, h: 210, color: '#BFDBFE', roof: '#3B82F6' },
    { x: 1290, w: 150, h: 145, color: '#DDD6FE', roof: '#8B5CF6' },
  ];

  for (const b of buildings) {
    ctx.fillStyle = b.color;
    ctx.fillRect(b.x, -b.h, b.w, b.h);
    ctx.fillStyle = b.roof;
    ctx.fillRect(b.x - 6, -b.h - 12, b.w + 12, 14);
    // Windows
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    for (let wy = -b.h + 22; wy < -24; wy += 32) {
      for (let wx = b.x + 18; wx < b.x + b.w - 24; wx += 32) {
        ctx.fillRect(wx, wy, 16, 18);
      }
    }
  }

  // Iconic Wrench-Shaped Doofenshmirtz Evil Incorporated Tower!
  const tx = 1640;
  ctx.fillStyle = '#581C87';
  ctx.fillRect(tx - 65, -360, 130, 360);
  // Purple angled balcony / wrench head top
  ctx.fillStyle = '#7E22CE';
  ctx.beginPath();
  ctx.moveTo(tx - 95, -360);
  ctx.lineTo(tx - 95, -455);
  ctx.lineTo(tx - 40, -455);
  ctx.lineTo(tx - 40, -395);
  ctx.lineTo(tx + 40, -395);
  ctx.lineTo(tx + 40, -455);
  ctx.lineTo(tx + 95, -455);
  ctx.lineTo(tx + 95, -360);
  ctx.closePath();
  ctx.fill();

  // Sign on the tower
  ctx.fillStyle = '#F3E8FF';
  ctx.font = '800 18px "Bricolage Grotesque", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EVIL INC.', tx, -320);

  // Glowing penthouse windows
  ctx.fillStyle = '#E9D5FF';
  for (let wy = -290; wy < -40; wy += 42) {
    ctx.fillRect(tx - 42, wy, 24, 22);
    ctx.fillRect(tx + 18, wy, 24, 22);
  }

  ctx.restore();
  ctx.restore();
}

function drawStreet(ctx: CanvasRenderingContext2D, worldWidth: number, depthBelow: number) {
  // Sidewalk curb
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(-100, 0, worldWidth + 200, 18);
  ctx.fillStyle = '#94A3B8';
  ctx.fillRect(-100, 16, worldWidth + 200, 4);

  // Asphalt street below
  ctx.fillStyle = '#334155';
  ctx.fillRect(-100, 20, worldWidth + 200, depthBelow + 300);

  // Dashed yellow lane lines
  ctx.fillStyle = '#FACC15';
  for (let x = 0; x < worldWidth; x += 95) {
    ctx.fillRect(x, 62, 50, 7);
  }
}

function drawFood(ctx: CanvasRenderingContext2D, food: FoodItem) {
  const bobY = food.y + Math.sin(food.bobPhase) * 6;
  ctx.save();
  ctx.translate(food.x, bobY);

  // Subtle sunny glow halo behind food
  ctx.fillStyle = 'rgba(254, 240, 138, 0.35)';
  ctx.beginPath();
  ctx.arc(0, 0, food.radius + 7, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#0F172A';

  switch (food.kind) {
    case 'pizza': {
      // Triangular pepperoni pizza slice
      ctx.beginPath();
      ctx.moveTo(-18, -14);
      ctx.lineTo(18, -14);
      ctx.lineTo(0, 20);
      ctx.closePath();
      ctx.fillStyle = '#FACC15';
      ctx.fill();
      ctx.stroke();

      // Crust
      ctx.fillStyle = '#D97706';
      ctx.beginPath();
      ctx.roundRect(-20, -19, 40, 8, 4);
      ctx.fill();
      ctx.stroke();

      // Pepperoni
      ctx.fillStyle = '#DC2626';
      for (const [px, py] of [
        [-6, -6],
        [6, -5],
        [0, 5],
      ]) {
        ctx.beginPath();
        ctx.arc(px, py, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'burger': {
      // Bottom bun
      ctx.fillStyle = '#D97706';
      ctx.beginPath();
      ctx.roundRect(-18, 6, 36, 9, 4);
      ctx.fill();
      ctx.stroke();
      // Patty
      ctx.fillStyle = '#78350F';
      ctx.beginPath();
      ctx.roundRect(-20, 0, 40, 8, 3);
      ctx.fill();
      ctx.stroke();
      // Cheese & Lettuce
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-19, -3, 38, 4);
      ctx.fillStyle = '#22C55E';
      ctx.fillRect(-20, -7, 40, 4);
      // Top bun
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(0, -7, 19, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'donut': {
      // Dough ring
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(0, 0, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Pink frosting
      ctx.fillStyle = '#F472B6';
      ctx.beginPath();
      ctx.arc(0, -1, 16, 0, Math.PI * 2);
      ctx.fill();
      // Donut hole
      ctx.fillStyle = '#BAE6FD';
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Sprinkles
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(-10, -8, 5, 2.5);
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(6, -10, 5, 2.5);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(7, 7, 5, 2.5);
      break;
    }
    case 'taco': {
      // Taco shell
      ctx.fillStyle = '#FBBF24';
      ctx.beginPath();
      ctx.arc(0, 10, 22, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Fillings poking out
      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.arc(-9, -6, 6, 0, Math.PI * 2);
      ctx.arc(8, -6, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(0, -9, 6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'cake': {
      // Multi-tier sundae cake
      ctx.fillStyle = '#F43F5E';
      ctx.beginPath();
      ctx.roundRect(-20, -2, 40, 18, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#A855F7';
      ctx.beginPath();
      ctx.roundRect(-14, -15, 28, 14, 4);
      ctx.fill();
      ctx.stroke();
      // Whipped cream & cherry
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, -17, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.arc(0, -24, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'feast': {
      // Silver platter + Giant golden turkey
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.ellipse(0, 14, 26, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#D97706';
      ctx.beginPath();
      ctx.ellipse(-2, 2, 18, 13, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Drumstick bone
      ctx.fillStyle = '#FEF3C7';
      ctx.beginPath();
      ctx.roundRect(12, -8, 12, 6, 3);
      ctx.fill();
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

function drawPerson(ctx: CanvasRenderingContext2D, person: TownPerson, playerMass: number) {
  ctx.save();
  ctx.translate(person.x, person.y);

  const canStomp = playerMass >= person.requiredMass;

  if (person.squashed) {
    // Pancaked flat!
    ctx.scale(1.65, 0.22);
    ctx.fillStyle = person.shirtColor;
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-person.width / 2, -person.height, person.width, person.height, 8);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }

  const bob = Math.abs(Math.sin(person.walkPhase)) * 4;
  ctx.save();
  ctx.scale(person.facing, 1);

  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2.5;

  // Legs
  const legSwing = Math.sin(person.walkPhase) * 6;
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(-person.width * 0.25 + legSwing, -14, 7, 14);
  ctx.fillRect(person.width * 0.1 - legSwing, -14, 7, 14);

  // Torso
  ctx.fillStyle = person.shirtColor;
  ctx.beginPath();
  ctx.roundRect(
    -person.width / 2,
    -person.height + 16 - bob,
    person.width,
    person.height - 28,
    7
  );
  ctx.fill();
  ctx.stroke();

  // Head
  const headR = Math.max(10, person.width * 0.34);
  const headY = -person.height + 8 - bob;
  ctx.fillStyle = '#FDBA74';
  ctx.beginPath();
  ctx.arc(0, headY, headR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Eyes (wide & panicked if player is huge and nearby!)
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(headR * 0.38, headY - 2, person.panicking ? 4.5 : 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(headR * 0.45, headY - 2, 1.8, 0, Math.PI * 2);
  ctx.fill();

  if (person.panicking) {
    // Screaming mouth
    ctx.fillStyle = '#991B1B';
    ctx.beginPath();
    ctx.ellipse(headR * 0.25, headY + 5, 3.5, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tier prop
  if (person.kind === 'guard' || person.kind === 'agent') {
    // Hat / Helmet
    ctx.fillStyle = person.accentColor;
    ctx.beginPath();
    ctx.arc(0, headY - 3, headR + 1, Math.PI, 0);
    ctx.fill();
    ctx.stroke();
  } else if (person.kind === 'skater') {
    // Backward cap
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(-headR - 5, headY - headR, headR + 6, 5);
  } else if (person.kind === 'jogger') {
    // Sweatband
    ctx.fillStyle = '#F43F5E';
    ctx.fillRect(-headR, headY - 6, headR * 2, 4);
  }

  ctx.restore();

  // Weight class tag above person (clean legible text badge)
  const tagY = -person.height - 16 - bob;
  ctx.font = '700 11px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  const tagText = canStomp ? `STOMP!` : `${person.requiredMass}kg`;
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = '#0F172A';
  ctx.strokeText(tagText, 0, tagY);
  ctx.fillStyle = canStomp ? '#4ADE80' : '#FDA4AF';
  ctx.fillText(tagText, 0, tagY);

  ctx.restore();
}

function drawDoofenshmirtz(
  ctx: CanvasRenderingContext2D,
  doof: DoofenshmirtzBoss,
  playerMass: number,
  timeSec: number
) {
  ctx.save();
  ctx.translate(doof.x, doof.y);

  if (doof.squashed) {
    // Flat pancaked lab coat with dizzy stars!
    ctx.save();
    ctx.scale(1.85, 0.24);
    ctx.fillStyle = '#F8FAFC';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-34, -95, 68, 95, 10);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Orbiting dizzy stars
    for (let i = 0; i < 3; i++) {
      const a = timeSec * 5 + (i * Math.PI * 2) / 3;
      ctx.fillStyle = '#FACC15';
      drawStar(ctx, Math.cos(a) * 34, -36 + Math.sin(a) * 10, 5, 8, 4);
    }
    ctx.restore();
    return;
  }

  const bob = Math.abs(Math.sin(doof.walkPhase)) * 5;
  ctx.save();
  ctx.scale(doof.facing, 1);

  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 3;

  // Skinny legs
  const legSwing = Math.sin(doof.walkPhase) * 8;
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(-12 + legSwing, -30, 8, 30);
  ctx.fillRect(4 - legSwing, -30, 8, 30);

  // White lab coat (flared silhouette!)
  ctx.fillStyle = '#F8FAFC';
  ctx.beginPath();
  ctx.moveTo(-22, -26 - bob);
  ctx.lineTo(-15, -82 - bob);
  ctx.lineTo(15, -82 - bob);
  ctx.lineTo(24, -26 - bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Purple-black turtleneck inside coat
  ctx.fillStyle = '#3B0764';
  ctx.fillRect(-8, -82 - bob, 16, 26);

  // Head (angled forward)
  const headY = -98 - bob;
  ctx.fillStyle = '#FDBA74';
  ctx.beginPath();
  ctx.ellipse(2, headY, 15, 18, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Iconic long pointy triangular nose!
  ctx.fillStyle = '#FB923C';
  ctx.beginPath();
  ctx.moveTo(12, headY - 4);
  ctx.lineTo(36, headY + 2);
  ctx.lineTo(12, headY + 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Spiky brown hair
  ctx.fillStyle = '#78350F';
  ctx.beginPath();
  ctx.moveTo(-14, headY - 10);
  ctx.lineTo(-10, headY - 26);
  ctx.lineTo(-2, headY - 17);
  ctx.lineTo(6, headY - 28);
  ctx.lineTo(12, headY - 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Expressive eye + furrowed brow
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(8, headY - 6, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(9.5, headY - 6, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // DIET-SALAD-INATOR Ray Gun!
  const recoil = doof.inatorRecoil * 6;
  ctx.fillStyle = '#475569';
  ctx.beginPath();
  ctx.roundRect(12 - recoil, -70 - bob, 32, 14, 4);
  ctx.fill();
  ctx.stroke();
  // Glowing green dish muzzle
  ctx.fillStyle = '#22C55E';
  ctx.beginPath();
  ctx.arc(46 - recoil, -63 - bob, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();

  // Target / Vulnerability Banner above Doof
  const labelY = -138 - bob;
  ctx.textAlign = 'center';
  if (doof.vulnerable) {
    const pulse = 1 + Math.sin(timeSec * 8) * 0.08;
    ctx.save();
    ctx.translate(0, labelY);
    ctx.scale(pulse, pulse);
    ctx.font = '800 16px "Bricolage Grotesque", sans-serif';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#0F172A';
    ctx.strokeText('JUMP ON DOOF!', 0, 0);
    ctx.fillStyle = '#FDE047';
    ctx.fillText('JUMP ON DOOF!', 0, 0);
    ctx.restore();
  } else {
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#0F172A';
    const rem = Math.max(0, Math.ceil(DOOF_REQUIRED_MASS - playerMass));
    const txt = `DR. DOOF (${rem}kg more!)`;
    ctx.strokeText(txt, 0, labelY);
    ctx.fillStyle = '#E9D5FF';
    ctx.fillText(txt, 0, labelY);
  }

  // Funny Speech Bubble
  if (doof.tauntTimer > 0 && doof.tauntText) {
    ctx.save();
    ctx.font = '700 12px "DM Sans", sans-serif';
    const textW = Math.min(250, ctx.measureText(doof.tauntText).width + 24);
    const bubbleX = 0;
    const bubbleY = -176 - bob;

    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(bubbleX - textW / 2, bubbleY - 20, textW, 30, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.textAlign = 'center';
    ctx.fillText(doof.tauntText, bubbleX, bubbleY - 1, textW - 14);
    ctx.restore();
  }

  ctx.restore();
}

function drawPlayer(ctx: CanvasRenderingContext2D, p: PlayerState, timeSec: number) {
  ctx.save();
  ctx.translate(p.x, p.y);

  // Invulnerability blink after salad hit
  if (p.invulnTimer > 0 && Math.floor(timeSec * 16) % 2 === 0) {
    ctx.globalAlpha = 0.65;
  }

  // Belly Slam speed streaks
  if (p.isSlamming) {
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
    ctx.lineWidth = 4;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * p.radius * 0.38, -p.radius * 0.9);
      ctx.lineTo(i * p.radius * 0.38, -p.radius * 1.9);
      ctx.stroke();
    }
  }

  const fatRatio = Math.min(1, (p.mass - START_MASS) / (DOOF_REQUIRED_MASS - START_MASS));
  const wobbleX = 1 + p.bellyWobble * 0.015;
  const wobbleY = 1 - p.bellyWobble * 0.012;

  ctx.scale(p.facing * p.squashX * wobbleX, p.squashY * wobbleY);

  const r = p.radius;
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = Math.max(2.5, 2.5 + fatRatio * 1.5);

  // Cute stubby legs kicking in air or running
  const runCycle = p.onGround && Math.abs(p.vx) > 20 ? Math.sin(timeSec * 15) * 8 : 0;
  ctx.fillStyle = '#DC2626';
  // Left shoe
  ctx.beginPath();
  ctx.ellipse(-r * 0.32 + runCycle, r * 0.9, r * 0.22, r * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Right shoe
  ctx.beginPath();
  ctx.ellipse(r * 0.32 - runCycle, r * 0.9, r * 0.22, r * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Giant Jiggling Belly / Torso!
  // Slightly pear-shaped / super round as fatRatio climbs
  const bellyWidth = r * (0.94 + fatRatio * 0.16);
  const bellyHeight = r * 0.94;
  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.ellipse(0, r * 0.04, bellyWidth, bellyHeight, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Stretched shirt stripe across chest/belly
  ctx.fillStyle = '#FEF3C7';
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.08, bellyWidth * 0.88, bellyHeight * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();

  // Exposed chubby lower belly skin peek when getting fat!
  if (fatRatio > 0.18) {
    ctx.fillStyle = '#FDBA74';
    ctx.beginPath();
    ctx.ellipse(
      r * 0.08,
      r * 0.44,
      bellyWidth * (0.45 + fatRatio * 0.25),
      r * (0.24 + fatRatio * 0.14),
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.stroke();
    // Comical belly button!
    ctx.fillStyle = '#9A3412';
    ctx.beginPath();
    ctx.arc(r * 0.26, r * 0.45, 2.5 + fatRatio * 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Head sitting snugly on top of the chonk!
  const headR = 16 + fatRatio * 12;
  const headY = -r * 0.62;
  ctx.fillStyle = '#FDBA74';
  ctx.beginPath();
  ctx.arc(r * 0.06, headY, headR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Puffed cheeks when chewing!
  if (p.cheeksFullTimer > 0) {
    ctx.fillStyle = '#FB923C';
    ctx.beginPath();
    ctx.arc(r * 0.06 + headR * 0.45, headY + headR * 0.22, headR * 0.34, 0, Math.PI * 2);
    ctx.fill();
  }

  // Expressive Eyes
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(r * 0.06 + headR * 0.35, headY - headR * 0.15, headR * 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(r * 0.06 + headR * 0.42, headY - headR * 0.15, headR * 0.11, 0, Math.PI * 2);
  ctx.fill();

  // Mouth (wide chomp vs happy grin vs determined slam!)
  if (p.chompTimer > 0) {
    ctx.fillStyle = '#991B1B';
    ctx.beginPath();
    ctx.arc(r * 0.06 + headR * 0.45, headY + headR * 0.28, headR * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (p.isSlamming) {
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(r * 0.06 + headR * 0.2, headY + headR * 0.24, headR * 0.45, 4);
  } else {
    ctx.beginPath();
    ctx.arc(r * 0.06 + headR * 0.35, headY + headR * 0.22, headR * 0.24, 0.1, Math.PI - 0.1);
    ctx.stroke();
  }

  // Little messy hair tuft
  ctx.fillStyle = '#451A03';
  ctx.beginPath();
  ctx.arc(r * 0.04, headY - headR * 0.88, headR * 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawDoofArrowIndicator(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  vulnerable: boolean,
  pointLeft = false
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = vulnerable ? '#FDE047' : '#C084FC';
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 3;
  ctx.beginPath();
  if (pointLeft) {
    ctx.moveTo(-14, 0);
    ctx.lineTo(10, -14);
    ctx.lineTo(10, 14);
  } else {
    ctx.moveTo(14, 0);
    ctx.lineTo(-10, -14);
    ctx.lineTo(-10, 14);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.font = '800 11px "Bricolage Grotesque", sans-serif';
  ctx.textAlign = pointLeft ? 'left' : 'right';
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeText('DOOF', pointLeft ? 16 : -16, 4);
  ctx.fillText('DOOF', pointLeft ? 16 : -16, 4);
  ctx.restore();
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spikes: number,
  outerR: number,
  innerR: number
) {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.closePath();
  ctx.fill();
}
