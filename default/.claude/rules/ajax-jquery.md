---
paths:
  - "resources/**/*.js"
  - "public/js/**/*.js"
  - "**/*.blade.php"
---

# AJAX — jQuery Lifecycle Hooks

```js
$.ajax({
    url: route,
    type: 'POST',
    data: payload,
    headers: { 'X-CSRF-TOKEN': getCsrfToken() },
    beforeSend: () => toggleLoader(true),
    success: (res) => { /* handle response */ },
    error: (xhr) => { /* handle error */ },
    complete: () => toggleLoader(false),
});
```

- Helpers: `toggleLoader(show)`, `getCsrfToken()`
- Patterns: Create (POST), Update (PATCH), Delete (confirm first)
- DO: handle `error`, hide loader in `complete`, confirm before delete
- DON'T: hide loader only in `success`, hardcode URLs (use `route()`), swallow errors silently
