(($, App) => {
    const STORAGE_KEY = 'dailyTasks';
    const $input = $('#taskInput');
    const $error = $('#taskError');
    const $list = $('#taskList');

    const save = (tasks) => localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));

    const load = () => {
        const tasks = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
        const tasksWithoutId = tasks.filter(({ id }) => !id);

        if (tasksWithoutId.length) {
            tasksWithoutId.forEach((task) => { task.id = App.createId(); });
            save(tasks);
        }

        return tasks;
    };

    const setDone = ($item, done) => {
        $item.find('.task-checkbox').prop('checked', done);
        $item.find('.task-text').toggleClass('text-done line-through', done);
    };

    const createItem = ({ id, text, done }) => {
        const $item = App.cloneTemplate('taskTemplate').attr('data-id', id);
        $item.find('.task-text').text(text);
        $item.find('.delete-btn').attr('aria-label', `Delete task: ${text}`);
        setDone($item, done);

        return $item;
    };

    const renderSummary = (tasks) => {
        const total = tasks.length;
        const done = tasks.filter((task) => task.done).length;

        $('#taskEmpty').prop('hidden', total > 0);
        $('#clearAllBtn').prop('disabled', total === 0);
        $('#taskProgress').text(total ? `${done} of ${total} done` : '');
        $('#taskBar').css('width', `${total ? (done / total) * 100 : 0}%`);
    };

    const render = (tasks) => {
        $list.empty().append(tasks.map(createItem));
        renderSummary(tasks);
    };

    const store = (tasks) => {
        save(tasks);
        render(tasks);
    };

    const setInvalid = (invalid) => {
        $input.attr('aria-invalid', invalid);
        $error.prop('hidden', !invalid);
    };

    const addTask = (text) => {
        const tasks = load();
        tasks.push({ id: App.createId(), text, done: false });
        store(tasks);
        $list.children().last()[0].scrollIntoView({ block: 'nearest' });
    };

    const toggleTask = ($item, done) => {
        const tasks = load();
        const task = tasks.find(({ id }) => id === $item.attr('data-id'));

        if (!task) {
            render(tasks);
            return;
        }

        task.done = done;
        save(tasks);
        setDone($item, done);
        renderSummary(tasks);
    };

    const deleteTask = async (taskId, text) => {
        if (!(await App.confirm({ title: 'Delete this task?', text, confirmText: 'Delete' }))) {
            return;
        }

        const tasks = load();
        const index = tasks.findIndex(({ id }) => id === taskId);

        if (index === -1) {
            render(tasks);
            return;
        }

        const [task] = tasks.splice(index, 1);
        store(tasks);

        const $nextButton = $list.find('.delete-btn').eq(Math.min(index, tasks.length - 1));
        ($nextButton.length ? $nextButton : $input).trigger('focus');

        App.toast('Task deleted', {
            undo: () => {
                const current = load();
                current.splice(index, 0, task);
                store(current);
            },
        });
    };

    const clearTasks = async () => {
        const confirmed = await App.confirm({
            title: 'Clear all tasks?',
            text: `This will delete ${App.pluralize(load().length, 'task')}. Your notes are not affected.`,
            confirmText: 'Clear all',
        });

        if (!confirmed) {
            return;
        }

        const cleared = load();
        store([]);
        App.toast('All tasks cleared', { undo: () => store([...cleared, ...load()]) });
    };

    $('#todoForm').on('submit', (event) => {
        event.preventDefault();
        const text = $input.val().trim();
        setInvalid(text === '');

        if (text) {
            addTask(text);
            $input.val('');
        }

        $input.trigger('focus');
    });

    $input.on('input', () => setInvalid(false));

    $list.on('change', '.task-checkbox', ({ target }) => toggleTask($(target).closest('li'), target.checked));

    $list.on('click', '.delete-btn', ({ currentTarget }) => {
        const $item = $(currentTarget).closest('li');
        deleteTask($item.attr('data-id'), $item.find('.task-text').text());
    });

    $('#clearAllBtn').on('click', clearTasks);

    $(window).on('storage', ({ originalEvent }) => {
        if ([STORAGE_KEY, null].includes(originalEvent.key)) {
            render(load());
        }
    });

    App.tasks = {
        all: load,
        merge(incoming) {
            const tasks = load();
            const knownIds = new Set(tasks.map(({ id }) => id));
            const added = incoming.filter(({ id }) => !knownIds.has(id));
            store([...tasks, ...added]);

            return added.length;
        },
    };

    $('#currentDate').text(App.formatDate(Date.now(), { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }));
    render(load());
})(jQuery, window.App);
