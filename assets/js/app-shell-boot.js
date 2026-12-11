(() => {
    const THEME_KEY = 'app-theme';
    const SIDEBAR_KEY = 'app-sidebar-collapsed';
    const THEMES = ['light', 'dark'];
    const root = document.documentElement;
    const systemDark = window.matchMedia('(prefers-color-scheme: dark)');

    const read = (key) => {
        try {
            return localStorage.getItem(key);
        } catch (error) {
            console.error(error);
            return null;
        }
    };

    const write = (key, value) => {
        try {
            localStorage.setItem(key, value);
        } catch (error) {
            console.error(error);
        }
    };

    const storedTheme = () => {
        const theme = read(THEME_KEY);
        return THEMES.includes(theme) ? theme : null;
    };

    const applyTheme = (theme) => {
        root.classList.add('theme-switching');
        root.dataset.theme = theme;
        requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-switching')));
        document.dispatchEvent(new CustomEvent('app:themechange', { detail: { theme } }));
    };

    window.AppShell = {
        theme: () => root.dataset.theme,
        setTheme: (theme) => {
            write(THEME_KEY, theme);
            applyTheme(theme);
        },
        isCollapsed: () => root.classList.contains('sidebar-collapsed'),
        setCollapsed: (collapsed) => {
            root.classList.toggle('sidebar-collapsed', collapsed);
            write(SIDEBAR_KEY, collapsed ? '1' : '0');
        },
    };

    applyTheme(storedTheme() ?? (systemDark.matches ? 'dark' : 'light'));
    systemDark.addEventListener('change', (event) => {
        if (!storedTheme()) {
            applyTheme(event.matches ? 'dark' : 'light');
        }
    });

    root.classList.add('app-shell');
    root.classList.toggle('sidebar-collapsed', read(SIDEBAR_KEY) === '1');
})();
