import { COMBO, FREEZE, GUN } from '../data/tuning.ts';
import { HEROES, type Hero } from '../data/heroes.ts';
import { centre } from '../entities/enemy.ts';
import { WORLDS } from '../data/worlds.ts';
import type { Game, GameEvent } from '../systems/game.ts';
import { BOSS_WAVE } from '../systems/waves.ts';

export type Screen = 'title' | 'play' | 'paused' | 'end';

const LESSONS: Record<string, string> = {
  rip: 'LEFT CLICK: turn your health bar into a weapon!',
  smash: 'LEFT CLICK: smash the enemies!',
  throw: 'RIGHT CLICK: throw your weapon. It comes back!',
  shoot: 'HOLD Q: shoot your own score!',
  bomb: 'G: throw the TIMER. It explodes!',
  freeze: 'E: smash the pause button. Enemies freeze!',
  super: 'C: use your SUPERPOWER!',
};
const CONTROLS = `<div class="keys">
  <span>Move</span><span>W A S D or arrow keys</span>
  <span>Smash / throw</span><span>Left click / right click</span>
  <span>Shoot your score</span><span>Hold Q</span>
  <span>Superpower</span><span>C</span>
  <span>Freeze enemies / timer bomb</span><span>E / G</span>
  <span>Put weapon back to heal</span><span>R</span>
  <span>Jump twice / dash</span><span>Space / Shift</span>
  <span>Change camera</span><span>V</span></div>`;
const face = (h: Hero) => `<i class="face" style="background:${h.css}"><b></b><b></b></i>`;

/** The on-screen display. Plain HTML: sharp at any size and cheap to draw. */
export class Hud {
  private el: Record<string, HTMLElement> = {};
  private seen = new Map<string, string>();
  private bannerTime = 0;
  private pain = 0;
  /** Best rank in each world, shown on the menu. */
  ranks: Record<number, string> = {};
  private threats: HTMLElement[];

  constructor(root: HTMLElement) {
    root.innerHTML = `<div class="ice" data-k="ice"></div><div class="pain" data-k="pain"></div><div class="cross" data-k="cross"></div>
      <div class="hp" data-k="hp"><div class="frame"><div class="fill" data-k="fill"></div></div><span class="text" data-k="hpText"></span></div>
      <div class="score" data-k="scoreBox"><span data-k="score"></span><small data-k="best"></small></div>
      <div class="wave" data-k="waveBox"><span data-k="wave"></span><small data-k="left"></small></div>
      <div class="combo" data-k="combo"><span data-k="comboText"></span><i data-k="comboBar"></i></div>
      <div class="boss" data-k="boss"><span data-k="bossName"></span><div><i data-k="bossBar"></i></div></div>
      <div class="tools" data-k="tools"><div data-k="gun"><b>Q</b>SHOOT<br>-${GUN.cost} pts</div><div data-k="ice2"><b>E</b><span data-k="iceText"></span></div><div data-k="bomb"><b>G</b><span data-k="bombText"></span></div><div data-k="heal"><b>R</b>HEAL</div></div>
      <div class="power" data-k="power"><span data-k="powerText"></span><div><i data-k="powerBar"></i></div></div>
      ${'<div class="threat"></div>'.repeat(4)}
      <div class="lesson" data-k="lesson"></div><div class="feed" data-k="feed"></div><div class="banner" data-k="banner"></div>
      <div class="voice" data-k="voice"><b>GAME:</b> <span data-k="line"></span></div><div class="panel" data-k="panel"></div>`;
    this.threats = [...root.querySelectorAll<HTMLElement>('.threat')];
    root.querySelectorAll<HTMLElement>('[data-k]').forEach((e) => { this.el[e.dataset.k!] = e; });
  }

  /** Touch the page only when something changed. */
  private set(key: string, prop: 'text' | 'html' | 'show' | 'width' | 'opacity' | 'class' | 'bg', value: string): void {
    const id = key + prop;
    if (this.seen.get(id) === value) return;
    this.seen.set(id, value);
    const e = this.el[key]!;
    if (prop === 'text') e.textContent = value;
    else if (prop === 'html') e.innerHTML = value;
    else if (prop === 'show') e.hidden = value !== '1';
    else if (prop === 'width') e.style.width = value;
    else if (prop === 'opacity') e.style.opacity = value;
    else if (prop === 'bg') e.style.background = value;
    else e.className = value;
  }
  private show(key: string, on: boolean): void { this.set(key, 'show', on ? '1' : '0'); }

