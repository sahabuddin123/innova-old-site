<?php

namespace App\Http\Controllers\Api\V1\Admin\Cms;

use App\Http\Controllers\Controller;
use App\Models\PageSeo;
use App\Services\ImageOptimizerService;
use App\Traits\ApiResponseTrait;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;

class SeoPageController extends Controller
{
    use ApiResponseTrait;

    private const ALLOWED_ROBOTS = [
        'index, follow',
        'noindex, follow',
        'index, nofollow',
        'noindex, nofollow',
    ];

    private const ALLOWED_OG_TYPES = ['website', 'article', 'profile'];
    private const ALLOWED_TWITTER_CARDS = ['summary_large_image', 'summary'];

    private function formatRow(PageSeo $row): array
    {
        $arr = $row->toArray();
        $arr['og_image_url'] = $row->og_image ? storage_asset($row->og_image) : null;
        return $arr;
    }

    public function index(Request $request): JsonResponse
    {
        $query = PageSeo::query();
        $search = trim((string) $request->get('search', ''));
        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('path', 'like', "%{$search}%")
                    ->orWhere('page_label', 'like', "%{$search}%")
                    ->orWhere('focus_keyword', 'like', "%{$search}%")
                    ->orWhere('meta_title', 'like', "%{$search}%")
                    ->orWhere('meta_keywords', 'like', "%{$search}%");
            });
        }

        $rows = $query->orderBy('path', 'asc')->get()->map(fn (PageSeo $r) => $this->formatRow($r))->values();

        return $this->apiSuccess($rows, 'SEO pages fetched.', 200, [
            'total' => $rows->count(),
            'active' => $rows->where('is_active', true)->count(),
            'with_og_image' => $rows->filter(fn ($r) => !empty($r['og_image']))->count(),
        ]);
    }

    public function show(int $id): JsonResponse
    {
        $row = PageSeo::find($id);
        if (!$row) {
            return $this->apiError('SEO page entry not found.', 404);
        }
        return $this->apiSuccess($this->formatRow($row), 'SEO page fetched.');
    }

    public function store(Request $request, ImageOptimizerService $optimizer): JsonResponse
    {
        return $this->persist($request, $optimizer, null);
    }

    public function update(Request $request, int $id, ImageOptimizerService $optimizer): JsonResponse
    {
        $row = PageSeo::find($id);
        if (!$row) {
            return $this->apiError('SEO page entry not found.', 404);
        }
        return $this->persist($request, $optimizer, $row);
    }

    public function destroy(int $id): JsonResponse
    {
        $row = PageSeo::find($id);
        if (!$row) {
            return $this->apiError('SEO page entry not found.', 404);
        }
        $path = $row->path;
        if (!empty($row->og_image)) {
            Storage::disk('public')->delete($row->og_image);
        }
        $row->delete();
        Cache::forget('seo_page_' . md5($path));
        return $this->apiSuccess(null, 'SEO page override deleted.');
    }

    private function persist(Request $request, ImageOptimizerService $optimizer, ?PageSeo $existing): JsonResponse
    {
        $rawPath = (string) $request->input('path', $existing?->path ?? '');
        $normalizedPath = PageSeo::normalizePath($rawPath);

        if (str_starts_with($normalizedPath, '/admin') || str_starts_with($normalizedPath, '/portal')) {
            return $this->apiError('Private /admin and /portal routes are always noindex and cannot have public SEO overrides.', 422, [
                'path' => ['Cannot configure public SEO for /admin or /portal routes.'],
            ]);
        }

        $input = $request->only([
            'page_label',
            'focus_keyword',
            'meta_title',
            'meta_description',
            'meta_keywords',
            'canonical_url',
            'robots',
            'og_title',
            'og_description',
            'og_type',
            'twitter_card',
            'schema_json',
            'is_active',
        ]);
        $input['path'] = $normalizedPath;

        $uniqueRule = $existing
            ? 'required|string|max:191|unique:page_seos,path,' . $existing->id
            : 'required|string|max:191|unique:page_seos,path';

        $rules = [
            'path' => $uniqueRule,
            'page_label' => 'nullable|string|max:120',
            'focus_keyword' => 'nullable|string|max:160',
            'meta_title' => 'nullable|string|max:160',
            'meta_description' => 'nullable|string|max:500',
            'meta_keywords' => 'nullable|string|max:1000',
            'canonical_url' => 'nullable|url|max:255',
            'robots' => ['nullable', Rule::in(self::ALLOWED_ROBOTS)],
            'og_title' => 'nullable|string|max:160',
            'og_description' => 'nullable|string|max:500',
            'og_type' => ['nullable', Rule::in(self::ALLOWED_OG_TYPES)],
            'twitter_card' => ['nullable', Rule::in(self::ALLOWED_TWITTER_CARDS)],
            'schema_json' => 'nullable|string|max:20000',
            'is_active' => 'nullable|in:0,1,true,false',
        ];

        $validator = Validator::make($input, $rules);
        if ($validator->fails()) {
            return $this->apiError('Validation failed.', 422, $validator->errors()->toArray());
        }

        // Validate optional JSON-LD block
        $schemaJson = trim((string) ($input['schema_json'] ?? ''));
        if ($schemaJson !== '') {
            json_decode($schemaJson, true);
            if (json_last_error() !== JSON_ERROR_NONE) {
                return $this->apiError('Custom JSON-LD schema must be valid JSON.', 422, [
                    'schema_json' => ['Invalid JSON syntax: ' . json_last_error_msg()],
                ]);
            }
        }

        $ogImagePath = $existing?->og_image;

        if ($request->boolean('remove_og_image')) {
            if (!empty($ogImagePath)) {
                Storage::disk('public')->delete($ogImagePath);
            }
            $ogImagePath = null;
        }

        if ($request->hasFile('og_image')) {
            $request->validate([
                'og_image' => 'required|image|mimes:jpeg,png,jpg,webp|max:5120',
            ]);
            $file = $request->file('og_image');
            $info = @getimagesize($file->getRealPath());
            if (!$info || empty($info['mime']) || !in_array($info['mime'], ['image/jpeg', 'image/pjpeg', 'image/png', 'image/webp'], true)) {
                return $this->apiError('OG Image must be a valid JPG, PNG, or WebP image.', 422, [
                    'og_image' => ['OG Image must be a valid JPG, PNG, or WebP image.'],
                ]);
            }
            if (!empty($existing?->og_image)) {
                Storage::disk('public')->delete($existing->og_image);
            }
            $ogImagePath = $optimizer->optimizeAndStoreUploadedFile($file, 'seo', 'public');
        }

        $isActive = array_key_exists('is_active', $input)
            ? filter_var($input['is_active'], FILTER_VALIDATE_BOOLEAN)
            : ($existing ? (bool) $existing->is_active : true);

        $data = [
            'path' => $normalizedPath,
            'page_label' => trim((string) ($input['page_label'] ?? '')) ?: null,
            'focus_keyword' => trim((string) ($input['focus_keyword'] ?? '')) ?: null,
            'meta_title' => trim((string) ($input['meta_title'] ?? '')) ?: null,
            'meta_description' => trim((string) ($input['meta_description'] ?? '')) ?: null,
            'meta_keywords' => trim((string) ($input['meta_keywords'] ?? '')) ?: null,
            'canonical_url' => trim((string) ($input['canonical_url'] ?? '')) ?: null,
            'robots' => trim((string) ($input['robots'] ?? '')) ?: 'index, follow',
            'og_title' => trim((string) ($input['og_title'] ?? '')) ?: null,
            'og_description' => trim((string) ($input['og_description'] ?? '')) ?: null,
            'og_image' => $ogImagePath,
            'og_type' => trim((string) ($input['og_type'] ?? '')) ?: 'website',
            'twitter_card' => trim((string) ($input['twitter_card'] ?? '')) ?: 'summary_large_image',
            'schema_json' => $schemaJson !== '' ? $schemaJson : null,
            'is_active' => $isActive,
        ];

        $oldPath = $existing?->path;
        if ($existing) {
            $existing->update($data);
            $record = $existing->fresh();
        } else {
            $record = PageSeo::create($data);
        }

        if ($oldPath) {
            Cache::forget('seo_page_' . md5($oldPath));
        }
        Cache::forget('seo_page_' . md5($normalizedPath));

        return $this->apiSuccess(
            $this->formatRow($record),
            $existing ? 'SEO page override updated.' : 'SEO page override created.',
            $existing ? 200 : 201
        );
    }
}
