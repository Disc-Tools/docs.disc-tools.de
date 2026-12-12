'use strict';
{
    // Mobile nav toggle
    const button = document.getElementById('docs-menu-button');
    const sidebar = document.getElementById('docs-sidebar');
    button?.addEventListener('click', () => {
        const open = sidebar.dataset.open !== 'true';
        sidebar.dataset.open = String(open);
        button.setAttribute('aria-expanded', String(open));
    });
    sidebar?.addEventListener('click', event => {
        if (event.target.closest('a') && window.innerWidth <= 860) {
            sidebar.dataset.open = 'false';
            button?.setAttribute('aria-expanded', 'false');
        }
    });

    // Collapsible sidebar groups, remembered in localStorage
    const groups = [...document.querySelectorAll('#docs-sidebar [data-docs-group]')];
    const storageKey = 'docs-sidebar-groups-v1';
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(storageKey)) || {}; } catch { saved = {}; }
    let suppressAutoFor = null;

    function setExpanded(group, expanded, persist = false) {
        const toggle = group.querySelector('.docs-group-toggle');
        const body = group.querySelector('.docs-group-body');
        toggle?.setAttribute('aria-expanded', String(expanded));
        if (body) body.dataset.collapsed = String(!expanded);
        // Keep collapsed links out of the tab order / accessibility tree
        if (body) body.inert = !expanded;
        if (persist) {
            saved[group.dataset.docsGroup] = expanded;
            try { localStorage.setItem(storageKey, JSON.stringify(saved)); } catch { /* private mode */ }
        }
    }
    function restoreSaved() {
        for (const group of groups) setExpanded(group, saved[group.dataset.docsGroup] !== false);
    }
    restoreSaved();

    for (const group of groups) {
        group.querySelector('.docs-group-toggle')?.addEventListener('click', () => {
            const expanded = group.querySelector('.docs-group-toggle').getAttribute('aria-expanded') !== 'true';
            if (!expanded) {
                const current = group.querySelector('a[aria-current="true"]');
                if (current) suppressAutoFor = current.getAttribute('href').slice(1);
            } else {
                suppressAutoFor = null;
            }
            setExpanded(group, expanded, true);
        });
    }

    // Auto-expand the group for the linked/active section (not persisted)
    function expandForHash(hash) {
        if (!hash) return;
        const link = document.querySelector(`#docs-sidebar a[href="${CSS.escape(hash)}"]`);
        const group = link?.closest('[data-docs-group]');
        if (group) setExpanded(group, true);
    }
    expandForHash(location.hash);
    window.addEventListener('hashchange', () => expandForHash(location.hash));

    // Smooth-scroll same-page anchors (sidebar, TOC, cards, in-content links).
    // Hash is updated via history.pushState so the browser doesn't snap-jump,
    // and focus moves to the target section for keyboard/screen-reader users.
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let smoothTargetId = null;
    let smoothTimer = null;
    function goToHash(hash) {
        let id;
        try { id = decodeURIComponent(hash.slice(1)); } catch { return false; }
        const target = id && document.getElementById(id);
        if (!target) return false;
        expandForHash(hash);
        suppressAutoFor = null;
        if (location.hash !== hash) history.pushState(null, '', hash);
        // Mark destination current right away; scrollspy ignores sections
        // scrolled past on the way there (see observer below).
        smoothTargetId = target.closest('section[id]')?.id || id;
        clearTimeout(smoothTimer);
        smoothTimer = setTimeout(() => { smoothTargetId = null; }, 1600);
        for (const link of document.querySelectorAll('#docs-sidebar a[href^="#"], .docs-toc a[href^="#"]')) {
            if (link.getAttribute('href') === hash) link.setAttribute('aria-current', 'true');
            else link.removeAttribute('aria-current');
        }
        target.scrollIntoView({
            behavior: reducedMotion.matches ? 'auto' : 'smooth',
            block: 'start',
        });
        const focusEl = target.closest('section') || target;
        if (!focusEl.hasAttribute('tabindex')) focusEl.tabIndex = -1;
        focusEl.focus({ preventScroll: true });
        return true;
    }
    document.addEventListener('click', event => {
        if (event.defaultPrevented || event.button !== 0 ||
            event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const link = event.target.closest('a[href^="#"]');
        if (!link) return;
        const hash = link.getAttribute('href');
        if (hash.length < 2) return;
        if (goToHash(hash)) event.preventDefault();
    });

    // Search filters the sidebar nav; Enter jumps to the first match.
    // Matching groups expand while searching; clearing restores saved state.
    const search = document.getElementById('docs-search-input');
    const links = [...document.querySelectorAll('#docs-sidebar a')];
    const empty = document.getElementById('docs-search-empty');
    function filter() {
        const query = search.value.trim().toLowerCase();
        let visible = 0;
        for (const link of links) {
            const match = !query || link.textContent.toLowerCase().includes(query);
            link.closest('li').hidden = !match;
            if (match) visible++;
        }
        for (const group of groups) {
            const hasMatch = [...group.querySelectorAll('li')].some(li => !li.hidden);
            group.hidden = !hasMatch;
            if (query && hasMatch) setExpanded(group, true);
        }
        if (!query) restoreSaved();
        if (empty) empty.style.display = visible ? 'none' : 'block';
        return links.find(link => !link.closest('li').hidden);
    }
    search?.addEventListener('input', filter);
    search?.addEventListener('keydown', event => {
        if (event.key === 'Enter') {
            const first = filter();
            if (first) goToHash(first.getAttribute('href'));
        }
        if (event.key === 'Escape') { search.value = ''; filter(); search.blur(); }
    });
    document.addEventListener('keydown', event => {
        if (event.key === '/' && !/input|textarea|select/i.test(document.activeElement.tagName)) {
            event.preventDefault();
            search?.focus();
        }
    });

    // Scrollspy for sidebar + right TOC; auto-expands the active group
    const sections = [...document.querySelectorAll('.docs-main section[id]')];
    const navLinks = [...document.querySelectorAll('#docs-sidebar a[href^="#"], .docs-toc a[href^="#"]')];
    if ('IntersectionObserver' in window && sections.length) {
        const observer = new IntersectionObserver(entries => {
            for (const entry of entries) {
                if (!entry.isIntersecting) continue;
                // During a smooth anchor scroll, don't flip current/expand
                // groups for sections merely passing by.
                if (smoothTargetId && entry.target.id !== smoothTargetId) continue;
                if (smoothTargetId === entry.target.id) {
                    smoothTargetId = null;
                    clearTimeout(smoothTimer);
                }
                for (const link of navLinks) {
                    if (link.getAttribute('href') === '#' + entry.target.id) {
                        link.setAttribute('aria-current', 'true');
                        const group = link.closest('[data-docs-group]');
                        if (group && suppressAutoFor !== entry.target.id) setExpanded(group, true);
                    } else {
                        link.removeAttribute('aria-current');
                    }
                }
            }
        }, { rootMargin: '-80px 0px -70% 0px' });
        sections.forEach(section => observer.observe(section));
    }
}
