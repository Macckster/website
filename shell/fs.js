// The pretend filesystem: nested objects in memory. `secret` nodes are root-only.

export function dir(children = {}, opts = {}) {
  return { type: 'dir', children, owner: 'root', secret: false, ...opts };
}

export function file(text, opts = {}) {
  return { type: 'file', text, owner: 'root', secret: false, ...opts };
}

export function bin(run, about, opts = {}) {
  return { type: 'bin', run, about, owner: 'root', secret: false, ...opts };
}

export function link(href, opts = {}) {
  return { type: 'link', href, owner: 'root', secret: false, ...opts };
}

export function symlink(target) {
  return { type: 'symlink', target, owner: 'root', secret: false };
}

export function absolute(cwd, path) {
  const start = path.startsWith('/') ? [] : cwd.split('/');
  const parts = [];

  for (const part of [...start, ...path.split('/')]) {
    if (part === '' || part === '.') continue;
    if (part === '..') {
      parts.pop();
      continue;
    }
    parts.push(part);
  }

  return '/' + parts.join('/');
}

export function parentPath(abs) {
  return abs.slice(0, abs.lastIndexOf('/')) || '/';
}

export function baseName(abs) {
  return abs.slice(abs.lastIndexOf('/') + 1);
}

// Returns { node } or { error }
export function find(root, abs, user) {
  let node = root;

  for (const part of abs.split('/').filter(Boolean)) {
    if (node.type !== 'dir') {
      return { error: 'Not a directory' };
    }
    if (node.secret && user !== 'root') {
      return { error: 'Permission denied' };
    }

    node = node.children[part];

    if (node === undefined) {
      return { error: 'No such file or directory' };
    }
  }

  return { node };
}

export function findFollowing(root, abs, user) {
  const found = find(root, abs, user);
  if (found.node && found.node.type === 'symlink') {
    return find(root, absolute(parentPath(abs), found.node.target), user);
  }

  return found;
}

export function canRead(node, user) {
  return user === 'root' || !node.secret;
}

export function canWrite(dirNode, user) {
  return user === 'root' || dirNode.owner === user;
}

// Deepest first, the order rm -r takes them
export function walkDeepestFirst(node, abs) {
  const paths = [];

  if (node.type === 'dir') {
    for (const name of Object.keys(node.children).sort()) {
      const childPath = abs === '/' ? '/' + name : abs + '/' + name;
      paths.push(...walkDeepestFirst(node.children[name], childPath));
    }
  }
  paths.push({ path: abs, node });

  return paths;
}
