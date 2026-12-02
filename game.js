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

bootgame();
