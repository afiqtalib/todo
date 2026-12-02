(($, App) => {
    const EXCERPT_LENGTH = 400;
    const DETECTABLE_LANGUAGES = ['json', 'javascript', 'php', 'sql', 'bash', 'xml', 'css'];
    const MAX_DETECT_LENGTH = 20000;
    const MIN_DETECT_RELEVANCE = 3;
    const SANITIZE_OPTIONS = {
        ALLOWED_TAGS: [
            'a', 'blockquote', 'br', 'code', 'del', 'em', 'h3', 'h4', 'h5', 'h6', 'hr', 'input', 'li', 'ol', 'p', 'pre',
            'strong', 'table', 'tbody', 'td', 'th', 'thead', 'tr', 'ul',
        ],
        ALLOWED_ATTR: ['align', 'checked', 'class', 'disabled', 'href', 'start', 'title', 'type'],
        ALLOW_DATA_ATTR: false,
        RETURN_DOM_FRAGMENT: true,
    };

    const escapeHtml = (text) => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

    const parser = new marked.Marked({
        gfm: true,
        breaks: true,
        renderer: {
            html: ({ text }) => `<p>${escapeHtml(text.trimEnd()).replaceAll('\n', '<br>')}</p>\n`,
            image: ({ href, text }) => `<a href="${escapeHtml(href)}">${escapeHtml(text || href)}</a>`,
            heading({ tokens, depth }) {
                const level = Math.min(depth + 2, 6);

                return `<h${level} class="heading-${depth}">${this.parser.parseInline(tokens)}</h${level}>\n`;
            },
        },
        tokenizer: {
            tag(src) {
                const raw = this.rules.inline.tag.exec(src)?.[0];

                return raw && { type: 'text', raw, text: raw, escaped: false };
            },
        },
    });

    const toFragment = (text) => DOMPurify.sanitize(parser.parse(text), SANITIZE_OPTIONS);

    const highlight = (code, language) => {
        const text = code.textContent;
        let result = null;

        if (hljs.getLanguage(language)) {
            result = hljs.highlight(text, { language, ignoreIllegals: true });
        } else if (!language && text.length <= MAX_DETECT_LENGTH) {
            result = hljs.highlightAuto(text, DETECTABLE_LANGUAGES);
        }

        if (result && (language || result.relevance >= MIN_DETECT_RELEVANCE)) {
            code.innerHTML = result.value;
        }

        code.classList.add('hljs');
    };

    const decorateCode = (pre) => {
        const [code] = pre.children;
        const language = code.className.replace('language-', '');
        const $block = App.cloneTemplate('codeBlockTemplate');

        code.textContent = code.textContent.replace(/\n$/, '');
        highlight(code, language);
        $block.find('.code-language').text(language || 'code');
        $(pre).replaceWith($block);
        $block.append(pre);
    };

    const render = ($target, text) => {
        const $content = $(toFragment(text));

        $content.find('pre').each((_, pre) => decorateCode(pre));
        $content.find('table').wrap('<div class="table-scroll"></div>');
        $content.find('a').attr({ target: '_blank', rel: 'noopener noreferrer' });
        $content.find('input').each((_, input) => input.setAttribute('aria-label', input.checked ? 'Done' : 'Not done'));
        $target.empty().append($content);

        $target.find('pre, .table-scroll').each((_, scroller) => {
            if (scroller.scrollWidth > scroller.clientWidth) {
                scroller.tabIndex = 0;
            }
        });
    };

    const excerpt = (text) => {
        const fragment = toFragment(text.slice(0, EXCERPT_LENGTH));

        fragment.querySelectorAll('br').forEach((br) => br.replaceWith('\n'));
        fragment.querySelectorAll('input').forEach((input) => input.replaceWith(input.checked ? '☑' : '☐'));

        return fragment.textContent.replace(/\n\s*\n/g, '\n').trim();
    };

    const copyContentOf = async (element) => {
        if (navigator.clipboard) {
            await navigator.clipboard.writeText(element.textContent);
            return;
        }

        const selection = window.getSelection();
        selection.selectAllChildren(element);
        const isCopied = document.execCommand('copy');
        selection.removeAllRanges();

        if (!isCopied) {
            throw new Error('The browser blocked copying.');
        }
    };

    $(document).on('click', '.copy-code', async ({ currentTarget }) => {
        const $label = $(currentTarget).find('.copy-label');

        try {
            await copyContentOf($(currentTarget).closest('.code-block').find('code')[0]);
            $label.text('Copied');
        } catch (error) {
            console.error(error);
            $label.text('Copy failed');
        } finally {
            setTimeout(() => $label.text('Copy'), 2000);
        }
    });

    App.markdown = { render, excerpt };
})(jQuery, window.App);
