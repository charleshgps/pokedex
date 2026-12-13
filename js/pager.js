// Divide uma lista em páginas do tamanho do espaço que ela tem, sem rolagem.
// Os itens ficam todos no DOM; os de outras páginas ganham `hidden`.
// A lista precisa ter altura definida pelo leiaute (.fill) e conter só itens.
const createPager = (list, { startAtEnd = false } = {}) => {
    const nav = document.createElement('nav');
    nav.className = 'pager';
    nav.hidden = true;
    nav.innerHTML = `
        <button type="button" class="key key-small pager-prev" data-i18n-label="pager.prev" aria-label="${t('pager.prev')}">‹</button>
        <span class="pager-status" aria-live="polite"></span>
        <button type="button" class="key key-small pager-next" data-i18n-label="pager.next" aria-label="${t('pager.next')}">›</button>`;
    list.after(nav);
    const prev = nav.querySelector('.pager-prev');
    const next = nav.querySelector('.pager-next');
    const status = nav.querySelector('.pager-status');

    const watched = new WeakSet();

    // primeiro item à vista: é ele que continua na tela quando o tamanho muda
    let anchor = startAtEnd ? Infinity : 0;
    let page = 0;
    let perPage = 1;
    let shift = 0; // vagas vazias antes do primeiro item, quando conta do fim

    // com todos os itens visíveis
    const measure = () => {
        const items = [...list.children];
        const columns = items.filter((el) => el.offsetTop === items[0].offsetTop).length;
        const tallest = Math.max(...items.map((el) => el.offsetHeight));
        const style = getComputedStyle(list);
        const gap = parseFloat(style.rowGap) || 0;
        const room = list.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
        return Math.max(1, columns * Math.floor((room + gap) / (tallest + gap)));
    };

    const show = () => {
        const items = [...list.children];
        const pages = Math.max(1, Math.ceil((items.length + shift) / perPage));
        page = Math.min(Math.max(page, 0), pages - 1);
        items.forEach((item, i) => { item.hidden = Math.floor((i + shift) / perPage) !== page; });
        status.textContent = `${page + 1} / ${pages}`;
        const focused = document.activeElement;
        prev.disabled = page === 0;
        next.disabled = page === pages - 1;
        // botão desligado perde o foco: quem usa o teclado segue no outro
        if (focused === prev && prev.disabled) next.focus();
        if (focused === next && next.disabled) prev.focus();
    };

    const refresh = () => {
        if (!list.clientHeight) { // escondida: o ResizeObserver chama de novo
            nav.hidden = true;
            return;
        }
        const items = [...list.children];
        items.forEach((item) => {
            item.hidden = false;
            // observar de novo reiniciaria a medição, sem parar
            if (!watched.has(item)) {
                watched.add(item);
                sizes.observe(item, { box: 'border-box' });
            }
        });
        nav.hidden = true;
        if (items.length === 0) return;
        perPage = measure();
        if (items.length > perPage) {
            nav.hidden = false; // os botões tomam espaço: mede outra vez
            perPage = measure();
        }
        shift = startAtEnd ? (perPage - (items.length % perPage)) % perPage : 0;
        const index = Math.min(anchor, items.length - 1); // a lista encolheu: fica no fim
        page = Math.floor((index + shift) / perPage);
        show();
    };

    const turn = (step) => {
        page += step;
        anchor = Math.max(0, page * perPage - shift);
        show();
    };
    prev.addEventListener('click', () => turn(-1));
    next.addEventListener('click', () => turn(1));

    // a lista muda de tamanho com a janela; os itens, quando a fonte ou a imagem chega
    const sizes = new ResizeObserver(refresh);
    sizes.observe(list);
    const changes = new MutationObserver(() => {
        if (startAtEnd) anchor = Infinity; // chegou lance novo
        refresh();
    });
    changes.observe(list, { childList: true });

    return {
        refresh,
        // para listas que são trocadas: solta os observadores da antiga
        destroy: () => {
            sizes.disconnect();
            changes.disconnect();
        },
        first: () => {
            anchor = 0;
            refresh();
        },
    };
};
