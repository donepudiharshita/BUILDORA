import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildingProject, toMeters } from '../shared/model';
import { createProject, defaults } from '../shared/project';
import { calculateBudget, catalog } from '../shared/catalog';
import { wallSegments } from '../shared/walls';

test('two-floor sample round trips through the shared model', () => {
  const project = createProject(defaults, crypto.randomUUID(), true);
  assert.deepEqual(buildingProject.parse(JSON.parse(JSON.stringify(project))), project);
  assert.equal(project.design.stairs.length, 1);
  assert.equal(toMeters(10, 'ft'), 3.048);
});
test('rejects rooms outside the plot and openings outside the wall', () => {
  const project = createProject(defaults, crypto.randomUUID(), true);
  const first = project.design.floors[0].rooms[0];
  first.x = project.info.width;
  first.openings[0].width = 500;
  const parsed = buildingProject.safeParse(project);
  assert.equal(parsed.success, false);
  if (!parsed.success) {
    assert.match(parsed.error.message, /outside the plot/);
    assert.match(parsed.error.message, /does not fit its wall/);
  }
});
test('a shared wall is merged and a door divides its solid spans', () => {
  const project = createProject(defaults, crypto.randomUUID(), true);
  const [living, dining] = project.design.floors[0].rooms;
  const shared = wallSegments([living, dining]).filter(wall => !wall.alongX && wall.fixed === 9);
  assert.equal(shared.filter(wall => wall.kind === 'gap').length, 1);
  const solidArea = shared.filter(wall => wall.kind === 'wall').reduce((area, wall) =>
    area + (wall.end-wall.start)*(wall.high-wall.low), 0);
  assert.ok(Math.abs(solidArea - (5*2.8 - 2.1)) < 1e-9);
});
test('budget uses catalog prices and keeps the entered construction rate separate', () => {
  const project = createProject({ ...defaults, rate: 1000 }, crypto.randomUUID(), true);
  const budget = calculateBudget(project);
  const spaces = project.design.floors.flatMap(floor => floor.rooms);
  assert.ok(spaces.every(room => room.furniture.length > 0));
  assert.ok(spaces.some(room => room.type === 'Courtyard'));
  const furnitureCost = spaces.flatMap(room => room.furniture)
    .reduce((total, item) => total + (catalog.find(entry => entry.id === item.catalogId)?.price ?? 0), 0);
  assert.equal(budget.furnitureTotal, furnitureCost);
  assert.ok(budget.materialTotal > 0);
  assert.ok(budget.construction && budget.construction > 0);
  assert.equal(budget.remaining, budget.totalBudget - budget.catalogTotal - budget.construction);
  project.info.currency = 'USD';
  assert.equal(calculateBudget(project).catalogTotal, 0);
});
