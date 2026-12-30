const muted = [
  "Created TensorFlow Lite XNNPACK delegate for CPU.",
  "Feedback manager requires a model with a single signature inference. Disabling support for feedback tensors.",
  "gl_context.cc:407] GL version:",
  "gl_context.cc:1118] OpenGL error checking is disabled",
  "Graph successfully started running.",
  "landmark_projection_calculator.cc:81] Using NORM_RECT without IMAGE_DIMENSIONS",
];

export function mute() {
  for (const level of ["debug", "info", "log", "warn", "error"] as const) {
    const write = console[level];
    console[level] = (...data: unknown[]) => {
      const message = data.map(String).join(" ");
      if (!muted.some((text) => message.includes(text))) write(...data);
    };
  }
}
