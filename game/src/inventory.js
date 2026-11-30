// Small hotbar inventory.
import { INVENTORY_CFG } from './config.js';

export function createInventory() {
  return { wood: 0, stone: 0, berries: 0, hide: 0, selected: 0 };
}

export function addItem(inv, kind, amount) {
  if (kind in inv) inv[kind] += amount;
}

export function canAfford(inv, cost) {
  return inv.wood >= (cost.wood || 0) && inv.stone >= (cost.stone || 0);
}

export function spend(inv, cost) {
  inv.wood -= (cost.wood || 0);
  inv.stone -= (cost.stone || 0);
}

export function tryEatBerries(inv, player) {
  if (inv.berries < INVENTORY_CFG.eatBerriesCount) return false;
  if (player.hunger >= player.maxHunger - 0.5) return false;
  inv.berries -= INVENTORY_CFG.eatBerriesCount;
  player.hunger = Math.min(player.maxHunger, player.hunger + INVENTORY_CFG.eatBerriesAmount);
  return true;
}

export function getHotbarSlots(inv) {
  return [
    { key: '1', label: 'Wood', count: inv.wood, icon: 'wood' },
    { key: '2', label: 'Stone', count: inv.stone, icon: 'stone' },
    { key: '3', label: 'Berry', count: inv.berries, icon: 'berry' },
    { key: '4', label: 'Hide', count: inv.hide, icon: 'hide' },
    { key: '5', label: 'Build', count: null, icon: 'build' },
  ];
}