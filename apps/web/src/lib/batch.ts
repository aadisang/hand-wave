const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;

export const parseLabels = (text: string) =>
  text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

export function batchStatus(live: boolean, labels: number, saved: number) {
  if (!live) return "Start a stream to record";
  if (saved) return `${count(saved, "recording")} ready to export`;
  if (labels) return `${count(labels, "label")} ready`;
  return "Add one label per line";
}
