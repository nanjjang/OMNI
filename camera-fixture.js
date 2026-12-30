export async function simulatedCamera(p, square = false) {
  // Install the fixture on the isolated test page before application boot.
  // A rotated real UI image is projected into a landscape canvas camera.
  await p.addInitScript((square) => {
    window.testCamera = { calls: [], streams: [], mode: "reject" };
    const state = window.testCamera;
    Object.defineProperty(navigator, "mediaDevices", {
      value: {
        async getUserMedia(params) {
          state.calls.push(params);
          if (state.mode === "reject")
            throw new DOMException("fixture", "NotAllowedError");
          if (state.mode === "wait")
            await new Promise((resolve) => (state.resume = resolve));
          const image = new Image();
          image.src = state.pass;
          await image.decode();
          const film = document.createElement("canvas");
          film.width = 960;
          film.height = 540;
          const g = film.getContext("2d");
          const stream = film.captureStream(18);
          state.streams.push(stream);
          function paint() {
            if (!stream.active) return;
            g.fillStyle = "#676a75";
            g.fillRect(0, 0, 960, 540);
            g.save();
            g.translate(480, 270);
            g.rotate(0.073);
            if (square) g.drawImage(image, -221, -221, 442, 442);
            else g.drawImage(image, -155, -224, 310, 448);
            g.restore();
            requestAnimationFrame(paint);
          }
          paint();
          return stream;
        },
      },
    });
  }, square);
}
