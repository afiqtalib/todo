# Project Rules (Laravel)

## Code Quality Standards

### PSR-12 (PHP)
- 4 spaces indent, max 120 chars/line
- `declare(strict_types=1);` in every file
- Class/method opening brace on new line; control structure brace on same line
- Spaces around operators
- Format with Laravel Pint (`psr12` preset)

### PHPStan Level 9
- Type hints on all params, returns and properties
- Handle null explicitly (`?Type`, null checks, early return)
- Generics for collections: `@return Collection<int, User>`
- Use union types (PHP 8+); avoid `mixed`
- Run: `./vendor/bin/phpstan analyse`

### Docblocks
- Required on public methods: `@param`, `@return`, `@throws`
- Keep short and clear; don't restate obvious code

```php
/**
 * @param  array<string, mixed>  $data
 * @return Order
 * @throws ValidationException
 */
public function create(array $data): Order
```

## AJAX — jQuery Lifecycle Hooks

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

## Others
- Act as an expert senior developer and architect: keep code organized, minimize code comments
- Always ask before making code changes
