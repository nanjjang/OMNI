import { cooperate } from "./steps.js";
import { tr } from "./locale.js";
const $ = (id) => document.getElementById(id);

export function jobMessage(error) {
  if (error.ko) return tr(error.message, error.ko);
  if (error.record && error.field && error.step)
    return tr(
      error.message,
      error.record +
        "행 · " +
        error.field +
        " 열에서 선택한 부분을 찾을 수 없습니다 (" +
        error.step +
        ").",
    );
  return error.message;
}

// Only interrupt the workspace when work spans browser tasks. While open,
// the native modal keeps the source stable and gives Esc to this job.
export async function runJob(
  title,
  total,
  steps,
  onError,
  unit = tr(" records", "행"),
) {
  const dialog = $("job");
  if (dialog.open) return null;
  const controller = new AbortController();
  function cancel(e) {
    e.preventDefault();
    controller.abort();
  }
  let updated = 0;
  try {
    return await cooperate(steps, controller.signal, (done) => {
      if (done === total) return;
      const now = performance.now();
      if (!dialog.open) {
        $("jobTitle").textContent = title;
        $("jobMeter").max = total;
        $("jobCancel").onclick = dialog.oncancel = cancel;
        dialog.showModal();
      } else if (now - updated < 70) return;
      updated = now;
      $("jobMeter").value = done;
      $("jobPercent").textContent = Math.floor((100 * done) / total) + "%";
      $("jobCount").textContent =
        done.toLocaleString() + " / " + total.toLocaleString() + unit;
    });
  } catch (error) {
    if (!controller.signal.aborted) onError(jobMessage(error), error);
    return null;
  } finally {
    if (dialog.open) dialog.close();
    $("jobCancel").onclick = dialog.oncancel = null;
  }
}
