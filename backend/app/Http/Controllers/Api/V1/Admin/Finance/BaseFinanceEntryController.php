<?php

namespace App\Http\Controllers\Api\V1\Admin\Finance;

use App\Http\Controllers\Api\V1\Admin\BaseAdminCrudController;
use App\Models\Setting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;
use lemonpatwari\BanglaNumber\NumberToBangla;

abstract class BaseFinanceEntryController extends BaseAdminCrudController
{
    /** @var class-string<\Illuminate\Database\Eloquent\Model> */
    protected string $categoryModel;

    protected bool $hasBookNo = false;

    private const ALLOWED_RASTER_MIMES = [
        'image/jpeg',
        'image/pjpeg',
        'image/png',
        'image/webp',
    ];

    protected function storeRules(): array
    {
        return $this->buildRules(true);
    }

    protected function updateRules(int|string $id): array
    {
        return $this->buildRules(false);
    }

    private function buildRules(bool $isCreate): array
    {
        $rules = [
            'user_id' => 'nullable|integer',
            'branch_id' => 'required|integer|exists:branches,id',
            'categoris_id' => 'required|integer',
            'invoiceID' => 'nullable|string|max:100',
            'invoiceDate' => 'required|date',
            'createDate' => 'required|date',
            'title' => 'required|string|max:191',
            'seller' => 'nullable|string|max:191',
            'recever' => 'nullable|string|max:191',
            'description' => 'required|string',
            'amount' => 'required|numeric|gt:0',
            'IsActive' => 'required|integer|in:1,2,3',
            'image' => 'nullable|file|mimes:jpeg,jpg,png,webp|max:5120',
        ];

        if ($this->hasBookNo) {
            $rules['bookNO'] = 'nullable|string|max:100';
            $rules['manual_override_reason'] = 'nullable|string|max:500';
        }

        return $rules;
    }

    private function validationMessages(): array
    {
        return [
            'branch_id.required' => 'Please select a branch.',
            'branch_id.exists' => 'Selected branch is invalid.',
            'categoris_id.required' => 'Please select a category.',
            'invoiceDate.required' => 'Invoice date is required.',
            'invoiceDate.date' => 'Please provide a valid invoice date.',
            'createDate.required' => 'Entry date is required.',
            'createDate.date' => 'Please provide a valid entry date.',
            'title.required' => 'Title / memo heading is required.',
            'description.required' => 'Description is required.',
            'amount.required' => 'Amount is required.',
            'amount.numeric' => 'Amount must be a valid number.',
            'amount.gt' => 'Amount must be greater than 0.',
            'IsActive.required' => 'Please select a status.',
            'IsActive.in' => 'Status must be Pending (1), Accept (2), or Restricted (3).',
            'image.required' => 'Invoice image is required.',
            'image.file' => 'Invoice image must be a valid file upload.',
            'image.mimes' => 'Only JPG, PNG, or WebP invoice images are allowed.',
            'image.max' => 'Invoice image must not exceed 5 MB.',
        ];
    }

    /**
     * Validate request fields, branch-category ownership, and raster image MIME whitelist.
     */
    protected function validateFinanceRequest(Request $request, array $rules, bool $isCreate = false): array
    {
        $validator = Validator::make($request->all(), $rules, $this->validationMessages());

        $validator->after(function ($v) use ($request, $isCreate) {
            $branchId = $request->input('branch_id');
            $categoryId = $request->input('categoris_id');

            if ($branchId && $categoryId) {
                $catClass = $this->categoryModel;
                $cat = $catClass::query()->whereNull('deleted_at')->find($categoryId);
                if (!$cat) {
                    $v->errors()->add('categoris_id', 'Selected category does not exist.');
                } elseif ((int) $cat->branch_id !== (int) $branchId) {
                    $v->errors()->add('categoris_id', 'Selected category does not belong to the chosen branch.');
                }
            }

            if ($this->hasBookNo && $isCreate && $categoryId) {
                $sync = app(\App\Services\FeeIncomeSyncService::class);
                if ($sync->isEnabled() && $sync->isFeeCategory((int) $categoryId)) {
                    $reason = trim((string) $request->input('manual_override_reason', ''));
                    if (mb_strlen($reason) < 5) {
                        $v->errors()->add(
                            'manual_override_reason',
                            'Fee categories auto-post from fee collection — manual entry may double-count. Please provide a reason (min 5 chars).'
                        );
                    }
                }
            }

            if ($request->hasFile('image')) {
                $file = $request->file('image');
                if (!$file instanceof UploadedFile || !$file->isValid()) {
                    $v->errors()->add('image', 'Uploaded invoice image is invalid or unreadable.');
                } else {
                    $info = @getimagesize($file->getRealPath());
                    $mime = strtolower((string) ($info['mime'] ?? ''));
                    if (!$info || !in_array($mime, self::ALLOWED_RASTER_MIMES, true)) {
                        $v->errors()->add('image', 'Only JPG, PNG, or WebP raster images are allowed (SVG and scripts are rejected).');
                    }
                }
            }
        });

        if ($validator->fails()) {
            throw new ValidationException($validator);
        }

        return $validator->validated();
    }

