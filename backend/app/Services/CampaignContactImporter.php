<?php

namespace App\Services;

use App\Models\Campaign;
use App\Models\CampaignContact;
use Illuminate\Http\UploadedFile;
use Illuminate\Validation\ValidationException;
use PhpOffice\PhpSpreadsheet\Cell\Cell;
use PhpOffice\PhpSpreadsheet\Cell\StringValueBinder;
use PhpOffice\PhpSpreadsheet\IOFactory;

class CampaignContactImporter
{
    public const E164_REGEX = '/^\+[1-9]\d{6,14}$/';

    /**
     * Parse, validate, deduplicate, and check active-campaign conflicts for a CSV/Excel file.
     *
     * @return array{
     *   contacts: array<int, array<string, mixed>>,
     *   stats: array{total_rows: int, valid: int, duplicates_removed: int, invalid_rows: array<int, array<string, mixed>>, blocked_active: array<int, string>}
     * }
     */
    public function parseAndValidate(UploadedFile $file, int $organizationId): array
    {
        $ext = strtolower($file->getClientOriginalExtension());
        if (in_array($ext, ['csv', 'txt'], true)) {
            $rows = [];
            if (($handle = fopen($file->getRealPath(), 'r')) !== false) {
                while (($data = fgetcsv($handle)) !== false) {
                    $rows[] = $data;
                }
                fclose($handle);
            }
        } else {
            Cell::setValueBinder(new StringValueBinder());
            $spreadsheet = IOFactory::load($file->getRealPath());
            $rows = $spreadsheet->getActiveSheet()->toArray(null, false, false, false);
        }

        if (count($rows) < 2) {
            throw ValidationException::withMessages([
                'file' => ['The uploaded file must contain a header row and at least one contact row.'],
            ]);
        }

        $headers = array_map(
            fn ($h) => strtolower(trim((string) $h)),
            array_shift($rows)
        );

        $phoneIndex = array_search('phone', $headers, true);
        if ($phoneIndex === false) {
            throw ValidationException::withMessages([
                'file' => ['Missing required "phone" column in header row.'],
            ]);
        }

        $nameIndex = array_search('name', $headers, true);
        $contextIndex = array_search('context', $headers, true);

        $maxContacts = config('callforce.max_campaign_contacts', 500);
        if (count($rows) > $maxContacts) {
            throw ValidationException::withMessages([
                'file' => ["Contact list exceeds the maximum allowed size of {$maxContacts} rows."],
            ]);
        }

        $seenPhones = [];
        $validContacts = [];
        $invalidRows = [];
        $duplicatesRemoved = 0;

        foreach ($rows as $idx => $row) {
            $rowNumber = $idx + 2;
            $rawPhone = trim((string) ($row[$phoneIndex] ?? ''));
            if ($rawPhone === '' && count(array_filter($row, fn ($v) => trim((string) $v) !== '')) === 0) {
                continue;
            }

            if (! preg_match(self::E164_REGEX, $rawPhone)) {
                $invalidRows[] = ['row' => $rowNumber, 'phone' => $rawPhone, 'reason' => 'Invalid E.164 format (expected +[country][number], e.g. +14155552671)'];
                continue;
            }

            if (isset($seenPhones[$rawPhone])) {
                $duplicatesRemoved++;
                continue;
            }
            $seenPhones[$rawPhone] = true;

            $customFields = [];
            foreach ($headers as $colIdx => $header) {
                if ($header === '' || in_array($colIdx, [$phoneIndex, $nameIndex, $contextIndex], true)) {
                    continue;
                }
                $val = $row[$colIdx] ?? null;
                if ($val !== null && $val !== '') {
                    $customFields[$header] = $val;
                }
            }

            $validContacts[] = [
                'phone' => $rawPhone,
                'name' => $nameIndex !== false ? trim((string) ($row[$nameIndex] ?? '')) ?: null : null,
                'context' => $contextIndex !== false ? trim((string) ($row[$contextIndex] ?? '')) ?: null : null,
                'custom_fields' => $customFields ?: null,
            ];
        }

        if (! empty($invalidRows)) {
            throw ValidationException::withMessages([
                'file' => ['Some rows contain invalid E.164 phone numbers.'],
                'invalid_rows' => $invalidRows,
            ]);
        }

        if (empty($validContacts)) {
            throw ValidationException::withMessages([
                'file' => ['No valid contacts found in the uploaded file.'],
            ]);
        }

        // Block numbers already in another active campaign of the same organization
        $phones = array_column($validContacts, 'phone');
        $blockedPhones = CampaignContact::query()
            ->where('campaign_contacts.organization_id', $organizationId)
            ->whereIn('campaign_contacts.phone', $phones)
            ->whereIn('campaign_contacts.status', CampaignContact::NON_TERMINAL_STATUSES)
            ->whereHas('campaign', fn ($q) => $q->whereIn('status', Campaign::ACTIVE_STATUSES))
            ->pluck('phone')
            ->unique()
            ->values()
            ->all();

        if (! empty($blockedPhones)) {
            throw ValidationException::withMessages([
                'file' => ['Some numbers are already queued in another active campaign for this organization: '.implode(', ', array_slice($blockedPhones, 0, 10))],
                'blocked_numbers' => $blockedPhones,
            ]);
        }

        return [
            'contacts' => $validContacts,
            'stats' => [
                'total_rows' => count($rows),
                'valid' => count($validContacts),
                'duplicates_removed' => $duplicatesRemoved,
                'invalid_rows' => [],
                'blocked_active' => [],
            ],
        ];
    }
}
