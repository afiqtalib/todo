(($, App) => {
    const UNSUPPORTED_FILE = 'Only PNG, JPG, GIF, WebP, AVIF and BMP images can be added.';
    const dialog = document.getElementById('noteDialog');
    const $form = $('#noteForm');
    const $title = $('#noteTitle');
    const $body = $('#noteBody');
    const $preview = $('#notePreview');
    const $status = $('#noteStatus');
    const $images = $('#noteImages');
    const $error = $('#noteError');
    const urls = App.createUrlPool();
    let draft = null;

    const showError = (message) => $error.text(message).prop('hidden', !message);

    const snapshot = () => JSON.stringify([
        $title.val(), $body.val(), $status.val(), draft.images.map(({ id }) => id),
    ]);

    const setBusy = (busy) => {
        draft.isBusy = busy;
        $('#saveNoteBtn, #deleteNoteBtn').prop('disabled', busy);
    };

    const renderImages = () => {
        urls.clear();
        $images.empty().append(draft.images.map(({ id, blob }, index) => {
            const $item = App.cloneTemplate('editorImageTemplate').attr('data-id', id);
            $item.find('img').attr('src', urls.add(blob));
            $item.find('.view-image').attr('aria-label', `View screenshot ${index + 1}`);
            $item.find('.remove-image').attr('aria-label', `Remove screenshot ${index + 1}`);

            return $item;
        }));
    };

    const addImages = (files) => {
        const images = files.filter(App.isSupportedImage);
        showError(images.length < files.length ? UNSUPPORTED_FILE : '');
        draft.images.push(...images.map((blob) => ({ id: App.createId(), blob, isNew: true })));
        renderImages();
        $('#dropzone')[0].scrollIntoView({ block: 'end' });
    };

    const setView = (view) => {
        const isPreview = view === 'preview';

        $body.prop('hidden', isPreview);
        $preview.prop('hidden', !isPreview);
        $('#codeBlockBtn').prop('hidden', isPreview);
        $('.view-tab').each((_, tab) => tab.setAttribute('aria-pressed', tab.dataset.view === view));

        if (isPreview) {
            App.markdown.render($preview, $body.val().trim() ? $body.val() : '*Nothing to preview*');
        }
    };

    const insertCodeBlock = () => {
        const [textarea] = $body;
        const { selectionStart, selectionEnd, value } = textarea;
        const selected = value.slice(selectionStart, selectionEnd);
        const code = selected.replace(/\n+$/, '');
        const longestFence = Math.max(2, ...(code.match(/`{3,}/g) ?? []).map(({ length }) => length));
        const fence = '`'.repeat(longestFence + 1);
        const startsMidLine = selectionStart > 0 && value[selectionStart - 1] !== '\n';
        const endsMidLine = selectionEnd < value.length && (selected !== code || value[selectionEnd] !== '\n');
        const opening = `${startsMidLine ? '\n' : ''}${fence}\n`;
        const block = `${opening}${code}\n${fence}${endsMidLine ? '\n' : ''}`;
        const codeStart = selectionStart + opening.length;

        textarea.focus();

        if (!document.execCommand('insertText', false, block)) {
            textarea.setRangeText(block);
        }

        textarea.setSelectionRange(codeStart, codeStart + code.length);
    };

    const open = ({ note = null, images = [], status = 'todo', files = [] } = {}) => {
        draft = { note, images: [...images], savedImageIds: images.map(({ id }) => id), isBusy: false };
        $title.val(note?.title ?? '');
        $body.val(note?.body ?? '');
        $status.val(note?.status ?? status);
        $('#noteDialogHeading').text(note ? 'Edit note' : 'New note');
        $('#deleteNoteBtn').prop('hidden', !note);
        $('#saveNoteBtn, #deleteNoteBtn').prop('disabled', false);
        showError('');
        renderImages();
        draft.initial = snapshot();
        dialog.showModal();
        setView(note?.body ? 'preview' : 'write');
        (note ? $(dialog) : $title).trigger('focus');

        if (files.length) {
            addImages(files);
        }
    };

    const requestClose = async () => {
        if (draft.isBusy) {
            return;
        }

        const canClose = snapshot() === draft.initial || await App.confirm({
            title: 'Discard your changes?',
            text: 'This note has changes that are not saved.',
            confirmText: 'Discard',
        });

        if (canClose) {
            dialog.close();
        }
    };

    const buildNote = () => {
        const now = Date.now();
        const base = draft.note ?? { id: App.createId(), createdAt: now };
        const status = $status.val();

        return {
            ...base,
            title: $title.val().trim(),
            body: $body.val().trimEnd(),
            status,
            order: base.status === status ? base.order : -now,
            updatedAt: now,
        };
    };

    const save = async () => {
        if (draft.isBusy) {
            return;
        }

        const note = buildNote();

        if (!note.title && !note.body && !draft.images.length) {
            showError('Add a title, a description or a screenshot first.');
            $title.trigger('focus');
            return;
        }

        const keptIds = new Set(draft.images.map(({ id }) => id));
        setBusy(true);

        try {
            await App.noteStore.save(note, {
                addedImages: draft.images.filter(({ isNew }) => isNew),
                removedImageIds: draft.savedImageIds.filter((id) => !keptIds.has(id)),
            });
            dialog.close();
            $(document).trigger('notes:changed');
        } catch (error) {
            console.error(error);
            showError(error?.name === 'QuotaExceededError'
                ? 'Browser storage is full. Export a backup, then delete some old notes.'
                : 'The note could not be saved. Please try again.');
        } finally {
            setBusy(false);
        }
    };

    const remove = async () => {
        const { note } = draft;
        const images = draft.images.concat();
        const confirmed = await App.confirm({
            title: 'Delete this note?',
            text: images.length ? `This also deletes ${App.pluralize(images.length, 'screenshot')}.` : '',
            confirmText: 'Delete',
        });

        if (!confirmed) {
            return;
        }

        setBusy(true);

        try {
            await App.noteStore.remove(note.id);
            dialog.close();
            $(document).trigger('notes:changed');
            App.toast('Note deleted', {
                undo: async () => {
                    await App.noteStore.save(note, { addedImages: images });
                    $(document).trigger('notes:changed');
                },
            });
        } catch (error) {
            console.error(error);
            showError('The note could not be deleted. Please try again.');
        } finally {
            setBusy(false);
        }
    };

    const receiveFiles = (files) => {
        if (document.querySelector('dialog[open]:not(#noteDialog)')) {
            return;
        }

        if (dialog.open) {
            addImages(files);
        } else if (files.some(App.isSupportedImage)) {
            open({ files });
        } else {
            App.toast(UNSUPPORTED_FILE, { icon: 'error' });
        }
    };

    App.columns.forEach(({ status, label }) => $status.append(new Option(label, status)));

    $form.on('submit', (event) => {
        event.preventDefault();
        save();
    });

    $('#deleteNoteBtn').on('click', remove);
    $(dialog).on('click', '[data-close]', requestClose);

    $(dialog).on('mousedown', ({ target }) => {
        if (target === dialog) {
            requestClose();
        }
    });

    $(dialog).on('cancel', (event) => {
        if (event.target === dialog) {
            event.preventDefault();
            requestClose();
        }
    });

    $(dialog).on('keydown', (event) => {
        if (event.key === 'Escape' && !event.originalEvent.isComposing) {
            event.preventDefault();
            requestClose();
        } else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
            event.preventDefault();
            $form.trigger('submit');
        }
    });

    $(dialog).on('close', ({ target }) => {
        if (target === dialog) {
            urls.clear();
            $images.empty();
            $preview.empty();
        }
    });

    $('.view-tab').on('click', ({ currentTarget }) => setView(currentTarget.dataset.view));
    $('#codeBlockBtn').on('click', insertCodeBlock);

    $('#pickImagesBtn').on('click', () => $('#imageInput').trigger('click'));

    $('#imageInput').on('change', ({ target }) => {
        addImages([...target.files]);
        target.value = '';
    });

    $images.on('click', '.view-image', ({ currentTarget }) => {
        App.lightbox.open(draft.images.map(({ blob }) => blob), $(currentTarget).closest('li').index());
    });

    $images.on('click', '.remove-image', ({ currentTarget }) => {
        const imageId = $(currentTarget).closest('li').attr('data-id');
        draft.images = draft.images.filter(({ id }) => id !== imageId);
        renderImages();
    });

    $(document).on('paste', (event) => {
        const { clipboardData } = event.originalEvent;
        const files = [...clipboardData.files];
        const isTextPaste = $(event.target).is('input, textarea') && clipboardData.getData('text/plain').trim() !== '';

        if (files.length && !isTextPaste) {
            event.preventDefault();
            receiveFiles(files);
        }
    });

    $(window).on('dragover drop', (event) => {
        const { dataTransfer } = event.originalEvent;

        if (!dataTransfer?.types.includes('Files')) {
            return;
        }

        event.preventDefault();
        $('body').attr('data-dropping', event.type === 'dragover' ? '' : null);

        if (event.type === 'drop') {
            receiveFiles([...dataTransfer.files]);
        }
    });

    $(window).on('dragleave', ({ originalEvent }) => {
        if (!originalEvent.relatedTarget) {
            $('body').removeAttr('data-dropping');
        }
    });

    App.noteEditor = { open };
})(jQuery, window.App);
