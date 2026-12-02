const screenw = 426;
const screenh = 240;
const halfh = screenh >> 1;
const texsize = 64;
const texmask = texsize - 1;
const fovplane = 0.88;
const maxfogdist = 14.0;
const minshade = 0.12;
const movespeed = 3.2;
const sprintmult = 1.45;
const turnspeed = 2.3;
const mousesens = 0.0032;
const playerrad = 0.24;

const canvas = document.getElementById('gamecanvas');
const ctx = canvas.getContext('2d', { alpha: false });
const loadoverlay = document.getElementById('loadoverlay');
const loadstatus = document.getElementById('loadstatus');
const loadbar = document.getElementById('loadbar');
const startbtn = document.getElementById('startbtn');
const fpsreadout = document.getElementById('fpsreadout');
const posreadout = document.getElementById('posreadout');

canvas.width = screenw;
canvas.height = screenh;
ctx.imageSmoothingEnabled = false;

const testworld = {
  floorkey: 'floorhangar',
  ceilkey: 'ceilhangar',
  grid: [
    [1, 1, 1, 1, 1, 2, 2, 2, 2, 1],
    [1, 0, 0, 0, 0, 0, 0, 0, 0, 2],
    [1, 0, 0, 0, 0, 0, 0, 0, 0, 2],
    [1, 0, 0, 3, 6, 0, 0, 0, 0, 4],
    [1, 0, 0, 3, 0, 0, 0, 0, 0, 2],
    [1, 0, 0, 0, 0, 0, 2, 0, 0, 2],
    [1, 0, 0, 0, 0, 0, 0, 0, 0, 2],
    [3, 0, 0, 0, 0, 0, 0, 3, 0, 5],
    [3, 0, 0, 0, 0, 0, 0, 0, 0, 3],
    [3, 3, 3, 3, 6, 6, 3, 3, 3, 3]
  ],
  getlightat: function () { return 1.0; },
  getdooropen: function () { return 0; }
};

const player = {
  x: 1.8,
  y: 1.8,
  dirx: 1,
  diry: 0,
  planex: 0,
  planey: fovplane,
  muzzlelight: 0
};

function rotplayer(ang) {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const odirx = player.dirx;
  const oplanex = player.planex;
  player.dirx = odirx * c - player.diry * s;
  player.diry = odirx * s + player.diry * c;
  player.planex = oplanex * c - player.planey * s;
  player.planey = oplanex * s + player.planey * c;
}

function iswall(x, y) {
  const mx = Math.floor(x);
  const my = Math.floor(y);
  if (my < 0 || my >= testworld.grid.length || mx < 0 || mx >= testworld.grid[0].length) {
    return true;
  }
  return testworld.grid[my][mx] > 0;
}

const cdnbases = [
  'https://cdn.jsdelivr.net/gh/freedoom/freedoom@v0.13.0/',
  'https://raw.githubusercontent.com/freedoom/freedoom/v0.13.0/'
];

const assetlist = {
  wallmetal: { type: 'tex', local: './assets/walls/wallmetal.png', remote: ['patches/wall47_1.png', 'patches/ag128_1.png'] },
  walltech: { type: 'tex', local: './assets/walls/walltech.png', remote: ['patches/wall42_3.png', 'patches/ag128_2.png'] },
  wallhell: { type: 'tex', local: './assets/walls/wallhell.png', remote: ['patches/w111_3.png', 'patches/arock2.png'] },
  walldoor: { type: 'tex', local: './assets/walls/walldoor.png', remote: ['patches/door2_4.png', 'patches/door2_1.png'] },
  wallexit: { type: 'tex', local: './assets/walls/wallexit.png', remote: ['patches/sw1s0.png', 'patches/door9_1.png'] },
  wallcracked: { type: 'tex', local: './assets/walls/wallcracked.png', remote: ['patches/wall52_1.png', 'patches/arock1.png'] },
  floorhangar: { type: 'tex', local: './assets/flats/floorhangar.png', remote: ['flats/floor4_8.png', 'flats/floor0_1.png'] },
  ceilhangar: { type: 'tex', local: './assets/flats/ceilhangar.png', remote: ['flats/ceil3_5.png', 'flats/ceil5_1.png'] },
  floortoxic: { type: 'tex', local: './assets/flats/floortoxic.png', remote: ['flats/flat14.png', 'flats/nukage1.png'] },
  ceiltoxic: { type: 'tex', local: './assets/flats/ceiltoxic.png', remote: ['flats/ceil5_1.png', 'flats/flat20.png'] },
  floorhell: { type: 'tex', local: './assets/flats/floorhell.png', remote: ['flats/rrock01.png', 'flats/lava1.png'] },
  ceilhell: { type: 'tex', local: './assets/flats/ceilhell.png', remote: ['flats/rrock03.png', 'flats/dem1_5.png'] }
};

