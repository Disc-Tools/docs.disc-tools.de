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

    // Collapsible sidebar groups.
    // Two separate states:
    //  - user preference (persisted): groups the user manually opened/closed.
    //    Manually opened groups stay open wherever you scroll.
    //  - transient expansion (never persisted): if the group containing the
    //    section currently in view is user-collapsed, it opens only while
    //    you are in that category and collapses again when you leave it.
    // Resources has no in-page sections, so it always follows user preference.
    const groups = [...document.querySelectorAll('#docs-sidebar [data-docs-group]')];
    const storageKey = 'docs-sidebar-groups-v1';
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(storageKey)) || {}; } catch { saved = {}; }

    let activeSectionId = null;
    let activeGroupName = null;
    // Group the user manually closed while inside it: don't transiently
    // reopen it until scrolling has left the category and come back.
    let suppressedGroupName = null;
    let searchActive = false;
    const searchMatches = new Set();
    let smoothTargetId = null;
    let smoothTimer = null;

    const isUserExpanded = group => saved[group.dataset.docsGroup] !== false;
    const isVisuallyExpanded = group =>
        group.querySelector('.docs-group-toggle')?.getAttribute('aria-expanded') === 'true';

    function setExpanded(group, expanded) {
        const toggle = group.querySelector('.docs-group-toggle');
        const body = group.querySelector('.docs-group-body');
        toggle?.setAttribute('aria-expanded', String(expanded));
        if (body) body.dataset.collapsed = String(!expanded);
        // Keep collapsed links out of the tab order / accessibility tree
        if (body) body.inert = !expanded;
    }
    function persist() {
        try { localStorage.setItem(storageKey, JSON.stringify(saved)); } catch { /* private mode */ }
    }
    function render() {
        for (const group of groups) {
            const name = group.dataset.docsGroup;
            const transient = name === activeGroupName && name !== suppressedGroupName;
            const searching = searchActive && searchMatches.has(name);
            setExpanded(group, isUserExpanded(group) || transient || searching);
        }
    }

    const navLinks = [...document.querySelectorAll('#docs-sidebar a[href^="#"], .docs-toc a[href^="#"]')];
    function setActiveSection(id) {
        if (!id) return;
        const link = document.querySelector(`#docs-sidebar a[href="#${CSS.escape(id)}"]`);
        const groupName = link?.closest('[data-docs-group]')?.dataset.docsGroup || null;
        if (groupName !== activeGroupName) {
            if (suppressedGroupName && suppressedGroupName !== groupName) suppressedGroupName = null;
            activeGroupName = groupName;
        }
        activeSectionId = id;
        for (const navLink of navLinks) {
            if (navLink.getAttribute('href') === '#' + id) navLink.setAttribute('aria-current', 'true');
            else navLink.removeAttribute('aria-current');
        }
        render();
    }

    for (const group of groups) {
        group.querySelector('.docs-group-toggle')?.addEventListener('click', () => {
            const name = group.dataset.docsGroup;
            if (searchActive) {
                // Search forces matching groups open visually; toggling
                // flips the underlying user preference instead.
                saved[name] = !isUserExpanded(group);
            } else if (isVisuallyExpanded(group)) {
                // Closing a manually-opened or transiently-open group.
                saved[name] = false;
                if (name === activeGroupName) suppressedGroupName = name;
            } else {
                // Manually opening: stays open wherever you scroll.
                saved[name] = true;
                if (suppressedGroupName === name) suppressedGroupName = null;
            }
            persist();
            render();
        });
    }
    render();

    function sectionIdForHash(hash) {
        if (!hash || hash.length < 2) return null;
        let id;
        try { id = decodeURIComponent(hash.slice(1)); } catch { return null; }
        const target = id && document.getElementById(id);
        return target ? (target.closest('section[id]')?.id || id) : null;
    }
    const initialSection = sectionIdForHash(location.hash);
    if (initialSection) setActiveSection(initialSection);
    window.addEventListener('hashchange', () => {
        const id = sectionIdForHash(location.hash);
        if (id) setActiveSection(id);
    });

    // Smooth-scroll same-page anchors (sidebar, TOC, cards, in-content links).
    // Hash is updated via history.pushState so the browser doesn't snap-jump,
    // and focus moves to the target section for keyboard/screen-reader users.
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    function goToHash(hash) {
        let id;
        try { id = decodeURIComponent(hash.slice(1)); } catch { return false; }
        const target = id && document.getElementById(id);
        if (!target) return false;
        // Explicit navigation opens the destination category transiently,
        // even if it was manually closed while inside it earlier.
        suppressedGroupName = null;
        const destinationId = target.closest('section[id]')?.id || id;
        setActiveSection(destinationId);
        if (location.hash !== hash) history.pushState(null, '', hash);
        // Scrollspy ignores sections scrolled past on the way there.
        smoothTargetId = destinationId;
        clearTimeout(smoothTimer);
        smoothTimer = setTimeout(() => { smoothTargetId = null; updateScrollspy(); }, 1600);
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
    // Matching groups expand while searching; clearing restores
    // user preference + transient expansion for the current section.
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
        searchActive = Boolean(query);
        searchMatches.clear();
        for (const group of groups) {
            const hasMatch = [...group.querySelectorAll('li')].some(li => !li.hidden);
            group.hidden = !hasMatch;
            if (hasMatch) searchMatches.add(group.dataset.docsGroup);
        }
        render();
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

    // Scrollspy: the active section is the last one whose top has passed
    // just under the sticky header. Moving into another category closes
    // the previous transiently-open group (via render) and opens the new.
    const sections = [...document.querySelectorAll('.docs-main section[id]')];
    function currentSectionId() {
        let current = sections[0] || null;
        for (const section of sections) {
            if (section.getBoundingClientRect().top <= 120) current = section;
            else break;
        }
        return current?.id || null;
    }
    function updateScrollspy() {
        if (!sections.length) return;
        const id = currentSectionId();
        if (smoothTargetId) {
            if (id !== smoothTargetId) return;
            smoothTargetId = null;
            clearTimeout(smoothTimer);
        }
        if (id && id !== activeSectionId) setActiveSection(id);
    }
    let scrollTicking = false;
    window.addEventListener('scroll', () => {
        if (scrollTicking) return;
        scrollTicking = true;
        requestAnimationFrame(() => { scrollTicking = false; updateScrollspy(); });
    }, { passive: true });
    window.addEventListener('resize', updateScrollspy);
    if (!initialSection) updateScrollspy();
}
