window.App = {};

(($, App) => {
    const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/avif', 'image/bmp'];
    let idSequence = 0;

    const topDialogOrBody = () => [...document.querySelectorAll('dialog[open]')].pop() ?? document.body;
    const swalTheme = () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');

    App.isSupportedImage = ({ type }) => IMAGE_TYPES.includes(type);

    App.createId = () => {
        const sequence = (idSequence++).toString(36).padStart(4, '0');
        return `${Date.now().toString(36)}-${sequence}-${Math.random().toString(36).slice(2, 8)}`;
    };

    App.cloneTemplate = (id) => $(document.getElementById(id).content.firstElementChild.cloneNode(true));

    App.pluralize = (count, noun) => `${count} ${noun}${count === 1 ? '' : 's'}`;

    App.formatDate = (timestamp, options) => new Date(timestamp).toLocaleDateString('en-US', options);

    App.createUrlPool = () => {
        let urls = [];

        return {
            add(blob) {
                const url = URL.createObjectURL(blob);
                urls.push(url);
                return url;
            },
            clear() {
                urls.forEach((url) => URL.revokeObjectURL(url));
                urls = [];
            },
        };
    };

    App.confirm = async ({ title, text, confirmText }) => {
        const { isConfirmed } = await Swal.fire({
            theme: swalTheme(),
            target: topDialogOrBody(),
            icon: 'warning',
            titleText: title,
            text,
            showCancelButton: true,
            confirmButtonText: confirmText,
            reverseButtons: true,
            focusCancel: true,
            buttonsStyling: false,
            customClass: { actions: 'gap-3', confirmButton: 'btn btn-danger-solid', cancelButton: 'btn btn-quiet' },
        });

        return isConfirmed;
    };

    App.toast = async (title, { icon = 'success', undo = null } = {}) => {
        const { isConfirmed } = await Swal.fire({
            theme: swalTheme(),
            toast: true,
            position: 'bottom-end',
            icon,
            titleText: title,
            timer: 6000,
            timerProgressBar: true,
            showConfirmButton: Boolean(undo),
            confirmButtonText: 'Undo',
            buttonsStyling: false,
            customClass: { confirmButton: 'btn btn-quiet' },
        });

        if (!isConfirmed) {
            return;
        }

        try {
            await undo();
        } catch (error) {
            console.error(error);
            App.toast('That could not be undone.', { icon: 'error' });
        }
    };
})(jQuery, window.App);