const assetstore = {};
let gamestate = 'loading';

function loadimg(url) {
  return new Promise(function (resolve, reject) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = function () { resolve(img); };
    img.onerror = function () { reject(new Error(url)); };
    img.src = url;
  });
}

function topixbuf(img, w, h) {
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const octx = off.getContext('2d');
  octx.imageSmoothingEnabled = false;
  octx.drawImage(img, 0, 0, w, h);
  return { w: w, h: h, data: octx.getImageData(0, 0, w, h).data };
}

async function resolveimg(spec) {
  if (spec.local) {
    try {
      return await loadimg(spec.local);
    } catch (err) {}
  }
  const remotes = spec.remote || [];
  for (let i = 0; i < remotes.length; i++) {
    for (let j = 0; j < cdnbases.length; j++) {
      try {
        return await loadimg(cdnbases[j] + remotes[i]);
      } catch (err) {}
    }
  }
  throw new Error('missing');
}

async function loadallassets() {
  const entries = Object.entries(assetlist);
  let done = 0;
  let loaded = 0;

  await Promise.all(entries.map(async function (pair) {
    const key = pair[0];
    const spec = pair[1];
    try {
      const img = await resolveimg(spec);
      if (spec.type === 'tex') {
        assetstore[key] = topixbuf(img, texsize, texsize);
      } else if (spec.type === 'spr') {
        assetstore[key] = topixbuf(img, img.naturalWidth, img.naturalHeight);
      } else {
        assetstore[key] = img;
      }
      loaded++;
    } catch (err) {}
    done++;
    const pct = Math.round((done / entries.length) * 100);
    loadbar.style.width = pct + '%';
    loadstatus.textContent = 'Loaded ' + done + '/' + entries.length + ' Freedoom textures (' + pct + '%)';
  }));

  return { total: entries.length, loaded: loaded };
}

async function bootgame() {
  const res = await loadallassets();
  if (res.loaded > 0) {
    loadstatus.textContent = 'Ready - ' + res.loaded + '/' + res.total + ' Freedoom PNGs loaded.';
    startbtn.disabled = false;
    startbtn.textContent = 'ENTER HELL';
    gamestate = 'ready';
  } else {
    loadstatus.textContent = 'No textures loaded. Run scripts/fetch-assets.sh and serve over HTTP.';
  }
}

startbtn.addEventListener('click', function () {
  loadoverlay.classList.add('hidden');
  gamestate = 'playing';
});

const frameimg = ctx.createImageData(screenw, screenh);
const framebuf = frameimg.data;
const zbuf = new Float32Array(screenw);
let lasttime = performance.now();
let fpsframes = 0;
let fpsaccum = 0;

