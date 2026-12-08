import { useState } from 'react';
export default function CopyButton({ text }) {
  const [label, setLabel] = useState('Copy');
  const go = async () => {
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; }
    catch { const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select(); try { ok = document.execCommand('copy'); } catch { /* blocked */ } t.remove(); }
    setLabel(ok ? 'Copied ✔' : 'Select text and copy'); setTimeout(() => setLabel('Copy'), 1500);
  };
  return <button onClick={go}>{label}</button>;
}
