import type { Mission, SlateTheme } from '../types/mission';

const WIDTH = 3840;
const HEIGHT = 2160;
const SAFE_X = 320;
const SAFE_W = WIDTH - SAFE_X * 2; // 3200px

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function fitTextBlock(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxHeight: number,
  fontSizes: number[],
  fontWeight: string,
  fontFamily: string,
): { lines: string[]; fontSize: number; lineHeight: number } {
  for (const size of fontSizes) {
    ctx.font = `${fontWeight} ${size}px ${fontFamily}`;
    const lines = wrapText(ctx, text, maxWidth);
    const lineHeight = Math.round(size * 1.38);
    if (lines.length * lineHeight <= maxHeight) {
      return { lines, fontSize: size, lineHeight };
    }
  }
  const fallbackSize = fontSizes[fontSizes.length - 1];
  ctx.font = `${fontWeight} ${fallbackSize}px ${fontFamily}`;
  return {
    lines: wrapText(ctx, text, maxWidth),
    fontSize: fallbackSize,
    lineHeight: Math.round(fallbackSize * 1.35),
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawSyntaxBrand(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  fontSize: number,
  colors: { tryCol: string; catchCol: string; braceCol: string; punctCol: string },
) {
  ctx.font = `700 ${fontSize}px "JetBrains Mono", monospace`;
  ctx.textBaseline = 'alphabetic';
  const parts: [string, string][] = [
    ['try', colors.tryCol],
    ['-', colors.punctCol],
    ['catch', colors.catchCol],
    ['{films};', colors.braceCol],
  ];
  let cursorX = x;
  for (const [text, color] of parts) {
    ctx.fillStyle = color;
    ctx.fillText(text, cursorX, y);
    cursorX += ctx.measureText(text).width;
  }
}

function renderModernDark(ctx: CanvasRenderingContext2D, mission: Mission) {
  // Gunmetal mainframe chassis outer frame
  ctx.fillStyle = '#111613';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Inner CRT phosphor screen
  const screenPad = 140;
  drawRoundedRect(ctx, screenPad, screenPad, WIDTH - screenPad * 2, HEIGHT - screenPad * 2, 24);
  const grad = ctx.createRadialGradient(
    WIDTH / 2,
    HEIGHT * 0.45,
    180,
    WIDTH / 2,
    HEIGHT / 2,
    WIDTH * 0.65,
  );
  grad.addColorStop(0, '#0b140e');
  grad.addColorStop(1, '#040705');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = '#2b4735';
  ctx.lineWidth = 6;
  ctx.stroke();

  // Subtle 4K CRT scanlines inside the screen
  ctx.save();
  drawRoundedRect(ctx, screenPad, screenPad, WIDTH - screenPad * 2, HEIGHT - screenPad * 2, 24);
  ctx.clip();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
  for (let y = screenPad; y < HEIGHT - screenPad; y += 10) {
    ctx.fillRect(screenPad, y, WIDTH - screenPad * 2, 4);
  }
  ctx.restore();

  // Corner chassis screws
  const screwOffsets: [number, number][] = [
    [72, 72],
    [WIDTH - 72, 72],
    [72, HEIGHT - 72],
    [WIDTH - 72, HEIGHT - 72],
  ];
  for (const [sx, sy] of screwOffsets) {
    ctx.beginPath();
    ctx.arc(sx, sy, 18, 0, Math.PI * 2);
    ctx.fillStyle = '#2c3530';
    ctx.fill();
    ctx.strokeStyle = '#090c0a';
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  // Header row (inside 10% safe area)
  ctx.save();
  ctx.shadowColor = 'rgba(74, 222, 128, 0.35)';
  ctx.shadowBlur = 18;
  drawSyntaxBrand(ctx, SAFE_X, 280, 72, {
    tryCol: '#4ade80',
    catchCol: '#38bdf8',
    braceCol: '#ecfdf5',
    punctCol: '#7aa888',
  });
  ctx.restore();

  // 6 Colored Patch Channel LEDs between brand & pills
  const chColors = ['#eab308', '#ef4444', '#3b82f6', '#22c55e', '#f97316', '#a855f7'];
  const ledStartX = SAFE_X + 780;
  chColors.forEach((col, i) => {
    ctx.save();
    ctx.beginPath();
    ctx.arc(ledStartX + i * 44, 255, 11, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.shadowColor = col;
    ctx.shadowBlur = 16;
    ctx.fill();
    ctx.restore();
  });

  // Mode & Mission Code pills on right
  const modeLabel =
    mission.mode === 'official' ? 'OFFICIAL PLOT CRUNCHER™ SLATE' : 'PLOT CRUNCHER™ // 828-BUS';
  ctx.font = '700 30px "JetBrains Mono", monospace';
  const codeText = `#${mission.code}`;
  const codeW = ctx.measureText(codeText).width + 64;
  const modeW = ctx.measureText(modeLabel).width + 64;
  const rightEdge = WIDTH - SAFE_X;

  // Code pill (Nixie amber glow)
  drawRoundedRect(ctx, rightEdge - codeW, 218, codeW, 74, 10);
  ctx.fillStyle = '#0c0805';
  ctx.fill();
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ff9f43';
  ctx.textBaseline = 'middle';
  ctx.fillText(codeText, rightEdge - codeW + 32, 255);

  // Mode pill
  const modeX = rightEdge - codeW - 24 - modeW;
  drawRoundedRect(ctx, modeX, 218, modeW, 74, 10);
  ctx.fillStyle = mission.mode === 'official' ? 'rgba(251, 191, 36, 0.14)' : '#0a140d';
  ctx.fill();
  ctx.strokeStyle = mission.mode === 'official' ? '#fbbf24' : '#2d573d';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = mission.mode === 'official' ? '#fbbf24' : '#4ade80';
  ctx.fillText(modeLabel, modeX + 32, 255);

  // TRY block (Premise)
  const tryY = 365;
  const tryH = 695;
  drawRoundedRect(ctx, SAFE_X, tryY, SAFE_W, tryH, 14);
  ctx.fillStyle = '#060c08';
  ctx.fill();
  ctx.strokeStyle = '#254a32';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Phosphor green left bar
  drawRoundedRect(ctx, SAFE_X, tryY, 16, tryH, 6);
  ctx.fillStyle = '#4ade80';
  ctx.fill();

  ctx.textBaseline = 'alphabetic';
  ctx.font = '700 36px "JetBrains Mono", monospace';
  ctx.fillStyle = '#4ade80';
  ctx.fillText('try {  // YOUR MISSION', SAFE_X + 72, tryY + 88);

  const taskFit = fitTextBlock(
    ctx,
    mission.task,
    SAFE_W - 144,
    tryH - 180,
    [68, 60, 52, 46],
    '700',
    '"JetBrains Mono", monospace',
  );
  ctx.save();
  ctx.font = `700 ${taskFit.fontSize}px "JetBrains Mono", monospace`;
  ctx.fillStyle = '#ecfdf5';
  ctx.shadowColor = 'rgba(74, 222, 128, 0.28)';
  ctx.shadowBlur = 12;
  taskFit.lines.forEach((line, idx) => {
    ctx.fillText(line, SAFE_X + 72, tryY + 185 + idx * taskFit.lineHeight);
  });
  ctx.restore();

  // CATCH block (Constraint & Prop)
  const catchY = 1115;
  const catchH = 665;
  drawRoundedRect(ctx, SAFE_X, catchY, SAFE_W, catchH, 14);
  ctx.fillStyle = '#060c08';
  ctx.fill();
  ctx.strokeStyle = '#4c222a';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Rose left bar
  drawRoundedRect(ctx, SAFE_X, catchY, 16, catchH, 6);
  ctx.fillStyle = '#fb7185';
  ctx.fill();

  ctx.font = '700 36px "JetBrains Mono", monospace';
  ctx.fillStyle = '#fb7185';
  ctx.fillText('catch (constraint) {  // THE CATCH & PROP', SAFE_X + 72, catchY + 88);

  const catchFit = fitTextBlock(
    ctx,
    mission.catchText,
    SAFE_W - 144,
    catchH - 250,
    [58, 52, 46, 40],
    '600',
    '"JetBrains Mono", monospace',
  );
  ctx.save();
  ctx.font = `600 ${catchFit.fontSize}px "JetBrains Mono", monospace`;
  ctx.fillStyle = '#fde68a';
  ctx.shadowColor = 'rgba(251, 191, 36, 0.22)';
  ctx.shadowBlur = 10;
  catchFit.lines.forEach((line, idx) => {
    ctx.fillText(line, SAFE_X + 72, catchY + 180 + idx * catchFit.lineHeight);
  });
  ctx.restore();

  // Mandatory Prop tag at bottom of Catch box
  ctx.font = '700 34px "JetBrains Mono", monospace';
  const propLabel = `MANDATORY PROP: ${mission.prop.toUpperCase()}`;
  const propW = Math.min(ctx.measureText(propLabel).width + 56, SAFE_W - 144);
  drawRoundedRect(ctx, SAFE_X + 72, catchY + catchH - 108, propW, 64, 8);
  ctx.fillStyle = 'rgba(251, 191, 36, 0.14)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#fbbf24';
  ctx.textBaseline = 'middle';
  ctx.fillText(propLabel, SAFE_X + 100, catchY + catchH - 76);

  // Footer
  ctx.textBaseline = 'alphabetic';
  ctx.font = '600 32px "JetBrains Mono", monospace';
  ctx.fillStyle = '#7aa888';
  ctx.fillText('trycatchfilms.com   •   @trycatchfilms', SAFE_X, 1925);

  const rightFooter = '3840 × 2160 UHD  •  INCLUDE 10s AT HEAD OF FILM';
  ctx.font = '500 28px "JetBrains Mono", monospace';
  ctx.fillStyle = '#4e735a';
  const rfW = ctx.measureText(rightFooter).width;
  ctx.fillText(rightFooter, rightEdge - rfW, 1925);
}

function renderClassicOriginal(ctx: CanvasRenderingContext2D, mission: Mission) {
  // Upper slate-blue half & lower sage-green half (4K tribute to trycatch1080template.png)
  ctx.fillStyle = '#ADB7C9';
  ctx.fillRect(0, 0, WIDTH, HEIGHT / 2);
  ctx.fillStyle = '#B2C9AB';
  ctx.fillRect(0, HEIGHT / 2, WIDTH, HEIGHT / 2);

  // Angled ORIGINAL PRODUCTION header
  ctx.save();
  ctx.translate(220, 440);
  ctx.rotate((-14 * Math.PI) / 180);

  drawSyntaxBrand(ctx, 20, -40, 82, {
    tryCol: '#15803d',
    catchCol: '#1d4ed8',
    braceCol: '#0f172a',
    punctCol: '#0f172a',
  });

  ctx.shadowColor = 'rgba(0, 0, 0, 0.25)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetX = 6;
  ctx.shadowOffsetY = 8;

  ctx.font = '800 165px "Inter", sans-serif';
  ctx.fillStyle = '#090b10';
  ctx.fillText('ORIGINAL', 0, 125);
  ctx.fillRect(0, 148, 920, 12);
  ctx.fillText('PRODUCTION', 0, 320);
  ctx.fillRect(0, 344, 1180, 12);
  ctx.restore();

  // Crimson ASSIGNMENT: stamp
  ctx.save();
  ctx.font = '700 94px "JetBrains Mono", monospace';
  ctx.fillStyle = '#991b1b';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.22)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetX = 4;
  ctx.shadowOffsetY = 6;
  const assignLabel = 'ASSIGNMENT:';
  const assignW = ctx.measureText(assignLabel).width;
  ctx.fillText(assignLabel, WIDTH - SAFE_X - assignW, 1020);
  ctx.restore();

  // Prompt text in lower sage half
  const promptFit = fitTextBlock(
    ctx,
    mission.fullPrompt,
    SAFE_W,
    620,
    [66, 58, 50, 44],
    '700',
    '"JetBrains Mono", monospace',
  );
  ctx.font = `700 ${promptFit.fontSize}px "JetBrains Mono", monospace`;
  ctx.fillStyle = '#111827';
  promptFit.lines.forEach((line, idx) => {
    ctx.fillText(line, SAFE_X, 1230 + idx * promptFit.lineHeight);
  });

  // Footer
  ctx.font = '700 44px "JetBrains Mono", monospace';
  ctx.fillStyle = '#1f2937';
  ctx.fillText('@trycatchfilms   •   trycatchfilms.com', SAFE_X, 1960);

  const codeTag = `#${mission.code}`;
  const codeW = ctx.measureText(codeTag).width;
  ctx.fillText(codeTag, WIDTH - SAFE_X - codeW, 1960);
}

export async function renderSlateToCanvas(
  canvas: HTMLCanvasElement,
  mission: Mission,
  theme: SlateTheme,
): Promise<void> {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    await document.fonts.ready;
  }

  canvas.width = WIDTH;
  canvas.height = HEIGHT;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, WIDTH, HEIGHT);

  if (theme === 'classic-original') {
    renderClassicOriginal(ctx, mission);
  } else {
    renderModernDark(ctx, mission);
  }
}

export async function download4kSlate(mission: Mission, theme: SlateTheme): Promise<void> {
  const offscreen = document.createElement('canvas');
  await renderSlateToCanvas(offscreen, mission, theme);

  const blob = await new Promise<Blob | null>((resolve) =>
    offscreen.toBlob((result) => resolve(result), 'image/png'),
  );

  if (!blob) {
    throw new Error('Failed to export 4K PNG image.');
  }

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `trycatch-${mission.code}-4K.png`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