function drawflats() {
  const floortex = assetstore[testworld.floorkey];
  const ceiltex = assetstore[testworld.ceilkey];

  for (let x = 0; x < screenw; x++) {
    const idx = (halfh * screenw + x) * 4;
    framebuf[idx] = 10;
    framebuf[idx + 1] = 10;
    framebuf[idx + 2] = 12;
    framebuf[idx + 3] = 255;
  }

  const rdx0 = player.dirx - player.planex;
  const rdy0 = player.diry - player.planey;
  const rdx1 = player.dirx + player.planex;
  const rdy1 = player.diry + player.planey;
  const posz = 0.5 * screenh;
  const mboost = player.muzzlelight || 0;

  for (let y = halfh + 1; y < screenh; y++) {
    const rowdist = posz / (y - halfh);
    const stepx = (rowdist * (rdx1 - rdx0)) / screenw;
    const stepy = (rowdist * (rdy1 - rdy0)) / screenw;
    let fx = player.x + rowdist * rdx0;
    let fy = player.y + rowdist * rdy0;

    const basefog = Math.max(minshade, 1 - rowdist / maxfogdist);
    const ceily = screenh - 1 - y;

    for (let x = 0; x < screenw; x++) {
      const tx = ((fx * texsize) | 0) & texmask;
      const ty = ((fy * texsize) | 0) & texmask;
      const ti = (ty * texsize + tx) * 4;
      const tlight = testworld.getlightat(fx | 0, fy | 0);
      const shade = Math.min(1.25, basefog * tlight + mboost * basefog);

      fx += stepx;
      fy += stepy;

      const fi = (y * screenw + x) * 4;
      if (floortex) {
        framebuf[fi] = floortex.data[ti] * shade;
        framebuf[fi + 1] = floortex.data[ti + 1] * shade;
        framebuf[fi + 2] = floortex.data[ti + 2] * shade;
        framebuf[fi + 3] = 255;
      } else {
        framebuf[fi] = 24;
        framebuf[fi + 1] = 24;
        framebuf[fi + 2] = 28;
        framebuf[fi + 3] = 255;
      }

      const ci = (ceily * screenw + x) * 4;
      if (ceiltex) {
        const cshade = shade * 0.85;
        framebuf[ci] = ceiltex.data[ti] * cshade;
        framebuf[ci + 1] = ceiltex.data[ti + 1] * cshade;
        framebuf[ci + 2] = ceiltex.data[ti + 2] * cshade;
        framebuf[ci + 3] = 255;
      } else {
        framebuf[ci] = 16;
        framebuf[ci + 1] = 16;
        framebuf[ci + 2] = 20;
        framebuf[ci + 3] = 255;
      }
    }
  }
}

const wallkeys = {
  1: 'wallmetal',
  2: 'walltech',
  3: 'wallhell',
  4: 'walldoor',
  5: 'wallexit',
  6: 'wallcracked'
};

function drawwalls() {
  const grid = testworld.grid;
  const rows = grid.length;
  const cols = grid[0].length;
  const mboost = player.muzzlelight || 0;

  for (let x = 0; x < screenw; x++) {
    const camx = (2 * x) / screenw - 1;
    const raydx = player.dirx + player.planex * camx;
    const raydy = player.diry + player.planey * camx;

    let mapx = Math.floor(player.x);
    let mapy = Math.floor(player.y);
    const deltax = raydx === 0 ? 1e30 : Math.abs(1 / raydx);
    const deltay = raydy === 0 ? 1e30 : Math.abs(1 / raydy);

    let stepx;
    let sidedistx;
    let stepy;
    let sidedisty;

    if (raydx < 0) {
      stepx = -1;
      sidedistx = (player.x - mapx) * deltax;
    } else {
      stepx = 1;
      sidedistx = (mapx + 1.0 - player.x) * deltax;
    }

    if (raydy < 0) {
      stepy = -1;
      sidedisty = (player.y - mapy) * deltay;
    } else {
      stepy = 1;
      sidedisty = (mapy + 1.0 - player.y) * deltay;
    }

    let hit = 0;
    let side = 0;
    let perpdist = 1;
    let wallx = 0;

    for (let i = 0; i < 48; i++) {
      if (sidedistx < sidedisty) {
        sidedistx += deltax;
        mapx += stepx;
        side = 0;
      } else {
        sidedisty += deltay;
        mapy += stepy;
        side = 1;
      }

      if (mapy < 0 || mapy >= rows || mapx < 0 || mapx >= cols) break;
      const cell = grid[mapy][mapx];
      if (cell > 0) {
        const dist = side === 0 ? sidedistx - deltax : sidedisty - deltay;
        let wx = side === 0 ? player.y + dist * raydy : player.x + dist * raydx;
        wx -= Math.floor(wx);

        if (cell === 4) {
          const open = testworld.getdooropen(mapx, mapy);
          if (wx < open) continue;
          wx -= open;
        }

        hit = cell;
        perpdist = Math.max(0.05, dist);
        wallx = wx;
        break;
      }
    }

    zbuf[x] = perpdist;
    if (!hit) continue;

    const tex = assetstore[wallkeys[hit] || 'wallmetal'];
    if (!tex) continue;

    const lineh = Math.floor(screenh / perpdist);
    const drawstart = Math.max(0, Math.floor(-lineh / 2 + halfh));
    const drawend = Math.min(screenh - 1, Math.floor(lineh / 2 + halfh));

    let texx = Math.floor(wallx * texsize);
    if ((side === 0 && raydx > 0) || (side === 1 && raydy < 0)) {
      texx = texsize - texx - 1;
    }
    texx &= texmask;

    const tlight = testworld.getlightat(mapx, mapy);
    const sidemult = side === 1 ? 0.72 : 1.0;
    const fog = Math.max(minshade, 1 - perpdist / maxfogdist);
    const shade = Math.min(1.25, fog * sidemult * tlight + mboost * fog);

    const step = texsize / lineh;
    let texpos = (drawstart - halfh + lineh / 2) * step;

    for (let y = drawstart; y <= drawend; y++) {
      const texy = (texpos | 0) & texmask;
      texpos += step;
      const ti = (texy * texsize + texx) * 4;
      const fi = (y * screenw + x) * 4;
      framebuf[fi] = tex.data[ti] * shade;
      framebuf[fi + 1] = tex.data[ti + 1] * shade;
      framebuf[fi + 2] = tex.data[ti + 2] * shade;
      framebuf[fi + 3] = 255;
    }
  }
}

