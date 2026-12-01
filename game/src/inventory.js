// The satchel: five item stacks shown on the hotbar, the selection among them, eating, and the
// recipe list the crafting menu shows. Recipes are read from config, costs are paid in whole
// items and the whole stack list is plain data so the HUD can read it without asking questions.
import { INVENTORY, ITEMS, BUILD, BUILD_ORDER, HUNGER, PALETTE } from './config.js';

export function createInventory() {
  const counts = {};
  for (let i = 0; i < ITEMS.length; i += 1) {
    const item = ITEMS[i];
    counts[item.key] = INVENTORY.start[item.key] ?? 0;
  }
  return { counts, selected: 0, items: ITEMS, flash: 0 };
}

export function itemAt(inv, index) {
  return inv.items[index] ?? null;
}

export function countOf(inv, key) {
  return inv.counts[key] ?? 0;
}

export function addItem(inv, key, amount) {
  if (!(key in inv.counts)) return false;
  inv.counts[key] += amount;
  inv.flash = 0.35;
  return true;
}

export function removeItem(inv, key, amount) {
  if ((inv.counts[key] ?? 0) < amount) return false;
  inv.counts[key] -= amount;
  return true;
}

export function canAfford(inv, cost) {
  for (const key of Object.keys(cost)) {
    if ((inv.counts[key] ?? 0) < cost[key]) return false;
  }
  return true;
}

export function payCost(inv, cost) {
  if (!canAfford(inv, cost)) return false;
  for (const key of Object.keys(cost)) inv.counts[key] -= cost[key];
  return true;
}

export function selectedItem(inv) {
  return inv.items[inv.selected] ?? null;
}

/** Select a hotbar slot by index, ignoring out-of-range values. */
export function selectSlot(inv, index) {
  if (index >= 0 && index < inv.items.length) inv.selected = index;
}

/** Eat the selected berries if there are any. Returns the hunger restored, or 0. */
export function eatSelected(inv, hunger) {
  const item = selectedItem(inv);
  if (item === null || item.key !== 'berries') return 0;
  if ((inv.counts.berries ?? 0) <= 0) return 0;
  if (hunger >= 100) return 0;
  inv.counts.berries -= 1;
  inv.flash = 0.4;
  return HUNGER.berryRestore;
}

/** The recipes, in menu order, each with what it costs and whether the satchel can pay. */
export function recipes(inv) {
  return BUILD_ORDER.map((key, index) => {
    const recipe = BUILD[key];
    return {
      key,
      index,
      name: recipe.name,
      cost: recipe.cost,
      desc: recipe.desc,
      afford: canAfford(inv, recipe.cost),
      color: key === 'campfire' ? PALETTE.ember : key === 'wall' ? PALETTE.wood : PALETTE.fire,
    };
  });
}

/** A short cost line such as "5 wood - 3 stone". */
export function costLine(cost) {
  return Object.keys(cost)
    .map((key) => `${cost[key]} ${key}`)
    .join('  ');
}

export function updateInventory(inv, dt) {
  if (inv.flash > 0) inv.flash = Math.max(0, inv.flash - dt);
}
