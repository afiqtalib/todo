---
paths:
  - "**/*.php"
---

# Code Quality Standards

## PSR-12
- 4 spaces indent, max 120 chars/line
- `declare(strict_types=1);` in every file
- Class/method opening brace on new line; control structure brace on same line
- Spaces around operators
- Format with Laravel Pint (`psr12` preset)

## PHPStan Level 9
- Type hints on all params, returns and properties
- Handle null explicitly (`?Type`, null checks, early return)
- Generics for collections: `@return Collection<int, User>`
- Use union types (PHP 8+); avoid `mixed`
- Run: `./vendor/bin/phpstan analyse`

## Docblocks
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
