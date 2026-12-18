// Neon Breach — original 3v3 twin-stick tactical shooter. Pure React Native, no WebView/HTML.
// Run: npx create-expo-app neon-breach --template blank && replace App.js && npx expo start
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, PanResponder, StyleSheet, useWindowDimensions, StatusBar } from 'react-native';

const W = 400, H = 700, R = 13, WIN = 3;
const C = { bg: '#0d1b2a', floor: '#13293d', wall: '#2f4b66', you: '#3ddc97', foe: '#ff5d73', ink: '#e8f1f8', gold: '#ffc857' };
const WALLS = [
  [110, 190, 180, 22], [30, 320, 110, 22], [260, 320, 110, 22],
  [170, 420, 60, 22], [60, 500, 22, 70], [318, 500, 22, 70], [185, 90, 30, 30], [185, 580, 30, 30],
];
const WEAPONS = [
  { name: 'Spark', dmg: 22, rate: 0.32, spread: 0.03, pellets: 1, speed: 520, life: 0.9 },
  { name: 'Volt', dmg: 11, rate: 0.1, spread: 0.07, pellets: 1, speed: 560, life: 0.9 },
  { name: 'Scatter', dmg: 11, rate: 0.75, spread: 0.28, pellets: 6, speed: 460, life: 0.35 },
];

const hitsWall = (x, y, r = R) => {
  if (x < r || y < r || x > W - r || y > H - r) return true;
  return WALLS.some(([wx, wy, ww, wh]) => {
    const cx = Math.max(wx, Math.min(x, wx + ww)), cy = Math.max(wy, Math.min(y, wy + wh));
    return (x - cx) ** 2 + (y - cy) ** 2 < r * r;
  });
};
const seesTarget = (a, b) => {
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  for (let t = 0; t < d; t += 10) if (hitsWall(a.x + ((b.x - a.x) * t) / d, a.y + ((b.y - a.y) * t) / d, 2)) return false;
  return true;
};
const unit = (id, team, x, y, human) => ({ id, team, x, y, hp: 100, ang: team === 0 ? -Math.PI / 2 : Math.PI / 2, cd: 0, w: human ? 1 : Math.floor(Math.random() * 3), human, tx: x, ty: y, think: 0 });
const newRound = () => [
  unit('p', 0, 200, 650, true), unit('a1', 0, 120, 650), unit('a2', 0, 280, 650),
  unit('e1', 1, 120, 50), unit('e2', 1, 200, 50), unit('e3', 1, 280, 50),
];

function Stick({ valueRef, tint }) {
  const [k, setK] = useState({ x: 0, y: 0 });
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderMove: (_, g) => {
        const m = Math.hypot(g.dx, g.dy), f = m > 50 ? 50 / m : 1;
        const x = g.dx * f, y = g.dy * f;
        valueRef.current = { x: x / 50, y: y / 50 };
        setK({ x, y });
      },
      onPanResponderRelease: () => { valueRef.current = { x: 0, y: 0 }; setK({ x: 0, y: 0 }); },
    })
  ).current;
  return (
    <View {...pan.panHandlers} style={[s.stick, { borderColor: tint }]}>
      <View style={[s.knob, { backgroundColor: tint, transform: [{ translateX: k.x }, { translateY: k.y }] }]} />
    </View>
  );
}

