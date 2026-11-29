const sidebar = document.getElementById('sidebar');
const menuButton = document.getElementById('menu-button');
const scrim = document.getElementById('sidebar-scrim');
const pageTitle = document.getElementById('page-title');
const search = document.getElementById('search-input');
const navLinks = [...document.querySelectorAll('.nav-link')];

function closeMenu() {
  sidebar?.classList.remove('open');
  scrim?.classList.remove('open');
  menuButton?.setAttribute('aria-expanded', 'false');
}

menuButton?.addEventListener('click', () => {
  const isOpen = sidebar?.classList.toggle('open') ?? false;
  scrim?.classList.toggle('open', isOpen);
  menuButton.setAttribute('aria-expanded', String(isOpen));
});
scrim?.addEventListener('click', closeMenu);

navLinks.forEach(link => link.addEventListener('click', () => {
  navLinks.forEach(item => item.classList.toggle('active', item === link));
  if (pageTitle) pageTitle.textContent = link.dataset.page || 'Project';
  closeMenu();
}));

search?.addEventListener('input', () => {
  const query = search.value.trim().toLowerCase();
  document.querySelectorAll('.doc-section').forEach(section => {
    section.classList.toggle('search-hidden', Boolean(query) && !section.textContent.toLowerCase().includes(query));
  });
});

document.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    search?.focus();
  }
  if (event.key === 'Escape') {
    search?.blur();
    if (search) search.value = '';
    document.querySelectorAll('.doc-section').forEach(section => section.classList.remove('search-hidden'));
    closeMenu();
  }
});
