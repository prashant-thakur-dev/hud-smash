import { COMBO, FREEZE, GUN } from '../data/tuning.ts';
import { hpFrac } from '../entities/player.ts';
import type { Game, GameEvent } from '../systems/game.ts';
import { BOSS_WAVE } from '../systems/waves.ts';

export type Screen = 'title' | 'play' | 'paused' | 'end';

const LESSONS: Record<string, string> = {
  rip: 'LEFT CLICK: rip off your health bar!',
  smash: 'LEFT CLICK: smash the enemies!',
  throw: 'RIGHT CLICK: throw it. It comes back!',
  shoot: 'HOLD Q: shoot your own score!',
  freeze: 'E: smash the pause button. Enemies freeze!',
};
const CONTROLS = `<div class="keys">
  <span>Move / look</span><span>W A S D + mouse</span>
  <span>Smash</span><span>Left click</span>
  <span>Throw health bar</span><span>Right click</span>
  <span>Shoot your score</span><span>Hold Q</span>
  <span>Freeze enemies</span><span>E</span>
  <span>Put bar back to heal</span><span>R</span>
  <span>Jump twice / dash</span><span>Space / Shift</span></div>`;

/** The on-screen display. Plain HTML: sharp at any size and cheap to draw. */
export class Hud {
  private el: Record<string, HTMLElement> = {};
  private seen = new Map<string, string>();
  private bannerTime = 0;
  private pain = 0;

  constructor(root: HTMLElement) {
    root.innerHTML = `<div class="ice" data-k="ice"></div><div class="pain" data-k="pain"></div><div class="cross" data-k="cross"></div>
      <div class="hp" data-k="hp"><div class="frame"><div class="fill" data-k="fill"></div></div><span class="text" data-k="hpText"></span></div>
      <div class="score" data-k="scoreBox"><span data-k="score"></span><small data-k="best"></small></div>
      <div class="wave" data-k="waveBox"><span data-k="wave"></span><small data-k="left"></small></div>
      <div class="combo" data-k="combo"><span data-k="comboText"></span><i data-k="comboBar"></i></div>
      <div class="boss" data-k="boss">THE START BUTTON<div><i data-k="bossBar"></i></div></div>
      <div class="tools" data-k="tools"><div data-k="gun"><b>Q</b>SHOOT<br>-${GUN.cost} pts</div><div data-k="ice2"><b>E</b><span data-k="iceText"></span></div><div data-k="heal"><b>R</b>HEAL</div></div>
      <div class="lesson" data-k="lesson"></div><div class="feed" data-k="feed"></div><div class="banner" data-k="banner"></div>
      <div class="voice" data-k="voice"><b>GAME:</b> <span data-k="line"></span></div><div class="panel" data-k="panel"></div>`;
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
      else if (e.name === 'boss') this.banner('BOSS: START BUTTON');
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
    const play = screen === 'play' || screen === 'paused', p = g.player, docked = g.bar.state === 'docked';
    this.bannerTime -= dt; this.pain = Math.max(0, this.pain - dt * 2);
    for (const k of ['cross', 'hp', 'scoreBox', 'waveBox', 'tools']) this.show(k, play);
    this.set('pain', 'opacity', (play ? Math.max(this.pain, p.hp <= 30 ? 0.3 : 0) : 0).toFixed(2));
    this.show('ice', play && g.frozen > 0);
    this.show('feed', play);
    this.show('banner', play && this.bannerTime > 0);
    this.set('hp', 'class', docked ? (g.used.has('rip') ? 'hp' : 'hp call') : 'hp off');
    this.set('fill', 'width', Math.ceil(hpFrac(p.hp) * 100) + '%');
    this.set('fill', 'bg', p.hp <= 30 ? 'var(--red)' : p.hp <= 60 ? '#ffc23d' : 'var(--green)');
    this.set('hpText', 'text', docked ? 'HP ' + Math.ceil(p.hp) : 'HP ???  (it is in your hands)');
    this.set('score', 'text', String(g.score));
    this.set('best', 'text', 'BEST ' + Math.max(best, g.score));
    this.set('wave', 'text', g.wave === 0 ? 'GET READY' : g.wave === BOSS_WAVE ? 'BOSS' : `WAVE ${g.wave} / ${BOSS_WAVE - 1}`);
    this.set('left', 'text', `World 1: Main Menu`);
    this.show('combo', play && g.combo > 1);
    this.set('comboText', 'text', `${g.combo} COMBO  x${g.mult}`);
    this.set('comboBar', 'width', Math.round((g.comboTime / COMBO.window) * 100) + '%');
    const boss = g.boss;
    this.show('boss', play && !!boss);
    if (boss) this.set('bossBar', 'width', Math.max(0, Math.round((boss.hp / boss.maxHp) * 100)) + '%');
    this.set('gun', 'class', g.score < GUN.cost ? 'wait' : '');
    this.set('ice2', 'class', g.freezeCd > 0 && g.frozen <= 0 ? 'wait' : '');
    this.set('iceText', 'text', g.frozen > 0 ? 'PAUSED!' : g.freezeCd > 0 ? Math.ceil(g.freezeCd) + 's' : `PAUSE ${FREEZE.time}s`);
    this.set('heal', 'class', docked ? 'wait' : '');
    const lesson = play ? (g.used.has('swing') && !docked && p.hp <= 45 && !g.used.has('heal') ? 'R: put the bar back to heal!' : LESSONS[g.lesson ?? '']) : undefined;
    this.show('lesson', !!lesson);
    if (lesson) this.set('lesson', 'text', lesson);
    this.show('voice', play && g.lineTime > 0);
    this.set('line', 'text', g.line);
    this.panel(g, screen, best, newBest, muted);
  }

  private panel(g: Game, screen: Screen, best: number, newBest: boolean, muted: boolean): void {
    this.show('panel', screen !== 'play');
    if (screen === 'play') return;
    const foot = `<p class="dim">P pause &nbsp; M ${muted ? 'unmute' : 'mute'} &nbsp; F full screen &nbsp; - / + mouse speed</p>`;
    const mins = `${Math.floor(g.time / 60)}:${String(Math.floor(g.time % 60)).padStart(2, '0')}`;
    if (screen === 'title') {
      this.set('panel', 'html', `<h1>HUD <span>SMASH</span></h1><p>Trapped in a game. Armed with your own health bar.</p>${CONTROLS}<p class="go">CLICK TO PLAY</p>${foot}`);
    } else if (screen === 'paused') {
      this.set('panel', 'html', `<h1><span>PAUSED</span></h1>${CONTROLS}<p class="go">CLICK TO CONTINUE</p>${foot}`);
    } else {
      const top = g.won ? `<h1>WORLD <span>SMASHED!</span></h1><p class="rank">${g.rank}</p>` : '<h1 class="bad">GAME OVER</h1>';
      this.set('panel', 'html', `${top}<p>"${g.line}"</p><p class="big">${g.score}</p><p>${newBest ? 'NEW BEST SCORE!' : 'Best ' + best}</p>
        <p class="dim">Wave ${g.wave} &nbsp; ${g.kills} smashed &nbsp; ${g.recycled} recycled &nbsp; best combo ${g.bestCombo} &nbsp; ${mins}</p><p class="go">CLICK TO PLAY AGAIN</p>`);
    }
  }
}
