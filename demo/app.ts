import { layoutTree, type Direction, type LayoutNode, type TreeLayout } from '../dist/index.js';
import { compact, frame, show, fit, adjustZoom } from './camera.js';
import { plate } from './plates.js';
import { search } from './search.js';
import { collection, groups, specimens, type Item, type Specimen } from './specimens.js';

const get = (id: string) => document.getElementById(id)!;
const world = get('world');
const links = get('links');
const help = document.querySelector<HTMLDialogElement>('#help')!;
const collapsed = new Set<string>();
const buttons = new Map<string, HTMLButtonElement>();
let selected: Specimen = specimens[0];
let direction: Direction = 'LR';
let layout: TreeLayout<Item>;

function size(id: string, branch: boolean, small: boolean) {
  if (id === 'root') return small ? { width: 90, height: 48 } : { width: 158, height: 64 };
  if (branch) return small ? { width: 116, height: 48 } : { width: 168, height: 58 };
  if (direction === 'TB') return small ? { width: 106, height: 84 } : { width: 148, height: 132 };
  return small ? { width: 146, height: 52 } : { width: 226, height: 78 };
}

function icon(id: string) {
  return `<svg class="icon" aria-hidden="true"><use href="#${id}"/></svg>`;
}

function makeButton(item: Item) {
  const button = document.createElement('button');
  button.dataset.id = item.id;
  button.className = 'node';
  if (item.latin) {
    button.classList.add('specimen');
    button.innerHTML = `${plate(item, true)}<span>${item.name}<i lang="la">${item.latin}</i></span>`;
    button.setAttribute('aria-label', item.name);
    button.addEventListener('click', () => select(item));
  } else {
    button.classList.add('branch');
    button.classList.toggle('root', item.id === 'root');
    button.innerHTML = `${item.id === 'root' ? icon('sprig') : ''}${item.name}<span class="indicator"></span>`;
    button.addEventListener('click', () => {
      if (collapsed.has(item.id)) collapsed.delete(item.id);
      else collapsed.add(item.id);
      draw();
      show(button);
    });
  }
  // A tap focuses before it clicks. Scrolling here would move the button out
  // from under the pointer. Pointer activation reveals it after the click.
  button.addEventListener('focus', () => {
    if (button.matches(':focus-visible')) show(button);
  });
  button.addEventListener('keydown', event => navigate(event, item.id));
  buttons.set(item.id, button);
  return button;
}

function navigate(event: KeyboardEvent, id: string) {
  const { nodes } = layout;
  const node = nodes.find(n => n.id === id)!;
  const siblings = nodes.filter(n => n.parentId === node.parentId);
  const index = siblings.indexOf(node);
  const horizontal = direction === 'LR';
  let target: LayoutNode<Item> | undefined;
  switch (event.key) {
    case 'Home': target = nodes[0]; break;
    case 'End': target = nodes.at(-1); break;
    case horizontal ? 'ArrowRight' : 'ArrowDown':
      if (collapsed.delete(id)) draw();
      target = layout.nodes.find(n => n.parentId === id);
      break;
    case horizontal ? 'ArrowLeft' : 'ArrowUp':
      target = nodes.find(n => n.id === node.parentId);
      break;
    case horizontal ? 'ArrowUp' : 'ArrowLeft': target = siblings[index - 1]; break;
    case horizontal ? 'ArrowDown' : 'ArrowRight': target = siblings[index + 1]; break;
    default: return;
  }
  event.preventDefault();
  if (target) buttons.get(target.id)!.focus({ preventScroll: true });
}

function highlight() {
  for (const item of specimens) {
    const button = buttons.get(item.id);
    if (button) button.setAttribute('aria-current', String(item === selected));
  }
  for (const path of links.children) {
    const id = path.getAttribute('data-target');
    path.classList.toggle('chosen', id === selected.id || id === selected.parentId);
  }
}

