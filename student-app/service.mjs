export async function api(path, data) {
  const headers = { 'Content-Type': 'application/json' };
  const role = document.body.dataset.role;
  if (role) headers['X-Page-Role'] = role;
  const response = await fetch(path, {
    method: data ? 'POST' : 'GET',
    headers,
    body: data ? JSON.stringify(data) : undefined,
  });
  const value = await response.json();
  if (!response.ok) {
    if ([401, 412].includes(response.status)) location.replace('/');
    throw Error(value.message || '请求失败');
  }
  return value;
}
