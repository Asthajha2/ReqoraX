export default function ThemeToggle() {
  const toggle = () => {
    const r = document.documentElement;
    const dark = (r.dataset.theme || (matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light')) === 'dark';
    r.dataset.theme = dark ? 'light' : 'dark';
  };
  return <button className="th" aria-label="Toggle theme" onClick={toggle}>◐</button>;
}
