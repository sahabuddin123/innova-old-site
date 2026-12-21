<?php

namespace App\Http\Controllers\Api\V1\Admin\Utility;

use App\Http\Controllers\Controller;
use App\Models\Batchs;
use App\Models\Courses;
use App\Models\FeesTransections;
use App\Models\Students;
use App\Services\SmsService;
use App\Traits\ApiResponseTrait;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SmsController extends Controller
{
    use ApiResponseTrait;

    private function dispatchSms(?string $phone, string $message): array
    {
        return app(SmsService::class)->send($phone, $message);
    }

    public function sendTest(Request $request, SmsService $sms): JsonResponse
    {
        $validated = $request->validate([
            'phone' => ['required', 'string', 'min:10', 'max:20', 'regex:/^[0-9+\-\s()]{10,20}$/'],
            'message' => 'nullable|string|max:500',
        ]);

        $msg = trim((string) ($validated['message'] ?? ''));
        if ($msg === '') {
            $msg = 'Test SMS from INNOVA Computers BD Admin Panel.';
        }

        $res = $sms->send($validated['phone'], $msg);
        if (!$res['ok']) {
            return $this->apiError($res['reason'], 422);
        }

        return $this->apiSuccess([
            'to' => $res['to'] ?? $validated['phone'],
            'provider' => $res['provider'] ?? $sms->provider(),
            'msg_type' => $res['msg_type'] ?? $sms->detectMessageType($msg),
            'gateway_response' => $res['gateway_response'] ?? '',
        ], 'Test SMS sent successfully.');
    }

    public function balance(SmsService $sms): JsonResponse
    {
        $res = $sms->getBalance();
        if (!$res['ok']) {
            return $this->apiError($res['reason'] ?? 'Unable to fetch SMS balance.', 422);
        }

        return $this->apiSuccess([
            'provider' => $res['provider'],
            'balance' => $res['balance'] ?? '',
        ], 'SMS credit balance fetched.');
    }

    private function buildScheduleText(?Batchs $batch): string
    {
        return SmsService::buildScheduleText($batch);
    }

    private function disabledTemplateError(string $templateKey): JsonResponse
    {
        return $this->apiError(
            "SMS template '{$templateKey}' is currently turned OFF in Admin Settings → SMS Gateway. Enable it to send SMS.",
            422
        );
    }

    public function todayPostponed(int|string $id): JsonResponse
    {
        if (!app(SmsService::class)->isTemplateEnabled('today_postponed')) {
            return $this->disabledTemplateError('today_postponed');
        }
        return $this->sendStudentTemplate($id, fn (Students $s) => app(SmsService::class)->renderTemplate('today_postponed', ['name' => (string) $s->sname]));
    }

    public function tomorrowPostponed(int|string $id): JsonResponse
    {
        if (!app(SmsService::class)->isTemplateEnabled('tomorrow_postponed')) {
            return $this->disabledTemplateError('tomorrow_postponed');
        }
        return $this->sendStudentTemplate($id, fn (Students $s) => app(SmsService::class)->renderTemplate('tomorrow_postponed', ['name' => (string) $s->sname]));
    }

    public function reminderSms(int|string $id): JsonResponse
    {
        if (!app(SmsService::class)->isTemplateEnabled('reminder')) {
            return $this->disabledTemplateError('reminder');
        }
        return $this->sendStudentTemplate($id, function (Students $s) {
            $batch = Batchs::find($s->batch_id);
            $course = Courses::find($s->course_id);
            return app(SmsService::class)->renderTemplate('reminder', [
                'name' => (string) $s->sname,
                'course' => (string) ($course?->name ?? ''),
                'batch' => (string) ($batch?->batchnum ?? ''),
                'date' => now('Asia/Dhaka')->format('d-M-Y'),
                'schedule' => SmsService::buildTodaySlot($batch),
            ]);
        });
    }

    public function dueSms(int|string $id): JsonResponse
    {
        if (!app(SmsService::class)->isTemplateEnabled('due')) {
            return $this->disabledTemplateError('due');
        }
        $student = Students::whereNull('deleted_at')->find($id);
        if (!$student) {
            return $this->apiError('Student not found.', 404);
        }

        $paid = FeesTransections::whereNull('deleted_at')->where('student_id', $student->id)->where('paymentType', 1)->sum('paidamount');
        $due = max(0, (float) $student->balance - (float) $paid);
        $msg = app(SmsService::class)->renderTemplate('due', [
            'name' => (string) $student->sname,
            'due' => number_format($due, 2),
        ]);

        $res = $this->dispatchSms($student->phone, $msg);
        if (!$res['ok']) {
            return $this->apiError($res['reason'], 422);
        }

        return $this->apiSuccess(['student_id' => $student->id, 'due' => $due, 'gateway_response' => $res['gateway_response']], 'Due SMS sent successfully.');
    }

    public function scheduleSms(int|string $id): JsonResponse
    {
        if (!app(SmsService::class)->isTemplateEnabled('schedule')) {
            return $this->disabledTemplateError('schedule');
        }
        $student = Students::whereNull('deleted_at')->find($id);
        if (!$student) {
            return $this->apiError('Student not found.', 404);
        }

        $batch = Batchs::find($student->batch_id);
        $schedule = $this->buildScheduleText($batch);
        $msg = app(SmsService::class)->renderTemplate('schedule', [
            'name' => (string) $student->sname,
            'batch' => (string) ($batch?->batchnum ?? ''),
            'schedule' => $schedule,
        ]);

        $res = $this->dispatchSms($student->phone, $msg);
        if (!$res['ok']) {
            return $this->apiError($res['reason'], 422);
        }

        return $this->apiSuccess(['student_id' => $student->id, 'schedule' => $schedule, 'gateway_response' => $res['gateway_response']], 'Schedule SMS sent successfully.');
    }

    public function groupDueSms(int|string $batchId): JsonResponse
    {
        return $this->sendBatchGroup($batchId, 'due');
    }

    public function groupTodayPostponed(int|string $batchId): JsonResponse
    {
        return $this->sendBatchGroup($batchId, 'today_postponed');
    }

    public function groupTomorrowPostponed(int|string $batchId): JsonResponse
    {
        return $this->sendBatchGroup($batchId, 'tomorrow_postponed');
    }

    public function groupTodayReminder(int|string $batchId): JsonResponse
    {
        return $this->sendBatchGroup($batchId, 'today_reminder');
    }

    public function groupNewSchedule(int|string $batchId): JsonResponse
    {
        return $this->sendBatchGroup($batchId, 'new_schedule');
    }

    private function sendStudentTemplate(int|string $id, callable $msgBuilder): JsonResponse
    {
        $student = Students::whereNull('deleted_at')->find($id);
        if (!$student) {
            return $this->apiError('Student not found.', 404);
        }

        $res = $this->dispatchSms($student->phone, $msgBuilder($student));
        if (!$res['ok']) {
            return $this->apiError($res['reason'], 422);
        }

        return $this->apiSuccess(['student_id' => $student->id, 'gateway_response' => $res['gateway_response']], 'SMS sent successfully.');
    }

    private function sendBatchGroup(int|string $batchId, string $type): JsonResponse
    {
        $tplKeyCheck = match ($type) {
            'due' => 'due',
            'today_postponed' => 'today_postponed',
            'tomorrow_postponed' => 'tomorrow_postponed',
            'today_reminder' => 'reminder',
            'new_schedule' => 'schedule',
            default => 'reminder',
        };
        if (!app(SmsService::class)->isTemplateEnabled($tplKeyCheck)) {
            return $this->disabledTemplateError($tplKeyCheck);
        }

        $batch = Batchs::whereNull('deleted_at')->find($batchId);
        if (!$batch) {
            return $this->apiError('Batch not found.', 404);
        }

        $students = Students::whereNull('deleted_at')->where('batch_id', $batch->id)->get();
        $schedule = $this->buildScheduleText($batch);
        $todaySlot = SmsService::buildTodaySlot($batch);
        $todayStr = now('Asia/Dhaka')->format('d-M-Y');
        $courseCache = [];
        $sent = 0;
        $failed = 0;
        $errors = [];

        foreach ($students as $student) {
            $smsSvc = app(SmsService::class);
            $paid = FeesTransections::whereNull('deleted_at')->where('student_id', $student->id)->where('paymentType', 1)->sum('paidamount');
            $due = max(0, (float) $student->balance - (float) $paid);
            $cid = (int) ($student->course_id ?? 0);
            if ($cid > 0 && !array_key_exists($cid, $courseCache)) {
                $courseCache[$cid] = (string) (Courses::where('id', $cid)->value('name') ?? '');
            }
            $tplKey = match ($type) {
                'due' => 'due',
                'today_postponed' => 'today_postponed',
                'tomorrow_postponed' => 'tomorrow_postponed',
                'today_reminder' => 'reminder',
                'new_schedule' => 'schedule',
                default => 'reminder',
            };
            $msg = $smsSvc->renderTemplate($tplKey, [
                'name' => (string) $student->sname,
                'due' => number_format($due, 2),
                'course' => $courseCache[$cid] ?? '',
                'batch' => (string) ($batch->batchnum ?? ''),
                'date' => $todayStr,
                'schedule' => $tplKey === 'reminder' ? $todaySlot : $schedule,
            ]);

            $res = $this->dispatchSms($student->phone, $msg);
            if ($res['ok']) {
                $sent++;
            } else {
                $failed++;
                $errors[] = ['student_id' => $student->id, 'reason' => $res['reason']];
                if (str_contains($res['reason'], 'not configured') || str_contains($res['reason'], 'disabled')) {
                    return $this->apiError($res['reason'], 422);
                }
            }
        }

        return $this->apiSuccess([
            'batch_id' => $batch->id,
            'total_students' => $students->count(),
            'sent' => $sent,
            'failed' => $failed,
            'errors' => $errors,
        ], 'Batch group SMS processed.');
    }
}