function renderframe() {
  drawflats();
  drawwalls();
  ctx.putImageData(frameimg, 0, 0);
}

const keys = {};

window.addEventListener('keydown', function (e) {
  keys[e.code] = true;
});

window.addEventListener('keyup', function (e) {
  keys[e.code] = false;
});

canvas.addEventListener('click', function () {
  if (gamestate === 'playing' && canvas.requestPointerLock) {
    canvas.requestPointerLock();
  }
});

window.addEventListener('mousemove', function (e) {
  if (gamestate === 'playing' && document.pointerLockElement === canvas) {
    rotplayer(e.movementX * mousesens);
  }
});

function updateplayer(dt) {
  let fwd = 0;
  let str = 0;
  let turn = 0;

  if (keys['KeyW'] || keys['ArrowUp']) fwd += 1;
  if (keys['KeyS'] || keys['ArrowDown']) fwd -= 1;
  if (keys['KeyD']) str += 1;
  if (keys['KeyA']) str -= 1;
  if (keys['ArrowLeft']) turn -= 1;
  if (keys['ArrowRight']) turn += 1;

  if (turn !== 0) rotplayer(turn * turnspeed * dt);

  const sprint = (keys['ShiftLeft'] || keys['ShiftRight']) ? sprintmult : 1.0;
  const mag = Math.hypot(fwd, str);

  if (mag > 0) {
    const nf = fwd / mag;
    const ns = str / mag;
    const spd = movespeed * sprint * dt;
    const dx = (player.dirx * nf - player.diry * ns) * spd;
    const dy = (player.diry * nf + player.dirx * ns) * spd;

    if (!iswall(player.x + dx + Math.sign(dx) * playerrad, player.y)) {
      player.x += dx;
    }
    if (!iswall(player.x, player.y + dy + Math.sign(dy) * playerrad)) {
      player.y += dy;
    }
  }
}

function gameloop(now) {
  const dt = Math.min(0.05, (now - lasttime) / 1000);
  lasttime = now;
  if (gamestate === 'playing') {
    updateplayer(dt);
    renderframe();
    fpsframes++;
    fpsaccum += dt;
    if (fpsaccum >= 0.4) {
      fpsreadout.textContent = 'FPS: ' + Math.round(fpsframes / fpsaccum);
      posreadout.textContent = 'POS: ' + player.x.toFixed(1) + ', ' + player.y.toFixed(1);
      fpsframes = 0;
      fpsaccum = 0;
    }
  }
  requestAnimationFrame(gameloop);
}

bootgame();
requestAnimationFrame(gameloop);
