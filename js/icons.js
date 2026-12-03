// Ícones de linha da interface (viewBox 24x24). Elementos com data-icon
// recebem o desenho automaticamente.

const ICON_PATHS = {
    book: '<path d="M12 6c-2-1.6-5-2-9-1.5v14c4-.5 7-.1 9 1.5 2-1.6 5-2 9-1.5v-14c-4-.5-7-.1-9 1.5zM12 6v14"/>',
    books: '<path d="M4 4h4v16H4zM10 4h4v16h-4zM16 5l4-1 1 16-4 .5z"/>',
    bag: '<path d="M6 9a6 6 0 0112 0v11H6zM9 5V3h6v2M9 14h6v6"/>',
    swords: '<path d="M4 4h4l11 11M20 4h-4L5 15M3 17l4 4M21 17l-4 4M5 19l3-3M19 19l-3-3"/>',
    question: '<path d="M8 8.5a4 4 0 117 2.6c-1.7 1.3-3 2.1-3 4.4M12 20h.01"/>',
    medal: '<circle cx="12" cy="15" r="6"/><path d="M8.5 10L5 3h5l2 4 2-4h5l-3.500 7"/>',
    trophy: '<path d="M7 4h10v5a5 5 0 01-10 0zM7 6H4c0 3 1 4.500 3.500 5M17 6h3c0 3-1 4.500-3.500 5M12 14v4M8 21h8l-1-3H9z"/>',
    sparkle: '<path d="M10 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM19 15l.8 2.200L22 18l-2.200.8L19 21l-.8-2.200L16 18l2.200-.8z"/>',
    star: '<path d="M12 3l2.700 5.800 6.300.7-4.700 4.300 1.300 6.200L12 16.800 6.400 20l1.300-6.200L3 9.500l6.300-.7z"/>',
    flame: '<path d="M12 21c-4 0-7-2.700-7-6.500 0-3 2-5 3-6.500.3 1.800 1.200 2.500 2 2.500-.4-3 .8-5.700 3.500-7.500-.6 3 .8 4.300 2.500 6.200 1.500 1.700 3 3.100 3 5.300 0 3.800-3 6.500-7 6.500z"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.500"/><path d="M12 12h.01"/>',
    lock: '<path d="M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 017 0v3"/>',
    heart: '<path d="M12 20s-8-4.6-8-11a4.4 4.4 0 018-2.5A4.4 4.4 0 0120 9c0 6.4-8 11-8 11z"/>',
    folder: '<path d="M3 6h6l2 3h10v10H3z"/>',
    ear: '<path d="M7 9a5.5 5.5 0 0111 0c0 4-4 4.5-4 8a3.5 3.5 0 01-6.500 1.500M10 10a2.500 2.500 0 015 0"/>',
    bolt: '<path d="M13 2L4 14h6l-1 8 9-12h-6z"/>',
    dice: '<path d="M4 4h16v16H4zM8.500 8.500h.01M15.500 15.500h.01M12 12h.01M15.500 8.500h.01M8.500 15.500h.01"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>',
    calendar: '<path d="M4 6h16v14H4zM4 10h16M8 3v5M16 3v5M9 15l2 2 4-4"/>',
    ball: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M3 12h6M15 12h6"/>',
    swap: '<path d="M4 8h15l-4-4M20 16H5l4 4"/>',
    back: '<path d="M10 6l-6 6 6 6M4 12h16"/>',
    left: '<path d="M15 5l-7 7 7 7"/>',
    right: '<path d="M9 5l7 7-7 7"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
    moon: '<path d="M20 14.500A8.500 8.500 0 019.500 4a8.500 8.500 0 1010.500 10.500z"/>',
    soundOn: '<path d="M4 9h4l5-4v14l-5-4H4zM16.500 9a4 4 0 010 6M19 6.500a8 8 0 010 11"/>',
    soundOff: '<path d="M4 9h4l5-4v14l-5-4H4zM16.500 9.500l5 5M21.500 9.500l-5 5"/>',
};

const getIcon = (name) => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name] || ''}</svg>`;

document.querySelectorAll('[data-icon]').forEach((el) => {
    el.insertAdjacentHTML('afterbegin', getIcon(el.dataset.icon));
});
