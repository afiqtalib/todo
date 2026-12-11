(() => {
    const HOME = { href: 'index.html', label: 'Home' };
    const NAV_ITEMS = [
        { href: 'kanban.html', label: 'Kanban Board', icon: 'bi-kanban' },
        { href: 'calculator.html', label: 'Asset Calculator', icon: 'bi-calculator' },
        { href: 'car.html', label: 'Car Calculator', icon: 'bi-car-front' },
    ];
    const PROFILE = { name: 'Afiq Talib', plan: 'Personal' };

    const shell = window.AppShell;
    const root = document.documentElement;
    const desktop = window.matchMedia('(min-width: 1024px)');
    const page = window.location.pathname.split('/').pop() || HOME.href;
    const current = NAV_ITEMS.find((item) => item.href === page) ?? HOME;
    const initials = PROFILE.name.split(/\s+/).map((word) => word[0]).join('').slice(0, 2).toUpperCase();

    const navItem = ({ href, label, icon }) => `
        <li>
            <a class="shell-item" href="${href}" data-tip="${label}"${href === current.href ? ' aria-current="page"' : ''}>
                <i class="bi ${icon}" aria-hidden="true"></i>
                <span class="shell-label">${label}</span>
            </a>
        </li>`;

    document.body.insertAdjacentHTML('afterbegin', `
        <header class="shell-topbar">
            <button type="button" class="shell-icon-btn" data-shell-open aria-controls="shellSidebar" aria-expanded="false" aria-label="Open sidebar">
                <i class="bi bi-list" aria-hidden="true"></i>
            </button>
            <p class="shell-topbar-title">${current.label}</p>
            <span class="shell-topbar-spacer" aria-hidden="true"></span>
        </header>
        <div class="shell-backdrop" data-shell-close></div>
        <nav id="shellSidebar" class="shell-sidebar" aria-label="Main menu">
            <div class="shell-header">
                <a class="shell-logo" href="${HOME.href}" aria-label="${HOME.label}"${current === HOME ? ' aria-current="page"' : ''}>
                    <i class="bi bi-grid-1x2-fill" aria-hidden="true"></i>
                </a>
                <button type="button" class="shell-icon-btn shell-toggle" aria-controls="shellSidebar">
                    <i class="bi bi-layout-sidebar" aria-hidden="true"></i>
                </button>
            </div>
            <ul class="shell-nav">${NAV_ITEMS.map(navItem).join('')}</ul>
            <div class="shell-footer">
                <button type="button" class="shell-item shell-theme" role="switch" aria-checked="false" data-tip="Dark mode">
                    <i class="bi bi-moon-stars" aria-hidden="true"></i>
                    <span class="shell-label">Dark mode</span>
                    <span class="shell-switch" aria-hidden="true"></span>
                </button>
                <div class="shell-profile" data-tip="${PROFILE.name}">
                    <span class="shell-avatar" aria-hidden="true">${initials}</span>
                    <span class="shell-label shell-profile-text">
                        <span>${PROFILE.name}</span>
                        <span class="shell-profile-plan">${PROFILE.plan}</span>
                    </span>
                </div>
            </div>
        </nav>`);

    const sidebar = document.getElementById('shellSidebar');
    const openButton = document.querySelector('[data-shell-open]');
    const toggleButton = sidebar.querySelector('.shell-toggle');
    const themeSwitch = sidebar.querySelector('.shell-theme');
    const isDrawerOpen = () => root.classList.contains('sidebar-open');

    const syncToggle = () => {
        const expanded = desktop.matches ? !shell.isCollapsed() : isDrawerOpen();
        const label = expanded ? 'Close sidebar' : 'Open sidebar';
        toggleButton.setAttribute('aria-label', label);
        toggleButton.setAttribute('aria-expanded', String(expanded));
        toggleButton.dataset.tip = label;
    };

    const syncTheme = () => {
        themeSwitch.setAttribute('aria-checked', String(shell.theme() === 'dark'));
    };

    const setDrawer = (open, { restoreFocus = true } = {}) => {
        root.classList.toggle('sidebar-open', open);
        openButton.setAttribute('aria-expanded', String(open));
        syncToggle();
        if (open) {
            (sidebar.querySelector('[aria-current="page"]') ?? toggleButton).focus();
        } else if (restoreFocus && sidebar.contains(document.activeElement)) {
            openButton.focus();
        }
    };

    const toggleSidebar = () => {
        if (desktop.matches) {
            shell.setCollapsed(!shell.isCollapsed());
            syncToggle();
            return;
        }
        setDrawer(!isDrawerOpen());
    };

    toggleButton.addEventListener('click', toggleSidebar);
    openButton.addEventListener('click', () => setDrawer(true));
    document.querySelector('[data-shell-close]').addEventListener('click', () => setDrawer(false));
    themeSwitch.addEventListener('click', () => shell.setTheme(shell.theme() === 'dark' ? 'light' : 'dark'));
    document.addEventListener('app:themechange', syncTheme);

    sidebar.addEventListener('click', (event) => {
        if (event.target === sidebar && desktop.matches && shell.isCollapsed()) {
            toggleSidebar();
        }
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && isDrawerOpen()) {
            setDrawer(false);
            return;
        }
        if (event.ctrlKey && event.shiftKey && event.code === 'KeyS') {
            event.preventDefault();
            toggleSidebar();
        }
    });

    desktop.addEventListener('change', () => setDrawer(false, { restoreFocus: false }));

    syncTheme();
    syncToggle();
})();