export default function App() {
  const { width, height } = useWindowDimensions();
  const scale = Math.min(width / W, (height - 190) / H);
  const move = useRef({ x: 0, y: 0 }), aim = useRef({ x: 0, y: 0 });
  const g = useRef({ units: newRound(), bullets: [], score: [0, 0], phase: 'play', timer: 0, msg: '' });
  const [, setTick] = useState(0);
  const [weapon, setWeapon] = useState(1);

  const reset = (full) => {
    const G = g.current;
    G.units = newRound(); G.bullets = []; G.phase = 'play'; G.msg = '';
    if (full) G.score = [0, 0];
    G.units[0].w = weapon;
  };
  useEffect(() => { g.current.units[0].w = weapon; }, [weapon]);

  useEffect(() => {
    let raf, last = Date.now();
    const tryMove = (u, dx, dy) => {
      if (!hitsWall(u.x + dx, u.y)) u.x += dx;
      if (!hitsWall(u.x, u.y + dy)) u.y += dy;
    };
    const shoot = (u) => {
      const w = WEAPONS[u.w];
      if (u.cd > 0) return;
      u.cd = w.rate;
      for (let i = 0; i < w.pellets; i++) {
        const a = u.ang + (Math.random() - 0.5) * 2 * w.spread;
        g.current.bullets.push({ x: u.x + Math.cos(a) * 20, y: u.y + Math.sin(a) * 20, vx: Math.cos(a) * w.speed, vy: Math.sin(a) * w.speed, team: u.team, dmg: w.dmg, life: w.life });
      }
    };
    const loop = () => {
      const now = Date.now(), dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const G = g.current, U = G.units;
      if (G.phase === 'play') {
        const p = U[0];
        if (p.hp > 0) {
          tryMove(p, move.current.x * 150 * dt, move.current.y * 150 * dt);
          const am = Math.hypot(aim.current.x, aim.current.y);
          if (am > 0.15) { p.ang = Math.atan2(aim.current.y, aim.current.x); if (am > 0.6) shoot(p); }
        }
        U.forEach((u) => {
          u.cd -= dt;
          if (u.human || u.hp <= 0) return;
          const foes = U.filter((e) => e.team !== u.team && e.hp > 0);
          if (!foes.length) return;
          foes.sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y));
          const t = foes[0], d = Math.hypot(t.x - u.x, t.y - u.y), see = seesTarget(u, t);
          u.think -= dt;
          if (u.think <= 0) {
            u.think = 0.5 + Math.random() * 0.6;
            const strafe = (Math.random() - 0.5) * 120;
            u.tx = see && d < 220 ? u.x + strafe : t.x + (Math.random() - 0.5) * 80;
            u.ty = see && d < 220 ? u.y + (Math.random() - 0.5) * 60 : t.y + (Math.random() - 0.5) * 80;
          }
          const md = Math.hypot(u.tx - u.x, u.ty - u.y);
          if (md > 6) tryMove(u, ((u.tx - u.x) / md) * 95 * dt, ((u.ty - u.y) / md) * 95 * dt);
          if (see) { u.ang = Math.atan2(t.y - u.y, t.x - u.x); if (d < 300 && Math.random() < 0.08) shoot(u); }
          else u.ang = Math.atan2(u.ty - u.y, u.tx - u.x);
        });
        G.bullets = G.bullets.filter((b) => {
          b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
          if (b.life <= 0 || hitsWall(b.x, b.y, 2)) return false;
          const v = U.find((u) => u.hp > 0 && u.team !== b.team && Math.hypot(u.x - b.x, u.y - b.y) < R + 2);
          if (v) { v.hp -= b.dmg; return false; }
          return true;
        });
        const a0 = U.some((u) => u.team === 0 && u.hp > 0), a1 = U.some((u) => u.team === 1 && u.hp > 0);
        if (!a0 || !a1) {
          const winner = a0 ? 0 : 1;
          G.score[winner]++;
          G.phase = G.score[winner] >= WIN ? 'over' : 'between';
          G.msg = winner === 0 ? 'Round won' : 'Round lost';
          G.timer = 2;
        }
      } else if (G.phase === 'between') {
        G.timer -= dt;
        if (G.timer <= 0) reset(false);
      }
      setTick((n) => (n + 1) % 1e6);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const G = g.current, me = G.units[0];
  return (
    <View style={s.root}>
      <StatusBar barStyle="light-content" />
      <View style={s.hud}>
        <Text style={[s.score, { color: C.you }]}>{G.score[0]}</Text>
        <View style={s.hpWrap}>
          <View style={[s.hpFill, { width: `${Math.max(0, me.hp)}%` }]} />
        </View>
        <Text style={[s.score, { color: C.foe }]}>{G.score[1]}</Text>
      </View>

      <View style={{ width: W * scale, height: H * scale }}>
        <View style={[s.arena, { transform: [{ translateX: -(W * (1 - scale)) / 2 }, { translateY: -(H * (1 - scale)) / 2 }, { scale }] }]}>
          {WALLS.map(([x, y, w, h], i) => <View key={i} style={[s.wall, { left: x, top: y, width: w, height: h }]} />)}
          {G.bullets.map((b, i) => (
            <View key={i} style={[s.bullet, { left: b.x - 2, top: b.y - 2, backgroundColor: b.team === 0 ? C.you : C.foe }]} />
          ))}
          {G.units.map((u) => u.hp > 0 && (
            <View key={u.id} style={[s.unit, { left: u.x - R, top: u.y - R, transform: [{ rotate: `${u.ang}rad` }] }]}>
              <View style={[s.body, { backgroundColor: u.team === 0 ? C.you : C.foe, borderColor: u.human ? C.gold : 'transparent' }]} />
              <View style={s.barrel} />
            </View>
          ))}
          {G.units.map((u) => u.hp > 0 && u.hp < 100 && (
            <View key={u.id + 'h'} style={[s.mini, { left: u.x - 14, top: u.y - 24 }]}>
              <View style={{ width: `${u.hp}%`, height: 3, backgroundColor: C.ink }} />
            </View>
          ))}
        </View>
        {G.phase !== 'play' && (
          <View style={s.banner}>
            <Text style={s.bannerText}>{G.phase === 'over' ? (G.score[0] >= WIN ? 'Match won' : 'Match lost') : G.msg}</Text>
            {G.phase === 'over' && (
              <Pressable style={s.btn} onPress={() => reset(true)}><Text style={s.btnText}>Play again</Text></Pressable>
            )}
          </View>
        )}
      </View>

      <View style={s.controls}>
        <Stick valueRef={move} tint={C.you} />
        <View style={s.wpns}>
          {WEAPONS.map((w, i) => (
            <Pressable key={w.name} onPress={() => setWeapon(i)} style={[s.wbtn, weapon === i && { backgroundColor: C.gold }]}>
              <Text style={[s.wtext, weapon === i && { color: C.bg }]}>{w.name}</Text>
            </Pressable>
          ))}
        </View>
        <Stick valueRef={aim} tint={C.foe} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg, alignItems: 'center', paddingTop: 40 },
  hud: { flexDirection: 'row', alignItems: 'center', width: '90%', marginBottom: 6 },
  score: { fontSize: 28, fontWeight: '800', width: 40, textAlign: 'center' },
  hpWrap: { flex: 1, height: 8, backgroundColor: '#22384d', borderRadius: 4, overflow: 'hidden' },
  hpFill: { height: 8, backgroundColor: C.you },
  arena: { width: W, height: H, backgroundColor: C.floor, overflow: 'hidden', borderRadius: 6 },
  wall: { position: 'absolute', backgroundColor: C.wall, borderRadius: 3 },
  bullet: { position: 'absolute', width: 4, height: 4, borderRadius: 2 },
  unit: { position: 'absolute', width: R * 2, height: R * 2 },
  body: { width: R * 2, height: R * 2, borderRadius: R, borderWidth: 2 },
  barrel: { position: 'absolute', left: R, top: R - 3, width: 14, height: 6, backgroundColor: C.ink, borderRadius: 2 },
  mini: { position: 'absolute', width: 28, height: 3, backgroundColor: '#00000066' },
  banner: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0d1b2acc' },
  bannerText: { color: C.ink, fontSize: 34, fontWeight: '800' },
  btn: { marginTop: 16, backgroundColor: C.gold, paddingVertical: 12, paddingHorizontal: 28, borderRadius: 8 },
  btnText: { color: C.bg, fontWeight: '800', fontSize: 16 },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '94%', marginTop: 8 },
  stick: { width: 120, height: 120, borderRadius: 60, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  knob: { width: 48, height: 48, borderRadius: 24, opacity: 0.85 },
  wpns: { gap: 8 },
  wbtn: { paddingVertical: 8, paddingHorizontal: 16, borderRadius: 6, borderWidth: 1, borderColor: C.wall },
  wtext: { color: C.ink, fontWeight: '700' },
});
