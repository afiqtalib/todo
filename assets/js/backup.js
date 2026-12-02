(($, App) => {
    const BACKUP_VERSION = 1;
    const IMAGE_DATA_URL = /^data:(image\/[a-z]+);base64,/;

    const toDataUrl = (blob) => new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
    });

    const toBlob = async (dataUrl) => {
        const [, type] = String(dataUrl).match(IMAGE_DATA_URL) ?? [];

        if (!App.isSupportedImage({ type })) {
            throw new Error('Backup contains an unsupported image.');
        }

        return (await fetch(dataUrl)).blob();
    };

    const download = (blob, filename) => {
        const url = URL.createObjectURL(blob);
        $('<a>', { href: url, download: filename })[0].click();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
    };

    const toTask = ({ id, text, done }) => ({ id: String(id), text: String(text), done: Boolean(done) });

    const toNote = ({ id, title, body, status, order, createdAt, updatedAt }) => ({
        id: String(id),
        title: String(title),
        body: String(body),
        status: App.columns.some((column) => column.status === status) ? status : 'todo',
        order: Number(order) || 0,
        createdAt: Number(createdAt) || 0,
        updatedAt: Number(updatedAt) || 0,
    });

    const toImage = async ({ id, noteId, data }) => ({ id: String(id), noteId: String(noteId), blob: await toBlob(data) });

    const parseBackup = async (text) => {
        const { version, tasks, notes, images } = JSON.parse(text);

        if (version !== BACKUP_VERSION || ![tasks, notes, images].every(Array.isArray)) {
            throw new Error('Not a supported backup file.');
        }

        return { tasks: tasks.map(toTask), notes: notes.map(toNote), images: await Promise.all(images.map(toImage)) };
    };

    const exportBackup = async () => {
        const { notes, images } = await App.noteStore.all();
        const backup = {
            version: BACKUP_VERSION,
            exportedAt: new Date().toISOString(),
            tasks: App.tasks.all(),
            notes,
            images: await Promise.all(images.map(async ({ id, noteId, blob }) => ({ id, noteId, data: await toDataUrl(blob) }))),
        };
        const date = new Date().toLocaleDateString('en-CA');

        download(new Blob([JSON.stringify(backup)], { type: 'application/json' }), `my-tasks-backup-${date}.json`);
    };

    const importBackup = async (file) => {
        const { tasks, notes, images } = await parseBackup(await file.text());
        const noteCount = await App.noteStore.merge(notes, images);
        const taskCount = App.tasks.merge(tasks);

        $(document).trigger('notes:changed');
        App.toast(noteCount + taskCount
            ? `Imported ${App.pluralize(noteCount, 'note')} and ${App.pluralize(taskCount, 'task')}`
            : 'Everything in this backup is already here', { icon: noteCount + taskCount ? 'success' : 'info' });
    };

    const run = async ($button, action, failureMessage) => {
        $button.prop('disabled', true);

        try {
            await action();
        } catch (error) {
            console.error(error);
            App.toast(failureMessage, { icon: 'error' });
        } finally {
            $button.prop('disabled', false);
        }
    };

    $('#exportBtn').on('click', ({ currentTarget }) => {
        run($(currentTarget), exportBackup, 'The backup could not be created.');
    });

    $('#importBtn').on('click', () => $('#importInput').trigger('click'));

    $('#importInput').on('change', ({ target }) => {
        const [file] = target.files;
        target.value = '';

        if (file) {
            run($('#importBtn'), () => importBackup(file), 'That file is not a valid My Tasks backup.');
        }
    });
})(jQuery, window.App);
