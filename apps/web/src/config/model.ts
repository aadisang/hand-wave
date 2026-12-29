/** The shape of one model frame: x, y and z for each hand and pose landmark. */
export const model = {
  handPoints: 21,
  posePoints: 33,
  axes: 3,
  width: (21 + 33) * 3,
} as const;