function draw(reset = false) {
  const small = compact();
  const vertical = direction === 'TB';
  world.classList.toggle('compact', small);
  layout = layoutTree(collection, {
    direction, collapsed,
    size: ({ id, childCount }) => size(id, childCount > 0, small),
    rankGap: small ? 24 : vertical ? 78 : 104,
    siblingGap: small ? 9 : 16,
    familyGap: small ? 20 : 40,
  });

  // Preserve the focused button across layout changes and keep tab order in preorder.
  const visible = new Set(layout.nodes.map(n => n.id));
  for (const [id, button] of buttons) if (!visible.has(id)) button.remove();
  let previous: Element = links;
  for (const node of layout.nodes) {
    const button = buttons.get(node.id) ?? makeButton(node.data);
    button.classList.toggle('vertical', vertical);
    if (node.childCount) {
      button.setAttribute('aria-expanded', String(!collapsed.has(node.id)));
      button.querySelector('.indicator')!.innerHTML = icon(node.hiddenCount ? 'plus' : 'minus');
    }
    button.style.width = node.width + 'px';
    button.style.height = node.height + 'px';
    button.style.transform = `translate(${node.x}px, ${node.y}px)`;
    if (previous.nextElementSibling !== button) previous.after(button);
    previous = button;
  }
  const oldPaths = new Map([...links.children].map(path => [path.getAttribute('data-target'), path]));
  for (const edge of layout.edges) {
    const path = oldPaths.get(edge.target) ?? document.createElementNS('http://www.w3.org/2000/svg', 'path');
    oldPaths.delete(edge.target);
    path.setAttribute('d', edge.path);
    path.setAttribute('data-source', edge.source);
    path.setAttribute('data-target', edge.target);
    if (!path.isConnected) links.append(path);
  }
  for (const path of oldPaths.values()) path.remove();

  highlight();
  get('toggle-all').textContent = collapsed.size ? 'Expand all' : 'Collapse all';
  get('horizontal').setAttribute('aria-pressed', String(!vertical));
  get('vertical').setAttribute('aria-pressed', String(vertical));
  frame(layout.bounds, reset);
}

function describe() {
  const number = String(specimens.indexOf(selected) + 1).padStart(2, '0');
  get('number').textContent = `Plate ${number} / ${String(specimens.length).padStart(2, '0')}`;
  get('drawing').innerHTML = plate(selected);
  get('group').textContent = groups.find(group => group.id === selected.parentId)!.name;
  get('name').textContent = selected.name;
  get('latin').textContent = selected.latin;
  get('note').textContent = selected.note;
  get('status').textContent = `${selected.name}. ${selected.latin}. ${selected.note}`;
}

function select(item: Specimen) {
  selected = item;
  const openRoot = collapsed.delete('root');
  const openGroup = collapsed.delete(item.parentId);
  if (openRoot || openGroup) draw();
  else highlight();
  describe();
  show(buttons.get(item.id)!);
}

function step(delta: number) {
  const index = (specimens.indexOf(selected) + delta + specimens.length) % specimens.length;
  select(specimens[index]!);
}

get('previous').addEventListener('click', () => step(-1));
get('next-specimen').addEventListener('click', () => step(1));
get('horizontal').addEventListener('click', () => { direction = 'LR'; draw(true); });
get('vertical').addEventListener('click', () => { direction = 'TB'; draw(true); });
get('toggle-all').addEventListener('click', () => {
  if (collapsed.size) collapsed.clear();
  else for (const group of groups) collapsed.add(group.id);
  draw(true);
});
get('show-help').addEventListener('click', () => help.showModal());
const input = search(item => {
  select(item);
  buttons.get(item.id)!.focus({ preventScroll: true });
});
const shortcuts = document.querySelector<HTMLInputElement>('#shortcuts')!;
document.addEventListener('keydown', event => {
  if (!shortcuts.checked || help.open || event.metaKey || event.ctrlKey || event.altKey || event.target === input) return;
  switch (event.key) {
    case '/': input.focus(); break;
    case '0': fit(); break;
    case '+': case '=': adjustZoom(.15); break;
    case '-': adjustZoom(-.15); break;
    default: return;
  }
  event.preventDefault();
});

describe();
draw();
new ResizeObserver(() => draw()).observe(get('viewport'));
