# Admin

The back-office of the chat: the figures of the dashboard, and the eight collections of the database. React 19, Mantine, Chart.js, Vite. The API serves its build under `/admin/`.

![The dashboard: the number of users, conversations and messages, then the errors of the last month](../.github/assets/backend.png)

## A collection is described as data

No collection has a page of its own. Each one is a descriptor, in [src/collections/](src/collections): its columns, the labels of its filters (the API declares the filters), the fields of its form, the sections of its page. The generic screens of [src/features/collection/](src/features/collection) read it: the list, the page of a document, the forms that create and edit it.

```tsx
export const bans: CollectionDescriptor<'bans'> = {
  canCreate: true,
  columns: [{ label: 'Value', sortBy: 'value', value: (ban) => ban.value } /* … */],
  form: [{ input: 'text', label: 'Value', name: 'value', required: true } /* … */],
  name: 'bans',
  // …
};
```

To add a collection:

1. Name it in [contract/src/admin.ts](../contract/src/admin.ts).
2. Add it to the API, in [api/src/controllers/adminController/collections/](../api/src/controllers/adminController/collections): its model, its filters, what its writes accept.
3. Write its descriptor. TypeScript lists what is missing.
4. Place it in the menu, [src/app/Navigation.tsx](src/app/Navigation.tsx).

## Layers

```
main.tsx
app/         the session, the menu and the choice of the screen
features/    login, dashboard, collection: the screens
collections/ the descriptors, and the elements that only they show
ui/          the building blocks, the only folder that imports Mantine
hooks/       the queries, the session, the route
services/    the HTTP calls, the zod schemas of what they receive, the session and the route
utils/
```

A folder imports only what [.eslint/admin.js](../.eslint/admin.js) lists for it.

## Session

One account, `ADMIN_USER` and `ADMIN_PASSWORD` of the root `.env`. The session is an httpOnly cookie, and the API keeps it in memory for 12 hours: a restart of the API signs out. Five failed logins block an address for 15 minutes.

The development server relays `/api` to the API, so that the page and the API share one origin, as in production.
