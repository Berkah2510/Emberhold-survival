// Player: movement, health/hunger, combat swing state.
import { PLAYER_CFG, WORLD } from './config.js';

export function createPlayer() {
  return {
    x: WORLD.campX,
    y: WORLD.campY + 60,
    hp: PLAYER_CFG.maxHp,
    maxHp: PLAYER_CFG.maxHp,
    hunger: PLAYER_CFG.maxHunger,
    maxHunger: PLAYER_CFG.maxHunger,
    facing: 1,
    walkT: 0,
    swingT: 0,
    swingCooldown: 0,
    invuln: 0,
    dead: false,
    deadBy: '',
  };
}

export function updatePlayer(player, inputDirX, inputDirY, dt, isNight) {
  if (player.dead) return;
  let mx = 0, my = 0;
  if (inputDirX !== 0 || inputDirY !== 0) {
    const len = Math.hypot(inputDirX, inputDirY) || 1;
    mx = inputDirX / len;
    my = inputDirY / len;
    player.facing = mx !== 0 ? (mx > 0 ? 1 : -1) : player.facing;
  }
  player.x += mx * PLAYER_CFG.speed * dt;
  player.y += my * PLAYER_CFG.speed * dt;
  player.x = Math.max(20, Math.min(WORLD.width - 20, player.x));
  player.y = Math.max(20, Math.min(WORLD.height - 20, player.y));

  if (mx !== 0 || my !== 0) player.walkT += dt * 10;
  else player.walkT = 0;

  const hungerRate = isNight ? PLAYER_CFG.hungerDecayNight : PLAYER_CFG.hungerDecayDay;
  player.hunger -= hungerRate * dt;
  if (player.hunger < 0) player.hunger = 0;

  if (player.hunger <= 0) {
    player.hp -= PLAYER_CFG.starvationDps * dt;
    if (player.hp <= 0) { player.hp = 0; player.dead = true; player.deadBy = 'starve'; }
  } else if (player.hunger >= PLAYER_CFG.regenHungerGate && player.hp < player.maxHp) {
    player.hp += PLAYER_CFG.regenPerSec * dt;
    if (player.hp > player.maxHp) player.hp = player.maxHp;
  }

  if (player.swingT > 0) player.swingT -= dt;
  if (player.swingCooldown > 0) player.swingCooldown -= dt;
  if (player.invuln > 0) player.invuln -= dt;
}

export function playerAttack(player) {
  if (player.dead) return false;
  if (player.swingCooldown > 0) return false;
  player.swingT = 0.22;
  player.swingCooldown = PLAYER_CFG.attackCooldown;
  return true;
}

export function damagePlayer(player, dmg) {
  if (player.dead) return;
  if (player.invuln > 0) return;
  player.hp -= dmg;
  player.invuln = PLAYER_CFG.invulnAfterHit;
  if (player.hp <= 0) { player.hp = 0; player.dead = true; player.deadBy = 'wolf'; }
}