// Shared hover/active liveliness for clickable components (disabled under prefers-reduced-motion by each artboard).
export const ANIM_CSS = `
.m-btn,.side-toggle,.rail-link,.cal-cell,.cal-arrow,.pm-nav,.cal-month-toggle,.hub-plate,.fab-action,.fab-note,.sv-mode,.pj-lens,.pj-card,.pf-tab,.pf-m-tab,.pv-tab,.ticket,.rate,.rt,.m-nav__item,.m-nav__item svg,.fab-action-lbl,.fab-action-ic,.fab-note .fab-ic,.cs-x,.cs-sync{transition:transform 150ms cubic-bezier(.2,.9,.25,1),box-shadow 150ms ease,background-color 150ms ease,color 150ms ease,border-color 150ms ease}
.hub-plate:hover{transform:translateY(-3px) rotate(-1deg) scale(1.04);box-shadow:6px 7px 0 var(--ink)}
.hub-plate:active{transform:translateY(0) scale(.96)}
.hub-menu .hub-plate:nth-child(3n+2):hover{transform:translateY(-3px) rotate(1deg) scale(1.04)}
.fab-action:hover{transform:translateY(-2px) rotate(var(--tilt,0deg))}
.fab-action:hover .fab-action-ic{transform:scale(1.14) rotate(8deg);background:var(--gold);box-shadow:3px 4px 0 var(--red)}
.fab-action:hover .fab-action-lbl{transform:translateX(-3px) rotate(-2deg);box-shadow:3px 3px 0 var(--gold)}
.fab-action:active .fab-action-ic{transform:scale(.92)}
.fab-note:hover .fab-ic-closed{transform:translateY(-3px) rotate(-5deg) scale(1.04)}
.fab-note[aria-expanded="true"]:hover .fab-ic-open{transform:rotate(-4deg) scale(1)}
.fab-note:active{transform:translateY(1px) scale(.96)}
.cs-x:hover{background:var(--gold);transform:rotate(8deg) scale(1.08)}
.cs-sync:hover{transform:translateY(-2px);box-shadow:4px 5px 0 var(--gold)}
.cal-cell:hover{transform:translateY(-3px) scale(1.07);border-color:var(--gold);background:rgba(10,10,10,.55);box-shadow:0 4px 0 var(--gold);z-index:4}
.cal-cell:active{transform:scale(.93)}
.cal-cell.selected:hover{box-shadow:0 0 0 3px var(--cyan),5px 5px 0 var(--gold)}
.cal-arrow:hover,.pm-nav:hover span{transform:translateY(-2px) scale(1.08);background:var(--gold)}
.cal-month-toggle:hover{color:var(--gold)}
.m-nav__item:hover svg{transform:translateY(-2px) scale(1.1)}
.m-nav__item:hover .m-nav__label{transform:translateY(-1px)}
.sv-mode:hover{transform:rotate(0deg) skewX(-5deg) translateX(5px) scale(1.02);background:var(--white)}
.pj-lens:hover{transform:skewX(-6deg) translateY(-2px);background:var(--paper);color:var(--ink)}
.pj-card:hover{transform:translateY(-3px) rotate(-.8deg);box-shadow:6px 6px 0 var(--red);z-index:3}
.pf-tab:hover{transform:rotate(0deg) skewX(-5deg) translateX(5px) scale(1.02)}
.pf-m-tab:hover{background:var(--gold);transform:rotate(0deg) translateY(-2px)}
.pv-tab:hover{transform:rotate(0) skewX(-5deg) translateX(5px) scale(1.02)}
.ticket:hover{transform:translateY(-2px) rotate(0deg) scale(1.02);box-shadow:5px 6px 0 var(--gold)}
.rate:hover{transform:skewX(-6deg) translateY(-2px) scale(1.04)}
.pv-medals div:hover{transform:translateY(-2px) rotate(-1deg)}
.hub-plate:focus-visible,.fab-action:focus-visible,.cal-cell:focus-visible,.m-btn:focus-visible{outline:3px solid var(--cyan);outline-offset:3px}
`;