  react(events: readonly GameEvent[], g: Game): void {
    for (const e of events) {
      if (e.name === 'wave') this.banner('WAVE ' + g.wave);
      else if (e.name === 'boss') this.banner(g.world.bossName);
      else if (e.name === 'hurt') this.pain = 1;
      if (!e.text) continue;
      const p = document.createElement('p');
      p.textContent = e.text;
      if (e.name !== 'kill') p.className = 'big';
      this.el.feed!.append(p);
      while (this.el.feed!.childElementCount > 4) this.el.feed!.firstElementChild!.remove();
      setTimeout(() => p.remove(), 1000);
    }
  }
  private banner(s: string): void { this.set('banner', 'text', s); this.bannerTime = 1.8; }

  update(g: Game, screen: Screen, best: number, newBest: boolean, muted: boolean, dt: number): void {
    const play = screen === 'play' || screen === 'paused', p = g.player, docked = g.bar.state === 'docked', hp = Math.ceil(g.health);
    this.bannerTime -= dt; this.pain = Math.max(0, this.pain - dt * 2);
    for (const k of ['cross', 'hp', 'scoreBox', 'waveBox', 'tools', 'power']) this.show(k, play);
    this.set('pain', 'opacity', (play ? Math.max(this.pain, hp <= 30 ? 0.3 : 0) : 0).toFixed(2));
    this.show('ice', play && g.frozen > 0);
    this.show('feed', play);
    this.show('banner', play && this.bannerTime > 0);
    this.set('hp', 'class', docked ? (g.used.has('rip') ? 'hp' : 'hp call') : 'hp off');
    this.set('fill', 'width', hp + '%');
    this.set('fill', 'bg', hp <= 30 ? 'var(--red)' : hp <= 60 ? '#ffc23d' : 'var(--green)');
    this.set('hpText', 'text', docked ? 'HP ' + Math.ceil(p.hp) : `HP ${Math.ceil(p.hp)}  (in your hands)`);
    this.set('score', 'text', String(g.score));
    this.set('best', 'text', 'BEST ' + Math.max(best, g.score));
    this.set('wave', 'text', g.wave === 0 ? 'GET READY' : g.wave === BOSS_WAVE ? 'BOSS' : `WAVE ${g.wave} / ${BOSS_WAVE - 1}`);
    this.set('left', 'text', `World ${g.world.id}: ${g.world.name}`);
    this.show('combo', play && g.combo > 1);
    this.set('comboText', 'text', `${g.combo} COMBO  x${g.mult}`);
    this.set('comboBar', 'width', Math.round((g.comboTime / COMBO.window) * 100) + '%');
    const boss = g.boss;
    this.show('boss', play && !!boss);
    this.set('bossName', 'text', g.world.bossName);
    if (boss) this.set('bossBar', 'width', Math.max(0, Math.round((boss.hp / boss.maxHp) * 100)) + '%');
    this.set('gun', 'class', g.score < GUN.cost ? 'wait' : '');
    this.set('ice2', 'class', g.freezeCd > 0 && g.frozen <= 0 ? 'wait' : '');
    this.set('iceText', 'text', g.frozen > 0 ? 'PAUSED!' : g.freezeCd > 0 ? Math.ceil(g.freezeCd) + 's' : `PAUSE ${FREEZE.time}s`);
    this.show('bomb', g.hasBomb);
    this.set('bomb', 'class', g.bombCd > 0 ? 'wait' : '');
    this.set('bombText', 'text', g.bombCd > 0 ? Math.ceil(g.bombCd) + 's' : 'BOMB');
    this.set('heal', 'class', docked ? 'wait' : '');
    const ready = g.power >= 100;
    this.set('power', 'class', g.superLeft > 0 ? 'power on' : ready ? 'power ready' : 'power');
    this.set('powerText', 'text', g.superLeft > 0 ? g.hero.superName : ready ? `C: ${g.hero.superName}!` : g.hero.superName);
    this.set('powerBar', 'width', Math.round(g.power) + '%'); this.set('powerBar', 'bg', g.hero.css);
    this.drawThreats(g, play);
    const lesson = play ? (g.used.has('swing') && !docked && hp <= 45 && !g.used.has('heal') ? 'R: put your weapon back to heal!' : LESSONS[g.lesson ?? '']) : undefined;
    this.show('lesson', !!lesson);
    if (lesson) this.set('lesson', 'text', lesson);
    this.show('voice', play && g.lineTime > 0);
    this.set('line', 'text', g.line);
    this.panel(g, screen, best, newBest, muted);
  }

