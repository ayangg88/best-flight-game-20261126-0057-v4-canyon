// Canyon Dawn Run — glass HUD + six-dial cockpit dashboard.
// The HUD is DOM (crisp text at any size); the dials are one 2D canvas
// drawn every frame, like real steam gauges lit by the dawn.

export function buildHud() {
  const hud = document.getElementById('hud');
  hud.innerHTML = `
    <div class="panel" id="flight-panel">
      <div class="row big"><span>ALT</span><b id="hud-alt">0</b><i>m</i></div>
      <div class="row big"><span>SPD</span><b id="hud-spd">0</b><i>kt</i></div>
      <div class="row big"><span>HDG</span><b id="hud-hdg">000°</b></div>
      <div class="row"><span>FUEL</span><div class="bar"><div id="hud-fuel"></div></div></div>
      <div class="row"><span>THR</span><div class="bar"><div id="hud-thr"></div></div></div>
      <div class="row"><span>WIND</span><b id="hud-wind">—</b></div>
    </div>
    <div class="panel" id="mission-panel">
      <div id="hud-mission">Canyon Mail Run</div>
      <div id="hud-objective">—</div>
      <div class="row"><span>TIME</span><b id="hud-time">0:00</b></div>
      <div class="row"><span>SCORE</span><b id="hud-score">0</b></div>
      <div class="row"><span>RINGS</span><b id="hud-rings">0/8</b></div>
    </div>
    <div id="hud-message"></div>
    <div id="hud-centre">✈</div>
    <canvas id="dials" width="640" height="118"></canvas>
    <div id="hud-damage">HULL 100%</div>`;
  return {
    alt: document.getElementById('hud-alt'),
    spd: document.getElementById('hud-spd'),
    hdg: document.getElementById('hud-hdg'),
    fuel: document.getElementById('hud-fuel'),
    thr: document.getElementById('hud-thr'),
    wind: document.getElementById('hud-wind'),
    mission: document.getElementById('hud-mission'),
    objective: document.getElementById('hud-objective'),
    time: document.getElementById('hud-time'),
    score: document.getElementById('hud-score'),
    rings: document.getElementById('hud-rings'),
    message: document.getElementById('hud-message'),
    damage: document.getElementById('hud-damage'),
    dials: document.getElementById('dials'),
  };
}

const fmtTime = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const kt = (ms) => Math.round(ms * 1.944);

export function updateHud(el, st, mission, wind, ringsLeft) {
  el.alt.textContent = Math.round(Math.max(0, st.y - 3));
  el.spd.textContent = kt(st.speed);
  const deg = ((st.heading * 180 / Math.PI) % 360 + 360) % 360;
  el.hdg.textContent = String(Math.round(deg)).padStart(3, '0') + '°';
  el.fuel.style.width = st.fuel + '%';
  el.fuel.style.background = st.fuel < 25 ? '#ff5040' : '#ffc93c';
  el.thr.style.width = (st.throttle * 100) + '%';
  el.wind.textContent = `${Math.round(wind.speed * 1.944)} kt →`;
  el.mission.textContent = mission.name;
  el.time.textContent = fmtTime(st.time);
  el.score.textContent = st.score;
  el.rings.textContent = `${st.ringsHit}/${mission.rings}`;
  el.objective.textContent = mission.rings > 0
    ? (ringsLeft > 0 ? `${ringsLeft} ring${ringsLeft === 1 ? '' : 's'} to go — follow the amber gates` : 'All rings flown — land on any strip to finish')
    : 'Land on the Mesa Top Strip';
  el.message.textContent = st.message || '';
  const hull = Math.max(0, 100 - st.damage);
  el.damage.textContent = `HULL ${hull}%`;
  el.damage.style.color = hull < 40 ? '#ff5040' : '#f5e6c8';
  drawDials(el.dials, st, deg, wind);
}

// Six steam gauges: airspeed, altimeter, compass, vertical speed, fuel, RPM.
function drawDials(canvas, st, deg, wind) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(12,10,8,0.72)';
  roundRect(ctx, 4, 4, W - 8, H - 8, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(245,230,200,0.35)'; ctx.lineWidth = 1.5;
  roundRect(ctx, 4, 4, W - 8, H - 8, 12); ctx.stroke();

  const dials = [
    { label: 'AIRSPEED', unit: 'kt', val: kt(st.speed), min: 0, max: 180, red: 50 },
    { label: 'ALTITUDE', unit: 'm', val: Math.max(0, st.y - 3), min: 0, max: 400, red: null },
    { label: 'HEADING', unit: '°', val: deg, min: 0, max: 360, red: null },
    { label: 'VERT SPEED', unit: 'm/s', val: st.vspeed, min: -12, max: 12, red: null },
    { label: 'FUEL', unit: '%', val: st.fuel, min: 0, max: 100, red: 25 },
    { label: 'RPM', unit: '×100', val: st.throttle * 27, min: 0, max: 27, red: null },
  ];
  const cw = (W - 24) / 6, r = 44, cy = 56;
  dials.forEach((d, i) => {
    const cx = 12 + cw * i + cw / 2;
    // Face
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = '#101418'; ctx.fill();
    ctx.strokeStyle = '#c8b98a'; ctx.lineWidth = 2; ctx.stroke();
    // Ticks
    for (let k = 0; k <= 10; k++) {
      const a = Math.PI * 0.75 + (k / 10) * Math.PI * 1.5;
      const x1 = cx + Math.cos(a) * (r - 5), y1 = cy + Math.sin(a) * (r - 5);
      const x2 = cx + Math.cos(a) * (r - 11), y2 = cy + Math.sin(a) * (r - 11);
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
      ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = k % 5 === 0 ? 2.5 : 1; ctx.stroke();
    }
    // Red zone
    if (d.red !== null) {
      const frac = d.red / d.max;
      const a0 = Math.PI * 0.75 + frac * Math.PI * 1.5;
      ctx.beginPath(); ctx.arc(cx, cy, r - 8, Math.PI * 0.75, a0);
      ctx.strokeStyle = '#ff5040'; ctx.lineWidth = 4; ctx.stroke();
    }
    // Needle
    const frac = Math.max(0, Math.min(1, (d.val - d.min) / (d.max - d.min)));
    const a = Math.PI * 0.75 + frac * Math.PI * 1.5;
    ctx.beginPath(); ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * (r - 12), cy + Math.sin(a) * (r - 12));
    ctx.strokeStyle = '#ffc93c'; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fillStyle = '#f5e6c8'; ctx.fill();
    // Labels
    ctx.fillStyle = '#e8dcc0'; ctx.font = 'bold 10px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(d.label, cx, cy + r + 14);
    ctx.font = '11px system-ui, sans-serif'; ctx.fillStyle = '#ffc93c';
    ctx.fillText(`${Math.round(d.val)} ${d.unit}`, cx, cy - r + 16);
  });
  void wind;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
