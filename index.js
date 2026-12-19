import './theme.css';
import { champions } from './champions.js';

const root = document.documentElement;
// Dominant hue, secondary hue and chroma sampled from each illustration at build time.
let appliedPalette;
function applyPalette(palette) {
    if (appliedPalette === palette) return;
    appliedPalette = palette;
    const [h, secondary, saturation] = palette;
    const tone = (hue, light, strength = 1) =>
        'hsl(' + hue + ', ' + Math.round(saturation * strength) + '%, ' + light + '%)';
    const colors = {
        base: tone(h, 7, .56), surface: tone(h, 11, .65), edge: tone(h, 17, .68),
        secondary: tone(secondary, 14, .67), highlight: tone(secondary, 80),
        accent: tone(h, 73), label: tone(h, 84, .72), line: tone(h, 38, .7),
        scroll: tone(h, 63, .94), badge: tone(h, 24, .9),
        button: tone(h, 24, .82), blend: tone(secondary, 21, .82)
    };
    for (const [key, color] of Object.entries(colors)) root.style.setProperty('--skin-' + key, color);
}
const widths = [1920, 2560, 3840];
const roster = new Map(champions.map(c => [c.id, c]));
const imageUrl = file => new URL('./assets/champions/' + file, import.meta.url).href;
const defaults = { champion: 'Locke' };
const settings = { ...defaults };
const selections = new Map();
const skinKey = 'LockeTheme.skins';
const skinUrl = (id, num) => num === 0 ? imageUrl(id + '.jpg')
    : new URL('./assets/skins/' + id + '_' + num + '.jpg', import.meta.url).href;
const loadingUrl = (id, num) => new URL('./assets/hd/' + id + '_' + num + '.jpg', import.meta.url).href;
try {
    const saved = JSON.parse(localStorage.getItem(skinKey) || '{}');
    for (const { id, skins } of champions) {
        if (skins.some(skin => skin.num === saved[id])) selections.set(id, saved[id]);
    }
} catch {
    // Invalid preferences fall back to the original backgrounds.
}

function selectedSkin() {
    return selections.get(settings.champion) ?? 0;
}

try {
    const champion = localStorage.getItem('LockeTheme.champion');
    if (roster.has(champion)) settings.champion = champion;
} catch {
    // Use the default champion without persistent storage.
}

function applySettings() {
    const id = settings.champion;
    const num = selectedSkin();
    applyPalette(roster.get(id).skins.find(s => s.num === num).palette);
    root.style.setProperty('--locke-start', 'url("' + loadingUrl(id, num) + '")');
    // The 16:9 loading export trims the original artwork vertically.
    root.style.setProperty('--locke-lobby-art', 'url("' + skinUrl(id, num) + '")');
    const width = Math.round(Math.max(innerWidth, innerHeight * 16 / 9) * (devicePixelRatio || 1));
    const automatic = widths.find(size => size >= width) || 3840;
    root.dataset.lockeWidth = String(automatic);
}

// Preserve preferences saved before the Interface page was retired.
try {
    root.classList.toggle('locke-no-glow', localStorage.getItem('LockeTheme.glow') === 'off');
} catch {
    // The default effects remain enabled without local storage.
}
applySettings();
window.addEventListener('resize', applySettings);
function watchDisplay() {
    const display = matchMedia('(resolution: ' + devicePixelRatio + 'dppx)');
    display.addEventListener('change', () => {
        applySettings();
        watchDisplay();
    }, { once: true });
}
watchDisplay();

