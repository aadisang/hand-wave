export const easeOut = [0.23, 1, 0.32, 1] as const;

export const duration = { overlay: 0.18, toolbar: 0.24 } as const;

export const fade = { hidden: { opacity: 0 }, shown: { opacity: 1 } };

export const rise = (px: number) => ({
  hidden: { opacity: 0, transform: `translate3d(0, ${px}px, 0)` },
  shown: { opacity: 1, transform: "translate3d(0, 0, 0)" },
});
