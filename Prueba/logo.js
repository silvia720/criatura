/* logo.js (corregido)
   Sketch p5.js: Criatura abstracta con movimiento, colisiones con bordes,
   barra central (rebote estable) y portal.
   Variables requeridas: let x, y, vx, vy
*/

// --- Variables de movimiento (requisito) ---
let x, y;
let vx, vy;

// --- Otras propiedades de la criatura ---
let baseSize = 90;      // tamaño base
let sizeMultiplier = 1; // para mutaciones temporales
let transparency = 200; // alfa de la criatura
let angle = 0;          // rotación visual
let wobble = 0;         // para antenas/partes vibrantes

// Paleta coherente (3 colores)
let palette = [];
const PALETTES = [
  ["#54E1C3", "#FF5DA2", "#CDB4FF"],
  ["#B7F38A", "#5EE7F6", "#4D6FFF"],
  ["#FFB86B", "#FF6F6F", "#FFF0D6"]
];

// --- Portal (obstáculo propio) ---
let portalX, portalY, portalW, portalH;
let portalPulse = 0;

// --- Barra central (nuevo obstáculo tipo "barra") ---
let barX, barW, barH;
let lastBarHitFrame = -999; // para cooldown de colisión con barra

// Estado de mutación temporal
let mutated = false;
let mutationTimer = 0;
const MUTATION_DURATION = 120; // frames

// Canvas
let canvas;

// Frame rate control UI
let frSlider, frValSpan;

// Pausa
let paused = false;

function setup() {
  // Creamos el canvas y lo metemos en el contenedor grande
  canvas = createCanvas(windowWidth * 0.98, 480);
  canvas.parent("canvas");

  // frameRate inicial
  frameRate(60);

  // Pos inicial
  x = width * 0.25;
  y = height * 0.5;

  // Velocidades iniciales
  vx = 3.4;
  vy = 2.2;

  // Paleta inicial
  palette = PALETTES[0];

  // Portal: al centro-derecha
  portalW = 120;
  portalH = 220;
  portalX = width * 0.62;
  portalY = height / 2;

  // Barra central (como en tu versión original): centro exacto
  barW = 40;
  barH = height * 0.4;
  barX = width / 2;

  rectMode(CENTER);
  angleMode(DEGREES);
  noStroke();

  // Conectar controles UI
  frSlider = select("#frSlider");
  frValSpan = select("#frVal");
  frSlider.input(() => {
    let v = Number(frSlider.value());
    frValSpan.html(v);
    frameRate(v); // uso directo de frameRate() segun requisito
  });

  // Botón forzar mutación
  let btn = select("#mutarBtn");
  btn.mousePressed(() => mutar("manual"));

  // Teclas
  window.addEventListener("keydown", (e) => {
    if (e.key === "p" || e.key === "P") {
      if (!paused) { noLoop(); paused = true; } else { loop(); paused = false; }
    }
    if (e.key === "e" || e.key === "E") {
      mutar("manual");
    }
  });
}