export function load() {
    if (document.getElementById('locke-control')) return;
    const control = document.createElement('div');
    control.id = 'locke-control';
    control.innerHTML = `
        <button type="button" id="locke-portrait"
            aria-haspopup="dialog" aria-controls="locke-settings"
            aria-expanded="false"></button>`;
    const button = control.querySelector('button');
    function updatePortrait() {
        const { id, name } = roster.get(settings.champion);
        button.title = 'Theme Settings · ' + name;
        button.setAttribute('aria-label', button.title);
        button.style.setProperty('background-image', 'url("' + imageUrl(id + '.png') + '")', 'important');
    }
    updatePortrait();
    const dialog = document.createElement('div');
    dialog.id = 'locke-settings';
    dialog.lang = 'en';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-labelledby', 'locke-title');
    dialog.innerHTML = `
        <header>
            <h2 id="locke-title" aria-live="polite"></h2>
            <button type="button" aria-controls="locke-loading" aria-pressed="true">Loading Screen</button>
            <button type="button" aria-controls="locke-champions" aria-pressed="false">Choose Champion</button>
            <button type="button" id="locke-reset">Reset Settings</button>
        </header>
        <div class="locke-body">
            <section id="locke-loading">
                <h3>Loading Screen &amp; Lobby Background</h3>
                <div class="locke-art-panel">
                    <div class="locke-preview" aria-hidden="true"></div>
                    <strong aria-live="polite"></strong>
                    <div class="locke-hd">Full HD · 1920 × 1080</div>
                </div>
                <h3 class="locke-total"></h3>
                <div class="locke-cards" role="radiogroup" aria-label="Loading screen background"></div>
            </section>
            <section id="locke-champions" inert>
                <div class="locke-tools">
                    <input type="search" placeholder="Search by name" aria-label="Search by name" autocomplete="off">
                    <span id="locke-count"></span>
                </div>
                <div id="locke-grid" aria-label="Champions"></div>
                <p hidden>No champions found. Try another name.</p>
            </section>
        </div>
        <footer><span role="status"></span><button type="button" id="locke-done">Done</button></footer>`;

    const loading = dialog.querySelector('#locke-loading');
    const picker = dialog.querySelector('#locke-champions');
    const search = picker.querySelector('input');
    const grid = picker.querySelector('#locke-grid');
    const normalize = text => text.toLowerCase().replace(/ё/g, 'е').replace(/[^а-яa-z0-9]/g, '');
    function filter() {
        const query = normalize(search.value);
        let count = 0;
        for (const card of grid.children) {
            card.hidden = !card.dataset.search.includes(query);
            if (!card.hidden) count++;
        }
        picker.querySelector('#locke-count').textContent = count + ' of ' + roster.size;
        picker.querySelector('p').hidden = count !== 0;
        grid.scrollTop = 0;
    }
    function buildGrid() {
        for (const { id, name, slug, ru } of champions) {
            const card = document.createElement('button');
            card.type = 'button';
            card.value = id;
            card.dataset.search = [name, id, slug, ru].map(normalize).join(' ');
            const icon = new Image(66, 66);
            icon.alt = '';
            icon.loading = 'lazy';
            icon.src = imageUrl(id + '.png');
            card.append(icon, name);
            grid.appendChild(card);
        }
    }
    grid.onclick = event => {
        const card = event.target.closest('button');
        if (card) save({ champion: card.value });
    };
    search.oninput = filter;
    search.onkeydown = event => event.stopPropagation();
    const tabs = dialog.querySelectorAll('header [aria-controls]');
    function showPage(page) {
        loading.inert = page !== loading;
        picker.inert = page !== picker;
        for (const tab of tabs) tab.setAttribute('aria-pressed', String(tab.getAttribute('aria-controls') === page.id));
        if (page === picker) {
            if (!grid.childElementCount) buildGrid();
            search.value = '';
            filter();
            search.focus();
        }
        refresh();
        if (page === loading && dialog.isConnected) revealSelection();
    }
    for (const tab of tabs) tab.onclick = () => showPage(dialog.querySelector('#' + tab.getAttribute('aria-controls')));
    const gallery = loading.querySelector('.locke-cards');
    function buildGallery({id, skins}) {
        gallery.replaceChildren();
        gallery.dataset.champion = id;
        function add(value, title, url) {
            const label = document.createElement('label');
            const radio = document.createElement('input');
            radio.type = 'radio';
            radio.name = 'locke-background';
            radio.value = value;
            const caption = document.createElement('span');
            caption.textContent = title;
            caption.style.setProperty('--picture', 'url("' + url + '")');
            label.append(radio, caption);
            gallery.appendChild(label);
        }
        for (const {num, name} of skins) add('skin-' + num, name, skinUrl(id, num));
        loading.querySelector('.locke-total').textContent = 'Backgrounds · ' + gallery.childElementCount;
    }
    function revealSelection() {
        const choice = gallery.querySelector('input:checked').parentElement;
        gallery.scrollTop = choice.offsetTop - (gallery.clientHeight - choice.offsetHeight) / 2;
    }
    function refresh() {
        const champion = roster.get(settings.champion);
        const name = champion.name;
        dialog.querySelector('#locke-title').textContent = name.toLocaleUpperCase('en-US');
        for (const card of grid.children) card.setAttribute('aria-pressed', String(card.value === settings.champion));
        if (loading.inert) return;
        if (gallery.dataset.champion !== champion.id) buildGallery(champion);
        const num = selectedSkin();
        const value = 'skin-' + num;
        const radio = gallery.querySelector('[value="' + value + '"]');
        radio.checked = true;
        loading.querySelector('strong').textContent = radio.nextElementSibling.textContent;
    }

    function save(changes) {
        Object.assign(settings, changes);
        if (changes.champion) updatePortrait();
        applySettings();
        refresh();
        try {
            localStorage.setItem(skinKey, JSON.stringify(Object.fromEntries(selections)));
            for (const [key, value] of Object.entries(changes)) {
                localStorage.setItem('LockeTheme.' + key, value);
            }
        } catch {
            dialog.querySelector('[role=status]').textContent = 'Settings will reset when the client restarts.';
        }
    }
    gallery.addEventListener('change', ({ target }) => {
        if (target.name !== 'locke-background') return;
        selections.set(settings.champion, Number(target.value.slice(5)));
        save({});
    });
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    let motion;
    function setOpen(open) {
        const still = { opacity: 1, transform: 'translateY(0)' };
        const away = { opacity: 0, transform: 'translateY(6px)' };
        const current = getComputedStyle(dialog);
        const from = motion ? { opacity: current.opacity, transform: current.transform }
            : open ? away : still;
        motion?.cancel();
        motion = null;
        dialog.inert = !open;
        button.setAttribute('aria-expanded', String(open));
        if (reducedMotion.matches || !dialog.animate) {
            if (!open) dialog.remove();
            return;
        }
        const animation = dialog.animate([from, open ? still : away], {
            duration: open ? 190 : 140,
            easing: open ? 'cubic-bezier(.2,.75,.25,1)' : 'ease-in',
            fill: 'both'
        });
        motion = animation;
        animation.onfinish = () => {
            if (motion !== animation) return;
            if (!open) dialog.remove();
            motion = null;
            animation.cancel();
        };
    }
    function closeSettings() {
        if (dialog.isConnected && !dialog.inert) setOpen(false);
    }
    function toggleSettings() {
        if (dialog.isConnected && !dialog.inert) {
            closeSettings();
            return;
        }
        const viewport = document.getElementById('rcp-fe-viewport-root');
        if (!viewport) return;
        if (!dialog.isConnected) {
            showPage(loading);
            viewport.appendChild(dialog);
        }
        setOpen(true);
        dialog.querySelector('header [aria-pressed=true]').focus({ preventScroll: true });
        if (!loading.inert) revealSelection();
    }

    // Handle the portrait before the client's navigation and drag handlers.
    window.addEventListener('pointerdown', event => {
        if (event.button !== 0) return;
        if (button.contains(event.target)) {
            event.stopPropagation();
            toggleSettings();
        } else if (dialog.isConnected && !dialog.contains(event.target)) {
            closeSettings();
        }
    }, true);
    button.addEventListener('click', event => {
        event.stopPropagation();
        if (event.detail === 0) toggleSettings();
    });
    window.addEventListener('keydown', event => {
        if (dialog.isConnected && !dialog.inert && event.key === 'Escape') {
            event.stopPropagation();
            closeSettings();
            button.focus();
        }
    }, true);
    dialog.addEventListener('click', event => event.stopPropagation());
    dialog.querySelector('#locke-reset').onclick = () => {
        selections.clear();
        save(defaults);
        if (!picker.inert) showPage(picker);
        else revealSelection();
    };
    dialog.querySelector('#locke-done').onclick = () => {
        closeSettings();
        button.focus();
    };

    function mount() {
        if (control.isConnected) return;
        closeSettings();
        const menu = document.querySelector('.main-nav-bar .left-nav-menu');
        if (menu) menu.insertBefore(control, menu.querySelector(':scope > .deep-links-promo'));
    }
    mount();
    new MutationObserver(mount).observe(document.body, { childList: true, subtree: true });
}


