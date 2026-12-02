(($, App) => {
    const MAX_THUMBS = 3;
    const $board = $('#board');
    const urls = App.createUrlPool();
    const channel = new BroadcastChannel('notesBoard');
    let notes = new Map();
    let imagesByNote = new Map();

    const imagesOf = (noteId) => imagesByNote.get(noteId) ?? [];

    const createThumbs = (images) => images.slice(0, MAX_THUMBS).map(({ blob }, index) => {
        const hiddenCount = images.length - MAX_THUMBS;
        const $thumb = App.cloneTemplate('thumbTemplate').attr({
            'data-index': index,
            'aria-label': `View screenshot ${index + 1} of ${images.length}`,
        });
        $thumb.find('img').attr('src', urls.add(blob));

        if (hiddenCount > 0 && index === MAX_THUMBS - 1) {
            $thumb.find('.thumb-more').text(`+${hiddenCount}`).prop('hidden', false);
        }

        return $thumb;
    });

    const createCard = (note) => {
        const $card = App.cloneTemplate('noteTemplate').attr('data-id', note.id);
        const thumbs = createThumbs(imagesOf(note.id));
        const excerpt = App.markdown.excerpt(note.body);

        $card.find('.note-title').text(note.title || 'Untitled note').toggleClass('text-muted', !note.title);
        $card.find('.note-body').text(excerpt).prop('hidden', !excerpt);
        $card.find('.note-date').text(App.formatDate(note.updatedAt, { month: 'short', day: 'numeric', year: 'numeric' }));
        $card.find('.note-images')
            .css('grid-template-columns', `repeat(${thumbs.length || 1}, minmax(0, 1fr))`)
            .prop('hidden', !thumbs.length)
            .append(thumbs);

        return $card;
    };

    const renderCounts = () => $board.find('.note-column').each((_, column) => {
        $(column).find('.column-count').text($(column).find('.note-card').length);
    });

    const render = () => {
        const sorted = [...notes.values()].sort((a, b) => a.order - b.order);

        urls.clear();
        $board.find('.note-list').each((_, list) => {
            $(list).empty().append(sorted.filter(({ status }) => status === list.dataset.status).map(createCard));
        });
        renderCounts();
    };

    const refresh = async () => {
        try {
            const stored = await App.noteStore.all();

            notes = new Map(stored.notes.map((note) => [note.id, note]));
            imagesByNote = new Map();
            stored.images.forEach((image) => imagesByNote.set(image.noteId, [...imagesOf(image.noteId), image]));
            render();
        } catch (error) {
            console.error(error);
            $('#boardError').prop('hidden', false);
        }
    };

    const positionsIn = (list) => $(list).children('.note-card').get().map((card, order) => ({
        id: card.dataset.id,
        status: list.dataset.status,
        order,
    }));

    const persistMove = async ({ from, to, oldDraggableIndex, newDraggableIndex }) => {
        if (from === to && oldDraggableIndex === newDraggableIndex) {
            return;
        }

        const positions = [...new Set([from, to])].flatMap(positionsIn);
        positions.forEach(({ id, status, order }) => Object.assign(notes.get(id), { status, order }));
        renderCounts();

        try {
            await App.noteStore.reorder(positions);
            channel.postMessage('changed');
        } catch (error) {
            console.error(error);
            App.toast('The move could not be saved.', { icon: 'error' });
            refresh();
        }
    };

    const createColumn = ({ status, label, dotClass }) => {
        const $column = App.cloneTemplate('columnTemplate').attr('aria-label', `${label} notes`);
        const $list = $column.find('.note-list').attr('data-status', status);

        $column.find('.column-dot').addClass(dotClass);
        $column.find('.column-title').text(label);
        $column.find('.add-note').attr('aria-label', `Add note to ${label}`);

        Sortable.create($list[0], {
            group: 'notes',
            draggable: '.note-card',
            animation: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 150,
            delay: 200,
            delayOnTouchOnly: true,
            touchStartThreshold: 5,
            forceFallback: true,
            fallbackOnBody: true,
            fallbackTolerance: 5,
            ghostClass: 'note-ghost',
            fallbackClass: 'note-dragging',
            onEnd: persistMove,
        });

        return $column;
    };

    $board.append(App.columns.map(createColumn));

    $('#newNoteBtn').on('click', () => App.noteEditor.open());

    $board.on('click', '.add-note', ({ currentTarget }) => {
        const { status } = $(currentTarget).closest('.note-column').find('.note-list')[0].dataset;
        App.noteEditor.open({ status });
    });

    $board.on('click', '.note-open', ({ currentTarget }) => {
        const noteId = $(currentTarget).closest('.note-card').attr('data-id');
        App.noteEditor.open({ note: notes.get(noteId), images: imagesOf(noteId) });
    });

    $board.on('click', '.thumb', ({ currentTarget }) => {
        const noteId = $(currentTarget).closest('.note-card').attr('data-id');
        App.lightbox.open(imagesOf(noteId).map(({ blob }) => blob), Number(currentTarget.dataset.index));
    });

    $(document).on('notes:changed', () => {
        channel.postMessage('changed');
        refresh();
    });

    channel.onmessage = refresh;
    refresh();
})(jQuery, window.App);
