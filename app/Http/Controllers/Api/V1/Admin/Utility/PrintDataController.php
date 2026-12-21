<?php

namespace App\Http\Controllers\Api\V1\Admin\Utility;

use App\Http\Controllers\Controller;
use App\Models\BankLoan;
use App\Models\Batchs;
use App\Models\Branch;
use App\Models\Certificate_icbd;
use App\Models\DividendWithdraw;
use App\Models\DocumentTemplate;
use App\Models\EmiInstallment;
use App\Models\Expanse;
use App\Models\ExpanseCategoris;
use App\Models\FeesTransections;
use App\Models\Income;
use App\Models\IncomeCategoris;
use App\Models\Invesments;
use App\Models\InvestmentWithdraw;
use App\Models\Setting;
use App\Models\Shareholder;
use App\Models\Students;
use App\Models\Teachers;
use App\Traits\ApiResponseTrait;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use SimpleSoftwareIO\QrCode\Facades\QrCode;

class PrintDataController extends Controller
{
    use ApiResponseTrait;

    private function getIdCardLetterhead(): array
    {
        $map = Setting::pluck('value', 'key')->all();
        return [
            'site_name' => ($map['site_name'] ?? '') ?: 'INNOVA Computers BD',
            'site_logo' => ($map['site_logo'] ?? '') ?: null,
            'site_phone' => ($map['site_phone'] ?? '') ?: '',
            'site_address' => ($map['site_address'] ?? '') ?: '',
            'email' => ($map['default_email_address'] ?? '') ?: '',
            'website' => 'https://innovacomputersbd.com',
        ];
    }

    private function computeInitials(string $name): string
    {
        $parts = preg_split('/\s+/', trim($name)) ?: [];
        $parts = array_values(array_filter($parts, fn ($p) => $p !== ''));
        if (count($parts) === 0) {
            return 'ST';
        }
        if (count($parts) === 1) {
            return strtoupper(mb_substr($parts[0], 0, 2));
        }
        return strtoupper(mb_substr($parts[0], 0, 1) . mb_substr($parts[count($parts) - 1], 0, 1));
    }

    private function resolveBloodLabel(mixed $code): string
    {
        $bloodGroups = [
            1 => 'A(+ve)', 2 => 'O(+ve)', 3 => 'B(+ve)', 4 => 'AB(+ve)',
            5 => 'A(-ve)', 6 => 'O(-ve)', 7 => 'B(-ve)', 8 => 'AB(-ve)',
        ];
        $bloodKey = (int) ($code ?? 0);
        return ($bloodKey > 0 && isset($bloodGroups[$bloodKey])) ? $bloodGroups[$bloodKey] : '-';
    }

    private function encodeImageFileAsDataUri(string $path): string
    {
        if (!$path || !is_file($path)) {
            return '';
        }
        $ext = strtolower((string) pathinfo($path, PATHINFO_EXTENSION));
        $mime = match ($ext) {
            'png' => 'image/png',
            'gif' => 'image/gif',
            'webp' => 'image/webp',
            default => 'image/jpeg',
        };
        return 'data:' . $mime . ';base64,' . base64_encode((string) file_get_contents($path));
    }

    private function buildStudentIdCardContext(Students $student, ?DocumentTemplate $tpl = null, ?array $setting = null): array
    {
        $setting = $setting ?? $this->getIdCardLetterhead();
        $blood = $this->resolveBloodLabel($student->bloodgroup);

        $hasAdmissionDate = !empty($student->admission_date) && (string) $student->admission_date !== '0000-00-00';
        $admissionDateStr = $hasAdmissionDate
            ? date('d-M-Y', strtotime((string) $student->admission_date))
            : '-';

        $durationMonths = (int) optional($student->StudentsCourses)->courseduration;
        $validityDate = '-';
        if ($tpl) {
            $validityDate = $tpl->computeValidity(
                $hasAdmissionDate ? (string) $student->admission_date : null,
                $durationMonths > 0 ? $durationMonths : null,
                $student->StudentsBatchs?->enddate ? (string) $student->StudentsBatchs->enddate : null,
                'd-M-Y'
            );
        } elseif ($hasAdmissionDate && $durationMonths > 0) {
            try {
                $validityDate = Carbon::parse((string) $student->admission_date)->addMonths($durationMonths)->format('d-M-Y');
            } catch (\Throwable $e) {
                $validityDate = '-';
            }
        } elseif (!empty($student->StudentsBatchs?->enddate) && (string) $student->StudentsBatchs->enddate !== '0000-00-00') {
            try {
                $validityDate = Carbon::parse((string) $student->StudentsBatchs->enddate)->format('d-M-Y');
            } catch (\Throwable $e) {
                $validityDate = '-';
            }
        }

        // Public verification URL (/std/{id} verified resolving HTTP 200)
        $verifyUrl = 'https://innovacomputersbd.com/std/' . $student->id;
        $qrSvgDataUri = '';
        try {
            $svg = (string) QrCode::format('svg')
                ->size(64)
                ->margin(0)
                ->generate($verifyUrl);
            $qrSvgDataUri = 'data:image/svg+xml;base64,' . base64_encode($svg);
        } catch (\Throwable $e) {
            $qrSvgDataUri = '';
        }

        $photoExists = !empty($student->getRawOriginal('image'))
            && \App\Services\StudentMediaService::resolveStudentPhotoPath((string) $student->getRawOriginal('image')) !== null;
        $signExists = is_file(public_path('backend/img/idcard/sign.png'));

        $vars = [
            'name' => (string) $student->sname,
            'course' => (string) (optional($student->StudentsCourses)->name ?: '-'),
            'batch' => (string) (optional($student->StudentsBatchs)->batchnum ?: '-'),
            'id_no' => (string) $student->id,
            'phone' => (string) ($setting['site_phone'] ?: ''),
            'blood_group' => $blood,
            'validity' => $validityDate,
            'signature_name' => $tpl?->signature_name ?: 'Sahab Uddin',
            'signature_title' => $tpl?->signature_title ?: 'Authorized Signature',
            'institute_name' => $setting['site_name'],
        ];

        $termsLines = $tpl ? $tpl->resolveTermsLines($vars) : [
            '1. This card is the property of ' . $setting['site_name'] . ' and must be returned upon request or course completion.',
            '2. This ID card is non-transferable and valid only for the named student.',
            '3. Keep this card safe. If found, please return it to the institute office below.',
        ];

        $logoOverrideUrl = ($tpl && !empty($tpl->logo_path) && is_file(public_path('storage/' . ltrim($tpl->logo_path, '/'))))
            ? url('storage/' . ltrim($tpl->logo_path, '/'))
            : null;
        $sigOverrideUrl = ($tpl && !empty($tpl->signature_image) && is_file(public_path('storage/' . ltrim($tpl->signature_image, '/'))))
            ? url('storage/' . ltrim($tpl->signature_image, '/'))
            : ($signExists ? url('backend/img/idcard/sign.png') : null);

        return [
            'blood_label' => $blood,
            'admission_date_formatted' => $admissionDateStr,
            'validity_date' => $validityDate,
            'initials' => $this->computeInitials((string) $student->sname),
            'photo_exists' => $photoExists,
            'verify_url' => $verifyUrl,
            'qr_svg_data_uri' => $qrSvgDataUri,
            'template' => [
                'id' => $tpl?->id,
                'name' => $tpl?->name ?: 'Default Student ID Card',
                'is_default' => (bool) ($tpl?->is_default ?? true),
                'title' => DocumentTemplate::interpolate($tpl?->title ?: 'Student Identity Card', $vars),
                'subtitle' => DocumentTemplate::interpolate($tpl?->subtitle ?: 'Terms & Conditions', $vars),
                'footer_note' => DocumentTemplate::interpolate($tpl?->footer_note ?: 'Helpline: {phone}', $vars),
                'terms_lines' => $termsLines,
                'accent_color' => $tpl?->accent_color ?: '#1e3a8a',
                'secondary_color' => $tpl?->secondary_color ?: '#0ea5e9',
                'logo_path' => $tpl?->logo_path ?: null,
                'logo_url' => $logoOverrideUrl,
                'signature_url' => $sigOverrideUrl,
                'signature_name' => $tpl?->signature_name ?: 'Sahab Uddin',
                'signature_title' => $tpl?->signature_title ?: 'Authorized Signature',
                'validity_mode' => $tpl?->validity_mode ?: DocumentTemplate::VALIDITY_COURSE_DURATION,
            ],
            'assets' => [
                'sign_img' => $sigOverrideUrl,
            ],
        ];
    }

    public function studentIdCard(Request $request, int|string $id): JsonResponse
    {
        $student = Students::with(['StudentsCourses', 'StudentsBatchs'])->whereNull('deleted_at')->find($id);
        if (!$student) {
            return $this->apiError('Student not found.', 404);
        }

        $templateId = $request->filled('template_id') ? (int) $request->get('template_id') : null;
        $tpl = DocumentTemplate::resolveForType(DocumentTemplate::TYPE_STUDENT_ID_CARD, $templateId);
        $setting = $this->getIdCardLetterhead();
        $ctx = $this->buildStudentIdCardContext($student, $tpl, $setting);

        return $this->apiSuccess(array_merge([
            'student' => $student,
            'setting' => $setting,
            'available_templates' => DocumentTemplate::activeOptionsForType(DocumentTemplate::TYPE_STUDENT_ID_CARD),
        ], $ctx), 'Student ID card data fetched.');
    }

    public function batchIdCards(Request $request, int|string $id): JsonResponse
    {
        $batch = Batchs::whereNull('deleted_at')->find($id);
        if (!$batch) {
            return $this->apiError('Batch not found.', 404);
        }

        $templateId = $request->filled('template_id') ? (int) $request->get('template_id') : null;
        $tpl = DocumentTemplate::resolveForType(DocumentTemplate::TYPE_STUDENT_ID_CARD, $templateId);

        $students = Students::with(['StudentsCourses', 'StudentsBatchs'])
            ->whereNull('deleted_at')
            ->where('batch_id', $batch->id)
            ->orderBy('id')
            ->get();

        $setting = $this->getIdCardLetterhead();
        $cards = $students->map(function (Students $stu) use ($setting, $tpl) {
            return array_merge([
                'student' => $stu,
                'setting' => $setting,
            ], $this->buildStudentIdCardContext($stu, $tpl, $setting));
        })->values();

        return $this->apiSuccess([
            'batch' => [
                'id' => $batch->id,
                'batchnum' => $batch->batchnum,
                'startdate' => $batch->startdate,
                'enddate' => $batch->enddate,
                'course_name' => optional($students->first()?->StudentsCourses)->name,
            ],
            'setting' => $setting,
            'template' => $tpl ? [
                'id' => $tpl->id,
                'name' => $tpl->name,
                'is_default' => (bool) $tpl->is_default,
                'accent_color' => $tpl->accent_color ?: '#1e3a8a',
                'secondary_color' => $tpl->secondary_color ?: '#0ea5e9',
            ] : null,
            'available_templates' => DocumentTemplate::activeOptionsForType(DocumentTemplate::TYPE_STUDENT_ID_CARD),
            'total' => $cards->count(),
            'cards' => $cards,
        ], 'Batch ID cards fetched.');
    }

