// Keep double-clicked copies usable offline and use clean URLs on the public site.
if (location.protocol === 'https:' || location.protocol === 'http:') {
  for (const link of document.querySelectorAll('a[data-directory]')) {
    link.setAttribute('href', link.dataset.directory);
  }
}

const languageLink = document.getElementById('language-switch');
const otherLanguage = languageLink.getAttribute('href');
function matchSection() {
  const section = location.hash;
  languageLink.setAttribute('href', otherLanguage + (['#profile', '#topics', '#software'].includes(section) ? section : ''));
}
matchSection();
window.addEventListener('hashchange', matchSection);