function draw() {
  // Fondo semitransparente para rastro
  background(5, 12, 18, 200);

  // Actualizamos pulso del portal
  portalPulse = sin(frameCount * 3) * 6;

  // --- LÓGICA DEL MOVIMIENTO (requisito x, y, vx, vy) ---
  x += vx;
  y += vy;

  // ligero giro visual
  angle += map(vx, -6, 6, -0.6, 0.6);
  wobble = sin(frameCount * 6) * (mutated ? 14 : 6);

  // --- Colisiones con bordes (todos los lados) ---
  let s = baseSize * sizeMultiplier;
  // Derecha
  if (x > width - s / 1.8) {
    x = width - s / 1.8;
    vx = -abs(vx);            // rebote manteniendo magnitud (no doble inversión)
    mutar("borde");
  }
  // Izquierda
  else if (x < s / 1.8) {
    x = s / 1.8;
    vx = abs(vx);
    mutar("borde");
  }

  // Abajo
  if (y > height - s / 2) {
    y = height - s / 2;
    vy = -abs(vy);
    mutar("borde");
  }
  // Arriba
  else if (y < s / 2) {
    y = s / 2;
    vy = abs(vy);
    mutar("borde");
  }

  // --- DIBUJAR BARRA CENTRAL (obstáculo propio extra) ---
  push();
  noStroke();
  fill(50, 150, 255, 160);
  rect(barX, height / 2, barW, barH, 10);
  pop();

  // --- Detectar colisión criatura–barra (AABB) ---
  // límites de la barra
  let arribaBarra = height / 2 - barH / 2;
  let abajoBarra = height / 2 + barH / 2;
  let izquierdaBarra = barX - barW / 2;
  let derechaBarra = barX + barW / 2;

  // límites aproximados de la criatura (caja envolver)
  let leftC = x - s * 0.5;
  let rightC = x + s * 0.5;
  let topC = y - s * 0.5;
  let bottomC = y + s * 0.5;

  let dentroVertical = bottomC > arribaBarra && topC < abajoBarra;
  let dentroHorizontal = rightC > izquierdaBarra && leftC < derechaBarra;

  // cooldown para evitar múltiples colisiones en frames consecutivos que "atascan" la criatura
  let canHitBar = (frameCount - lastBarHitFrame) > 6; // ~6 frames de respiro

  if (dentroVertical && dentroHorizontal && canHitBar) {
    // determinamos desde qué lado vino la criatura para aplicar rebote correcto
    if (x < barX) {
      // viene desde la izquierda -> empujar a la izquierda del borde y rebotar a la izquierda
      x = izquierdaBarra - s * 0.5 - 0.5;
      vx = -abs(vx); // ahora se mueve a la izquierda
    } else {
      // viene desde la derecha -> empujar a la derecha y rebotar a la derecha
      x = derechaBarra + s * 0.5 + 0.5;
      vx = abs(vx);
    }
    // mutación menos agresiva que la del portal
    mutar("barra");
    lastBarHitFrame = frameCount;
  }

  // --- DIBUJAR PORTAL (obstáculo propio) ---
  push();
  translate(portalX, portalY);
  for (let i = 0; i < 6; i++) {
    let alpha = map(i, 0, 5, 20, 6);
    fill(100, 180, 255, alpha);
    rect(0, 0, portalW + i * 26 + portalPulse, portalH + i * 26 + portalPulse, 24);
  }
  fill(20, 30, 50, 220);
  rect(0, 0, portalW, portalH, 12);
  pop();

  // --- Detectar colisión criatura-portal (AABB vs forma aproximada) ---
  if (x + s * 0.5 > portalX - portalW / 2 &&
      x - s * 0.5 < portalX + portalW / 2 &&
      y + s * 0.5 > portalY - portalH / 2 &&
      y - s * 0.5 < portalY + portalH / 2) {
    // reacción al portal (solo si no está ya mutada para no reactivar cada frame)
    if (!mutated) {
      mutar("portal");
      // teletransporte suave
      x = constrain(x + (vx > 0 ? 40 : -40), s, width - s);
      y = constrain(y + random(-30, 30), s, height - s);
      vx *= 1.25;
      vy *= 1.15;
    }
  }

  // --- Temporizador de mutación ---
  if (mutated) {
    mutationTimer++;
    if (mutationTimer > MUTATION_DURATION) {
      // revertir gradualmente
      mutated = false;
      mutationTimer = 0;
      // restablecemos algunos parámetros con suavidad
      sizeMultiplier = lerp(sizeMultiplier, 1, 0.06);
      transparency = lerp(transparency, 200, 0.06);
    }
  }

  // --- DIBUJAR CRIATURA (forma compuesta) ---
  push();
  translate(x, y);
  rotate(angle * 0.6);

  // cuerpo: blob con beginShape + elipses + triángulos (3+ formas)
  push();
  // sombra
  fill(8, 10, 12, 120);
  ellipse(8, 12, s * 1.05, s * 0.75);

  // capa trasera
  fill(hexToRgbA(palette[2], transparency * 0.85));
  beginShape();
    for (let a = 0; a <= 360; a += 12) {
      let r = s * 0.55 + noise(a * 0.05, frameCount * 0.01) * (mutated ? 26 : 12);
      let vxp = cos(a) * r;
      let vyp = sin(a) * r * 0.9;
      vertex(vxp, vyp);
    }
  endShape(CLOSE);

  // capa media
  fill(hexToRgbA(palette[0], transparency));
  beginShape();
    for (let a = 0; a <= 360; a += 10) {
      let r = s * 0.47 + noise(a * 0.05, frameCount * 0.02) * (mutated ? 20 : 8);
      let vxp = cos(a) * r * (1 + sin(frameCount * 0.6 + a) * 0.02);
      let vyp = sin(a) * r * 0.95;
      vertex(vxp, vyp);
    }
  endShape(CLOSE);

  // capa delantera
  fill(hexToRgbA(palette[1], transparency * 0.95));
  ellipse(0, -6, s * 0.8, s * 0.65);
  pop();

  // antenas
  push();
  fill(hexToRgbA(palette[1], 220));
  let antY = -s * 0.5;
  push();
    translate(-s * 0.25, antY);
    rotate(-12 + wobble * 0.6);
    triangle(0, 0, -8, -40 + wobble * 0.8, 8, -40 - wobble * 0.8);
  pop();
  push();
    translate(s * 0.25, antY);
    rotate(12 - wobble * 0.6);
    triangle(0, 0, -8, -40 - wobble * 0.8, 8, -40 + wobble * 0.8);
  pop();

  // aletas laterales
  fill(hexToRgbA(palette[2], 210));
  ellipse(-s * 0.72, 6 + sin(frameCount * 3) * 4, s * 0.38, s * 0.25 + wobble * 0.3);
  ellipse(s * 0.72, 6 + cos(frameCount * 3) * 4, s * 0.38, s * 0.25 + wobble * 0.3);

  // ojo
  push();
    translate(0, -6);
    let eyeSize = s * (mutated ? 0.3 + sin(frameCount * 10) * 0.04 : 0.22);
    fill(255, 255, 255, 240);
    ellipse(0, 0, eyeSize, eyeSize * 0.8);
    fill(16, 20, 30);
    ellipse(0, 0, eyeSize * 0.45, eyeSize * 0.45);
    fill(255, 255, 255, 200);
    ellipse(-eyeSize * 0.18, -eyeSize * 0.1, eyeSize * 0.12, eyeSize * 0.08);
  pop();

  pop();

  // halo si mutada
  if (mutated) {
    push();
    translate(x, y);
    noFill();
    stroke(255, 200);
    strokeWeight(1.2);
    ellipse(0, 0, baseSize * 1.9 * sizeMultiplier, baseSize * 1.6 * sizeMultiplier);
    noStroke();
    pop();
  }

  // --- Limpiar valores extremos (para estabilidad) ---
  vx = constrain(vx, -12, 12);
  vy = constrain(vy, -12, 12);
  sizeMultiplier = constrain(sizeMultiplier, 0.6, 2.2);
  transparency = constrain(transparency, 40, 255);
}

