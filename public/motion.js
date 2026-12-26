import {createMotion} from '/v0.5.0/art/motion.js';
import {createPainter} from '/v0.5.0/art/paint.js';
import {drawCompanion} from '/v0.5.0/art/companions.js';
import {petLabels, petNames} from '/v0.5.0/moss-pet.js';

const clips = [
  ['walk', 'Walk', 720], ['run', 'Run', 440], ['idle', 'Idle', 3200],
  ['left', 'Left swat', 450], ['right', 'Right swat', 450], ['both', 'Double swat', 450],
  ['drag', 'Drag', 1400], ['roll', 'Roll', 650], ['pat', 'Pat', 1200],
  ['jump', 'Jump', 580], ['wave', 'Wave', 1450], ['dance', 'Dance', 3150],
  ['speak', 'Speak', 1000], ['busy', 'Busy', 2100], ['dizzy', 'Dizzy', 2500],
  ['stretch', 'Stretch', 1300], ['sleep', 'Nap', 3200],
];
const tau = 2 * Math.PI;
const model = createMotion();

// Rewind and sample the shared motion model at a fixed timestep. A seek to
// the same millisecond should land on the same pose at any playback speed.
function sample(clip, ms, angle) {
  const [id,, duration] = clip;
  const age = ms / 1000;
  const run = id === 'run';
  const x = Math.cos(angle), y = Math.sin(angle);
  model.reset();
  const p = model.pose;
  if (run || id === 'walk') {
    // One stride on the spot. Ease the secondary tail and breathing
    // clocks back to their starting values at the seam of the loop.
    const stride = tau * (ms % duration) / duration;
    Object.assign(p, {
      action:null, facing:angle, travel:1, sit:0, sprint:+run,
      stride, strideDistance:run ? 48 : 24, gazeX:x, gazeY:.35 * y,
      time:duration / 4000 * (1 + Math.sin(stride)),
    });
    return p;
  }

  const swat = ['left','right','both'].includes(id);
  const drag = id === 'drag';
  const side = id === 'left' ? -1 : id === 'both' || drag ? 0 : 1;
  const action = swat || drag || id === 'stretch' ? null : id;
  const state = {action, side, speed:1, size:80, vx:0, vy:0, dx:0, dy:0};
  if (swat || drag || ['roll','jump','dance'].includes(id)) p.sit = 0;
  if (swat) model.swat(side);
  if (id === 'dance') Object.assign(p, {facing:Math.PI / 2, travel:1, sprint:.65});
  const steps = Math.max(1, Math.ceil(age * 120));
  for (let i = 1; i <= steps; i++) {
    const time = age * i / steps;
    if (id === 'sleep' && time > 2.25) state.action = null;
    state.age = id === 'stretch' ? 12 + time : time;
    state.pressed = state.dragging = drag && time < 1.12;
    if (swat || drag) {
      state.dx = drag ? 32 * Math.sin(time * tau / 1.12) : 22 * x + 21 * side;
      state.dy = drag ? 46 : 22 + 10 * y;
    }
    model.step(age / steps, state);
  }
  // Rotate around the user-selected heading while keeping the dance sway.
  if (id === 'dance') p.facing += angle - Math.PI / 2;
  else {
    p.facing = angle;
    if (!swat && !drag) {
      if (id !== 'busy') p.gazeX = .65 * x;
      p.gazeY = .35 * y;
    }
  }
  return p;
}

