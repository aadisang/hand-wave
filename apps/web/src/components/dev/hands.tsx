import { useDev } from "@/stores/dev";
import { Row } from "./row";

export function Hands() {
  const frame = useDev((s) => s.frame);
  const hands = (
    [
      ["Right", frame?.rightHandLandmarks],
      ["Left", frame?.leftHandLandmarks],
    ] as const
  ).flatMap(([side, list = []]) =>
    list.map((points, index) => ({ id: `${side}-${index}`, side, points })),
  );

  return (
    <>
      <Row label="Hands" value={hands.length.toString()} />
      <Row
        label="Pose"
        value={(frame?.poseLandmarks[0]?.length ?? 0).toString()}
      />
      {hands.map(({ id, side, points }) => (
        <div key={id} className="mt-1.5 border-t pt-1.5">
          <Row label="type" value={side} />
          <Row label="pts" value={points.length.toString()} />
          {points[0] && (
            <Row
              label="wrist"
              value={[points[0].x, points[0].y, points[0].z]
                .map((axis) => axis.toFixed(2))
                .join(", ")}
            />
          )}
        </div>
      ))}
    </>
  );
}
