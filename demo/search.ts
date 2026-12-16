import { specimens, type Specimen } from './specimens.js';

export function search(select: (specimen: Specimen) => void) {
  const input = document.querySelector<HTMLInputElement>('#query')!;
  const list = document.getElementById('matches')!;
  const status = document.getElementById('status')!;
  let matches: Specimen[] = [];
  let active = 0;

  function close() {
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
  }

  function highlight(index: number) {
    active = index;
    [...list.children].forEach((item, i) => item.setAttribute('aria-selected', String(i === active)));
    const current = list.children[active]!;
    input.setAttribute('aria-activedescendant', current.id);
    current.scrollIntoView({ block: 'nearest' });
  }

  function choose(specimen: Specimen) {
    input.value = '';
    close();
    input.blur();
    select(specimen);
  }

  function suggest() {
    const term = input.value.toLowerCase().trim();
    matches = specimens.filter(item => `${item.name} ${item.latin}`.toLowerCase().includes(term));
    list.replaceChildren();
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    if (!matches.length) {
      input.removeAttribute('aria-activedescendant');
      list.innerHTML = '<li role="option" aria-disabled="true">No matching trees</li>';
      status.textContent = 'No matching trees';
      return;
    }
    for (const specimen of matches) {
      const row = document.createElement('li');
      row.id = 'match-' + specimen.id;
      row.setAttribute('role', 'option');
      row.innerHTML = `${specimen.name}<i lang="la">${specimen.latin}</i>`;
      row.addEventListener('mousedown', event => event.preventDefault());
      row.addEventListener('click', () => choose(specimen));
      list.append(row);
    }
    highlight(0);
  }

  input.addEventListener('input', suggest);
  input.addEventListener('focus', suggest);
  input.addEventListener('blur', close);
  input.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      input.value = '';
      close();
      input.blur();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (matches.length) {
        const step = event.key === 'ArrowDown' ? 1 : -1;
        highlight((active + step + matches.length) % matches.length);
      }
    } else if (event.key === 'Enter' && matches[active]) {
      event.preventDefault();
      choose(matches[active]!);
    }
  });
  return input;
}
