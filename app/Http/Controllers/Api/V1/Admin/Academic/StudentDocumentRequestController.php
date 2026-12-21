<?php

namespace App\Http\Controllers\Api\V1\Admin\Academic;

use App\Http\Controllers\Api\V1\UserPortalController;
use App\Http\Controllers\Controller;
use App\Models\Certificate_icbd;
use App\Models\Certificates;
use App\Models\StudentDocumentRequest;
use App\Models\Students;
use App\Traits\ApiResponseTrait;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class StudentDocumentRequestController extends Controller
{
    use ApiResponseTrait;

    /**
     * Compute eligibility & financial breakdown for a student + doc_type.
     *
     * @return array<string, mixed>
     */
    private function evaluateEligibility(?Students $student, string $docType): array
    {
        if (!$student) {
            return [
                'course_due' => 0.0,
                'reg_due' => 0.0,
                'total_due' => 0.0,
                'course_complete' => false,
                'reg_fee_paid' => false,
                'has_cert_record' => false,
                'already_approved' => false,
                'eligible' => false,
                'reasons' => ['Student record not found.'],
            ];
        }

        $fin = UserPortalController::computeStudentFinancials($student);
        $isComplete = (int) ($student->IsActive ?? 0) === 3;
        $regDue = (float) $fin['reg_due'];
        $courseDue = (float) $fin['course_due'];
        $regBlocksCert = (bool) ($fin['reg_status']['blocks_certificate'] ?? false);

        $reasons = [];
        $hasCertRecord = false;
        $alreadyApproved = false;

        if ($docType === 'id_card') {
            $alreadyApproved = (bool) ($student->id_card_approved ?? false);
            if ($fin['total_paid'] <= 0 && $fin['course_payable'] > 0) {
                $reasons[] = 'No course fee payment recorded yet.';
            }
        } elseif ($docType === 'icbd_certificate') {
            $cert = Certificate_icbd::where('student_id', $student->id)
                ->whereNull('deleted_at')
                ->orderByDesc('id')
                ->first();
            $hasCertRecord = $cert !== null;
            $alreadyApproved = (bool) ($student->certificate_approved ?? false)
                || ($cert && ((int) ($cert->is_active ?? 3) === 1 || (!empty($cert->delivery_date) && (string) $cert->delivery_date !== '0000-00-00')));

            if (!$isComplete) {
                $reasons[] = 'Course status is not Complete.';
            }
            if ($courseDue > 0) {
                $reasons[] = 'Course fee due: ৳' . number_format($courseDue, 0);
            }
            if ($regBlocksCert || $regDue > 0) {
                $reasons[] = 'Registration fee due: ৳' . number_format($regDue, 0);
            }
            if (!$hasCertRecord) {
                $reasons[] = 'No ICBD certificate record created yet.';
            }
        } elseif ($docType === 'nsda_certificate') {
            $nsdaReg = \App\Models\NsdaRegistration::where('student_id', $student->id)
                ->whereNull('deleted_at')
                ->orderByDesc('id')
                ->first();
            $cert = \App\Models\NsdaCertificate::where('student_id', $student->id)
                ->whereNull('deleted_at')
                ->orderByDesc('id')
                ->first();
            $hasCertRecord = $cert !== null;
            $alreadyApproved = $cert !== null && (int) $cert->is_active === 1;
            $nsdaDue = (float) ($fin['nsda_reg_due'] ?? 0);

            if (!$nsdaReg || (int) $nsdaReg->status !== 1) {
                $reasons[] = 'NSDA registration is not approved.';
            } elseif (strtolower((string) $nsdaReg->assessment_result) !== 'competent') {
                $reasons[] = 'Assessment result is not marked Competent.';
            }
            if ($courseDue > 0) {
                $reasons[] = 'Course fee due: ৳' . number_format($courseDue, 0);
            }
            if ($nsdaDue > 0) {
                $reasons[] = 'NSDA registration fee due: ৳' . number_format($nsdaDue, 0);
            }
            if (!$hasCertRecord) {
                $reasons[] = 'No NSDA certificate issued yet.';
            }
        } else {
            // bteb_certificate
            $cert = Certificates::where('student_id', $student->id)
                ->whereNull('deleted_at')
                ->orderByDesc('id')
                ->first();
            $hasCertRecord = $cert !== null;
            $alreadyApproved = (bool) ($student->certificate_approved ?? false)
                || ($cert && !empty($cert->dDate));

            if ($regBlocksCert || $regDue > 0) {
                $reasons[] = 'Registration fee due: ৳' . number_format($regDue, 0);
            }
            if (!$hasCertRecord) {
                $reasons[] = 'No BTEB certificate issued yet.';
            }
        }

        return [
            'course_due' => $courseDue,
            'reg_due' => $regDue,
            'total_due' => (float) $fin['total_due'],
            'course_complete' => $isComplete,
            'reg_fee_paid' => $regDue <= 0,
            'has_cert_record' => $hasCertRecord,
            'already_approved' => $alreadyApproved,
            'eligible' => count($reasons) === 0,
            'reasons' => $reasons,
        ];
    }

    public function index(Request $request): JsonResponse
    {
        $query = StudentDocumentRequest::with([
            'student:id,sname,phone,course_id,batch_id,discount,balance,IsActive,id_card_approved,certificate_approved',
            'student.StudentsCourses:id,name,coursefee',
            'student.StudentsBatchs:id,batchnum',
            'reviewer:id,name',
        ]);

        if ($request->filled('status') && in_array($request->get('status'), ['pending', 'approved', 'rejected'], true)) {
            $query->where('status', $request->get('status'));
        }
        if ($request->filled('doc_type') && in_array($request->get('doc_type'), ['id_card', 'icbd_certificate', 'bteb_certificate', 'nsda_certificate'], true)) {
            $query->where('doc_type', $request->get('doc_type'));
        }
        if ($request->filled('student_id') && ctype_digit((string) $request->get('student_id'))) {
            $query->where('student_id', (int) $request->get('student_id'));
        }
        if ($request->filled('batch_id') && ctype_digit((string) $request->get('batch_id'))) {
            $batchId = (int) $request->get('batch_id');
            $query->whereHas('student', fn ($sq) => $sq->where('batch_id', $batchId));
        }

        $search = trim((string) $request->get('search', ''));
        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('note', 'LIKE', '%' . $search . '%')
                    ->orWhere('admin_note', 'LIKE', '%' . $search . '%')
                    ->orWhereHas('student', function ($sq) use ($search) {
                        $sq->where('sname', 'LIKE', '%' . $search . '%')
                            ->orWhere('phone', 'LIKE', '%' . $search . '%');
                        if (ctype_digit($search)) {
                            $sq->orWhere('id', (int) $search);
                        }
                    });
            });
        }

        $perPage = max(1, min(100, (int) $request->get('per_page', 25)));
        $paginator = $query->orderByRaw("CASE status WHEN 'pending' THEN 1 WHEN 'approved' THEN 2 ELSE 3 END")
            ->orderByDesc('id')
            ->paginate($perPage);

        $items = collect($paginator->items())->map(function (StudentDocumentRequest $req) {
            $arr = $req->toArray();
            $arr['eligibility'] = $this->evaluateEligibility($req->student, (string) $req->doc_type);
            return $arr;
        })->values();

        $counts = [
            'all' => StudentDocumentRequest::count(),
            'pending' => StudentDocumentRequest::where('status', 'pending')->count(),
            'approved' => StudentDocumentRequest::where('status', 'approved')->count(),
            'rejected' => StudentDocumentRequest::where('status', 'rejected')->count(),
        ];

        $alreadyApprovedSummary = [
            'delivered_icbd_certificates' => Certificate_icbd::whereNull('deleted_at')
                ->where(function ($q) {
                    $q->where('is_active', 1)->orWhere(function ($dq) {
                        $dq->whereNotNull('delivery_date')->where('delivery_date', '!=', '0000-00-00');
                    });
                })->count(),
            'approved_id_cards' => Students::whereNull('deleted_at')->where('id_card_approved', 1)->count(),
            'approved_certificates' => Students::whereNull('deleted_at')->where('certificate_approved', 1)->count(),
        ];

        return $this->apiSuccess($items, 'Document requests fetched.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
            'counts' => $counts,
            'already_approved_summary' => $alreadyApprovedSummary,
        ]);
    }

    public function review(Request $request, int|string $id): JsonResponse
    {
        $docReq = StudentDocumentRequest::find($id);
        if (!$docReq) {
            return $this->apiError('Document request not found.', 404);
        }

        $validated = $request->validate([
            'action' => 'required|in:approve,reject',
            'admin_note' => 'nullable|string|max:500',
        ]);

        $action = $validated['action'];
        $note = trim((string) ($validated['admin_note'] ?? ''));
        if ($action === 'reject' && $note === '') {
            return $this->apiError('A rejection reason is required.', 422, [
                'admin_note' => ['Please provide a reason when rejecting a document request.'],
            ]);
        }

        $admin = $request->user();
        $docReq->status = $action === 'approve' ? 'approved' : 'rejected';
        $docReq->admin_note = $note !== '' ? strip_tags($note) : null;
        $docReq->reviewed_at = now();
        $docReq->reviewed_by = $admin ? $admin->id : null;
        $docReq->save();

        if ($action === 'approve') {
            $student = Students::whereNull('deleted_at')->find($docReq->student_id);
            if ($student) {
                if ($docReq->doc_type === 'id_card') {
                    $student->id_card_approved = 1;
                } elseif (in_array($docReq->doc_type, ['icbd_certificate', 'bteb_certificate'], true)) {
                    $student->certificate_approved = 1;
                }
                $student->save();
            }
        }

        return $this->apiSuccess(
            $docReq->fresh(['student:id,sname,id_card_approved,certificate_approved', 'reviewer:id,name']),
            'Document request ' . ($action === 'approve' ? 'approved' : 'rejected') . ' successfully.'
        );
    }

    /**
     * Bulk approve pending document requests (or all eligible batch students) for a batch.
     */
    public function bulkApprove(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'batch_id' => 'required|integer|exists:batchs,id',
            'doc_type' => 'required|in:id_card,icbd_certificate,bteb_certificate,nsda_certificate',
            'only_eligible' => 'nullable|boolean',
            'include_all_batch_students' => 'nullable|boolean',
            'admin_note' => 'nullable|string|max:500',
        ]);

        $batchId = (int) $validated['batch_id'];
        $docType = (string) $validated['doc_type'];
        $onlyEligible = array_key_exists('only_eligible', $validated) ? (bool) $validated['only_eligible'] : true;
        $includeAll = (bool) ($validated['include_all_batch_students'] ?? false);
        $note = trim(strip_tags((string) ($validated['admin_note'] ?? 'Bulk approved for batch.')));
        $adminId = $request->user()?->id;

        $approvedReqCount = 0;
        $approvedStudentCount = 0;
        $skippedIneligible = 0;

        DB::transaction(function () use (
            $batchId,
            $docType,
            $onlyEligible,
            $includeAll,
            $note,
            $adminId,
            &$approvedReqCount,
            &$approvedStudentCount,
            &$skippedIneligible
        ) {
            $students = Students::with(['StudentsCourses:id,name,coursefee'])
                ->whereNull('deleted_at')
                ->where('batch_id', $batchId)
                ->get();

            $studentMap = $students->keyBy('id');

            // 1. Approve matching pending document requests in this batch
            $pendingReqs = StudentDocumentRequest::where('status', 'pending')
                ->where('doc_type', $docType)
                ->whereIn('student_id', $students->pluck('id')->all())
                ->get();

            $handledStudentIds = [];
            foreach ($pendingReqs as $req) {
                $stu = $studentMap->get($req->student_id);
                $elig = $this->evaluateEligibility($stu, $docType);
                if ($onlyEligible && !$elig['eligible']) {
                    $skippedIneligible++;
                    continue;
                }
                $req->status = 'approved';
                $req->admin_note = $note !== '' ? $note : null;
                $req->reviewed_at = now();
                $req->reviewed_by = $adminId;
                $req->save();
                $approvedReqCount++;

                if ($stu) {
                    if ($docType === 'id_card') {
                        $stu->id_card_approved = 1;
                    } else {
                        $stu->certificate_approved = 1;
                    }
                    $stu->save();
                    $handledStudentIds[$stu->id] = true;
                    $approvedStudentCount++;
                }
            }

            // 2. Optionally approve all remaining eligible students in the batch directly
            if ($includeAll) {
                foreach ($students as $stu) {
                    if (isset($handledStudentIds[$stu->id])) {
                        continue;
                    }
                    $already = $docType === 'id_card' ? (bool) $stu->id_card_approved : (bool) $stu->certificate_approved;
                    if ($already) {
                        continue;
                    }
                    $elig = $this->evaluateEligibility($stu, $docType);
                    if ($onlyEligible && !$elig['eligible']) {
                        $skippedIneligible++;
                        continue;
                    }
                    if ($docType === 'id_card') {
                        $stu->id_card_approved = 1;
                    } else {
                        $stu->certificate_approved = 1;
                    }
                    $stu->save();
                    $approvedStudentCount++;
                }
            }
        });

        return $this->apiSuccess([
            'batch_id' => $batchId,
            'doc_type' => $docType,
            'approved_requests' => $approvedReqCount,
            'approved_students' => $approvedStudentCount,
            'skipped_ineligible' => $skippedIneligible,
        ], "Bulk approval completed: {$approvedStudentCount} student(s) approved ({$approvedReqCount} pending request(s)), {$skippedIneligible} skipped as ineligible.");
    }
}
