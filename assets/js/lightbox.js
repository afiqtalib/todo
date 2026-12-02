(($, App) => {
    const dialog = document.getElementById('lightbox');
    const $image = $('#lightboxImage');
    const $zoom = $('#lightboxZoom');
    const urls = App.createUrlPool();
    let sources = [];
    let index = 0;
    let isZoomed = false;

    const setZoom = (zoomed) => {
        isZoomed = zoomed;
        $image
            .toggleClass('max-h-full max-w-full cursor-zoom-in', !zoomed)
            .toggleClass('max-w-none cursor-zoom-out', zoomed);
        $zoom.attr('aria-label', zoomed ? 'Fit to screen' : 'Show at full size');
        $zoom.find('i').toggleClass('bi-zoom-in', !zoomed).toggleClass('bi-zoom-out', zoomed);
    };

    const show = (nextIndex) => {
        index = (nextIndex + sources.length) % sources.length;
        const position = `${index + 1} of ${sources.length}`;
        $image.attr({ src: sources[index], alt: `Screenshot ${position}` });
        $('#lightboxCount').text(position);
        setZoom(false);
    };

    $('.lightbox-step').on('click', ({ currentTarget }) => show(index + Number(currentTarget.dataset.step)));
    $image.add($zoom).on('click', () => setZoom(!isZoomed));
    $('#lightboxClose').on('click', () => dialog.close());

    $('#lightboxStage').on('click', ({ target, currentTarget }) => {
        if (target === currentTarget) {
            dialog.close();
        }
    });

    $(dialog).on('keydown', ({ key }) => {
        const step = { ArrowLeft: -1, ArrowRight: 1 }[key];

        if (step && !isZoomed && sources.length > 1) {
            show(index + step);
        }
    });

    $(dialog).on('close', () => {
        $image.removeAttr('src');
        urls.clear();
    });

    App.lightbox = {
        open(blobs, startIndex = 0) {
            sources = blobs.map((blob) => urls.add(blob));
            $('.lightbox-step').prop('hidden', sources.length < 2);
            show(startIndex);
            dialog.showModal();
            $('#lightboxStage').trigger('focus');
        },
    };
})(jQuery, window.App);