// ------------------ FUNCIONES AUXILIARES Y DE MUTACIÓN ------------------

// Función personalizada exigida por la actividad
function mutar(tipo) {
  // tipo puede ser "borde", "barra", "portal" o "manual"
  if (tipo === "borde") {
    // colisión con borde: deformación y parpadeo moderado
    sizeMultiplier = random(0.85, 1.25);
    transparency = random(160, 240);
    // cambios leves en velocidad (no invertir signo)
    vx = (vx < 0) ? -abs(vx) * random(0.92, 1.08) : abs(vx) * random(0.92, 1.08);
    vy = (vy < 0) ? -abs(vy) * random(0.9, 1.06) : abs(vy) * random(0.9, 1.06);
    // paleta ligera (rotación de colores)
    palette = rotateArray(palette);
    mutated = true;
    mutationTimer = 0;
  } else if (tipo === "barra") {
    // colisión con barra: reacción más suave que el portal pero visible
    sizeMultiplier = random(0.9, 1.2);
    transparency = random(170, 230);
    // alteración leve de velocidad
    vx = (vx < 0) ? -abs(vx) * random(0.95, 1.05) : abs(vx) * random(0.95, 1.05);
    vy *= random(0.95, 1.05);
    // rotar paleta de forma menos dramática
    palette = rotateArray(palette);
    mutated = true;
    mutationTimer = 0;
  } else if (tipo === "portal") {
    // colisión con portal: mutación más convincente
    sizeMultiplier = random(1.15, 1.8);
    transparency = random(120, 220);
    // velocidad aumenta pero respetando signo
    vx = (vx < 0) ? -abs(vx) * random(1.15, 1.5) : abs(vx) * random(1.15, 1.5);
    vy = (vy < 0) ? -abs(vy) * random(1.05, 1.3) : abs(vy) * random(1.05, 1.3);
    // cambiar paleta a la siguiente
    let currentIndex = PALETTES.findIndex(p => arraysEqual(p, palette));
    let nextIndex = (currentIndex + 1) % PALETTES.length;
    palette = PALETTES[nextIndex];
    mutated = true;
    mutationTimer = 0;
  } else if (tipo === "manual") {
    // mutación forzada por usuario (E o botón)
    sizeMultiplier = random(0.9, 1.6);
    transparency = random(120, 255);
    // invertir direcciones suavemente (intencional manual)
    vx = -vx * random(0.9, 1.1);
    vy = -vy * random(0.9, 1.1);
    palette = rotateArray(palette);
    mutated = true;
    mutationTimer = 0;
  }
}

// rotar array de colores (cambio coherente)
function rotateArray(arr) {
  let copy = arr.slice();
  copy.push(copy.shift());
  return copy;
}

// pequeña utilidad: comparador de arrays
function arraysEqual(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

// Convierte hex a rgba string para p5 fill()
function hexToRgbA(hex, alpha) {
  // remover #
  let h = hex.replace("#", "");
  let r = parseInt(h.substring(0,2), 16);
  let g = parseInt(h.substring(2,4), 16);
  let b = parseInt(h.substring(4,6), 16);
  return color(r, g, b, alpha);
}

// Manejo de resize para que el canvas sea responsivo
function windowResized() {
  resizeCanvas(windowWidth * 0.98, 480);
  // Reposicionar portal y barra relativo al nuevo tamaño
  portalX = width * 0.62;
  portalY = height / 2;
  barX = width / 2;
}

function mousePressed() {
  // click sobre la criatura para forzar mutación (si clickas cerca)
  let d = dist(mouseX, mouseY, x, y);
  if (d < baseSize * sizeMultiplier * 0.8) {
    mutar("manual");
  }
}
