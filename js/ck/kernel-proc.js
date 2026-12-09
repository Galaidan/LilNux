/* Colonel Kernel — the process tree in Chapter 2 fights (pure rules, no drawing). Real Linux behaviour:
 * every process has a PID and a parent (PPID); a parent's death doesn't kill its children, PID 1 adopts them;
 * a zombie has already exited, so it can't be killed: it goes away when its parent is gone and PID 1 reaps it. */
(function (root) {
  'use strict';
  const CK = (root.CK = root.CK || {});
  const FORK_EVERY = 4.5; const MAX_CHILDREN = 4;
  const CHILD = { forkImp: 1, zombie: 1, hydraHead: 1 };
  const PARENT = { forker: 1, hydra: 1 };

  // Give every enemy a PID (seeded, unique, 2+ digits); imps and zombies belong to the nearest forker, the rest to PID 1.
  function assign(enemies, rng) {
    let pid = 100 + Math.floor(rng() * 800);
    for (const e of enemies) { e.pid = pid; pid += 1 + Math.floor(rng() * 7); }
    const parents = enemies.filter((e) => PARENT[e.kind]);
    for (const e of enemies) {
      e.ppid = 1;
      if (!CHILD[e.kind] || !parents.length) continue;
      let best = null; let bd = Infinity;
      for (const p of parents) { const d = Math.hypot(p.x - e.x, p.y - e.y); if (d < bd) { bd = d; best = p; } }
      e.ppid = best.pid;
    }
    return enemies;
  }
  // A new child forked at run time: the next free PID, its parent's PID as PPID.
  function adopt(child, parent, enemies) {
    child.pid = Math.max(...enemies.map((e) => e.pid || 0)) + 1; child.ppid = parent ? parent.pid : 1;
    return child;
  }

  const parentOf = (e, enemies) => (e.ppid > 1 ? enemies.find((p) => p.pid === e.ppid) || null : null);
  const childrenOf = (e, enemies) => enemies.filter((c) => c !== e && c.ppid === e.pid && !c.dead);
  const parentAlive = (e, enemies) => { const p = parentOf(e, enemies); return !!p && !p.dead; };

  // A parent died: live children are re-parented to PID 1 (orphans), its zombies are reaped at once.
  function onDeath(dead, enemies) {
    const orphans = []; const reaped = [];
    for (const c of childrenOf(dead, enemies)) {
      if (c.kind === 'zombie') { c.dead = true; c.reaped = true; reaped.push(c); } else { c.orphan = true; c.ppid = 1; orphans.push(c); }
    }
    return { orphans, reaped };
  }

  // Zombies shrug off hits while their parent lives; orphans are heading home to PID 1.
  const hittable = (e, enemies) => !e.dead && !e.orphan && !(e.kind === 'zombie' && parentAlive(e, enemies));
  // What still has to go for the room to be won: zombies leave with their parent, orphans with Pip.
  const counts = (e) => !e.dead && !e.orphan && e.kind !== 'zombie';

  CK.Proc = { assign, adopt, parentOf, childrenOf, onDeath, hittable, counts, FORK_EVERY, MAX_CHILDREN };
})(typeof window !== 'undefined' ? window : globalThis);
