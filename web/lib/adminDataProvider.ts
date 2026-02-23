import type { DataProvider, CrudFilter } from '@refinedev/core';

const BASE = '/api/admin';

/** Convert a Refine CrudFilter array to PostgREST query params */
function applyFilters(q: URLSearchParams, filters: CrudFilter[]) {
  for (const f of filters) {
    if (!('field' in f)) continue; // skip logical filters
    const { field, operator, value } = f;
    if (value === '' || value == null) continue;
    switch (operator) {
      case 'eq':
        q.set(field, `eq.${value}`);
        break;
      case 'contains':
        q.set(field, `ilike.*${value}*`);
        break;
      case 'gte':
        q.set(field, `gte.${value}`);
        break;
      case 'lte':
        q.set(field, `lte.${value}`);
        break;
      default:
        q.set(field, `eq.${value}`);
    }
  }
}

export const adminDataProvider: DataProvider = {
  getList: async ({ resource, pagination, sorters, filters, meta }) => {
    const { currentPage: current = 1, pageSize = 20 } = pagination ?? {};
    const offset = (current - 1) * pageSize;

    const q = new URLSearchParams();
    q.set('select', meta?.select ?? '*');
    q.set('offset', String(offset));
    q.set('limit', String(pageSize));

    if (sorters?.length) {
      q.set(
        'order',
        sorters.map((s) => `${s.field}.${s.order === 'asc' ? 'asc' : 'desc'}`).join(',')
      );
    } else {
      q.set('order', 'created_at.desc');
    }

    if (filters) applyFilters(q, filters);

    const res = await fetch(`${BASE}/${resource}?${q}`, {
      headers: { Prefer: 'count=exact' },
      credentials: 'include',
    });

    if (!res.ok) throw new Error(`Admin data fetch failed: ${res.status}`);

    const data = await res.json();
    const cr = res.headers.get('Content-Range');
    const total = cr ? parseInt(cr.split('/')[1] ?? '0', 10) : data.length;

    return { data, total: isNaN(total) ? data.length : total };
  },

  getOne: async ({ resource, id, meta }) => {
    const select = meta?.select ?? '*';
    const res = await fetch(`${BASE}/${resource}?id=eq.${id}&select=${select}`, {
      credentials: 'include',
    });
    if (!res.ok) throw new Error(`Admin get one failed: ${res.status}`);
    const data = await res.json();
    if (!data?.[0]) throw new Error('Record not found');
    return { data: data[0] };
  },

  update: async ({ resource, id, variables }) => {
    const res = await fetch(`${BASE}/${resource}?id=eq.${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      },
      body: JSON.stringify(variables),
      credentials: 'include',
    });
    if (!res.ok) throw new Error(`Admin update failed: ${res.status}`);
    const data = await res.json();
    return { data: Array.isArray(data) ? data[0] : data };
  },

  getMany: async ({ resource, ids, meta }) => {
    const select = meta?.select ?? '*';
    const res = await fetch(
      `${BASE}/${resource}?id=in.(${ids.join(',')})&select=${select}`,
      { credentials: 'include' }
    );
    if (!res.ok) throw new Error(`Admin get many failed: ${res.status}`);
    const data = await res.json();
    return { data };
  },

  getApiUrl: () => BASE,

  // Unsupported — admin panel is read+edit only
  create: async () => {
    throw new Error('Create not supported in admin panel');
  },
  deleteOne: async () => {
    throw new Error('Delete not supported in admin panel');
  },
};
