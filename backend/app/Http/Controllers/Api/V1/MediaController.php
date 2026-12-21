<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Certificates;
use App\Models\NsdaCertificate;
use App\Models\NsdaRegistration;
use App\Models\Students;
use App\Services\StudentMediaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class MediaController extends Controller
{
    public function studentPhoto(Request $request, int|string $student): BinaryFileResponse|JsonResponse
    {
        if (!$request->hasValidSignature() && !$request->hasValidSignature(false)) {
            return response()->json([
                'success' => false,
                'message' => 'Invalid or expired photo signature.',
            ], 403);
        }

        $record = Students::find($student);
        if (!$record) {
            return response()->json([
                'success' => false,
                'message' => 'Student not found.',
            ], 404);
        }

        $rawPath = (string) $record->getRawOriginal('image');
        $absPath = StudentMediaService::resolveStudentPhotoPath($rawPath);
        if (!$absPath) {
            return response()->json([
                'success' => false,
                'message' => 'Photo not found.',
            ], 404);
        }

        $mime = @mime_content_type($absPath) ?: 'image/jpeg';

        return response()->file($absPath, [
            'Content-Type' => $mime,
            'Cache-Control' => 'private, max-age=3600',
            'X-Content-Type-Options' => 'nosniff',
            'Cross-Origin-Resource-Policy' => 'cross-origin',
        ]);
    }

    public function btebCertImage(Request $request, int|string $certificate): BinaryFileResponse|JsonResponse
    {
        if (!$request->hasValidSignature() && !$request->hasValidSignature(false)) {
            return response()->json([
                'success' => false,
                'message' => 'Invalid or expired certificate signature.',
            ], 403);
        }

        $record = Certificates::whereNull('deleted_at')->find($certificate);
        if (!$record) {
            return response()->json([
                'success' => false,
                'message' => 'Certificate not found.',
            ], 404);
        }

        $rawPath = (string) ($record->cimage ?? '');
        $absPath = StudentMediaService::resolveBtebCertImagePath($rawPath);
        if (!$absPath) {
            return response()->json([
                'success' => false,
                'message' => 'Certificate image not found.',
            ], 404);
        }

        $mime = @mime_content_type($absPath) ?: 'image/jpeg';

        return response()->file($absPath, [
            'Content-Type' => $mime,
            'Cache-Control' => 'private, max-age=3600',
            'X-Content-Type-Options' => 'nosniff',
            'Cross-Origin-Resource-Policy' => 'cross-origin',
        ]);
    }

    public function nsdaRegFile(Request $request, int|string $registration, string $field): BinaryFileResponse|JsonResponse
    {
        if (!$request->hasValidSignature() && !$request->hasValidSignature(false)) {
            return response()->json(['success' => false, 'message' => 'Invalid or expired file signature.'], 403);
        }

        $colMap = [
            'photo' => 'photo_path',
            'nid' => 'nid_file_path',
            'signature' => 'signature_path',
        ];
        if (!isset($colMap[$field])) {
            return response()->json(['success' => false, 'message' => 'Invalid file field.'], 400);
        }

        $record = NsdaRegistration::whereNull('deleted_at')->find($registration);
        if (!$record) {
            return response()->json(['success' => false, 'message' => 'NSDA registration not found.'], 404);
        }

        $absPath = StudentMediaService::resolvePrivateNsdaPath((string) ($record->{$colMap[$field]} ?? ''));
        if (!$absPath) {
            return response()->json(['success' => false, 'message' => 'File not found.'], 404);
        }

        $mime = @mime_content_type($absPath) ?: 'application/octet-stream';
        return response()->file($absPath, [
            'Content-Type' => $mime,
            'Cache-Control' => 'private, max-age=3600',
            'X-Content-Type-Options' => 'nosniff',
            'Cross-Origin-Resource-Policy' => 'cross-origin',
        ]);
    }

    public function nsdaCertImage(Request $request, int|string $certificate): BinaryFileResponse|JsonResponse
    {
        if (!$request->hasValidSignature() && !$request->hasValidSignature(false)) {
            return response()->json(['success' => false, 'message' => 'Invalid or expired certificate signature.'], 403);
        }

        $record = NsdaCertificate::whereNull('deleted_at')->find($certificate);
        if (!$record) {
            return response()->json(['success' => false, 'message' => 'NSDA certificate not found.'], 404);
        }

        $absPath = StudentMediaService::resolvePrivateNsdaPath((string) ($record->certificate_image ?? ''));
        if (!$absPath) {
            return response()->json(['success' => false, 'message' => 'Certificate scan not found.'], 404);
        }

        $mime = @mime_content_type($absPath) ?: 'application/octet-stream';
        $headers = [
            'Content-Type' => $mime,
            'Cache-Control' => 'private, max-age=3600',
            'X-Content-Type-Options' => 'nosniff',
            'Cross-Origin-Resource-Policy' => 'cross-origin',
        ];
        if ($request->boolean('download')) {
            $ext = pathinfo($absPath, PATHINFO_EXTENSION) ?: 'bin';
            $safeName = preg_replace('/[^A-Za-z0-9\-_]/', '', (string) ($record->certificate_no ?: ('NSDA-' . $record->id)));
            $headers['Content-Disposition'] = 'attachment; filename="NSDA-Certificate-' . $safeName . '.' . $ext . '"';
        }

        return response()->file($absPath, $headers);
    }
}