// Read the artist's transformed paw and foot anchors only with guides on.
// The probe is one pixel wide. The visible pet still uses the embed painter.
function makeGuides(canvas) {
  const probe = document.createElement('canvas');
  probe.width = probe.height = 1;
  const trace = probe.getContext('2d');
  const ink = canvas.getContext('2d');
  trace.anchor = (kind, x, y, weight) => {
    const paw = kind === 'paw' && model.pose.attack > .05;
    if (!paw && (kind !== 'foot' || weight < .5 || model.pose.jump)) return;
    const point = trace.getTransform().transformPoint({x,y});
    ink.beginPath();
    ink.arc(point.x, point.y, paw ? 5 : 4, 0, tau);
    ink.fillStyle = paw ? '#f68b48' : '#17755d';
    ink.fill();
    ink.strokeStyle = '#fffef8';
    ink.lineWidth = 2;
    ink.stroke();
  };
  return (id, pose, variant, w, h, ground, scale, ratio) => {
    const width = Math.round(w * ratio), height = Math.round(h * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    ink.setTransform(ratio, 0, 0, ratio, 0, 0);
    ink.clearRect(0, 0, w, h);
    ink.save();
    ink.setLineDash([4, 5]);
    ink.strokeStyle = '#225d6688';
    ink.beginPath();
    ink.moveTo(w * .06, ground);
    ink.lineTo(w * .94, ground);
    ink.stroke();
    ink.restore();
    if (pose.spin || pose.dizzy || pose.jump) return;
    trace.setTransform(scale * (1 + .5 * pose.squash), 0, 0, scale * (1 - pose.squash), w / 2, ground);
    drawCompanion(trace, pose, id, variant);
  };
}

export function createStudio(panel, gentle, select) {
  const get = selector => panel.querySelector(selector);
  const pet = get('#studio-pet');
  const variant = get('#studio-style');
  const scene = get('#studio-scene');
  const canvas = get('#studio-pet-art');
  const guides = get('#studio-guides');
  const paint = createPainter(canvas);
  const motion = get('#studio-clip');
  const play = get('#studio-play');
  const scrub = get('#studio-time');
  const clock = get('#studio-clock');
  const heading = get('#studio-angle');
  const zoom = get('#studio-zoom');
  const directions = panel.querySelectorAll('[data-heading]');
  const speeds = panel.querySelectorAll('[data-rate]');
  const angle = get('output[for=studio-angle]');
  const magnification = get('output[for=studio-zoom]');
  const sorted = [...petNames].sort((a,b) => petLabels[a].localeCompare(petLabels[b]));
  for (const id of sorted) pet.add(new Option(petLabels[id], id));
  for (const [id,label] of clips) motion.add(new Option(label,id));
  let clip = clips[0], time = 0, rate = 1, playing = false;
  let renderGuides, frame, last, drag, look;

  function render() {
    if (!panel.open) return;
    const w = scene.clientWidth, h = scene.clientHeight;
    const jumping = clip[0] === 'jump';
    const reaction = ['pat','dizzy','busy','sleep'].includes(clip[0]);
    const ground = h * (jumping ? .82 : .77);
    const side = Math.min(w, h * (jumping ? .85 : reaction ? .96 : 1.08)) * zoom.value / 100;
    const ratio = Math.min(2, devicePixelRatio, 960 / side);
    const width = Math.round(side * ratio);
    const p = sample(clip, time, heading.value * tau / 360);
    p.look = look;
    const rise = p.jump * .4 * 69 / 1.65;
    const height = Math.ceil(width * (rise ? 1.2 : 1));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    canvas.style.width = side + 'px';
    canvas.style.top = ground - side * (.8 + rise / 69) + 'px';
    paint(pet.value, p, variant.value, rise);
    if (!guides.hidden) {
      renderGuides ??= makeGuides(guides);
      renderGuides(pet.value, p, variant.value, w, h, ground, side / 69, ratio);
    }
    scrub.value = Math.round(time);
    clock.textContent = (time / 1000).toFixed(2) + ' / ' + (clip[2] / 1000).toFixed(2) + ' s';
  }

  function tick(now) {
    if (!panel.open || document.hidden || !playing) return;
    if (last !== undefined) time = (time + (now - last) * rate) % clip[2];
    last = now;
    render();
    frame = requestAnimationFrame(tick);
  }
  function playback(on) {
    cancelAnimationFrame(frame);
    playing = on;
    last = undefined;
    play.setAttribute('aria-label', on ? 'Pause clip' : 'Play clip');
    play.querySelector('use').setAttribute('href', on ? '#i-pause' : '#i-play');
    if (on && panel.open && !document.hidden) frame = requestAnimationFrame(tick);
  }
  play.onclick = () => playback(!playing);
  scrub.oninput = () => {
    playback(false);
    time = Number(scrub.value);
    render();
  };
  for (const button of speeds) button.onclick = () => {
    rate = Number(button.dataset.rate);
    for (const item of speeds) item.setAttribute('aria-pressed', String(item === button));
  };

  function changeClip() {
    clip = clips[motion.selectedIndex];
    scrub.max = clip[2];
    time = playing ? 0 : Math.round(clip[2] * .4);
    turn(heading.value);
  }
  for (const button of panel.querySelectorAll('[data-skip]')) button.onclick = () => {
    motion.selectedIndex = (motion.selectedIndex + Number(button.dataset.skip) + clips.length) % clips.length;
    changeClip();
  };
  motion.onchange = changeClip;
  pet.onchange = variant.onchange = () => {
    select(pet.value, variant.value);
    render();
  };
  function turn(degrees) {
    heading.value = (Math.round(degrees) % 360 + 360) % 360;
    for (const item of directions) item.setAttribute('aria-pressed', String(item.dataset.heading === heading.value));
    angle.value = heading.value + '°';
    heading.setAttribute('aria-valuetext', angle.value);
    render();
  }
  for (const item of directions) item.onclick = () => turn(item.dataset.heading);
  heading.oninput = () => turn(heading.value);
  scene.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return;
    scene.setPointerCapture(event.pointerId);
    drag = {pointer:event.pointerId, x:event.clientX, angle:+heading.value};
  };
  scene.onpointermove = event => {
    if (drag?.pointer === event.pointerId) turn(drag.angle + event.clientX - drag.x);
  };
  scene.onlostpointercapture = () => { drag = null; };
  zoom.oninput = () => {
    magnification.value = zoom.value + '%';
    zoom.setAttribute('aria-valuetext', magnification.value);
    render();
  };
  get('#studio-contacts').onchange = event => {
    guides.hidden = !event.target.checked;
    render();
  };
  new ResizeObserver(render).observe(scene);
  document.addEventListener('visibilitychange', () => {
    if (panel.open) playback(playing);
  });
  gentle.addEventListener('change', () => { if (gentle.matches) playback(false); });
  panel.addEventListener('close', () => {
    playback(false);
    canvas.width = guides.width = 0;
  });
  return (name, style, hue, paused, appearance) => {
    pet.value = name;
    variant.value = style;
    look = appearance;
    canvas.style.filter = 'hue-rotate(' + hue + 'deg)';
    playback(!paused && !gentle.matches);
    changeClip();
  };
}
