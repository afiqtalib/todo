(($, App) => {
    const DB_NAME = 'notesBoard';
    const DB_VERSION = 1;
    let connection = null;

    const promisify = (request) => new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });

    const connect = () => {
        connection ??= new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onupgradeneeded = () => {
                request.result.createObjectStore('notes', { keyPath: 'id' });
                request.result.createObjectStore('images', { keyPath: 'id' }).createIndex('noteId', 'noteId');
            };
            request.onsuccess = () => {
                request.result.onversionchange = () => request.result.close();
                resolve(request.result);
            };
            request.onerror = () => reject(request.error);
        });

        return connection;
    };

    const transact = async (mode, work) => {
        const db = await connect();
        const transaction = db.transaction(['notes', 'images'], mode);
        const finished = new Promise((resolve, reject) => {
            transaction.oncomplete = resolve;
            transaction.onabort = () => reject(transaction.error);
        });
        const abort = (error) => {
            transaction.abort();
            throw error;
        };
        const [result] = await Promise.all([
            work(transaction.objectStore('notes'), transaction.objectStore('images')).catch(abort),
            finished,
        ]);

        return result;
    };

    const deleteImagesOf = async (images, noteId) => {
        const imageIds = await promisify(images.index('noteId').getAllKeys(noteId));
        imageIds.forEach((id) => images.delete(id));
    };

    App.columns = [
        { status: 'todo', label: 'To Do', dotClass: 'bg-todo' },
        { status: 'doing', label: 'In Progress', dotClass: 'bg-doing' },
        { status: 'done', label: 'Done', dotClass: 'bg-done' },
    ];

    App.noteStore = {
        all: () => transact('readonly', async (notes, images) => {
            const [storedNotes, storedImages] = await Promise.all([promisify(notes.getAll()), promisify(images.getAll())]);

            return { notes: storedNotes, images: storedImages };
        }),

        save: (note, { addedImages = [], removedImageIds = [] } = {}) => transact('readwrite', async (notes, images) => {
            notes.put(note);
            removedImageIds.forEach((id) => images.delete(id));
            addedImages.forEach(({ id, blob }) => images.put({ id, noteId: note.id, blob }));
        }),

        remove: (noteId) => transact('readwrite', async (notes, images) => {
            notes.delete(noteId);
            await deleteImagesOf(images, noteId);
        }),

        reorder: (positions) => transact('readwrite', async (notes) => {
            for (const { id, status, order } of positions) {
                const note = await promisify(notes.get(id));

                if (note) {
                    notes.put({ ...note, status, order });
                }
            }
        }),

        merge: (incomingNotes, incomingImages) => transact('readwrite', async (notes, images) => {
            let mergedCount = 0;

            for (const note of incomingNotes) {
                const existing = await promisify(notes.get(note.id));

                if (existing && existing.updatedAt >= note.updatedAt) {
                    continue;
                }

                notes.put(note);
                await deleteImagesOf(images, note.id);
                incomingImages.filter(({ noteId }) => noteId === note.id).forEach((image) => images.put(image));
                mergedCount += 1;
            }

            return mergedCount;
        }),
    };
})(jQuery, window.App);