    public function index(Request $request): JsonResponse
    {
        $modelClass = $this->model;
        $query = $modelClass::query()->with($this->with)->whereNull('deleted_at');

        foreach (['branch_id', 'categoris_id', 'IsActive'] as $col) {
            if ($request->filled($col)) {
                $query->where($col, $request->get($col));
            }
        }

        $from = trim((string) ($request->get('from') ?: $request->get('invoice_date_from', '')));
        $to = trim((string) ($request->get('to') ?: $request->get('invoice_date_to', '')));
        if ($from !== '') {
            $query->whereDate('invoiceDate', '>=', $from);
        }
        if ($to !== '') {
            $query->whereDate('invoiceDate', '<=', $to);
        }

        $search = trim((string) $request->get('search', ''));
        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                foreach ($this->searchColumns as $col) {
                    $q->orWhere($col, 'LIKE', '%' . $search . '%');
                }
            });
        }

        $perPage = max(1, min(100, (int) $request->get('per_page', 25)));
        $paginator = $query->orderBy('id', 'desc')->paginate($perPage);

        return $this->apiSuccess($paginator->items(), $this->resourceName . ' list fetched.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
        ]);
    }

    public function show(Request $request, int|string $id): JsonResponse
    {
        $modelClass = $this->model;
        $item = $modelClass::query()->with($this->with)->whereNull('deleted_at')->find($id);
        if (!$item) {
            return $this->apiError($this->resourceName . ' not found.', 404);
        }

        $arr = $item->toArray();
        $rawAmt = str_replace(',', '', (string) ($item->amount ?? ''));
        $words = '';
        if (is_numeric($rawAmt) && $rawAmt !== '') {
            try {
                $bn = new NumberToBangla();
                $parts = explode('.', (string) $rawAmt);
                $intPart = $parts[0];
                $poisha = isset($parts[1]) ? substr($parts[1], 0, 2) : '';
                if (ctype_digit($intPart)) {
                    $words = trim((string) $bn->bnWord($intPart)) . ' টাকা';
                    if ($poisha !== '' && ctype_digit($poisha) && intval($poisha) > 0) {
                        $words .= ' ' . trim((string) $bn->bnWord($poisha)) . ' পয়সা মাত্র';
                    } else {
                        $words .= ' মাত্র';
                    }
                }
            } catch (\Throwable $e) {
                $words = '';
            }
        }

        $banglaMonths = [
            '01' => 'জানুয়ারি', '02' => 'ফেব্রুয়ারি', '03' => 'মার্চ', '04' => 'এপ্রিল',
            '05' => 'মে', '06' => 'জুন', '07' => 'জুলাই', '08' => 'আগস্ট',
            '09' => 'সেপ্টেম্বর', '10' => 'অক্টোবর', '11' => 'নভেম্বর', '12' => 'ডিসেম্বর',
        ];
        $invDate = (string) ($item->invoiceDate ?? '');
        $ts = $invDate !== '' ? strtotime($invDate) : false;
        $monthKey = $ts ? date('m', $ts) : '';

        $settingsMap = Setting::pluck('value', 'key')->all();
        $arr['amount_in_words'] = $words;
        $arr['month_name_bn'] = $banglaMonths[$monthKey] ?? '';
        $arr['setting'] = [
            'site_name' => ($settingsMap['site_name'] ?? '') ?: 'INNOVA Computers BD',
            'site_logo' => ($settingsMap['site_logo'] ?? '') ?: null,
        ];

        return $this->apiSuccess($arr, $this->resourceName . ' fetched.');
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $this->validateFinanceRequest($request, $this->storeRules(), true);
        try {
            $data = $this->handleImageUploads($request, $validated);
        } catch (\Throwable $e) {
            throw ValidationException::withMessages([
                'image' => ['The uploaded file could not be processed as a valid JPG, PNG, or WebP image.'],
            ]);
        }
        $data['amount'] = (string) $data['amount'];
        if (empty($data['user_id']) && $request->user()) {
            $data['user_id'] = $request->user()->id;
        }

        $modelClass = $this->model;
        $item = new $modelClass();
        $item->forceFill($data);
        $item->save();
        Cache::forget('home_page_data_v1');

        return $this->apiSuccess($item->fresh($this->with), $this->resourceName . ' created successfully.', 201);
    }

    public function update(Request $request, int|string $id): JsonResponse
    {
        $modelClass = $this->model;
        $item = $modelClass::query()->whereNull('deleted_at')->find($id);
        if (!$item) {
            return $this->apiError($this->resourceName . ' not found.', 404);
        }

        $validated = $this->validateFinanceRequest($request, $this->updateRules($id));
        try {
            $data = $this->handleImageUploads($request, $validated, $item);
        } catch (\Throwable $e) {
            throw ValidationException::withMessages([
                'image' => ['The uploaded file could not be processed as a valid JPG, PNG, or WebP image.'],
            ]);
        }
        if (isset($data['amount'])) {
            $data['amount'] = (string) $data['amount'];
        }

        $item->forceFill($data);
        $item->save();
        Cache::forget('home_page_data_v1');

        return $this->apiSuccess($item->fresh($this->with), $this->resourceName . ' updated successfully.');
    }
}
