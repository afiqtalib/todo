<?php

declare(strict_types=1);

const PUBLIC_GOLD_URL = 'https://publicgold.com.my/';
const PRICE_TABLE_TITLE = 'PG Jewel';
const PRICE_COLUMN_TITLE = 'PG Sell';
const PRICE_SOURCE = 'Public Gold, PG Sell price';
const PLAUSIBLE_PRICE_RANGE = [50.0, 10000.0];

/**
 * @param  array<string, string|float>  $body
 * @return never
 * @throws JsonException
 */
function respond(int $status, array $body): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($body, JSON_THROW_ON_ERROR);
    exit;
}

/**
 * @return string
 * @throws RuntimeException
 */
function requestPublicGoldPage(): string
{
    $handle = curl_init(PUBLIC_GOLD_URL);
    if ($handle === false) {
        throw new RuntimeException('Could not start the request.');
    }

    curl_setopt_array($handle, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => true,
        CURLOPT_MAXREDIRS => 3,
        CURLOPT_CONNECTTIMEOUT => 5,
        CURLOPT_TIMEOUT => 15,
        CURLOPT_USERAGENT => 'Mozilla/5.0 (compatible; asset-calculator)',
    ]);

    $body = curl_exec($handle);
    $status = curl_getinfo($handle, CURLINFO_RESPONSE_CODE);
    $error = curl_error($handle);
    curl_close($handle);

    if (!is_string($body) || $status !== 200) {
        throw new RuntimeException("Public Gold request failed (status {$status}) {$error}");
    }

    return $body;
}

/**
 * @param  string  $text
 * @return string
 */
function normalizeText(string $text): string
{
    return trim(preg_replace('/\s+/u', ' ', $text) ?? '');
}

/**
 * @param  DOMXPath  $xpath
 * @param  string  $expression
 * @param  DOMNode|null  $context
 * @return list<DOMNode>
 */
function queryNodes(DOMXPath $xpath, string $expression, ?DOMNode $context = null): array
{
    $nodes = $xpath->query($expression, $context);

    return $nodes === false ? [] : iterator_to_array($nodes, false);
}

/**
 * @param  string  $html
 * @return array{999: float, 916: float}
 * @throws RuntimeException
 */
function parseSellPrices(string $html): array
{
    $document = new DOMDocument();
    $previous = libxml_use_internal_errors(true);
    $document->loadHTML($html);
    libxml_clear_errors();
    libxml_use_internal_errors($previous);

    $xpath = new DOMXPath($document);
    $title = PRICE_TABLE_TITLE;
    $table = queryNodes($xpath, "//*[normalize-space(text())='{$title}']/following::table[1]")[0] ?? null;
    if ($table === null) {
        throw new RuntimeException('Price table not found.');
    }

    $column = null;
    foreach (queryNodes($xpath, './/tr[th][1]/th', $table) as $index => $header) {
        if (str_contains(normalizeText($header->textContent), PRICE_COLUMN_TITLE)) {
            $column = $index;
            break;
        }
    }
    if ($column === null) {
        throw new RuntimeException('Price column not found.');
    }

    $prices = [];
    foreach (queryNodes($xpath, './/tr[td]', $table) as $row) {
        $cells = queryNodes($xpath, './td', $row);
        $purity = normalizeText($cells[0]->textContent ?? '');
        $price = (float) str_replace(',', '', normalizeText($cells[$column]->textContent ?? ''));

        if (in_array($purity, ['999', '916'], true)) {
            $prices[(int) $purity] = $price;
        }
    }

    [$minimum, $maximum] = PLAUSIBLE_PRICE_RANGE;
    foreach ([999, 916] as $purity) {
        $price = $prices[$purity] ?? 0.0;
        if ($price < $minimum || $price > $maximum) {
            throw new RuntimeException("Unexpected {$purity} price: {$price}");
        }
    }

    return [999 => $prices[999], 916 => $prices[916]];
}

/**
 * @param  string  $html
 * @return string
 */
function parseUpdatedDate(string $html): string
{
    if (preg_match('/Last updated\s+(\d{1,2}-[A-Za-z]{3}-\d{4})/', $html, $match) === 1) {
        $date = DateTimeImmutable::createFromFormat('!d-M-Y', $match[1]);
        if ($date !== false) {
            return $date->format('Y-m-d');
        }
    }

    return (new DateTimeImmutable('now', new DateTimeZone('Asia/Kuala_Lumpur')))->format('Y-m-d');
}

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    header('Allow: GET');
    respond(405, ['message' => 'Only GET requests are supported.']);
}

try {
    $html = requestPublicGoldPage();
    $prices = parseSellPrices($html);

    respond(200, [
        'price999' => $prices[999],
        'price916' => $prices[916],
        'effectiveDate' => parseUpdatedDate($html),
        'source' => PRICE_SOURCE,
    ]);
} catch (RuntimeException | JsonException $exception) {
    error_log('gold-price: ' . $exception->getMessage());
    respond(502, ['message' => "Could not get today's gold price from Public Gold. Please try again later."]);
}
