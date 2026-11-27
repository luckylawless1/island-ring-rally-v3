// shots.js — staged scenes for the screenshots in screenshots/.
//
// Loading the game with ?shot=<name> parks the plane in a composed,
// representative moment of real gameplay (same renderer, same world) and
// hides the menus, so a headless browser can capture honest renders of the
// game itself. The four scenes mirror the four sorties.

export function shotScene(name) {
  switch (name) {
    case 'takeoff':
      return {
        sortie: 0,
        plane: { x: 0, z: -60, y: 26, heading: 0.06, pitch: 9, bank: -4, speed: 34, throttle: 1, onGround: false },
        ringsDone: 0,
        banner: null,
      };
    case 'rings':
      return {
        sortie: 1,
        plane: { x: 700, z: -560, y: 118, heading: 1.15, pitch: 2, bank: -24, speed: 47, throttle: 0.8, onGround: false },
        ringsDone: 1,
        banner: { text: 'RING 2 — COMBO ×2', sub: '+125', color: '#ffd76a' },
      };
    case 'storm':
      return {
        sortie: 2,
        plane: { x: 1150, z: 60, y: 168, heading: 1.85, pitch: -2, bank: 18, speed: 52, throttle: 0.85, onGround: false },
        ringsDone: 3,
        banner: null,
      };
    case 'night':
      return {
        sortie: 3,
        plane: { x: -60, z: -330, y: 96, heading: 0.5, pitch: 1, bank: -10, speed: 44, throttle: 0.75, onGround: false },
        ringsDone: 2,
        banner: null,
      };
    default:
      return null;
  }
}