    public function studentIdCardDownload(Request $request, int|string $id): Response|JsonResponse
    {
        $student = Students::with(['StudentsCourses', 'StudentsBatchs'])->whereNull('deleted_at')->find($id);
        if (!$student) {
            return $this->apiError('Student not found.', 404);
        }

        $templateId = $request->filled('template_id') ? (int) $request->get('template_id') : null;
        $tpl = DocumentTemplate::resolveForType(DocumentTemplate::TYPE_STUDENT_ID_CARD, $templateId);
        $setting = $this->getIdCardLetterhead();
        $ctx = $this->buildStudentIdCardContext($student, $tpl, $setting);
        $tplData = $ctx['template'];

        $studentPhotoAbs = $ctx['photo_exists']
            ? \App\Services\StudentMediaService::resolveStudentPhotoPath((string) $student->getRawOriginal('image'))
            : null;
        $studentImg = $studentPhotoAbs ? $this->encodeImageFileAsDataUri($studentPhotoAbs) : '';

        $logoFile = !empty($tpl?->logo_path)
            ? public_path('storage/' . ltrim((string) $tpl->logo_path, '/'))
            : (!empty($setting['site_logo']) ? public_path('storage/' . ltrim((string) $setting['site_logo'], '/')) : '');
        $logoImg = $logoFile ? $this->encodeImageFileAsDataUri($logoFile) : '';

        $signFile = !empty($tpl?->signature_image)
            ? public_path('storage/' . ltrim((string) $tpl->signature_image, '/'))
            : public_path('backend/img/idcard/sign.png');
        $signImg = $this->encodeImageFileAsDataUri($signFile);

        $accent = e($tplData['accent_color'] ?: '#1e3a8a');
        $secondary = e($tplData['secondary_color'] ?: '#0ea5e9');
        $cardTag = e($tplData['title'] ?: 'Student Identity Card');
        $termsHeading = e($tplData['subtitle'] ?: 'Terms & Conditions');
        $sigLabel = e($tplData['signature_title'] ?: 'Authorized Signature');
        $siteName = e($setting['site_name']);
        $sitePhone = e($setting['site_phone'] ?: 'N/A');
        $siteAddress = e($setting['site_address'] ?: '');
        $siteEmail = e($setting['email'] ?: '');
        $sname = e((string) $student->sname);
        $initials = e($ctx['initials']);
        $cname = e((string) (optional($student->StudentsCourses)->name ?: '-'));
        $batchNum = e((string) (optional($student->StudentsBatchs)->batchnum ?: '-'));
        $durationVal = optional($student->StudentsCourses)->courseduration;
        $duration = $durationVal ? e($durationVal . ' Months') : '-';
        $blood = e($ctx['blood_label']);
        $enrollDate = e($ctx['admission_date_formatted']);
        $validity = e($ctx['validity_date']);
        $qrSvg = $ctx['qr_svg_data_uri'];

        $logoHtml = $logoImg
            ? '<img src="' . $logoImg . '" alt="Logo" style="height:24px;max-width:95px;background:#fff;padding:2px 5px;border-radius:3px;">'
            : '';

        $studentPhotoHtml = $studentImg
            ? '<img src="' . $studentImg . '" alt="Student" style="width:76px;height:76px;border-radius:50%;object-fit:cover;border:3px solid ' . $secondary . ';">'
            : '<div style="width:76px;height:76px;border-radius:50%;background:#e0f2fe;color:' . $accent . ';border:3px solid ' . $secondary . ';text-align:center;line-height:70px;font-size:22px;font-weight:bold;margin:0 auto;">' . $initials . '</div>';

        $signHtml = $signImg
            ? '<img src="' . $signImg . '" alt="Sign" style="height:20px;display:block;margin:0 auto 2px auto;">'
            : '<div style="height:18px;"></div>';

        $qrHtml = $qrSvg
            ? '<img src="' . $qrSvg . '" alt="QR" style="width:54px;height:54px;border:1px solid #cbd5e1;padding:2px;background:#fff;">'
            : '<div style="font-size:8px;color:#334155;">ID #' . $student->id . '<br>innovacomputersbd.com</div>';

        $termsHtml = '';
        foreach ($tplData['terms_lines'] as $line) {
            $termsHtml .= '<p>' . e($line) . '</p>';
        }

        $html = <<<HTML
<!DOCTYPE html>
<html>
<head>
<meta http-equiv="Content-Type" content="text/html; charset=utf-8"/>
<style>
  body { font-family: DejaVu Sans, sans-serif; margin: 20px; background: #fff; color: #0f172a; }
  table.sheet { border-collapse: separate; border-spacing: 22px 0; margin: 0 auto; }
  .card {
    width: 245px;
    height: 392px;
    border: 1.5px solid #cbd5e1;
    border-radius: 10px;
    overflow: hidden;
    position: relative;
    background: #ffffff;
  }
  .front-header {
    background: {$accent};
    color: #ffffff;
    text-align: center;
    padding: 10px 8px 14px 8px;
    border-bottom: 4px solid {$secondary};
  }
  .front-header .inst-name { font-size: 11px; font-weight: bold; margin: 4px 0 0 0; letter-spacing: 0.3px; }
  .front-header .card-tag { font-size: 7.5px; text-transform: uppercase; letter-spacing: 1px; color: #e0f2fe; margin: 2px 0 0 0; }
  .photo-wrap { text-align: center; margin-top: 10px; }
  .name-block { text-align: center; padding: 6px 10px 4px 10px; }
  .sname { font-size: 12.5px; font-weight: bold; color: #0f172a; margin: 0; }
  .cname { font-size: 8.5px; font-weight: bold; color: {$accent}; margin: 2px 0 0 0; }
  .info-table { width: 215px; margin: 6px auto 0 auto; border-collapse: collapse; }
  .info-table td { font-size: 8px; padding: 2px 2px; border-bottom: 1px solid #f1f5f9; }
  .info-table td.lbl { width: 72px; color: #475569; font-weight: bold; text-transform: uppercase; }
  .info-table td.val { color: #0f172a; font-weight: bold; }
  .sig-box { position: absolute; bottom: 26px; left: 0; right: 0; text-align: center; }
  .sig-line { font-size: 7.5px; font-weight: bold; color: #334155; border-top: 1px solid #334155; width: 110px; margin: 0 auto; padding-top: 2px; }
  .card-footer {
    position: absolute; bottom: 0; left: 0; right: 0;
    background: {$accent}; color: #ffffff;
    font-size: 7.5px; font-weight: bold; text-align: center; padding: 5px 6px;
  }
  .back-header {
    background: #0f172a; color: #ffffff; text-align: center; padding: 10px 8px;
    border-bottom: 4px solid {$secondary};
  }
  .validity-pill {
    display: inline-block; background: {$secondary}; color: #fff;
    font-size: 8.5px; font-weight: bold; padding: 3px 10px; border-radius: 10px;
    text-transform: uppercase;
  }
  .terms-box { padding: 10px 14px 6px 14px; }
  .terms-title { font-size: 9px; font-weight: bold; color: {$accent}; text-align: center; margin: 0 0 5px 0; text-transform: uppercase; }
  .terms-box p { font-size: 6.5px; line-height: 9px; color: #334155; margin: 0 0 4px 0; text-align: justify; }
  .contact-box {
    margin: 4px 12px; padding: 7px 9px; background: #f8fafc;
    border: 1px solid #e2e8f0; border-radius: 6px; font-size: 7.2px; line-height: 10.5px; color: #1e293b;
  }
  .contact-box .ctitle { font-weight: bold; color: {$accent}; font-size: 8px; margin-bottom: 2px; }
  .qr-wrap { text-align: center; margin-top: 6px; }
  .qr-cap { font-size: 6.5px; color: #64748b; margin-top: 2px; }
</style>
</head>
<body>
<table class="sheet">
  <tr>
    <td>
      <div class="card">
        <div class="front-header">
          {$logoHtml}
          <div class="inst-name">{$siteName}</div>
          <div class="card-tag">{$cardTag}</div>
        </div>
        <div class="photo-wrap">{$studentPhotoHtml}</div>
        <div class="name-block">
          <div class="sname">{$sname}</div>
          <div class="cname">{$cname}</div>
        </div>
        <table class="info-table">
          <tr><td class="lbl">ID No.</td><td class="val">: {$student->id}</td></tr>
          <tr><td class="lbl">Batch</td><td class="val">: {$batchNum}</td></tr>
          <tr><td class="lbl">Duration</td><td class="val">: {$duration}</td></tr>
          <tr><td class="lbl">Blood Group</td><td class="val">: {$blood}</td></tr>
          <tr><td class="lbl">Enroll Date</td><td class="val">: {$enrollDate}</td></tr>
          <tr><td class="lbl">Valid Thru</td><td class="val">: {$validity}</td></tr>
        </table>
        <div class="sig-box">
          {$signHtml}
          <div class="sig-line">{$sigLabel}</div>
        </div>
        <div class="card-footer">www.innovacomputersbd.com</div>
      </div>
    </td>
    <td>
      <div class="card">
        <div class="back-header">
          <span class="validity-pill">Valid Until: {$validity}</span>
        </div>
        <div class="terms-box">
          <div class="terms-title">{$termsHeading}</div>
          {$termsHtml}
        </div>
        <div class="contact-box">
          <div class="ctitle">{$siteName}</div>
          <div><strong>Address:</strong> {$siteAddress}</div>
          <div><strong>Phone:</strong> {$sitePhone}</div>
          <div><strong>Email:</strong> {$siteEmail}</div>
        </div>
        <div class="qr-wrap">
          {$qrHtml}
          <div class="qr-cap">Scan to verify • ID #{$student->id}</div>
        </div>
        <div class="card-footer">Helpline: {$sitePhone}</div>
      </div>
    </td>
  </tr>
</table>
</body>
</html>
HTML;

        $pdf = Pdf::loadHTML($html)
            ->setPaper('a4', 'portrait')
            ->setOptions([
                'isHtml5ParserEnabled' => true,
                'isRemoteEnabled' => true,
                'dpi' => 100,
            ]);

        return response($pdf->output(), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="idCard-' . $student->id . '.pdf"',
        ]);
    }

    public function approveStudentDocuments(Request $request, int|string $id): JsonResponse
    {
        $student = Students::whereNull('deleted_at')->find($id);
        if (!$student) {
            return $this->apiError('Student not found.', 404);
        }

        if ($request->has('id_card_approved')) {
            $student->id_card_approved = (bool) $request->boolean('id_card_approved');
        }
        if ($request->has('certificate_approved')) {
            $student->certificate_approved = (bool) $request->boolean('certificate_approved');
        }
        $student->save();

        return $this->apiSuccess([
            'student_id' => $student->id,
            'id_card_approved' => (bool) $student->id_card_approved,
            'certificate_approved' => (bool) $student->certificate_approved,
        ], 'Student document approval status updated.');
    }

    public function toggleBatchClassCompletion(Request $request): JsonResponse
    {
        $batchId = (int) $request->input('batch_id');
        $courseId = (int) $request->input('course_id');
        $trainingClassId = (int) $request->input('training_class_id');
        $isCompleted = (bool) $request->boolean('is_completed');

        if ($batchId <= 0 || $courseId <= 0 || $trainingClassId <= 0) {
            return $this->apiError('batch_id, course_id, and training_class_id are required.', 422);
        }

        \Illuminate\Support\Facades\DB::table('batch_class_completions')->updateOrInsert(
            ['batch_id' => $batchId, 'training_class_id' => $trainingClassId],
            [
                'course_id' => $courseId,
                'is_completed' => $isCompleted ? 1 : 0,
                'completed_date' => $isCompleted ? ($request->input('completed_date') ?: date('Y-m-d')) : null,
                'remarks' => $request->input('remarks'),
                'updated_at' => now(),
                'created_at' => now(),
            ]
        );

        return $this->apiSuccess([
            'batch_id' => $batchId,
            'training_class_id' => $trainingClassId,
            'is_completed' => $isCompleted,
        ], 'Batch class completion updated.');
    }

    private function buildStaffIdCardContext(Teachers $staff, ?DocumentTemplate $tpl = null, ?array $setting = null): array
    {
        $setting = $setting ?? $this->getIdCardLetterhead();
        $blood = $this->resolveBloodLabel($staff->bloodgroup);

        $hasJoinDate = !empty($staff->joiningdate) && (string) $staff->joiningdate !== '0000-00-00';
        $joiningDateStr = $hasJoinDate
            ? strtoupper(Carbon::parse((string) $staff->joiningdate)->format('d-M-Y'))
            : '-';

        $validityDate = $tpl
            ? $tpl->computeValidity($hasJoinDate ? (string) $staff->joiningdate : null, null, null, 'd/m/Y')
            : Carbon::now()->addMonths(12)->format('d/m/Y');

        $empCode = $staff->stuffid ?: ('ICBDEP-' . $staff->id);
        $verifyUrl = 'https://innovacomputersbd.com/emp/' . $empCode;
        $qrSvgDataUri = '';
        try {
            $svg = (string) QrCode::format('svg')
                ->size(64)
                ->margin(0)
                ->generate($verifyUrl);
            $qrSvgDataUri = 'data:image/svg+xml;base64,' . base64_encode($svg);
        } catch (\Throwable $e) {
            $qrSvgDataUri = '';
        }

        $photoExists = !empty($staff->image) && is_file(public_path('storage/' . ltrim((string) $staff->image, '/')));
        $signExists = is_file(public_path('backend/img/idcard/sign.png'));

        $vars = [
            'name' => (string) $staff->name,
            'designation' => (string) ($staff->designation ?: 'Staff'),
            'department' => (string) ($staff->department ?: ''),
            'id_no' => $empCode,
            'joining_date' => $joiningDateStr,
            'phone' => (string) ($staff->phone ?: ''),
            'blood_group' => $blood,
            'validity' => $validityDate,
            'signature_name' => $tpl?->signature_name ?: 'Sahab Uddin',
            'signature_title' => $tpl?->signature_title ?: 'Authorised Signature',
            'institute_name' => $setting['site_name'],
        ];

        $termsLines = $tpl ? $tpl->resolveTermsLines($vars) : [
            'Ownership: This ID Card is the property of ' . $setting['site_name'] . ' and must be returned upon leaving the company.',
            'Personal Use Only: The ID Card is non-transferable and should only be used by you.',
            'Card Care: Keep your ID Card secure; avoid bending, defacing, or exposing it to heat.',
            'Reporting Issues: Report lost, stolen, or damaged cards to administration immediately.',
            'Policy Updates: ' . $setting['site_name'] . ' may update these terms as needed.',
        ];

        $logoOverrideUrl = ($tpl && !empty($tpl->logo_path) && is_file(public_path('storage/' . ltrim($tpl->logo_path, '/'))))
            ? url('storage/' . ltrim($tpl->logo_path, '/'))
            : null;
        $sigOverrideUrl = ($tpl && !empty($tpl->signature_image) && is_file(public_path('storage/' . ltrim($tpl->signature_image, '/'))))
            ? url('storage/' . ltrim($tpl->signature_image, '/'))
            : ($signExists ? url('backend/img/idcard/sign.png') : null);

        return [
            'emp_code' => $empCode,
            'blood_label' => $blood,
            'joining_date_formatted' => $joiningDateStr,
            'validity_date' => $validityDate,
            'initials' => $this->computeInitials((string) $staff->name),
            'photo_exists' => $photoExists,
            'verify_url' => $verifyUrl,
            'qr_svg_data_uri' => $qrSvgDataUri,
            'template' => [
                'id' => $tpl?->id,
                'name' => $tpl?->name ?: 'Default Staff ID Card',
                'is_default' => (bool) ($tpl?->is_default ?? true),
                'title' => DocumentTemplate::interpolate($tpl?->title ?: 'Staff Identity Card', $vars),
                'subtitle' => DocumentTemplate::interpolate($tpl?->subtitle ?: 'TERMS & CONDITIONS', $vars),
                'footer_note' => DocumentTemplate::interpolate($tpl?->footer_note ?: 'Emergency Call', $vars),
                'terms_lines' => $termsLines,
                'accent_color' => $tpl?->accent_color ?: '#4262AC',
                'secondary_color' => $tpl?->secondary_color ?: '#F15F59',
                'logo_path' => $tpl?->logo_path ?: null,
                'logo_url' => $logoOverrideUrl,
                'signature_url' => $sigOverrideUrl,
                'signature_name' => $tpl?->signature_name ?: 'Sahab Uddin',
                'signature_title' => $tpl?->signature_title ?: 'Authorised Signature',
                'validity_mode' => $tpl?->validity_mode ?: DocumentTemplate::VALIDITY_MONTHS,
            ],
            'assets' => [
                'sign_img' => $sigOverrideUrl,
            ],
        ];
    }

    public function staffIdCard(Request $request, int|string $id): JsonResponse
    {
        $staff = Teachers::whereNull('deleted_at')->find($id);
        if (!$staff) {
            return $this->apiError('Staff member not found.', 404);
        }

        $templateId = $request->filled('template_id') ? (int) $request->get('template_id') : null;
        $tpl = DocumentTemplate::resolveForType(DocumentTemplate::TYPE_STAFF_ID_CARD, $templateId);
        $setting = $this->getIdCardLetterhead();
        $ctx = $this->buildStaffIdCardContext($staff, $tpl, $setting);

        return $this->apiSuccess(array_merge([
            'staff' => $staff,
            'setting' => $setting,
            'available_templates' => DocumentTemplate::activeOptionsForType(DocumentTemplate::TYPE_STAFF_ID_CARD),
        ], $ctx), 'Staff ID card data fetched.');
    }

    public function staffIdCardDownload(Request $request, int|string $id): Response|JsonResponse
    {
        $staff = Teachers::whereNull('deleted_at')->find($id);
        if (!$staff) {
            return $this->apiError('Staff member not found.', 404);
        }

        $templateId = $request->filled('template_id') ? (int) $request->get('template_id') : null;
        $tpl = DocumentTemplate::resolveForType(DocumentTemplate::TYPE_STAFF_ID_CARD, $templateId);
        $setting = $this->getIdCardLetterhead();
        $ctx = $this->buildStaffIdCardContext($staff, $tpl, $setting);
        $tplData = $ctx['template'];

        $staffImg = $ctx['photo_exists']
            ? $this->encodeImageFileAsDataUri(public_path('storage/' . ltrim((string) $staff->image, '/')))
            : '';

        $logoFile = !empty($tpl?->logo_path)
            ? public_path('storage/' . ltrim((string) $tpl->logo_path, '/'))
            : (!empty($setting['site_logo']) ? public_path('storage/' . ltrim((string) $setting['site_logo'], '/')) : '');
        $logoImg = $logoFile ? $this->encodeImageFileAsDataUri($logoFile) : '';

        $signFile = !empty($tpl?->signature_image)
            ? public_path('storage/' . ltrim((string) $tpl->signature_image, '/'))
            : public_path('backend/img/idcard/sign.png');
        $signImg = $this->encodeImageFileAsDataUri($signFile);

        $accent = e($tplData['accent_color'] ?: '#4262AC');
        $secondary = e($tplData['secondary_color'] ?: '#F15F59');
        $siteName = e($setting['site_name']);
        $sitePhone = e($setting['site_phone'] ?: '+880 1844 463 963');
        $websiteLabel = e(preg_replace('/^https?:\/\//i', '', (string) ($setting['website'] ?: 'innovacomputersbd.com')));
        $staffName = e((string) $staff->name);
        $designation = e(strtoupper((string) ($staff->designation ?: 'STAFF')));
        $empCode = e($ctx['emp_code']);
        $joiningDate = e($ctx['joining_date_formatted']);
        $phone = e((string) ($staff->phone ?: '-'));
        $blood = e($ctx['blood_label']);
        $validity = e($ctx['validity_date']);
        $initials = e($ctx['initials']);
        $termsHeading = e($tplData['subtitle'] ?: 'TERMS & CONDITIONS');
        $sigLabel = e($tplData['signature_title'] ?: 'Authorised Signature');
        $footerNote = e($tplData['footer_note'] ?: 'Emergency Call');
        $qrSvg = $ctx['qr_svg_data_uri'];

        $logoHtml = $logoImg
            ? '<img src="' . $logoImg . '" alt="Logo" style="height:20px;max-width:95px;background:#fff;padding:2px 5px;border-radius:3px;">'
            : '<span style="font-size:10px;font-weight:bold;color:#fff;">' . $siteName . '</span>';

        $photoHtml = $staffImg
            ? '<img src="' . $staffImg . '" alt="Staff" style="width:78px;height:78px;border-radius:50%;object-fit:cover;border:3px solid ' . $accent . ';">'
            : '<div style="width:78px;height:78px;border-radius:50%;background:#e2e8f0;color:' . $accent . ';border:3px solid ' . $accent . ';text-align:center;line-height:72px;font-size:22px;font-weight:bold;margin:0 auto;">' . $initials . '</div>';

        $qrHtml = $qrSvg
            ? '<img src="' . $qrSvg . '" alt="QR" style="width:48px;height:48px;border:1px solid #cbd5e1;padding:2px;background:#fff;">'
            : '<div style="font-size:8px;color:#334155;">' . $empCode . '</div>';

        $signHtml = $signImg
            ? '<img src="' . $signImg . '" alt="Sign" style="height:22px;display:block;margin:0 auto 2px auto;">'
            : '<div style="height:20px;"></div>';

        $termsRowsHtml = '';
        foreach ($tplData['terms_lines'] as $idx => $line) {
            $badgeBg = ($idx % 2 === 0) ? $accent : $secondary;
            $num = $idx + 1;
            $termsRowsHtml .= '<tr>'
                . '<td style="width:18px;vertical-align:top;padding:2px 4px 3px 0;"><span style="display:inline-block;width:14px;height:14px;line-height:14px;border-radius:7px;background:' . $badgeBg . ';color:#fff;font-size:8px;font-weight:bold;text-align:center;">' . $num . '</span></td>'
                . '<td style="font-size:6.8px;line-height:9.5px;color:#1e293b;padding:2px 0 3px 0;text-align:justify;">' . e($line) . '</td>'
                . '</tr>';
        }

        $html = <<<HTML
<!DOCTYPE html>
<html>
<head>
<meta http-equiv="Content-Type" content="text/html; charset=utf-8"/>
<style>
  body { font-family: DejaVu Sans, sans-serif; margin: 20px; background: #fff; color: #0f172a; }
  table.sheet { border-collapse: separate; border-spacing: 22px 0; margin: 0 auto; }
  .card {
    width: 248px;
    height: 404px;
    border: 1.5px solid #cbd5e1;
    border-radius: 10px;
    overflow: hidden;
    position: relative;
    background: #ffffff;
  }
  .front-top {
    background: {$accent};
    padding: 9px 10px;
    text-align: center;
    border-bottom: 4px solid {$secondary};
  }
  .photo-wrap { text-align: center; margin-top: 12px; }
  .name-block { text-align: center; padding: 8px 12px 4px 12px; }
  .sname { font-size: 13.5px; font-weight: bold; color: {$accent}; margin: 0; }
  .desig { font-size: 8.5px; font-weight: bold; color: #1a1a1a; margin: 3px 0 6px 0; letter-spacing: 0.4px; }
  .divider { width: 64px; height: 2px; background: {$secondary}; margin: 0 auto; }
  .info-table { width: 214px; margin: 10px auto 0 auto; border-collapse: collapse; }
  .info-table td { font-size: 8px; padding: 2.5px 2px; font-weight: bold; text-transform: uppercase; }
  .info-table td.lbl { width: 82px; color: {$accent}; }
  .info-table td.val { color: #0f172a; }
  .qr-wrap { text-align: center; margin-top: 10px; }
  .front-footer {
    position: absolute; bottom: 0; left: 0; right: 0;
    background: {$accent}; color: #ffffff;
    font-size: 7.5px; font-weight: bold; text-align: center; padding: 6px;
    border-top: 3px solid {$secondary};
  }
  .back-top {
    background: {$accent}; color: #ffffff;
    text-align: center; padding: 10px 8px;
    font-size: 9.5px; font-weight: bold; letter-spacing: 0.8px; text-transform: uppercase;
    border-bottom: 4px solid {$secondary};
  }
  .terms-wrap { padding: 10px 12px 4px 12px; }
  .terms-table { width: 100%; border-collapse: collapse; }
  .validity-box { text-align: center; margin-top: 8px; font-size: 9.5px; font-weight: bold; text-transform: uppercase; color: #0f172a; }
  .validity-lbl { color: {$secondary}; }
  .sig-box { position: absolute; bottom: 38px; left: 0; right: 0; text-align: center; }
  .sig-line { font-size: 8px; font-weight: bold; color: #334155; border-top: 1px solid #334155; width: 120px; margin: 2px auto 0 auto; padding-top: 2px; }
  .back-footer {
    position: absolute; bottom: 0; left: 0; right: 0;
    background: {$accent}; color: #ffffff;
    font-size: 7px; font-weight: bold; text-align: center; padding: 6px 8px;
    border-top: 3px solid {$secondary};
  }
</style>
</head>
<body>
<table class="sheet">
  <tr>
    <td>
      <div class="card">
        <div class="front-top">{$logoHtml}</div>
        <div class="photo-wrap">{$photoHtml}</div>
        <div class="name-block">
          <div class="sname">{$staffName}</div>
          <div class="desig">{$designation}</div>
          <div class="divider"></div>
        </div>
        <table class="info-table">
          <tr><td class="lbl">ID NO.</td><td class="val">: {$empCode}</td></tr>
          <tr><td class="lbl">JOINING DATE</td><td class="val">: {$joiningDate}</td></tr>
          <tr><td class="lbl">PHONE</td><td class="val">: {$phone}</td></tr>
          <tr><td class="lbl">BLOOD GROUP</td><td class="val">: {$blood}</td></tr>
        </table>
        <div class="qr-wrap">{$qrHtml}</div>
        <div class="front-footer">{$websiteLabel}</div>
      </div>
    </td>
    <td>
      <div class="card">
        <div class="back-top">{$termsHeading}</div>
        <div class="terms-wrap">
          <table class="terms-table">{$termsRowsHtml}</table>
        </div>
        <div class="validity-box"><span class="validity-lbl">VALIDITY</span> : {$validity}</div>
        <div class="sig-box">
          {$signHtml}
          <div class="sig-line">{$sigLabel}</div>
        </div>
        <div class="back-footer">{$footerNote}: {$sitePhone}</div>
      </div>
    </td>
  </tr>
</table>
</body>
</html>
HTML;

        $pdf = Pdf::loadHTML($html)
            ->setPaper('a4', 'portrait')
            ->setOptions([
                'isHtml5ParserEnabled' => true,
                'isRemoteEnabled' => true,
                'dpi' => 100,
            ]);

        return response($pdf->output(), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="staff-idCard-' . $staff->id . '.pdf"',
        ]);
    }

    public function staffCertificate(Request $request, int|string $id): JsonResponse
    {
        $staff = Teachers::whereNull('deleted_at')->find($id);
        if (!$staff) {
            return $this->apiError('Staff member not found.', 404);
        }

        $templateId = $request->filled('template_id') ? (int) $request->get('template_id') : null;
        $tpl = DocumentTemplate::resolveForType(DocumentTemplate::TYPE_STAFF_CERTIFICATE, $templateId);
        $setting = $this->getIdCardLetterhead();

        $empCode = $staff->stuffid ?: ('ICBDEP-' . $staff->id);
        $certNo = 'ICBD-STF-' . str_pad((string) $staff->id, 4, '0', STR_PAD_LEFT);
        $hasJoin = !empty($staff->joiningdate) && (string) $staff->joiningdate !== '0000-00-00';
        $joiningStr = $hasJoin ? Carbon::parse((string) $staff->joiningdate)->format('d-M-Y') : '-';
        $issueDateIso = trim((string) $request->get('issue_date', '')) ?: Carbon::now()->format('Y-m-d');
        $blood = $this->resolveBloodLabel($staff->bloodgroup);
        $validity = $tpl ? $tpl->computeValidity(null, null, null, 'Y-m-d') : Carbon::now()->addYear()->format('Y-m-d');

        $verifyUrl = 'https://innovacomputersbd.com/emp/' . $empCode;
        $qrSvgDataUri = '';
        try {
            $svg = (string) QrCode::format('svg')->size(150)->margin(0)->generate($verifyUrl);
            $qrSvgDataUri = 'data:image/svg+xml;base64,' . base64_encode($svg);
        } catch (\Throwable $e) {
            $qrSvgDataUri = '';
        }

        $vars = [
            'name' => (string) $staff->name,
            'designation' => (string) ($staff->designation ?: 'Staff Member'),
            'department' => (string) ($staff->department ?: 'Administration'),
            'id_no' => $empCode,
            'joining_date' => $joiningStr,
            'issue_date' => $issueDateIso,
            'certificate_no' => $certNo,
            'phone' => (string) ($staff->phone ?: ''),
            'blood_group' => $blood,
            'validity' => $validity,
            'signature_name' => $tpl?->signature_name ?: 'Sahab Uddin',
            'signature_title' => $tpl?->signature_title ?: 'Executive Director',
            'institute_name' => $setting['site_name'],
        ];

        $rawTitle = DocumentTemplate::interpolate($tpl?->title ?: "CERTIFICATE OF APPRECIATION\n& SERVICE", $vars);
        $titleParts = preg_split('/\r\n|\r|\n/', $rawTitle) ?: [$rawTitle];
        $titleLine1 = trim($titleParts[0] ?? 'CERTIFICATE OF APPRECIATION');
        $titleLine2 = trim(implode(' ', array_slice($titleParts, 1)));

        $bgPath = 'backend/img/certificate/certificate-background-two.png';
        $defaultLogoPath = 'backend/img/certificate/icbd_new_logos.png';
        $logoUrl = ($tpl && !empty($tpl->logo_path) && is_file(public_path('storage/' . ltrim($tpl->logo_path, '/'))))
            ? url('storage/' . ltrim($tpl->logo_path, '/'))
            : (is_file(public_path($defaultLogoPath)) ? url($defaultLogoPath) : null);
        $sigImgUrl = ($tpl && !empty($tpl->signature_image) && is_file(public_path('storage/' . ltrim($tpl->signature_image, '/'))))
            ? url('storage/' . ltrim($tpl->signature_image, '/'))
            : null;

        return $this->apiSuccess([
            'staff' => $staff,
            'certificate_no' => $certNo,
            'issue_date_iso' => $issueDateIso,
            'joining_date_formatted' => $joiningStr,
            'setting' => $setting,
            'template' => [
                'id' => $tpl?->id,
                'name' => $tpl?->name ?: 'Default Staff Certificate',
                'is_default' => (bool) ($tpl?->is_default ?? true),
                'title' => $rawTitle,
                'title_line_1' => $titleLine1,
                'title_line_2' => $titleLine2,
                'subtitle' => DocumentTemplate::interpolate($tpl?->subtitle ?: 'This is to proudly certify that', $vars),
                'body' => DocumentTemplate::interpolate(
                    $tpl?->body ?: 'has served diligently as {designation} (Employee ID: {id_no}) at {institute_name} since {joining_date}.',
                    $vars
                ),
                'hours_line' => DocumentTemplate::interpolate(
                    $tpl?->hours_line ?: 'EMPLOYEE ID: {id_no} | DESIGNATION: {designation} | JOINED: {joining_date}',
                    $vars
                ),
                'footer_note' => DocumentTemplate::interpolate($tpl?->footer_note ?: 'We wish you continued success in all future endeavors.', $vars),
                'accent_color' => $tpl?->accent_color ?: '#1e3a8a',
                'secondary_color' => $tpl?->secondary_color ?: '#0ea5e9',
                'background_style' => $tpl?->background_style ?: 'innova_live',
                'director_name' => $vars['signature_name'],
                'director_title' => $vars['signature_title'],
                'signature_url' => $sigImgUrl,
            ],
            'available_templates' => DocumentTemplate::activeOptionsForType(DocumentTemplate::TYPE_STAFF_CERTIFICATE),
            'assets' => [
                'background_img' => is_file(public_path($bgPath)) ? url($bgPath) : null,
                'logo_img' => $logoUrl,
            ],
            'verify_url' => $verifyUrl,
            'qr_svg_data_uri' => $qrSvgDataUri,
        ], 'Staff certificate data fetched.');
    }

    private function englishIntegerWords(int $num): string
    {
        if ($num === 0) {
            return 'Zero';
        }
        $ones = [
            '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
            'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen',
        ];
        $tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

        $convertHundreds = function (int $n) use ($ones, $tens): string {
            $out = [];
            if ($n >= 100) {
                $out[] = $ones[intdiv($n, 100)] . ' Hundred';
                $n %= 100;
            }
            if ($n >= 20) {
                $t = $tens[intdiv($n, 10)];
                $o = $n % 10;
                $out[] = $o > 0 ? ($t . ' ' . $ones[$o]) : $t;
            } elseif ($n > 0) {
                $out[] = $ones[$n];
            }
            return implode(' ', $out);
        };

        $parts = [];
        $scales = [
            [10000000, 'Crore'],
            [100000, 'Lakh'],
            [1000, 'Thousand'],
        ];
        foreach ($scales as [$divisor, $label]) {
            if ($num >= $divisor) {
                $q = intdiv($num, $divisor);
                $num %= $divisor;
                $parts[] = ($q >= 100 ? $this->englishIntegerWords($q) : $convertHundreds($q)) . ' ' . $label;
            }
        }
        if ($num > 0) {
            $parts[] = $convertHundreds($num);
        }
        return trim(implode(' ', $parts));
    }

    private function englishMoneyWords(float $amount): string
    {
        $amount = max(0.0, round($amount, 2));
        $taka = (int) floor($amount);
        $paisa = (int) round(($amount - $taka) * 100);
        if ($paisa === 100) {
            $taka++;
            $paisa = 0;
        }
        $words = $this->englishIntegerWords($taka) . ' Taka';
        if ($paisa > 0) {
            $words .= ' and ' . $this->englishIntegerWords($paisa) . ' Paisa';
        }
        return $words . ' Only';
    }

    private function buildStudentFeeContext(int|string $studentId): ?array
    {
        $student = Students::with(['StudentsCourses', 'StudentsBatchs'])->whereNull('deleted_at')->find($studentId);
        if (!$student) {
            return null;
        }

        // P11 Phase C + P18: per-enrollment fee payable drives payslip (campaign/coupon exact taka aware)
        $enrollRows = \App\Models\StudentEnrollment::with(['campaign:id,name,discount_type,discount_value', 'coupon:id,code,discount_type,discount_value'])
            ->where('student_id', $student->id)
            ->whereNull('deleted_at')
            ->whereIn('status', ['active', 'completed'])
            ->get();

        $discountLines = [];
        $campaignDiscountTotal = 0.0;
        $couponDiscountTotal = 0.0;
        $manualDiscountTotal = 0.0;

        if ($enrollRows->isNotEmpty()) {
            $totalCourseFee = (float) $enrollRows->sum(fn ($r) => (float) ($r->course_fee ?? 0));
            $discountAmount = 0.0;
            foreach ($enrollRows as $r) {
                $dAmt = \App\Models\StudentEnrollment::rowDiscountAmount($r);
                $discountAmount += $dAmt;
                if ($dAmt <= 0) {
                    continue;
                }
                if ($r->discount_source === \App\Models\StudentEnrollment::DISCOUNT_CAMPAIGN) {
                    $campaignDiscountTotal += $dAmt;
                    $badge = $r->campaign ? \App\Services\PricingService::formatBadgeLabel((string) $r->campaign->discount_type, (float) $r->campaign->discount_value) : '';
                    $label = 'Campaign Discount (' . ($r->campaign?->name ?: 'Campaign') . ($badge ? " {$badge}" : '') . ')';
                    $discountLines[] = ['source' => 'campaign', 'label' => $label, 'amount' => round($dAmt, 2)];
                } elseif ($r->discount_source === \App\Models\StudentEnrollment::DISCOUNT_COUPON) {
                    $couponDiscountTotal += $dAmt;
                    $badge = $r->coupon ? \App\Services\PricingService::formatBadgeLabel((string) $r->coupon->discount_type, (float) $r->coupon->discount_value) : '';
                    $label = 'Coupon (' . ($r->coupon?->code ?: 'COUPON') . ($badge ? " {$badge}" : '') . ')';
                    $discountLines[] = ['source' => 'coupon', 'label' => $label, 'amount' => round($dAmt, 2)];
                } else {
                    $manualDiscountTotal += $dAmt;
                    $label = 'Discount (' . (float) ($r->discount ?? 0) . '%)';
                    $discountLines[] = ['source' => 'manual_override', 'label' => $label, 'amount' => round($dAmt, 2)];
                }
            }
            $discountAmount = round($discountAmount, 2);
            $payableAmount = round($totalCourseFee - $discountAmount, 2);
        } else {
            $totalCourseFee = (float) ($student->course_fee ?? 0);
            $discountPct = (float) ($student->discount ?? 0);
            $discountAmount = round($totalCourseFee * ($discountPct / 100), 2);
            $payableAmount = round($totalCourseFee - $discountAmount, 2);
            if ($discountAmount > 0) {
                $manualDiscountTotal = $discountAmount;
                $discountLines[] = ['source' => 'manual_override', 'label' => "Discount ({$discountPct}%)", 'amount' => $discountAmount];
            }
        }

        $totalPaid = (float) FeesTransections::whereNull('deleted_at')
            ->where('student_id', $student->id)
            ->where(function ($q) {
                $q->where('status', 0)->orWhereNull('status');
            })
            ->sum('paidamount');

        $netDue = round($payableAmount - $totalPaid, 2);

        return [
            'student' => $student,
            'total_course_fee' => $totalCourseFee,
            'discount_amount' => $discountAmount,
            'campaign_discount_amount' => round($campaignDiscountTotal, 2),
            'coupon_discount_amount' => round($couponDiscountTotal, 2),
            'manual_discount_amount' => round($manualDiscountTotal, 2),
            'discount_lines' => $discountLines,
            'payable_amount' => $payableAmount,
            'total_paid' => $totalPaid,
            'net_due' => $netDue,
        ];
    }

    private function buildPayslipContext(FeesTransections $fee): array
    {
        $ctx = $fee->student_id ? $this->buildStudentFeeContext($fee->student_id) : null;
        $student = $ctx['student'] ?? null;

        $totalCourseFee = $ctx['total_course_fee'] ?? 0.0;
        $discountAmount = $ctx['discount_amount'] ?? 0.0;
        $payableAmount = $ctx['payable_amount'] ?? 0.0;
        $totalPaid = $ctx['total_paid'] ?? 0.0;
        $netDue = $ctx['net_due'] ?? 0.0;

        $settingsMap = Setting::pluck('value', 'key')->all();
        $siteLogo = $settingsMap['site_logo'] ?? Setting::first()?->site_logo;

        $paidAmount = (float) ($fee->paidamount ?? 0);
        $isPending = (int) ($fee->status ?? 0) === 1;
        $invoiceDateRaw = $fee->paiddate ?: $fee->created_at;
        $invoiceTs = $invoiceDateRaw ? strtotime((string) $invoiceDateRaw) : time();

        return [
            'transaction' => array_merge($fee->toArray(), [
                'status' => (int) ($fee->status ?? 0),
                'channel' => (int) ($fee->channel ?? 1),
                'invoice_no' => 'icbd' . $fee->id,
                'invoice_date_formatted' => date('l, jS M Y', $invoiceTs),
                'pay_date_short' => date('d-M-Y', $invoiceTs),
                'method_label' => \App\Http\Controllers\Api\V1\Admin\Finance\FeeTransactionController::methodLabel($fee->channel),
                'type_label' => \App\Http\Controllers\Api\V1\Admin\Finance\FeeTransactionController::typeLabel($fee->paymentType),
                'status_label' => $isPending ? 'PENDING' : 'PAID',
            ]),
            'student' => $student,
            'setting' => [
                'site_name' => ($settingsMap['site_name'] ?? '') ?: 'INNOVA Computers BD',
                'address' => $settingsMap['site_address'] ?? $settingsMap['address'] ?? '',
                'phone' => ($settingsMap['payslip_phone'] ?? '') ?: ($settingsMap['site_phone'] ?? $settingsMap['phone'] ?? ''),
                'email' => $settingsMap['default_email_address'] ?? '',
                'site_logo' => $siteLogo,
            ],
            'summary' => [
                'total_course_fee' => $totalCourseFee,
                'discount_amount' => $discountAmount,
                'discount_lines' => $ctx['discount_lines'] ?? [],
                'campaign_discount_amount' => $ctx['campaign_discount_amount'] ?? 0.0,
                'coupon_discount_amount' => $ctx['coupon_discount_amount'] ?? 0.0,
                'payable_amount' => $payableAmount,
                'total_paid' => $totalPaid,
                'net_due' => $netDue,
                'paid_amount' => $paidAmount,
                'amount_in_words' => $this->englishMoneyWords($paidAmount),
                'generated_on' => date('l, jS M Y'),
                'status_text' => $isPending ? 'PENDING' : 'PAID',
                'due_cleared' => !$isPending && $netDue <= 0,
            ],
        ];
    }

    public function buildPortalPayslipContext(FeesTransections $fee): array
    {
        $ctx = $this->buildPayslipContext($fee);
        $student = $ctx['student'] ?? null;
        if (!$student) {
            return $ctx;
        }

        $isRegFee = (int) ($fee->paymentType ?? 1) !== 1;
        if ($isRegFee) {
            $reg = \Illuminate\Support\Facades\DB::table('registrations')
                ->where('student_id', $student->id)
                ->whereNull('deleted_at')
                ->orderByDesc('id')
                ->first();
            $regBal = $reg ? (float) ($reg->balance ?? 0) : 0.0;
            $regPaid = (float) FeesTransections::whereNull('deleted_at')
                ->where('student_id', $student->id)
                ->where('paymentType', '!=', 1)
                ->where(function ($q) {
                    $q->where('status', 0)->orWhereNull('status');
                })
                ->sum('paidamount');
            $ctx['summary']['total_course_fee'] = $regBal;
            $ctx['summary']['discount_amount'] = 0.0;
            $ctx['summary']['payable_amount'] = $regBal;
            $ctx['summary']['total_paid'] = $regPaid;
            $ctx['summary']['net_due'] = max(0.0, round($regBal - $regPaid, 2));
            $ctx['summary']['fee_scope'] = 'registration';
        } else {
            $totalCourseFee = (float) ($student->course_fee ?? 0);
            $discountPct = (float) ($student->discount ?? 0);
            $discountAmount = round($totalCourseFee * ($discountPct / 100), 2);
            $payableAmount = $totalCourseFee > 0 ? round($totalCourseFee - $discountAmount, 2) : (float) ($student->balance ?? 0);
            $coursePaid = (float) FeesTransections::whereNull('deleted_at')
                ->where('student_id', $student->id)
                ->where('paymentType', 1)
                ->where(function ($q) {
                    $q->where('status', 0)->orWhereNull('status');
                })
                ->sum('paidamount');
            $ctx['summary']['total_course_fee'] = $totalCourseFee;
            $ctx['summary']['discount_amount'] = $discountAmount;
            $ctx['summary']['payable_amount'] = $payableAmount;
            $ctx['summary']['total_paid'] = $coursePaid;
            $ctx['summary']['net_due'] = max(0.0, round($payableAmount - $coursePaid, 2));
            $ctx['summary']['fee_scope'] = 'course';
        }

        $isPending = (int) ($fee->status ?? 0) === 1;
        $ctx['summary']['due_cleared'] = !$isPending && $ctx['summary']['net_due'] <= 0;
        return $ctx;
    }

    public function feePayslip(int|string $id): JsonResponse
    {
        $fee = FeesTransections::whereNull('deleted_at')->find($id);
        if (!$fee) {
            return $this->apiError('Fee transaction not found.', 404);
        }

        return $this->apiSuccess($this->buildPayslipContext($fee), 'Fee payslip data fetched.');
    }

    public function studentFees(int|string $id): JsonResponse
    {
        $ctx = $this->buildStudentFeeContext($id);
        if (!$ctx) {
            return $this->apiError('Student not found.', 404);
        }

        $transactions = FeesTransections::whereNull('deleted_at')
            ->where('student_id', $ctx['student']->id)
            ->orderByDesc('id')
            ->get()
            ->map(function (FeesTransections $row) {
                $arr = $row->toArray();
                $arr['status'] = (int) ($row->status ?? 0);
                $arr['channel'] = (int) ($row->channel ?? 1);
                $arr['method_label'] = \App\Http\Controllers\Api\V1\Admin\Finance\FeeTransactionController::methodLabel($row->channel);
                $arr['type_label'] = \App\Http\Controllers\Api\V1\Admin\Finance\FeeTransactionController::typeLabel($row->paymentType);
                $arr['status_label'] = \App\Http\Controllers\Api\V1\Admin\Finance\FeeTransactionController::statusText($row->status);
                return $arr;
            })
            ->values();

        return $this->apiSuccess([
            'student' => $ctx['student'],
            'summary' => [
                'total_course_fee' => $ctx['total_course_fee'],
                'discount_amount' => $ctx['discount_amount'],
                'payable_amount' => $ctx['payable_amount'],
                'total_paid' => $ctx['total_paid'],
                'net_due' => $ctx['net_due'],
            ],
            'transactions' => $transactions,
        ], 'Student fee history fetched.');
    }

    public function feePayslipDownload(int|string $id): Response|JsonResponse
    {
        $fee = FeesTransections::whereNull('deleted_at')->find($id);
        if (!$fee) {
            return $this->apiError('Fee transaction not found.', 404);
        }

        return $this->renderPayslipPdfResponse($this->buildPayslipContext($fee), (int) $fee->id);
    }

    public function renderPayslipPdfResponse(array $ctx, int $feeId): Response
    {
        $txn = $ctx['transaction'];
        $student = $ctx['student'];
        $setting = $ctx['setting'];
        $summary = $ctx['summary'];

        $logoDataUri = '';
        $candidates = [];
        if (!empty($setting['site_logo'])) {
            $cleaned = ltrim((string) $setting['site_logo'], '/');
            $candidates[] = public_path('storage/' . $cleaned);
            $candidates[] = public_path($cleaned);
        }
        $candidates[] = public_path('backend/img/logo.png');
        $candidates[] = 'c:/wamp64/www/innova-frontend/public/innova-logo.png';
        foreach ($candidates as $path) {
            if (is_file($path)) {
                $ext = strtolower((string) pathinfo($path, PATHINFO_EXTENSION));
                $mime = $ext === 'jpg' || $ext === 'jpeg' ? 'image/jpeg' : 'image/png';
                $logoDataUri = 'data:' . $mime . ';base64,' . base64_encode((string) file_get_contents($path));
                break;
            }
        }

        $logoHtml = $logoDataUri
            ? '<img src="' . $logoDataUri . '" alt="Logo" style="height:34px;max-width:130px;object-fit:contain;">'
            : '<strong style="font-size:14px;color:#1d4ed8;">INNOVA Computers BD</strong>';

        $instituteName = e($setting['site_name']);
        $instituteAddr = e($setting['address']);
        $institutePhone = e($setting['phone']);
        $instituteEmail = e($setting['email']);

        $studentId = e((string) ($student?->id ?? $txn['student_id'] ?? '-'));
        $studentName = e((string) ($student?->sname ?? '-'));
        $batchName = e((string) ($student?->StudentsBatchs?->batchnum ?? '-'));
        $courseName = e((string) ($student?->StudentsCourses?->name ?? '-'));
        $invoiceNo = e($txn['invoice_no']);
        $invoiceDate = e($txn['invoice_date_formatted']);
        $statusText = e($summary['status_text']);
        $statusBg = $statusText === 'PENDING' ? '#fef3c7' : '#dcfce7';
        $statusColor = $statusText === 'PENDING' ? '#92400e' : '#166534';

        $desc = e(($txn['paidremark'] ?: ($txn['trxID'] ?: $txn['type_label'])) . ' (' . $txn['type_label'] . ' - ' . $txn['method_label'] . ')');
        $payDateShort = e($txn['pay_date_short']);
        $lineAmount = number_format((float) $summary['paid_amount'], 2);

        $totalCourseFee = number_format((float) $summary['total_course_fee'], 2);
        $discountAmt = number_format((float) $summary['discount_amount'], 2);
        $payableAmt = number_format((float) $summary['payable_amount'], 2);
        $totalPaid = number_format((float) $summary['total_paid'], 2);
        $netDue = number_format((float) $summary['net_due'], 2);
        $amountInWords = e($summary['amount_in_words']);
        $generatedOn = e($summary['generated_on']);

        $renderCopy = static function (string $copyLabel) use (
            $logoHtml, $instituteName, $instituteAddr, $institutePhone, $instituteEmail,
            $studentId, $studentName, $statusText, $statusBg, $statusColor,
            $invoiceNo, $invoiceDate, $batchName, $courseName,
            $desc, $payDateShort, $lineAmount,
            $totalCourseFee, $discountAmt, $payableAmt, $totalPaid, $netDue, $amountInWords, $generatedOn
        ): string {
            return <<<HTML
<div class="copy-card">
  <table class="hdr-table">
    <tr>
      <td style="width:45%;vertical-align:top;">
        <div class="copy-badge">{$copyLabel}</div>
        <div style="margin-top:4px;">{$logoHtml}</div>
      </td>
      <td style="width:55%;vertical-align:top;text-align:right;font-size:10px;color:#475569;line-height:1.35;">
        <div style="font-size:12px;font-weight:bold;color:#0f172a;">{$instituteName}</div>
        <div>{$instituteAddr}</div>
        <div>{$institutePhone}</div>
        <div>{$instituteEmail}</div>
      </td>
    </tr>
  </table>

  <div class="slip-title">Pay Slip</div>

  <table class="meta-table">
    <tr>
      <td style="width:52%;vertical-align:top;">
        <div><span class="lbl">Student ID:</span> {$studentId}</div>
        <div><span class="lbl">Student Name:</span> <strong>{$studentName}</strong></div>
        <div><span class="lbl">Course:</span> {$courseName}</div>
        <div><span class="lbl">Status:</span> <span style="background:{$statusBg};color:{$statusColor};padding:1px 6px;border-radius:3px;font-weight:bold;font-size:9.5px;">{$statusText}</span></div>
      </td>
      <td style="width:48%;vertical-align:top;">
        <div><span class="lbl">Invoice #:</span> <strong>{$invoiceNo}</strong></div>
        <div><span class="lbl">Invoice Date:</span> {$invoiceDate}</div>
        <div><span class="lbl">Batch Name:</span> {$batchName}</div>
      </td>
    </tr>
  </table>

  <table class="items-table">
    <thead>
      <tr>
        <th style="width:6%;text-align:center;">SL</th>
        <th style="width:58%;text-align:left;">Description</th>
        <th style="width:18%;text-align:center;">Pay Date</th>
        <th style="width:18%;text-align:right;">Total</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td style="text-align:center;">1</td>
        <td>{$desc}</td>
        <td style="text-align:center;">{$payDateShort}</td>
        <td style="text-align:right;"><strong>{$lineAmount} BDT</strong></td>
      </tr>
    </tbody>
  </table>

  <table class="bottom-table">
    <tr>
      <td style="width:52%;vertical-align:bottom;">
        <div class="sign-box">
          <div class="sign-line"></div>
          <div class="sign-label">Authority Signature</div>
        </div>
      </td>
      <td style="width:48%;vertical-align:top;">
        <table class="totals-table">
          <tr><td>Total Course Fee:</td><td style="text-align:right;"><strong>{$totalCourseFee} BDT</strong></td></tr>
          <tr><td>Discount (-):</td><td style="text-align:right;"><strong>{$discountAmt} BDT</strong></td></tr>
          <tr><td>Payable:</td><td style="text-align:right;"><strong>{$payableAmt} BDT</strong></td></tr>
          <tr><td>Total Pay (-):</td><td style="text-align:right;"><strong>{$totalPaid} BDT</strong></td></tr>
          <tr class="net-due-row"><td><strong>Net Due:</strong></td><td style="text-align:right;"><strong>{$netDue} BDT</strong></td></tr>
        </table>
      </td>
    </tr>
  </table>

  <div class="slip-footer">
    <div><strong>Received:</strong> {$lineAmount} ({$amountInWords})</div>
    <div style="margin-top:2px;color:#64748b;">Generated on {$generatedOn}</div>
  </div>
</div>
HTML;
        };

        $officeCopy = $renderCopy('Office Copy');
        $studentCopy = $renderCopy('Student Copy');

        $html = <<<HTML
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Pay Slip - {$invoiceNo}</title>
  <style>
    @page { size: A4 portrait; margin: 7mm 9mm; }
    * { box-sizing: border-box; }
    body { font-family: DejaVu Sans, sans-serif; font-size: 10px; color: #1e293b; margin: 0; padding: 0; }
    .copy-card { border: 1px solid #cbd5e1; border-radius: 5px; padding: 10px 14px; background: #ffffff; }
    .divider { border-top: 1.5px dashed #94a3b8; margin: 10px 0; text-align: center; position: relative; height: 1px; }
    .hdr-table, .meta-table, .items-table, .bottom-table, .totals-table { width: 100%; border-collapse: collapse; }
    .copy-badge { display: inline-block; background: #1e40af; color: #ffffff; font-size: 9.5px; font-weight: bold; padding: 2px 8px; border-radius: 3px; text-transform: uppercase; letter-spacing: 0.4px; }
    .slip-title { text-align: center; font-size: 15px; font-weight: bold; color: #334155; border-top: 1px solid #e2e8f0; border-bottom: 1px solid #e2e8f0; padding: 3px 0; margin: 6px 0 8px 0; }
    .meta-table td { font-size: 10px; line-height: 1.45; padding-bottom: 6px; }
    .lbl { display: inline-block; min-width: 84px; color: #64748b; font-weight: bold; }
    .items-table th, .items-table td { border: 1px solid #cbd5e1; padding: 5px 7px; font-size: 10px; }
    .items-table thead th { background: #f1f5f9; color: #334155; font-weight: bold; }
    .bottom-table { margin-top: 8px; }
    .totals-table td { padding: 3px 4px; border-bottom: 1px solid #e2e8f0; font-size: 10px; }
    .totals-table .net-due-row td { border-bottom: none; background: #f8fafc; font-size: 10.5px; padding-top: 4px; }
    .sign-box { width: 185px; border: 1px solid #e2e8f0; background: #f8fafc; padding: 8px 12px 6px 12px; border-radius: 4px; text-align: center; }
    .sign-line { border-bottom: 1.5px solid #94a3b8; height: 22px; margin-bottom: 4px; }
    .sign-label { font-size: 9.5px; font-weight: bold; color: #b91c1c; }
    .slip-footer { text-align: center; margin-top: 6px; padding-top: 5px; border-top: 1px solid #e2e8f0; font-size: 9.5px; }
  </style>
</head>
<body>
  {$officeCopy}
  <div class="divider"></div>
  {$studentCopy}
</body>
</html>
HTML;

        $pdf = Pdf::loadHTML($html)
            ->setPaper('a4', 'portrait')
            ->setOptions([
                'isHtml5ParserEnabled' => true,
                'isRemoteEnabled' => false,
                'dpi' => 96,
            ]);

        return response($pdf->output(), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="payslip_' . $feeId . '.pdf"',
        ]);
    }

    public function certificateIcbdPrint(Request $request, int|string $id): JsonResponse
    {
        $certificate = Certificate_icbd::with(['student', 'batch', 'course'])
            ->whereNull('deleted_at')
            ->find($id);
        if (!$certificate) {
            return $this->apiError('ICBD Certificate not found.', 404);
        }

        $templateId = $request->filled('template_id') ? (int) $request->get('template_id') : null;
        $tpl = DocumentTemplate::resolveForType(DocumentTemplate::TYPE_STUDENT_CERTIFICATE, $templateId);

        $map = Setting::pluck('value', 'key')->all();
        $setting = $this->getIdCardLetterhead();
        $verifyUrl = 'https://innovacomputersbd.com/certifiocate-verify/' . $certificate->certificate_no;
        $qrSvgDataUri = '';
        try {
            $svg = (string) QrCode::format('svg')
                ->size(150)
                ->margin(0)
                ->generate($verifyUrl);
            $qrSvgDataUri = 'data:image/svg+xml;base64,' . base64_encode($svg);
        } catch (\Throwable $e) {
            $qrSvgDataUri = '';
        }

        $issueDateIso = null;
        if (!empty($certificate->issue_date) && (string) $certificate->issue_date !== '0000-00-00') {
            try {
                $issueDateIso = Carbon::parse($certificate->issue_date)->format('Y-m-d');
            } catch (\Throwable $e) {
                $issueDateIso = substr((string) $certificate->issue_date, 0, 10);
            }
        }

        $studentName = (string) (optional($certificate->student)->sname ?: ('Student #' . $certificate->student_id));
        $courseName = (string) (optional($certificate->course)->name ?: ('Course #' . $certificate->course_id));
        $batchNum = (string) (optional($certificate->batch)->batchnum ?: ('Batch #' . $certificate->batch_id));
        $sigName = $tpl?->signature_name ?: (($map['certificate_director_name'] ?? '') ?: 'Sahab Uddin');
        $sigTitle = $tpl?->signature_title ?: (($map['certificate_director_title'] ?? '') ?: 'Executive Director');

        $vars = [
            'name' => $studentName,
            'course' => $courseName,
            'batch' => $batchNum,
            'theory_hours' => (int) ($certificate->theory_hours ?? 0),
            'practical_hours' => (int) ($certificate->practical_hours ?? 0),
            'intern_hours' => (int) ($certificate->intern_hours ?? 0),
            'result' => (string) ($certificate->result ?: ''),
            'issue_date' => $issueDateIso ?: '-',
            'certificate_no' => (string) ($certificate->certificate_no ?: ('ICBD-' . $certificate->id)),
            'signature_name' => $sigName,
            'signature_title' => $sigTitle,
            'institute_name' => $setting['site_name'],
        ];

        $defaultTitle = (($map['certificate_title_line_1'] ?? '') ?: 'COMPUTER COURSE COMPLETE')
            . "\n"
            . (($map['certificate_title_line_2'] ?? '') ?: 'CERTIFICATION');
        $rawTitle = DocumentTemplate::interpolate($tpl?->title ?: $defaultTitle, $vars);
        $titleParts = preg_split('/\r\n|\r|\n/', $rawTitle) ?: [$rawTitle];
        $titleLine1 = trim($titleParts[0] ?? 'COMPUTER COURSE COMPLETE');
        $titleLine2 = trim(implode(' ', array_slice($titleParts, 1)));

        $bgPath = 'backend/img/certificate/certificate-background-two.png';
        $defaultLogoPath = 'backend/img/certificate/icbd_new_logos.png';
        $logoUrl = ($tpl && !empty($tpl->logo_path) && is_file(public_path('storage/' . ltrim($tpl->logo_path, '/'))))
            ? url('storage/' . ltrim($tpl->logo_path, '/'))
            : (is_file(public_path($defaultLogoPath)) ? url($defaultLogoPath) : null);
        $sigImgUrl = ($tpl && !empty($tpl->signature_image) && is_file(public_path('storage/' . ltrim($tpl->signature_image, '/'))))
            ? url('storage/' . ltrim($tpl->signature_image, '/'))
            : null;

        return $this->apiSuccess([
            'certificate' => $certificate,
            'issue_date_iso' => $issueDateIso,
            'setting' => $setting,
            'template' => [
                'id' => $tpl?->id,
                'name' => $tpl?->name ?: 'ICBD Live Certificate (Default)',
                'is_default' => (bool) ($tpl?->is_default ?? true),
                'title' => $rawTitle,
                'title_line_1' => $titleLine1,
                'title_line_2' => $titleLine2,
                'subtitle' => DocumentTemplate::interpolate($tpl?->subtitle ?: 'This is to acknowledge that', $vars),
                'body' => DocumentTemplate::interpolate(
                    $tpl?->body ?: 'This certification is issued in recognition of the successful completion of the course, training, and examination necessary to perform the duties of a {course}.',
                    $vars
                ),
                'hours_line' => DocumentTemplate::interpolate(
                    $tpl?->hours_line ?: 'CLASSROOM: {theory_hours} HOURS, PRACTICAL: {practical_hours} HOURS, INTERNSHIP: {intern_hours} HOURS.',
                    $vars
                ),
                'footer_note' => DocumentTemplate::interpolate($tpl?->footer_note ?: 'We wish you all the best for your future.', $vars),
                'accent_color' => $tpl?->accent_color ?: '#1e3a8a',
                'secondary_color' => $tpl?->secondary_color ?: '#e11d48',
                'background_style' => $tpl?->background_style ?: 'innova_live',
                'director_name' => $sigName,
                'director_title' => $sigTitle,
                'signature_url' => $sigImgUrl,
            ],
            'available_templates' => DocumentTemplate::activeOptionsForType(DocumentTemplate::TYPE_STUDENT_CERTIFICATE),
            'assets' => [
                'background_img' => is_file(public_path($bgPath)) ? url($bgPath) : null,
                'logo_img' => $logoUrl,
            ],
            'verify_url' => $verifyUrl,
            'qr_svg_data_uri' => $qrSvgDataUri,
        ], 'ICBD certificate print data fetched.');
    }

    public function bankLoanStatement(int|string $id): JsonResponse
    {
        $loan = BankLoan::with(['shareholder:id,name,phone,email,address', 'branch:id,bname'])
            ->whereNull('deleted_at')
            ->find($id);
        if (!$loan) {
            return $this->apiError('Bank Loan not found.', 404);
        }

        $service = app(\App\Services\Finance\BankLoanService::class);
        $today = now('Asia/Dhaka');

        $emis = EmiInstallment::with(['approvedByUser:id,name', 'paidByUser:id,name'])
            ->whereNull('deleted_at')
            ->where('bank_loan_id', $loan->id)
            ->orderByRaw('COALESCE(due_date, payment_date) ASC')
            ->orderBy('id')
            ->get();

        $summary = $service->computeLoanSummary($loan, $emis, $today);
        $setting = $this->getIdCardLetterhead();

        // Derive branch split directly from linked expense records (no schema migration needed)
        $linkedExpIds = $emis->pluck('linked_expense_id')->filter()->map(fn ($v) => (int) $v)->unique()->values()->all();
        $expBranchMap = [];
        if (!empty($linkedExpIds)) {
            $expRows = \Illuminate\Support\Facades\DB::table('expanses as e')
                ->leftJoin('branches as b', 'b.id', '=', 'e.branch_id')
                ->whereIn('e.id', $linkedExpIds)
                ->select('e.id', 'e.branch_id', 'b.bname')
                ->get();
            foreach ($expRows as $er) {
                $expBranchMap[(int) $er->id] = [
                    'branch_id' => (int) $er->branch_id,
                    'branch_name' => $er->bname ?: ('Branch #' . $er->branch_id),
                ];
            }
        }

        $branchAgg = [];
        $rows = $emis->values()->map(function (EmiInstallment $e, int $idx) use ($service, $today, $expBranchMap, $loan, &$branchAgg) {
            $disp = $service->computeInstallmentDisplay($e, $today);
            $isPaid = strtolower((string) $e->status) === 'paid';
            $bInfo = ($e->linked_expense_id && isset($expBranchMap[(int) $e->linked_expense_id]))
                ? $expBranchMap[(int) $e->linked_expense_id]
                : ['branch_id' => (int) ($loan->branch_id ?: 1), 'branch_name' => $loan->branch?->bname ?: 'হেড অফিস'];

            $bid = $bInfo['branch_id'];
            if (!isset($branchAgg[$bid])) {
                $branchAgg[$bid] = [
                    'branch_id' => $bid,
                    'branch_name' => $bInfo['branch_name'],
                    'paid_count' => 0,
                    'paid_amount' => 0.0,
                    'cash_amount' => 0.0,
                    'savings_adj_amount' => 0.0,
                    'savings_amount' => 0.0,
                    'pending_count' => 0,
                    'pending_amount' => 0.0,
                ];
            }
            if ($isPaid) {
                $isSavAdj = stripos((string) ($e->payment_method ?? ''), 'savings adjustment') !== false;
                $branchAgg[$bid]['paid_count']++;
                $branchAgg[$bid]['paid_amount'] += (float) $e->emi_amount;
                if ($isSavAdj) {
                    $branchAgg[$bid]['savings_adj_amount'] += (float) $e->emi_amount;
                } else {
                    $branchAgg[$bid]['cash_amount'] += (float) $e->emi_amount;
                }
                $branchAgg[$bid]['savings_amount'] += (float) ($e->savings_amount ?? 0);
            } elseif (!in_array(strtolower((string) $e->status), ['void', 'adjusted', 'rejected'], true)) {
                $branchAgg[$bid]['pending_count']++;
                $branchAgg[$bid]['pending_amount'] += (float) $e->emi_amount;
            }

            return [
                'sl' => $idx + 1,
                'id' => (int) $e->id,
                'billing_month' => $e->billing_month ?: ($e->due_date ? substr((string) $e->due_date, 0, 7) : ($e->payment_date ? substr((string) $e->payment_date, 0, 7) : '-')),
                'due_date' => $e->due_date ?: $e->payment_date,
                'branch_id' => $bInfo['branch_id'],
                'branch_name' => $bInfo['branch_name'],
                'emi_amount' => (float) $e->emi_amount,
                'savings_amount' => (float) ($e->savings_amount ?? 0),
                'status' => $e->status,
                'approval_status' => $e->approval_status ?: 'approved',
                'display_status' => $disp['display_status'],
                'display_label' => $disp['display_label'],
                'days_overdue' => $disp['days_overdue'],
                'paid_date' => $isPaid ? ($e->payment_date ?: ($e->paid_at?->setTimezone('Asia/Dhaka')->toDateString())) : null,
                'payment_method' => $isPaid ? ($e->payment_method ?: 'Cash') : null,
                'linked_expense_id' => $e->linked_expense_id ? (int) $e->linked_expense_id : null,
                'remarks' => $e->remarks,
            ];
        })->values();

        ksort($branchAgg);
        $branchSplit = array_values(array_map(fn ($b) => [
            'branch_id' => $b['branch_id'],
            'branch_name' => $b['branch_name'],
            'paid_count' => $b['paid_count'],
            'paid_amount' => round($b['paid_amount'], 2),
            'cash_amount' => round($b['cash_amount'], 2),
            'savings_adj_amount' => round($b['savings_adj_amount'], 2),
            'savings_amount' => round($b['savings_amount'], 2),
            'pending_count' => $b['pending_count'],
            'pending_amount' => round($b['pending_amount'], 2),
        ], $branchAgg));

        return $this->apiSuccess([
            'setting' => $setting,
            'generated_on' => $today->format('d M Y, h:i A'),
            'loan' => [
                'id' => (int) $loan->id,
                'bank_name' => $loan->bank_name,
                'shareholder_id' => $loan->shareholder_id ? (int) $loan->shareholder_id : null,
                'shareholder_name' => $loan->shareholder?->name ?: '-',
                'shareholder_phone' => $loan->shareholder?->phone ?: '-',
                'branch_name' => $loan->branch?->bname ?: 'হেড অফিস',
                'loan_amount' => (float) $loan->loan_amount,
                'interest_rate' => (float) $loan->interest_rate,
                'interest_method' => $loan->interest_method ?: 'flat',
                'is_interest_only' => (bool) ($loan->is_interest_only ?? false),
                'loan_term_months' => (int) $loan->loan_term_months,
                'emi_amount' => (float) $loan->installment_count,
                'loan_date' => $loan->loan_date,
                'maturity_date' => $loan->maturity_date,
                'initial_savings' => (float) ($loan->savings_amount ?? 0),
                'status' => $loan->status,
                'computed_status' => $summary['computed_status'],
                'settled_at' => $loan->settled_at?->setTimezone('Asia/Dhaka')->format('d M Y'),
                'remarks' => $loan->remarks,
            ],
            'emis' => $rows,
            'branch_split' => $branchSplit,
            'totals' => [
                'principal' => (float) $loan->loan_amount,
                'total_payable' => $summary['total_payable'],
                'scheduled_payable' => $summary['scheduled_payable'],
                'total_paid' => $summary['total_paid'],
                'cash_paid' => $summary['cash_paid'],
                'savings_adjusted_paid' => $summary['savings_adjusted_paid'],
                'settlement_adjustment' => $summary['settlement_adjustment'],
                'outstanding' => $summary['outstanding'],
                'initial_savings' => $summary['initial_savings'],
                'emi_savings' => $summary['emi_savings'],
                'total_savings' => $summary['total_savings'],
                'paid_count' => $summary['paid_count'],
                'scheduled_count' => $summary['scheduled_count'],
                'future_remaining_count' => $summary['future_remaining_count'],
                'overdue_count' => $summary['overdue_count'],
                'pending_approval_count' => $summary['pending_approval_count'],
                'pending_interest_amount' => $summary['pending_interest_amount'] ?? 0,
                'annual_interest_amount' => $summary['annual_interest_amount'] ?? 0,
                'next_interest_month' => $summary['next_interest_month'] ?? null,
            ],
            // Legacy flat keys kept for compatibility
            'total_emi_paid' => $summary['total_paid'],
            'total_savings' => $summary['total_savings'],
        ], 'Bank loan statement fetched.');
    }

    public function investmentStatement(int|string $id): JsonResponse
    {
        $shareholder = Shareholder::whereNull('deleted_at')->find($id);
        if (!$shareholder) {
            $investment = Invesments::whereNull('deleted_at')->find($id);
            if ($investment) {
                $shareholder = Shareholder::whereNull('deleted_at')->find($investment->shareholder_id);
            }
        }
        if (!$shareholder) {
            return $this->apiError('Shareholder or investment not found.', 404);
        }

        $deposits = Invesments::where('shareholder_id', $shareholder->id)
            ->whereNull('deleted_at')
            ->get()
            ->map(fn ($inv) => [
                'id' => (int) $inv->id,
                'ref_type' => 'investment',
                'type' => 'Deposit',
                'date' => $inv->recevedDate ?: optional($inv->created_at)->format('Y-m-d'),
                'description' => ($inv->paidremark ?: 'Investment Deposit')
                    . ($inv->linked_income_id ? " (INC #{$inv->linked_income_id})" : ((float) $inv->amount == 0 ? ' [0-amount RETURN — flagged]' : '')),
                'debit' => (float) $inv->amount,
                'credit' => 0.0,
                'charge' => 0.0,
                'linked_income_id' => $inv->linked_income_id ? (int) $inv->linked_income_id : null,
                'linked_expense_id' => null,
            ]);

        $capitalWithdraws = InvestmentWithdraw::where('shareholder_id', $shareholder->id)
            ->whereNull('deleted_at')
            ->whereIn('status', ['paid', 'approved'])
            ->get();

        $withdrawRows = $capitalWithdraws->map(function ($w) {
            $charge = (float) ($w->charge_amount ?? 0);
            $principal = (float) $w->amount;
            return [
                'id' => (int) $w->id,
                'ref_type' => 'capital_withdraw',
                'type' => 'Capital Withdrawal',
                'date' => $w->withdraw_date ?: optional($w->requested_at ?? $w->created_at)->format('Y-m-d'),
                'description' => ($w->remarks ?: ('Capital Withdrawal - ' . ($w->receiver_name ?: 'N/A')))
                    . ($charge > 0 ? " [Charge: ৳" . number_format($charge, 2) . "]" : ''),
                'debit' => 0.0,
                'credit' => $principal,
                'charge' => $charge,
                'linked_income_id' => null,
                'linked_expense_id' => $w->linked_expense_id ? (int) $w->linked_expense_id : null,
            ];
        });

        $profitWithdraws = DividendWithdraw::where('shareholder_id', $shareholder->id)
            ->whereNull('deleted_at')
            ->whereIn('status', ['paid', 'approved'])
            ->get();

        $profitRows = $profitWithdraws->map(fn ($w) => [
            'id' => (int) $w->id,
            'ref_type' => 'profit_withdraw',
            'type' => 'Profit Paid',
            'date' => $w->withdraw_date ?: optional($w->requested_at ?? $w->created_at)->format('Y-m-d'),
            'description' => $w->remarks ?: ('Profit / Dividend Paid - ' . ($w->receiver_name ?: 'N/A')),
            'debit' => 0.0,
            'credit' => (float) $w->amount,
            'charge' => (float) ($w->charge_amount ?? 0),
            'linked_income_id' => null,
            'linked_expense_id' => $w->linked_expense_id ? (int) $w->linked_expense_id : null,
        ]);

        $totalInvestment = round((float) $deposits->sum('debit'), 2);
        $totalCapitalPrincipal = round((float) $capitalWithdraws->sum('amount'), 2);
        $totalCapitalCharges = round((float) $capitalWithdraws->sum('charge_amount'), 2);
        $totalProfitPaid = round((float) $profitWithdraws->sum('amount'), 2);
        $rawBalance = round($totalInvestment - $totalCapitalPrincipal - $totalCapitalCharges, 2);
        $currentBalance = max(0.0, $rawBalance);
        $chargesAdjustedVsProfit = $rawBalance < 0 ? round(abs($rawBalance), 2) : 0.0;

        $merged = $deposits->concat($withdrawRows)->concat($profitRows)->sortBy([
            ['date', 'asc'],
            ['id', 'asc'],
        ])->values();

        $runningCapital = 0.0;
        $transactions = $merged->map(function ($txn) use (&$runningCapital) {
            if ($txn['type'] === 'Deposit') {
                $runningCapital += $txn['debit'];
            } elseif ($txn['type'] === 'Capital Withdrawal') {
                $runningCapital = max(0.0, $runningCapital - $txn['credit'] - $txn['charge']);
            }
            $txn['balance'] = round($runningCapital, 2);
            return $txn;
        });

        // Monthly profit schedule hint for Maa Parul Swarna Shilpalaya (SH #8)
        $nextProfitNote = null;
        if (stripos((string) $shareholder->name, 'Maa Parul') !== false && $currentBalance > 0) {
            $latestProfitDate = $profitWithdraws->max('withdraw_date');
            if ($latestProfitDate) {
                $nextMonth = \Carbon\Carbon::parse((string) $latestProfitDate, 'Asia/Dhaka')->addMonthNoOverflow();
                $nextProfitNote = [
                    'month' => $nextMonth->format('M Y'),
                    'billing_month' => $nextMonth->format('Y-m'),
                    'amount' => 3000.0,
                ];
            }
        }

        return $this->apiSuccess([
            'shareholder' => $shareholder,
            'total_investment' => $totalInvestment,
            'total_capital_withdrawn' => $totalCapitalPrincipal,
            'total_charges' => $totalCapitalCharges,
            'total_withdrawn' => round($totalCapitalPrincipal + $totalCapitalCharges, 2),
            'total_profit_paid' => $totalProfitPaid,
            'charges_adjusted_vs_profit' => $chargesAdjustedVsProfit,
            'current_balance' => $currentBalance,
            'next_profit' => $nextProfitNote,
            'transactions' => $transactions,
            'flagged_zero_return_count' => $deposits->filter(fn ($d) => (float) $d['debit'] == 0.0)->count(),
        ], 'Investment statement fetched.');
    }

    private function banglaMoneyWords(float $amount): string
    {
        try {
            $converter = new \lemonpatwari\BanglaNumber\NumberToBangla();
            $taka = (int) floor(abs($amount));
            $poisha = (int) round((abs($amount) - $taka) * 100);
            if ($poisha === 100) {
                $taka += 1;
                $poisha = 0;
            }
            $takaText = $converter->bnWord($taka);
            $poishaText = $poisha > 0 ? ($converter->bnNum((string) $poisha) . ' পয়সা') : 'শূন্য পয়সা';
            return $takaText . ' টাকা ' . $poishaText . ' মাত্র';
        } catch (\Throwable $e) {
            return number_format($amount, 2) . ' টাকা মাত্র';
        }
    }

    private function buildCategoryDetailsPayload(
        string $kind,
        int|string $categoryId,
        int|string|null $branchId,
        Request $request
    ): JsonResponse {
        $isExpense = $kind === 'expense';
        $category = $isExpense
            ? ExpanseCategoris::whereNull('deleted_at')->find($categoryId)
            : IncomeCategoris::whereNull('deleted_at')->find($categoryId);

        if (!$category) {
            return $this->apiError(($isExpense ? 'Expense' : 'Income') . ' category not found.', 404);
        }

        $resolvedBranchId = $branchId ?: $request->integer('branch_id') ?: $request->integer('branch') ?: null;
        $branch = $resolvedBranchId ? Branch::whereNull('deleted_at')->find($resolvedBranchId) : null;

        $monthParam = trim((string) $request->get('month', ''));
        $yearParam = trim((string) $request->get('year', ''));
        $from = trim((string) $request->get('from', ''));
        $to = trim((string) $request->get('to', ''));

        $month = null;
        $year = null;
        if (preg_match('/^(\d{4})-(\d{2})$/', $monthParam, $m)) {
            $year = (int) $m[1];
            $month = (int) $m[2];
        } elseif ($monthParam !== '' && ctype_digit($monthParam)) {
            $month = (int) $monthParam;
            $year = ctype_digit($yearParam) ? (int) $yearParam : (int) date('Y');
        }

        $query = ($isExpense ? Expanse::query() : Income::query())
            ->whereNull('deleted_at')
            ->where('categoris_id', $category->id);

        if ($resolvedBranchId) {
            $query->where('branch_id', $resolvedBranchId);
        }

        if ($from !== '' && $to !== '') {
            $query->whereBetween('invoiceDate', [$from, $to]);
        } elseif ($month && $year) {
            $query->whereYear('invoiceDate', $year)->whereMonth('invoiceDate', $month);
        }

        $items = $query->orderBy('invoiceDate')->orderBy('id')->get();
        $totalAmount = 0.0;
        $processed = $items->values()->map(function ($row, $idx) use (&$totalAmount) {
            $amt = (float) str_replace(',', '', (string) ($row->amount ?? '0'));
            $totalAmount += $amt;
            $dateStr = (string) ($row->invoiceDate ?? '');
            $ts = $dateStr ? strtotime($dateStr) : false;
            return [
                'serial' => $idx + 1,
                'id' => $row->id,
                'invoiceID' => $row->invoiceID,
                'invoiceDate' => $dateStr,
                'day_month' => $ts ? date('d/m', $ts) : '-',
                'title' => $row->title,
                'description' => $row->description ?: ($row->title ?: '-'),
                'amount' => $amt,
            ];
        });

        $banglaMonths = [
            1 => 'জানুয়ারী', 2 => 'ফেব্রুয়ারী', 3 => 'মার্চ', 4 => 'এপ্রিল',
            5 => 'মে', 6 => 'জুন', 7 => 'জুলাই', 8 => 'আগস্ট',
            9 => 'সেপ্টেম্বর', 10 => 'অক্টোবর', 11 => 'নভেম্বর', 12 => 'ডিসেম্বর',
        ];
        $serialNo = $request->filled('serial') ? (int) $request->get('serial') : (int) $category->id;
        $settingsMap = Setting::pluck('value', 'key')->all();
        $siteLogo = $settingsMap['site_logo'] ?? null;

        // Pre-paginate print chunks (20 rows first page, carry-forward + 19 rows on subsequent pages)
        $flat = $processed->all();
        $printPages = [];
        $idxCursor = 0;
        $pageNum = 0;
        $totalCount = count($flat);
        while ($idxCursor < $totalCount) {
            if ($pageNum === 0) {
                $slice = array_slice($flat, $idxCursor, 20);
                $pageSub = array_reduce($slice, fn ($c, $r) => $c + (float) ($r['amount'] ?? 0), 0.0);
                $printPages[] = [
                    'page' => 1,
                    'rows' => $slice,
                    'page_subtotal' => $pageSub,
                    'page_subtotal_words' => $this->banglaMoneyWords($pageSub),
                ];
                $idxCursor += count($slice);
            } else {
                $prevTotal = 0.0;
                for ($j = 0; $j < $idxCursor; $j++) {
                    $prevTotal += (float) ($flat[$j]['amount'] ?? 0);
                }
                $carryRow = [
                    'id' => -1 * $pageNum,
                    'serial' => 0,
                    'day_month' => '',
                    'description' => 'পূর্বের জের',
                    'amount' => $prevTotal,
                    'is_carry' => true,
                ];
                $slice = array_slice($flat, $idxCursor, 19);
                $pageSub = array_reduce($slice, fn ($c, $r) => $c + (float) ($r['amount'] ?? 0), 0.0);
                $printPages[] = [
                    'page' => $pageNum + 1,
                    'rows' => array_merge([$carryRow], $slice),
                    'page_subtotal' => $pageSub,
                    'page_subtotal_words' => $this->banglaMoneyWords($pageSub),
                ];
                $idxCursor += count($slice);
            }
            $pageNum++;
        }

        return $this->apiSuccess([
            'kind' => $kind,
            'category' => $category,
            'branch' => $branch,
            'branch_name' => $branch ? $branch->bname : 'সকল শাখা',
            'branch_address' => $branch ? $branch->baddress : '',
            'serial_no' => $serialNo,
            'month' => $month,
            'year' => $year,
            'month_name_bn' => $month ? ($banglaMonths[$month] ?? '') : '',
            'period' => ['from' => $from ?: null, 'to' => $to ?: null],
            'site_logo' => $siteLogo ?: null,
            'setting' => [
                'site_name' => ($settingsMap['site_name'] ?? '') ?: 'INNOVA Computers BD',
                'site_logo' => $siteLogo ?: null,
                'phone' => $settingsMap['site_phone'] ?? '',
                'email' => $settingsMap['default_email_address'] ?? '',
                'address' => $settingsMap['site_address'] ?? '',
            ],
            'total_amount' => $totalAmount,
            'total_in_words' => $this->banglaMoneyWords($totalAmount),
            'items' => $processed,
            'print_pages' => $printPages,
        ], ($isExpense ? 'Expense' : 'Income') . ' category report details fetched.');
    }

    public function expenseCategoryDetails(Request $request, int|string $categoryId, int|string|null $branchId = null): JsonResponse
    {
        return $this->buildCategoryDetailsPayload('expense', $categoryId, $branchId, $request);
    }

    public function incomeCategoryDetails(Request $request, int|string $categoryId, int|string|null $branchId = null): JsonResponse
    {
        return $this->buildCategoryDetailsPayload('income', $categoryId, $branchId, $request);
    }
}
