// Optional scene extras. Each module is imported on its own.
// A missing file, or a builder that throws, is skipped. This function does not throw.
const LOADERS = [
  () => import('./terrace.js').then((m) => m.buildTerrace),
  () => import('./lamps.js').then((m) => m.buildStreetLamps),
  () => import('./plaque.js').then((m) => m.buildPlaque),
  () => import('./mailboxes.js').then((m) => m.buildMailboxes),
  () => import('./kerb.js').then((m) => m.buildEastKerb),
  () => import('./gate.js').then((m) => m.buildGate),
  () => import('./footpath.js').then((m) => m.buildNorthFootpath),
  () => import('./wall.js').then((m) => m.buildCompoundWall),
  () => import('./shrubs.js').then((m) => m.buildShrubs),
  () => import('./tank.js').then((m) => m.buildTank),
  () => import('./ladder.js').then((m) => m.buildTankLadder),
  () => import('./lift-car.js').then((m) => m.buildLiftCar),
  () => import('./buttons.js').then((m) => m.buildCallButtons),
  () => import('./gatelight.js').then((m) => m.buildGateLight),
  () => import('./trees.js').then((m) => m.buildTrees),
  () => import('./rail.js').then((m) => m.buildTankRail),
  () => import('./indicator.js').then((m) => m.buildFloorIndicator),
  () => import('./bollards.js').then((m) => m.buildBollards),
  () => import('./stops.js').then((m) => m.buildWheelStops),
  () => import('./doormat.js').then((m) => m.buildDoormat),
  () => import('./step.js').then((m) => m.buildGateStep),
  () => import('./steps.js').then((m) => m.buildPlinthSteps),
  () => import('./lintel.js').then((m) => m.buildMainLintel),
  () => import('./downpipe.js').then((m) => m.buildDownpipe),
  () => import('./bench.js').then((m) => m.buildGateBench),
  () => import('./pathlight.js').then((m) => m.buildPathLight),
  () => import('./markings.js').then((m) => m.buildRoadMarkings),
  () => import('./grate.js').then((m) => m.buildDrainGrate),
  () => import('./meter.js').then((m) => m.buildMeterBox),
  () => import('./number.js').then((m) => m.buildHouseNumber),
  () => import('./bell.js').then((m) => m.buildDoorbell),
  () => import('./conduit.js').then((m) => m.buildConduit),
  () => import('./gutter.js').then((m) => m.buildGutter),
  () => import('./hopper.js').then((m) => m.buildHopper),
  () => import('./spout.js').then((m) => m.buildOverflowSpout),
  () => import('./scraper.js').then((m) => m.buildBootScraper),
  () => import('./shoes.js').then((m) => m.buildShoeRack),
  () => import('./handrail.js').then((m) => m.buildStepRail),
];

export async function attachExtras(THREE, parent) {
  for (const load of LOADERS) {
    try {
      const build = await load();
      if (typeof build !== 'function') continue;
      const group = await build(THREE);
      if (group) parent.add(group);
    } catch {
      // That module is not in this build.
    }
  }
}
