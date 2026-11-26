// Puts a text on the clipboard in the very event that asked for it. (The library's clipboard hook answers a tick later,
// which a browser may count as no longer being the click, and which the embed and share buttons' own tests do not wait for.)
const copyWithSelection = (text: string) => {
  const field = document.createElement("textarea");
  field.value = text;
  field.setAttribute("readonly", "");
  field.style.position = "fixed";
  field.style.opacity = "0";
  document.body.appendChild(field);
  field.select();
  document.execCommand("copy");
  document.body.removeChild(field);
};

export const copyToClipboard = (text: string) => {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).catch(() => copyWithSelection(text));
    return;
  }
  copyWithSelection(text);
};
