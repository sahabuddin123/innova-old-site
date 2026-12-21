<?php

namespace App\Http\Controllers\Api\V1\Admin\System;

use App\Http\Controllers\Controller;
use App\Models\DocumentTemplate;
use App\Services\ImageOptimizerService;
use App\Traits\ApiResponseTrait;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class TemplateController extends Controller
{
    use ApiResponseTrait;

    private function buildTypeCounts(): array
    {
        $rows = DB::table('templates')
            ->whereNull('deleted_at')
            ->selectRaw('type, COUNT(*) as cnt')
            ->groupBy('type')
            ->pluck('cnt', 'type')
            ->all();

        return [
            'all' => (int) array_sum(array_map('intval', $rows)),
            DocumentTemplate::TYPE_STUDENT_CERTIFICATE => (int) ($rows[DocumentTemplate::TYPE_STUDENT_CERTIFICATE] ?? 0),
            DocumentTemplate::TYPE_STAFF_CERTIFICATE => (int) ($rows[DocumentTemplate::TYPE_STAFF_CERTIFICATE] ?? 0),
            DocumentTemplate::TYPE_STUDENT_ID_CARD => (int) ($rows[DocumentTemplate::TYPE_STUDENT_ID_CARD] ?? 0),
            DocumentTemplate::TYPE_STAFF_ID_CARD => (int) ($rows[DocumentTemplate::TYPE_STAFF_ID_CARD] ?? 0),
        ];
    }

    private function validateRasterUpload(UploadedFile $file, string $field): void
    {
        $ext = strtolower((string) $file->getClientOriginalExtension());
        if (!in_array($ext, ['jpg', 'jpeg', 'png', 'webp', 'gif'], true)) {
            throw ValidationException::withMessages([
                $field => ['Only JPG, PNG, WebP, or GIF raster images are allowed (SVG and scripts are rejected).'],
            ]);
        }

        if ($file->getSize() > 5 * 1024 * 1024) {
            throw ValidationException::withMessages([
                $field => ['Image file must not exceed 5 MB.'],
            ]);
        }

        $info = @getimagesize($file->getRealPath());
        if ($info === false || !in_array($info[2] ?? 0, [IMAGETYPE_JPEG, IMAGETYPE_PNG, IMAGETYPE_WEBP, IMAGETYPE_GIF], true)) {
            throw ValidationException::withMessages([
                $field => ['Uploaded file is not a valid raster image.'],
            ]);
        }
    }

    private function storeRasterUpload(UploadedFile $file, ?string $oldPath = null): string
    {
        if ($oldPath && Storage::disk('public')->exists($oldPath)) {
            Storage::disk('public')->delete($oldPath);
        }
        $optimizer = app(ImageOptimizerService::class);
        return $optimizer->optimizeAndStoreUploadedFile($file, 'templates', 'public');
    }

    private function validationRules(bool $isUpdate = false): array
    {
        return [
            'name' => ($isUpdate ? 'sometimes|required' : 'required') . '|string|max:150',
            'type' => [
                $isUpdate ? 'sometimes' : 'required',
                'string',
                Rule::in(DocumentTemplate::VALID_TYPES),
            ],
            'is_default' => 'nullable|boolean',
            'status' => 'nullable|boolean',
            'title' => 'nullable|string|max:255',
            'subtitle' => 'nullable|string|max:255',
            'body' => 'nullable|string|max:4000',
            'hours_line' => 'nullable|string|max:255',
            'footer_note' => 'nullable|string|max:255',
            'terms_text' => 'nullable|string|max:4000',
            'accent_color' => ['nullable', 'string', 'max:20', 'regex:/^#[0-9a-fA-F]{3,8}$/'],
            'secondary_color' => ['nullable', 'string', 'max:20', 'regex:/^#[0-9a-fA-F]{3,8}$/'],
            'signature_name' => 'nullable|string|max:150',
            'signature_title' => 'nullable|string|max:150',
            'validity_mode' => ['nullable', 'string', Rule::in(DocumentTemplate::VALID_VALIDITY_MODES)],
            'validity_months' => 'nullable|integer|min:1|max:240',
            'validity_fixed_date' => 'nullable|date',
            'background_style' => 'nullable|string|max:40',
            'logo_file' => 'nullable|file|max:5120',
            'signature_file' => 'nullable|file|max:5120',
            'logo_path' => 'nullable',
            'signature_image' => 'nullable',
            'clear_logo' => 'nullable|boolean',
            'clear_signature' => 'nullable|boolean',
        ];
    }

    private function normalizeBool(mixed $value, bool $default): bool
    {
        if ($value === null || $value === '') {
            return $default;
        }
        if (is_bool($value)) {
            return $value;
        }
        return in_array(strtolower(trim((string) $value)), ['1', 'true', 'yes', 'on'], true);
    }

    public function index(Request $request): JsonResponse
    {
        $query = DocumentTemplate::query()->whereNull('deleted_at');

        $type = trim((string) $request->get('type', ''));
        if ($type !== '' && in_array($type, DocumentTemplate::VALID_TYPES, true)) {
            $query->where('type', $type);
        }

        if ($request->filled('status')) {
            $query->where('status', $this->normalizeBool($request->get('status'), true));
        }

        $search = trim((string) $request->get('search', ''));
        if ($search !== '') {
            $like = '%' . $search . '%';
            $query->where(function ($q) use ($like) {
                $q->where('name', 'LIKE', $like)
                    ->orWhere('title', 'LIKE', $like)
                    ->orWhere('subtitle', 'LIKE', $like);
            });
        }

        $perPage = max(1, min(200, (int) $request->get('per_page', 50)));
        $paginator = $query
            ->orderBy('type', 'asc')
            ->orderByDesc('is_default')
            ->orderBy('id', 'asc')
            ->paginate($perPage);

        return $this->apiSuccess($paginator->items(), 'Templates fetched.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
            'type_counts' => $this->buildTypeCounts(),
        ]);
    }

    public function show(int|string $id): JsonResponse
    {
        $item = DocumentTemplate::whereNull('deleted_at')->find($id);
        if (!$item) {
            return $this->apiError('Template not found.', 404);
        }

        return $this->apiSuccess($item, 'Template fetched.');
    }

    public function store(Request $request): JsonResponse
    {
        // Normalize string booleans from multipart/form-data
        foreach (['is_default', 'status', 'clear_logo', 'clear_signature'] as $bf) {
            if ($request->has($bf)) {
                $request->merge([$bf => $this->normalizeBool($request->input($bf), $bf === 'status')]);
            }
        }
        if ($request->has('validity_months') && $request->input('validity_months') === '') {
            $request->merge(['validity_months' => null]);
        }
        if ($request->has('validity_fixed_date') && $request->input('validity_fixed_date') === '') {
            $request->merge(['validity_fixed_date' => null]);
        }

        $validated = $request->validate($this->validationRules(false));

        $validityMode = $validated['validity_mode'] ?? DocumentTemplate::VALIDITY_MONTHS;
        if ($validityMode === DocumentTemplate::VALIDITY_FIXED_DATE && empty($validated['validity_fixed_date'])) {
            throw ValidationException::withMessages([
                'validity_fixed_date' => ['Fixed validity date is required when Validity Rule is set to Fixed Date.'],
            ]);
        }

        $logoFile = $request->file('logo_file') ?? ($request->file('logo_path') instanceof UploadedFile ? $request->file('logo_path') : null);
        $sigFile = $request->file('signature_file') ?? ($request->file('signature_image') instanceof UploadedFile ? $request->file('signature_image') : null);

        if ($logoFile instanceof UploadedFile) {
            $this->validateRasterUpload($logoFile, 'logo_file');
        }
        if ($sigFile instanceof UploadedFile) {
            $this->validateRasterUpload($sigFile, 'signature_file');
        }

        $type = $validated['type'];
        $wantsDefault = (bool) ($validated['is_default'] ?? false);
        $hasExistingDefault = DocumentTemplate::whereNull('deleted_at')
            ->where('type', $type)
            ->where('is_default', true)
            ->exists();
        $isDefault = $wantsDefault || !$hasExistingDefault;
        $status = $isDefault ? true : (bool) ($validated['status'] ?? true);

        $logoStored = $logoFile instanceof UploadedFile ? $this->storeRasterUpload($logoFile) : null;
        $sigStored = $sigFile instanceof UploadedFile ? $this->storeRasterUpload($sigFile) : null;

        $item = DB::transaction(function () use ($validated, $type, $isDefault, $status, $validityMode, $logoStored, $sigStored) {
            if ($isDefault) {
                DocumentTemplate::whereNull('deleted_at')
                    ->where('type', $type)
                    ->where('is_default', true)
                    ->update(['is_default' => false]);
            }

            return DocumentTemplate::create([
                'name' => trim($validated['name']),
                'type' => $type,
                'is_default' => $isDefault,
                'status' => $status,
                'title' => $validated['title'] ?? null,
                'subtitle' => $validated['subtitle'] ?? null,
                'body' => $validated['body'] ?? null,
                'hours_line' => $validated['hours_line'] ?? null,
                'footer_note' => $validated['footer_note'] ?? null,
                'terms_text' => $validated['terms_text'] ?? null,
                'accent_color' => $validated['accent_color'] ?? '#1e3a8a',
                'secondary_color' => $validated['secondary_color'] ?? '#0ea5e9',
                'logo_path' => $logoStored,
                'signature_image' => $sigStored,
                'signature_name' => $validated['signature_name'] ?? null,
                'signature_title' => $validated['signature_title'] ?? null,
                'validity_mode' => $validityMode,
                'validity_months' => $validityMode === DocumentTemplate::VALIDITY_MONTHS
                    ? (int) ($validated['validity_months'] ?? 12)
                    : ($validated['validity_months'] ?? null),
                'validity_fixed_date' => $validityMode === DocumentTemplate::VALIDITY_FIXED_DATE
                    ? ($validated['validity_fixed_date'] ?? null)
                    : null,
                'background_style' => $validated['background_style'] ?? 'default',
            ]);
        });

        return $this->apiSuccess($item, 'Template created successfully.', 201, [
            'type_counts' => $this->buildTypeCounts(),
        ]);
    }

    public function update(Request $request, int|string $id): JsonResponse
    {
        $item = DocumentTemplate::whereNull('deleted_at')->find($id);
        if (!$item) {
            return $this->apiError('Template not found.', 404);
        }

        foreach (['is_default', 'status', 'clear_logo', 'clear_signature'] as $bf) {
            if ($request->has($bf)) {
                $request->merge([$bf => $this->normalizeBool($request->input($bf), $bf === 'status')]);
            }
        }
        if ($request->has('validity_months') && $request->input('validity_months') === '') {
            $request->merge(['validity_months' => null]);
        }
        if ($request->has('validity_fixed_date') && $request->input('validity_fixed_date') === '') {
            $request->merge(['validity_fixed_date' => null]);
        }

        $validated = $request->validate($this->validationRules(true));

        $newType = $validated['type'] ?? $item->type;
        $newIsDefault = array_key_exists('is_default', $validated) ? (bool) $validated['is_default'] : (bool) $item->is_default;
        $newStatus = array_key_exists('status', $validated) ? (bool) $validated['status'] : (bool) $item->status;

        // Guard: cannot demote or deactivate the sole active default of its type
        if ($item->is_default && (!$newIsDefault || !$newStatus || $newType !== $item->type)) {
            $otherDefault = DocumentTemplate::whereNull('deleted_at')
                ->where('type', $item->type)
                ->where('id', '!=', $item->id)
                ->where('is_default', true)
                ->where('status', true)
                ->exists();
            if (!$otherDefault) {
                return $this->apiError(
                    'Cannot deactivate, change type, or unset default on the sole active default template for this type. Set another template as default first.',
                    422
                );
            }
        }

        $validityMode = $validated['validity_mode'] ?? ($item->validity_mode ?: DocumentTemplate::VALIDITY_MONTHS);
        $fixedDate = array_key_exists('validity_fixed_date', $validated)
            ? $validated['validity_fixed_date']
            : $item->validity_fixed_date;

        if ($validityMode === DocumentTemplate::VALIDITY_FIXED_DATE && empty($fixedDate)) {
            throw ValidationException::withMessages([
                'validity_fixed_date' => ['Fixed validity date is required when Validity Rule is set to Fixed Date.'],
            ]);
        }

        $logoFile = $request->file('logo_file') ?? ($request->file('logo_path') instanceof UploadedFile ? $request->file('logo_path') : null);
        $sigFile = $request->file('signature_file') ?? ($request->file('signature_image') instanceof UploadedFile ? $request->file('signature_image') : null);

        if ($logoFile instanceof UploadedFile) {
            $this->validateRasterUpload($logoFile, 'logo_file');
        }
        if ($sigFile instanceof UploadedFile) {
            $this->validateRasterUpload($sigFile, 'signature_file');
        }

        $logoPath = $item->logo_path;
        if ($logoFile instanceof UploadedFile) {
            $logoPath = $this->storeRasterUpload($logoFile, $item->logo_path);
        } elseif (!empty($validated['clear_logo'])) {
            if ($item->logo_path && Storage::disk('public')->exists($item->logo_path)) {
                Storage::disk('public')->delete($item->logo_path);
            }
            $logoPath = null;
        }

        $sigPath = $item->signature_image;
        if ($sigFile instanceof UploadedFile) {
            $sigPath = $this->storeRasterUpload($sigFile, $item->signature_image);
        } elseif (!empty($validated['clear_signature'])) {
            if ($item->signature_image && Storage::disk('public')->exists($item->signature_image)) {
                Storage::disk('public')->delete($item->signature_image);
            }
            $sigPath = null;
        }

        if ($newIsDefault) {
            $newStatus = true;
        }

        DB::transaction(function () use ($item, $validated, $newType, $newIsDefault, $newStatus, $validityMode, $fixedDate, $logoPath, $sigPath) {
            if ($newIsDefault) {
                DocumentTemplate::whereNull('deleted_at')
                    ->where('type', $newType)
                    ->where('id', '!=', $item->id)
                    ->where('is_default', true)
                    ->update(['is_default' => false]);
            }

            $updates = [
                'type' => $newType,
                'is_default' => $newIsDefault,
                'status' => $newStatus,
                'logo_path' => $logoPath,
                'signature_image' => $sigPath,
                'validity_mode' => $validityMode,
                'validity_fixed_date' => $validityMode === DocumentTemplate::VALIDITY_FIXED_DATE ? $fixedDate : null,
            ];

            if (array_key_exists('name', $validated)) {
                $updates['name'] = trim($validated['name']);
            }
            foreach ([
                'title', 'subtitle', 'body', 'hours_line', 'footer_note', 'terms_text',
                'accent_color', 'secondary_color', 'signature_name', 'signature_title', 'background_style',
            ] as $field) {
                if (array_key_exists($field, $validated)) {
                    $updates[$field] = $validated[$field];
                }
            }
            if ($validityMode === DocumentTemplate::VALIDITY_MONTHS) {
                $updates['validity_months'] = (int) (array_key_exists('validity_months', $validated)
                    ? ($validated['validity_months'] ?: 12)
                    : ($item->validity_months ?: 12));
            } elseif (array_key_exists('validity_months', $validated)) {
                $updates['validity_months'] = $validated['validity_months'];
            }

            $item->forceFill($updates);
            $item->save();
        });

        return $this->apiSuccess($item->fresh(), 'Template updated successfully.', 200, [
            'type_counts' => $this->buildTypeCounts(),
        ]);
    }

    public function setDefault(int|string $id): JsonResponse
    {
        $item = DocumentTemplate::whereNull('deleted_at')->find($id);
        if (!$item) {
            return $this->apiError('Template not found.', 404);
        }

        DB::transaction(function () use ($item) {
            DocumentTemplate::whereNull('deleted_at')
                ->where('type', $item->type)
                ->where('id', '!=', $item->id)
                ->where('is_default', true)
                ->update(['is_default' => false]);

            $item->is_default = true;
            $item->status = true;
            $item->save();
        });

        return $this->apiSuccess($item->fresh(), '"' . $item->name . '" is now the default template.', 200, [
            'type_counts' => $this->buildTypeCounts(),
        ]);
    }

    public function destroy(int|string $id): JsonResponse
    {
        $item = DocumentTemplate::whereNull('deleted_at')->find($id);
        if (!$item) {
            return $this->apiError('Template not found.', 404);
        }

        if ($item->is_default) {
            return $this->apiError(
                'Cannot delete the active default template for this type. Set another template as default first.',
                422
            );
        }

        $item->delete();

        return $this->apiSuccess(null, 'Template deleted successfully.', 200, [
            'type_counts' => $this->buildTypeCounts(),
        ]);
    }
}
