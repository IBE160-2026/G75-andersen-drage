// Story 4.5: saves text as a file through the browser's download (a Blob URL on a temporary `<a download>`).
// No storage is touched; the file goes wherever the browser puts downloads.

/** How long the Blob URL lives after the click; some browsers read it after `click()` returns. */
const REVOKE_AFTER_MS = 1000;

export function downloadFile(fileName: string, text: string, type = "application/json"): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.hidden = true;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), REVOKE_AFTER_MS);
  }
}
