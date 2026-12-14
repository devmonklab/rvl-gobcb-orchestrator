// feature/settings, navigation/unknown_page_route
let SET = { open: { theme: false, lang: false } }; // both ExpansionTiles start collapsed

/** Card > ExpansionTile: the title in the theme colour; when open, one ListTile with a radio per option. */
function expansionTile(key, title, options, selected) {
  const open = SET.open[key];
  return `<section class="xcard"><div class="xtile">
    <button type="button" class="xhead" data-act="toggle:${key}" aria-expanded="${open}">${esc(title)}${icon('expand', open ? 'flip' : '')}</button>
    ${open ? options.map(([value, label]) => `<button type="button" class="opt t-body${value === selected ? ' on' : ''}" data-act="${key}:${value}" role="radio" aria-checked="${value === selected}">${esc(label)}<span class="radio"></span></button>`).join('') : ''}
  </div></section>`;
}

SCREENS.settings = {
  render: () => `<div class="body"><div class="settings">
    ${expansionTile('theme', t('theme'), [['system', t('system_default')], ['light', t('light_theme')], ['dark', t('dark_theme')]], S.theme)}
    ${expansionTile('lang', t('language'), [['en', t('en')], ['ja', t('ja')]], S.lang)}
  </div></div>`,
  acts: {
    toggle: (key) => { SET.open[key] = !SET.open[key]; refresh(); },
    // The app hands both modes the light theme, so neither choice changes what is drawn.
    theme: (mode) => { S.theme = mode; refresh(); },
    lang: (code) => { S.lang = code; refresh(); },
  },
};

/** UnknownRoute: anything the router has no path for. */
SCREENS.unknown = { render: () => '<div class="body center t-body">Error: Route not found</div>' };
