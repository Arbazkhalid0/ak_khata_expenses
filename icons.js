const AKIcons = (() => {
 const paths={
  menu:'<path d="M4 7h16M4 12h16M4 17h11"/>',
  calculator:'<rect x="5" y="2.5" width="14" height="19" rx="2.5"/><path d="M8 6h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01"/>',
  chart:'<path d="M3 3v18h18"/><path d="m7 15 4-5 3 2 5-7"/>',
  home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  ledger:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18M7 14h4m3 0h3"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  history:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2M4 5v4h4"/>',
  settings:'<circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.2 1.2-2.1 3.6-1.7-.6a7 7 0 0 1-1.6.9L15 22h-6l-.3-1.8a7 7 0 0 1-1.6-.9l-1.7.6-2.1-3.6 1.3-1.3a7 7 0 0 1 0-1.8l-1.3-1.3 2.1-3.6 1.7.6a7 7 0 0 1 1.6-.9L9 2h6l.3 1.8a7 7 0 0 1 1.6.9l1.7-.6 2.1 3.6-1.3 1.3a7 7 0 0 1 0 1.8z"/>',
  shop:'<path d="M3 9 5 4h14l2 5M5 9v11h14V9M9 20v-6h6v6"/><path d="M3 9a2 2 0 0 0 4 0 2 2 0 0 0 4 0 2 2 0 0 0 4 0 2 2 0 0 0 4 0"/>',
  people:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20v-1.5A4.5 4.5 0 0 1 7 14h4a4.5 4.5 0 0 1 4.5 4.5V20M16 5a3.5 3.5 0 0 1 0 6.8M18 14a4 4 0 0 1 3.5 4v2"/>',
  bills:'<path d="m13 2-9 12h7l-1 8 10-13h-7z"/>',
  grocery:'<path d="M4 8h16l-1 13H5zM3 8l2-5h14l2 5M9 12a3 3 0 0 0 6 0"/>',
  travel:'<path d="m3 13 2-6h14l2 6M5 13v5h14v-5M7 18v2m10-2v2"/><circle cx="7" cy="14" r="1"/><circle cx="17" cy="14" r="1"/>',
  meals:'<path d="M4 3v7m4-7v7M4 7h4M6 10v11M15 3v18m0-18c3 2 4 5 4 8h-4"/>',
  wallet:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 8V5a2 2 0 0 1 2-2h13M16 14h5"/><circle cx="16" cy="14" r=".7"/>',
  eye:'<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/>',
  trash:'<path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3"/>',
  edit:'<path d="m4 16-.8 4.8L8 20l11-11-4-4zM13.5 6.5l4 4"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  arrowUp:'<path d="m12 19 0-14m-6 6 6-6 6 6"/>',
  arrowDown:'<path d="M12 5v14m-6-6 6 6 6-6"/>'
 };
 const get=n=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[n]||paths.wallet}</svg>`;
 return {get};
})();
document.querySelectorAll(".js-icon").forEach(el=>{el.innerHTML=AKIcons.get(el.dataset.icon)});
