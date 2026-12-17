(() => {
    const openButton = document.getElementById('booth-expand');
    const dialog = document.getElementById('booth-dialog');
    const inlineRender = document.getElementById('booth-render');
    const expandedRender = document.getElementById('booth-expanded-render');

    openButton.addEventListener('click', () => {
        const url = new URL(inlineRender.src);
        const toggle = inlineRender.contentDocument?.getElementById('concept-toggle');
        url.searchParams.set('concept', toggle?.getAttribute('aria-pressed') === 'true' ? 'deep' : 'current');
        url.searchParams.set('view', 'expanded');
        dialog.showModal();
        expandedRender.src = url.href;
    });

    expandedRender.addEventListener('load', () => {
        if (!dialog.open) return;
        expandedRender.contentDocument?.addEventListener('keydown', event => {
            if (event.key !== 'Escape' || event.defaultPrevented) return;
            event.preventDefault();
            dialog.close();
        });
    });

    dialog.addEventListener('close', () => {
        expandedRender.removeAttribute('src');
        openButton.focus({ preventScroll: true });
    });
})();
