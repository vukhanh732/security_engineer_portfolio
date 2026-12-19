// Composed room views. Game-dev arcade, badminton, gym and card lounge share one loft.
export const WAYPOINTS = Object.freeze({
  study: { position: [-9.4, 5.2, 13.6], target: [0, -0.6, 0.4], room: "study" },
  desk: { position: [-6.4, 3.7, 8.4], target: [0, -0.35, 0.3], room: "study" },
  screen: { position: [0, 1.04, 1.9], target: [0, 0.95, 0.255], room: "study" },
  hobbies: {
    position: [19.5, 16.2, 22.5],
    target: [1.0, 1.4, -0.8],
    room: "hobbies",
  },
  arcade: {
    position: [1.2, 4.1, 1.4],
    target: [1.0, 1.6, -5.6],
    room: "hobbies",
  },
  gym: {
    position: [1.2, 4.4, 1.6],
    target: [6.2, 1.2, -4.6],
    room: "hobbies",
  },
  badminton: {
    position: [-0.6, 4.3, 2.2],
    target: [-3.8, 1.3, -4.2],
    room: "hobbies",
  },
  lounge: {
    position: [-0.4, 4.6, 8.6],
    target: [5.4, 1.0, 2.6],
    room: "hobbies",
  },
});
export const PORTALS = Object.freeze({
  study: {
    approach: { position: [6.5, 0.7, 1.1], target: [6.5, 0.7, -2.3] },
    exit: { position: [6.5, 0.7, -3.4], target: [6.5, 0.7, -6] },
    entry: { position: [6.5, 0.7, -0.7], target: [1.6, 0.1, 0.4] },
  },
  hobbies: {
    approach: { position: [-3.8, 2.3, 3.4], target: [-7.2, 2.3, 3.4] },
    exit: { position: [-7.4, 2.3, 3.4], target: [-10.5, 2.3, 3.4] },
    entry: { position: [-5.0, 2.3, 3.4], target: [0.5, 1.4, -0.5] },
  },
});
const aliases = {
  corridor: "study",
  "badminton-hall": "badminton",
  "card-lounge": "lounge",
  "game-dev": "arcade",
};
export function planView(from, requested, currentRoom = WAYPOINTS[from]?.room) {
  const name = aliases[requested] || requested;
  if (!WAYPOINTS[name]) throw new Error("Unknown destination: " + requested);
  return {
    name,
    ...WAYPOINTS[name],
    switchScene: currentRoom !== WAYPOINTS[name].room,
  };
}
