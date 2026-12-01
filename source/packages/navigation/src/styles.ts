export const navigationCss = `
.rr-calendar-toolbar{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:12px}
.rr-calendar-toolbar input[type=number]{width:88px}.rr-calendar-toolbar label{margin:0}
.rr-calendar-grid{display:grid;gap:3px;max-width:650px;margin-inline:auto}
.rr-calendar-week{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:3px}
.rr-calendar-week [role=columnheader]{text-align:center;font-weight:600;padding:6px}
.rr-calendar .rr-calendar-day{margin:0;min-height:58px;padding:6px;display:flex;flex-direction:column;align-items:center;gap:2px;border-color:transparent;position:relative}
.rr-calendar-day[data-outside=true]{opacity:.44}.rr-calendar-day[data-today=true]{font-weight:750;text-decoration:underline;text-underline-offset:5px}
.rr-calendar .rr-calendar-day[data-selected=true]{border:2px solid var(--rr-theme-accent,#3978b3);padding:5px;background:color-mix(in srgb,var(--rr-theme-accent,#3978b3) 12%,transparent)}
.rr-calendar-marker{font-size:10px;border-radius:20px;min-width:16px;background:var(--rr-theme-accent,#3978b3);color:#fff;padding:0 4px;line-height:17px}
.rr-calendar-details{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:14px}.rr-calendar-record{opacity:.7}.rr-calendar-status{font-size:12px;opacity:.8}
.rr-threading{position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:30;overflow:hidden}
.rr-threading path{fill:none;stroke:var(--rr-thread-color,#4778b5);stroke-width:var(--rr-thread-width,2);stroke-linecap:round;stroke-linejoin:round;opacity:.8}
.roam-app [data-rr-thread-active=true]>.controls .rm-bullet{outline:2px solid var(--rr-theme-accent,#4778b5);outline-offset:2px;border-radius:50%}
.rr-tabs{display:flex;align-items:stretch;max-width:100%;flex-shrink:0;background:var(--rr-theme-bg,var(--primary-background-color,#fff));border-bottom:1px solid #8a9b9b50;position:sticky;top:0;z-index:25;font:12px/1.4 system-ui,sans-serif;color:var(--rr-theme-fg,inherit)}
.rr-tabs-list{display:flex;overflow-x:auto;min-width:0;max-width:100%;scrollbar-width:thin}.rr-tab-item{display:flex;flex-shrink:0;align-items:center;border-right:1px solid #8a9b9b44;max-width:330px;min-width:130px}
.rr-tabs button{background:none;color:inherit;border:0;padding:7px 5px;cursor:pointer;line-height:20px;border-radius:0}
.rr-tab-main{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:60px;text-align:left;flex:1}.rr-tab-main[aria-selected=true]{font-weight:700;box-shadow:inset 0 -3px var(--rr-theme-accent,#3978b3)}
.rr-tab-main[aria-invalid=true]{text-decoration:line-through;opacity:.65}
.rr-tab-item[data-pinned=true] .rr-tab-main{font-style:italic}.rr-tabs button:hover{background:#8a9b9b20}.rr-tabs button:focus-visible{outline:2px solid var(--rr-theme-accent,#3978b3);outline-offset:-2px}.rr-tabs button:disabled{opacity:.3;cursor:default}
.rr-tab-tool{font-size:14px;flex-shrink:0}.rr-tab-add{min-width:34px;font-size:20px!important}
body[data-rr-nav-compact=true] .roam-app .rm-block-text,body[data-rr-nav-compact=true] .roam-app .rm-block-input{line-height:1.35}
body[data-rr-nav-compact=true] .roam-app .roam-block-container{margin-top:0;margin-bottom:0}
body[data-rr-nav-compact=true] .roam-app .rm-block-main{min-height:0;padding-top:1px;padding-bottom:1px}
body[data-rr-nav-readable=true] .roam-app .roam-article{max-width:var(--rr-theme-width,900px);margin-inline:auto;width:100%;box-sizing:border-box}
body[data-rr-nav-sidebar=true] .roam-app .roam-sidebar-content .log-button,body[data-rr-nav-sidebar=true] .roam-app .starred-pages .page{padding-top:4px;padding-bottom:4px}
body[data-rr-nav-search=true] .roam-app .rm-find-or-create-wrapper{flex:1 1 650px!important;max-width:650px;min-width:180px}
body[data-rr-nav-toolbar=true] .roam-app :is(.roam-topbar,.rm-topbar){position:sticky;top:0;z-index:40;background:var(--rr-theme-bg,var(--primary-background-color,#fff))}
.rr-nav-setting{display:flex!important;justify-content:space-between;max-width:640px;gap:18px;padding:5px 0}.rr-nav-setting input[type=checkbox]{margin-left:auto}.rr-nav-setting small{opacity:.7}
@media(max-width:700px){.rr-calendar .rr-calendar-day{min-height:47px}.rr-calendar-marker{font-size:9px}.rr-tab-item{max-width:260px}.rr-tab-tool{padding-inline:4px!important}}
@media print{.rr-tabs,.rr-threading{display:none!important}}
`;