  /** Arrows for enemies you cannot see, brighter when they are close. */
  private drawThreats(g: Game, play: boolean): void {
    const p = g.player;
    const list = play ? g.enemies.filter((e) => e.mode !== 'dying' && e.y > -1).map((e) => {
      const c = centre(e), dx = c.x - p.x, dz = c.z - p.z;
      // 0 is straight ahead, positive is to the right.
      const a = Math.atan2(dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw), -dx * Math.sin(p.yaw) - dz * Math.cos(p.yaw));
      return { a, d: Math.hypot(dx, dz) - e.r };
    }).filter((t) => Math.abs(t.a) > 0.8 && t.d < 11).sort((x, y) => x.d - y.d) : [];
    this.threats.forEach((el, i) => {
      const t = list[i];
      el.style.opacity = t ? String(Math.max(0.25, 1 - t.d / 11)) : '0';
      if (t) el.style.transform = `rotate(${t.a}rad) translateY(-27vh)`;
    });
  }

  private panel(g: Game, screen: Screen, best: number, newBest: boolean, muted: boolean): void {
    this.show('panel', screen !== 'play');
    this.set('panel', 'class', 'panel ' + screen);
    if (screen === 'play') return;
    const foot = `<p class="dim">P pause &nbsp; M ${muted ? 'unmute' : 'mute'} &nbsp; F full screen &nbsp; V camera &nbsp; - / + mouse speed</p>`;
    const mins = `${Math.floor(g.time / 60)}:${String(Math.floor(g.time % 60)).padStart(2, '0')}`;
    if (screen === 'title') {
      this.set('panel', 'html', `<div class="head"><h1>HUD <span>SMASH</span></h1><p>Trapped in a game. Armed with your own health bar.</p></div>
        <div class="about"><h2 style="color:${g.hero.css}">${g.hero.name}</h2><p>${g.hero.role} with a ${g.hero.weapon}</p><p><b>PERK</b> ${g.hero.perk}</p><p><b>${g.hero.superName}</b> ${g.hero.superText}</p></div>
        <div class="cards">${HEROES.map((h, i) => `<button data-hero="${h.id}" class="${h === g.hero ? 'on' : ''}" style="--c:${h.css}">${face(h)}${i + 1}. ${h.name}<small>${h.role}</small></button>`).join('')}</div>
        <div class="worlds">${WORLDS.map((w) => `<button data-world="${w.id}" class="${w === g.world ? 'on' : ''}">World ${w.id}: ${w.name}${this.ranks[w.id] ? ` <b>${this.ranks[w.id]}</b>` : ''}</button>`).join('')}<button class="go" data-act="new">PLAY</button></div>${foot}`);
    } else if (screen === 'paused') {
      this.set('panel', 'html', `<h1><span>PAUSED</span></h1>${CONTROLS}<p class="go">CLICK TO CONTINUE</p><button data-act="menu">Change character</button>${foot}`);
    } else {
      const top = g.won ? `<h1>WORLD <span>SMASHED!</span></h1><p class="rank">${g.rank}</p>${g.world.id > 1 ? `<p class="dim">This world: ${g.worldScore}</p>` : ''}` : '<h1 class="bad">GAME OVER</h1>';
      this.set('panel', 'html', `${top}<p>"${g.line}"</p><p class="big">${g.score}</p><p>${newBest ? 'NEW BEST SCORE!' : 'Best ' + best}</p>
        <p class="dim">Wave ${g.wave} &nbsp; ${g.kills} smashed &nbsp; ${g.recycled} recycled &nbsp; best combo ${g.bestCombo} &nbsp; ${mins}${g.continued ? ' &nbsp; second chance used' : ''}</p>
        ${g.over && g.wave > 1 ? `<button class="go" data-act="retry">TRY ${g.wave === BOSS_WAVE ? 'THE BOSS' : 'WAVE ' + g.wave} AGAIN (half score)</button><button data-act="new">Start over</button>` : g.won && g.world.id < WORLDS.length ? `<button class="go" data-act="next">NEXT: ${WORLDS[g.world.id]!.name.toUpperCase()}</button><button data-act="new">Play this world again</button>` : `${g.won ? '<p>All worlds so far are smashed!</p>' : ''}<button class="go" data-act="new">PLAY AGAIN</button>`}<button data-act="menu">Change character</button>`);
    }
  }
}
